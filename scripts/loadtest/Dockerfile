# SIPp (gói Debian sip-tester, GPL-2) chỉ dùng làm công cụ sinh tải SIP/RTP.
FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends sip-tester && rm -rf /var/lib/apt/lists/*
WORKDIR /scen
ENTRYPOINT ["sipp"]
