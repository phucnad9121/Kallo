import type { IceServerConfig } from './types';

export function selectIceServers(ice: IceServerConfig[] | undefined, transport: 'auto' | 'udp' | 'tcp' | 'tls' = 'auto'): IceServerConfig[] | undefined {
  if (transport === 'auto') return ice;
  const selected = (ice ?? []).flatMap((entry) => {
    const urls = (typeof entry.urls === 'string' ? [entry.urls] : entry.urls).filter((url) => {
      if (transport === 'tls') return /^turns:[^?#]+(?:\?transport=tcp)?$/i.test(url);
      return new RegExp(`^turn:[^?#]+${transport === 'udp' ? '(?:\\?transport=udp)?' : '\\?transport=tcp'}$`, 'i').test(url);
    });
    return urls.length ? [{ ...entry, urls }] : [];
  });
  if (!selected.length) throw Object.assign(new Error(`Chưa có URL TURN/${transport.toUpperCase()} phù hợp. Kiểm tra TURN_URLS trên máy chủ.`), { code: 'NETWORK_CONFIG_ERROR' });
  return selected;
}

export function validateNetwork(server: string, ice: IceServerConfig[] | undefined, relay: boolean): void {
  const fail = (message: string): never => { throw Object.assign(new Error(message), { code: 'NETWORK_CONFIG_ERROR' }); };
  const local = (host: string) => /^(localhost|.*\.localhost|127(?:\.\d+){3}|\[::1\]|0\.0\.0\.0)$/i.test(host.replace(/\.$/, ''));
  let url: URL;
  try { url = new URL(server); } catch { return fail('Địa chỉ SIP WebSocket không hợp lệ. Kiểm tra VOICE_WS_URL.'); }
  if (!['ws:', 'wss:'].includes(url.protocol)) fail('VOICE_WS_URL phải dùng ws:// hoặc wss://.');
  const page = typeof location !== 'undefined' ? location : undefined;
  if (page && !local(page.hostname) && local(url.hostname)) fail('Máy chủ đang trả địa chỉ SIP localhost cho thiết bị ở xa. Hãy cấu hình VOICE_WS_URL công khai.');
  if (page?.protocol === 'https:' && url.protocol !== 'wss:') fail('Trang HTTPS cần SIP qua WSS. Hãy cấu hình wss://<tên-miền>/sip.');
  let hasTurn = false;
  for (const entry of ice ?? []) {
    for (const value of typeof entry.urls === 'string' ? [entry.urls] : entry.urls) {
      // ICE URL không có //; URL() đơn thuần không tách được hostname.
      const match = /^(stun|stuns|turn|turns):([^/?#]+)(?:\?transport=(udp|tcp))?$/i.exec(value);
      if (!match) fail('URL STUN/TURN không hợp lệ. Kiểm tra TURN_URLS.');
      if (match![1].toLowerCase() === 'turns' && match![3] === 'udp') fail('TURN qua TLS cần transport=tcp.');
      let parsed: URL;
      try { parsed = new URL(`https://${match![2]}`); } catch { return fail('Hostname/cổng STUN/TURN không hợp lệ.'); }
      if (parsed.username || parsed.password) fail('Thông tin đăng nhập TURN phải nằm trong username/credential.');
      if (page && !local(page.hostname) && local(parsed.hostname)) fail('Máy chủ đang trả STUN/TURN localhost cho thiết bị ở xa. Kiểm tra TURN_URLS.');
      if (/^turns?$/i.test(match![1])) {
        if (!entry.username || !entry.credential) fail('Thiếu tài khoản TURN. Kiểm tra TURN_USER và TURN_PASSWORD.');
        hasTurn = true;
      }
    }
  }
  if (relay && !hasTurn) fail('Chế độ ép relay cần ít nhất một máy chủ TURN có tài khoản hợp lệ.');
}
