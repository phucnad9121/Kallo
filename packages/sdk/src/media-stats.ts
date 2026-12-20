import type { VoiceMediaStats } from './types';

/** Chỉ lấy số liệu audio; không xuất SDP, IP, device ID hay thông tin xác thực. */
export function audioStats(report: RTCStatsReport, callId: string): VoiceMediaStats {
  const rows: Record<string, any>[] = [];
  report.forEach((row) => rows.push(row));
  const num = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) ? value : null;
  const audio = (row: Record<string, any>) => row.kind === 'audio' || row.mediaType === 'audio' ||
    String(report.get(row.codecId)?.mimeType || '').startsWith('audio/');
  const incoming = rows.filter((row) => row.type === 'inbound-rtp' && !row.isRemote && audio(row));
  const outgoing = rows.filter((row) => row.type === 'outbound-rtp' && !row.isRemote && audio(row));
  const sum = (items: Record<string, any>[], key: string) => {
    const values = items.map((row) => num(row[key])).filter((value): value is number => value !== null);
    return values.length ? values.reduce((a, b) => a + Math.max(0, b), 0) : null;
  };
  const codec = (items: Record<string, any>[]) => {
    const row = items.map((item) => report.get(item.codecId)).find((item) => item?.mimeType);
    return row ? `${row.mimeType}${num(row.clockRate) !== null ? ` (${row.clockRate} Hz)` : ''}` : null;
  };
  const audioTransport = [...outgoing, ...incoming].map((row) => report.get(row.transportId)).find((row) => row?.selectedCandidatePairId);
  const selectedId = (audioTransport || rows.find((row) => row.type === 'transport' && row.selectedCandidatePairId))?.selectedCandidatePairId;
  const pair = (selectedId ? report.get(selectedId) : undefined) || rows.find((row) =>
    row.type === 'candidate-pair' && row.state === 'succeeded' && row.nominated);
  const remote = rows.find((row) => row.type === 'remote-inbound-rtp' && audio(row) && num(row.roundTripTime) !== null);
  const rtt = num(pair?.currentRoundTripTime) ?? num(remote?.roundTripTime);
  const jitter = incoming.map((row) => num(row.jitter)).filter((value): value is number => value !== null);
  const received = sum(incoming, 'packetsReceived');
  const lost = sum(incoming, 'packetsLost');
  return {
    callId, sampledAt: new Date().toISOString(),
    packetsSent: sum(outgoing, 'packetsSent'), packetsReceived: received, packetsLost: lost,
    packetLossPercent: received !== null && lost !== null && received + lost > 0 ? lost * 100 / (received + lost) : null,
    jitterMs: jitter.length ? Math.max(...jitter) * 1000 : null,
    roundTripTimeMs: rtt === null ? null : rtt * 1000,
    sendCodec: codec(outgoing), receiveCodec: codec(incoming),
    candidateType: pair ? report.get(pair.localCandidateId)?.candidateType ?? null : null,
    remoteCandidateType: pair ? report.get(pair.remoteCandidateId)?.candidateType ?? null : null,
    transportProtocol: pair ? report.get(pair.localCandidateId)?.protocol ?? null : null,
    relayProtocol: pair ? report.get(pair.localCandidateId)?.relayProtocol ?? null : null,
  };
}
