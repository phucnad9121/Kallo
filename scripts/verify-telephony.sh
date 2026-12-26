#!/usr/bin/env bash
# Kiểm tra tầng viễn thông (telephony): transport WebSocket, máy nhánh 101/102, dialplan nội bộ.
# In bảng PASS/FAIL, thoát mã khác 0 nếu có FAIL. Không bao giờ in mật khẩu.
# B9, B10 (đăng ký thật) cần một client SIP nên không nằm trong script này.
set -u
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.." || exit 2

FAILS=0
DEV=infra/asterisk/conf/pjsip_dev_extensions.conf

check() { # check <mã> <bằng chứng> <mã thoát của điều kiện>
  # Nếu bằng chứng có $(...) thì phải lưu rc=$? TRƯỚC, vì $(...) ghi đè $?.
  local r=PASS
  [ "$3" -eq 0 ] || { r=FAIL; FAILS=$((FAILS + 1)); }
  printf '%-4s | %-4s | %s\n' "$1" "$r" "$2"
}
# Chạy lệnh CLI của Asterisk, bỏ mã màu
ast() { docker compose exec -T asterisk asterisk -rx "$1" </dev/null 2>&1 | tr -d '\r' | sed 's/\x1b\[[0-9;]*m//g'; }
health() { docker inspect kallo-asterisk --format '{{.State.Health.Status}}' 2>/dev/null; }

end=$((SECONDS + 90))
while [ "$(health)" != healthy ] && [ $SECONDS -lt $end ]; do sleep 2; done

echo
echo "Mã   | KQ   | Bằng chứng"
echo "-----+------+-------------------------------------------------------------"

# B1: container khỏe, log từ lần khởi động gần nhất không có lỗi cấu hình.
# Loại trừ cdrel_custom: lỗi của module CDR mẫu có sẵn trong image.
h=$(health)
since=$(docker inspect kallo-asterisk --format '{{.State.StartedAt}}' 2>/dev/null)
errs=$(docker logs --since "$since" kallo-asterisk 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep ERROR \
  | grep -E '\bconfig\.c|config_options|sorcery|pjsip\.conf|pjsip_dev_extensions|extensions\.conf|pbx_config' \
  | grep -v cdrel_custom)
[ "$h" = healthy ] && [ -n "$since" ] && [ -z "$errs" ]
check B1 "asterisk=$h; lỗi cấu hình trong log: ${errs:-không có}" $?

# B2: transport
o=$(ast "pjsip show transports")
grep -Eq 'transport-ws +ws ' <<<"$o" && grep -Eq 'transport-udp +udp ' <<<"$o"
rc=$?; check B2 "$(grep -Eo 'transport-(ws|udp) +(ws|udp)' <<<"$o" | tr -s ' \n' ' ')" $rc

# B3: endpoint theo tenant: "<số>@<tenant>.<SIP_DOMAIN_SUFFIX>" (tenant dev là default)
SUFFIX=$(sed -n 's/^SIP_DOMAIN_SUFFIX=//p' .env 2>/dev/null | tr -d '\r'); D="default.${SUFFIX:-kallo.local}"
o=$(ast "pjsip show endpoints")
grep -Eq "Endpoint: +101@$D/101 " <<<"$o" && grep -Eq "Endpoint: +102@$D/102 " <<<"$o"
rc=$?; check B3 "$(grep -Eo 'Endpoint: +1[0-9]{2}@[^ ]+' <<<"$o" | tr -s ' \n' ' ')" $rc

# B4: gói tham số WebRTC, transport, context
ok=0; ev=""
for e in 101 102; do
  o=$(ast "pjsip show endpoint $e@$D" | sed -E 's/ +: /:/; s/^ +//; s/ +$//')
  for want in webrtc:yes media_encryption:dtls ice_support:true use_avpf:true rtcp_mux:true \
      dtls_auto_generate_cert:Yes direct_media:false transport:transport-ws context:from-internal TENANT:default; do
    grep -qxF "$want" <<<"$o" || { ok=1; ev+="$e thiếu $want; "; }
  done
done
check B4 "${ev:-101 và 102: webrtc=yes, DTLS, ICE, AVPF, rtcp-mux, transport-ws, TENANT=default; codec $(grep '^allow:' <<<"$o")}" $ok

# B5: AOR
o=$(ast "pjsip show aors")
grep -Eq "Aor: +101@$D +5" <<<"$o" && grep -Eq "Aor: +102@$D +5" <<<"$o"
rc=$?; check B5 "$(grep -Eo 'Aor: +1[0-9]{2}@[^ ]+ +[0-9]+' <<<"$o" | tr -s ' \n' ' ')(số cuối là max_contacts)" $rc

# B6: auth. Lệnh "show auths" chỉ liệt kê tên; "show auth 101" sẽ lộ mật khẩu nên không dùng.
o=$(ast "pjsip show auths")
grep -Eq 'Auth: +default-101/101' <<<"$o" && grep -Eq 'Auth: +default-102/102' <<<"$o"
rc=$?; check B6 "$(grep -Eo 'Auth: +default-1[0-9]{2}/[0-9]+' <<<"$o" | tr -s ' \n' ' ')" $rc

# B7: dialplan (nội bộ _1XX, echo 600, IVR 1900, và hàm ghi âm MixMonitor)
o=$(ast "dialplan show from-internal")
r=$(ast "dialplan show sub-record")
ivr=$(ast "dialplan show ivr-main")
trk=$(ast "dialplan show from-trunk")
grep -q "'_1XX'" <<<"$o" && grep -qF 'Dial(${DIAL_CONTACTS},${RING},b(sub-call-trace^s^1))' <<<"$o" && grep -q "'600'" <<<"$o" && grep -q 'Echo()' <<<"$o" \
  && grep -q "'1900'" <<<"$o" && grep -q 'MixMonitor(' <<<"$r" \
  && grep -qF 'Background(${GREET})' <<<"$ivr" && grep -Eq 'Queue\(\$\{QPREFIX\}sales[,)]' <<<"$ivr" && grep -q "'i'" <<<"$ivr" \
  && [ "$(grep -c 'sub-record' <<<"$trk")" -ge 2 ]
rc=$?; check B7 'from-internal có _1XX/600/1900; sub-record có MixMonitor; ivr-main có Background/Queue(${QPREFIX}sales)/i; from-trunk ghi âm cả queue lẫn máy nhánh' $rc

# B8: bắt tay WebSocket như trình duyệt (curl hết giờ là bình thường vì kết nối giữ mở)
l=$(curl -s -i --max-time 3 -H 'Connection: Upgrade' -H 'Upgrade: websocket' \
  -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' \
  -H 'Sec-WebSocket-Protocol: sip' http://127.0.0.1:8088/ws 2>/dev/null | tr -d '\0\r' | head -1)
[[ "$l" == "HTTP/1.1 101 "* ]]; check B8 "${l:-không phản hồi}" $?

# B9: hàng đợi (sales, support) và thêm/xóa thành viên động
qs=$(ast "queue show sales")
qp=$(ast "queue show support")
ast "queue add member PJSIP/101 to sales" >/dev/null
q_added=$(ast "queue show sales")
ast "queue remove member PJSIP/101 from sales" >/dev/null
grep -q 'sales has' <<<"$qs" && grep -q 'leastrecent' <<<"$qs" \
  && grep -q 'support has' <<<"$qp" \
  && grep -q 'PJSIP/101' <<<"$q_added" && grep -q '(dynamic)' <<<"$q_added"
rc=$?; check B9 "queue sales & support (leastrecent); thêm/xóa thành viên động PJSIP/101 OK" $rc

# B11: mật khẩu máy nhánh không nằm trong file nào mà git có thể commit
ok=0; ev=""
git check-ignore -q "$DEV" && [ -z "$(git ls-files "$DEV")" ] && ev+="file sinh ra bị git ignore; " || { ok=1; ev+="file sinh ra KHÔNG bị ignore; "; }
n=0
while read -r pw; do
  [ -n "$pw" ] || continue
  n=$((n + 1))
  f=$(git ls-files -co --exclude-standard -z | xargs -0 grep -lF -- "$pw" 2>/dev/null)
  [ -z "$f" ] || { ok=1; ev+="mật khẩu lộ trong: $f; "; }
done < <(sed -n 's/^password=//p' "$DEV" 2>/dev/null | tr -d '\r')
[ $n -ge 2 ] || { ok=1; ev+="chỉ tìm thấy $n mật khẩu; "; }
[ "$(sed -n 's/^password=//p' "$DEV.example" | tr -d '\r' | sort -u)" = DOI_MAT_KHAU ] || { ok=1; ev+=".example không dùng DOI_MAT_KHAU; "; }
[ $ok = 0 ] && ev+="$n mật khẩu không xuất hiện trong file nào của git"
check B11 "$ev" $ok

echo
if [ $FAILS -eq 0 ]; then echo "KẾT QUẢ TELEPHONY: TẤT CẢ PASS"; exit 0; fi
echo "KẾT QUẢ TELEPHONY: $FAILS tiêu chí FAIL"; exit 1
