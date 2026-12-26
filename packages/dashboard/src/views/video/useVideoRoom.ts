import { computed, onBeforeUnmount, reactive, ref, shallowRef } from 'vue';
import {
  ConnectionQuality,
  DisconnectReason,
  MediaDeviceFailure,
  Room,
  RoomEvent,
  Track,
  TrackEvent,
  VideoPresets,
  createLocalAudioTrack,
  createLocalVideoTrack,
  type LocalAudioTrack,
  type LocalVideoTrack,
  type RemoteTrack,
} from 'livekit-client';
import type { VideoJoin } from './video';

export type Kind = 'camera' | 'microphone';
type LocalTrack = LocalAudioTrack | LocalVideoTrack;

const LABEL: Record<Kind, string> = { camera: 'camera', microphone: 'micro' };

async function deviceError(kind: Kind, e: unknown): Promise<string> {
  const name = LABEL[kind];
  if (!navigator.mediaDevices) return `Trình duyệt chỉ cho dùng ${name} trên địa chỉ HTTPS.`;
  let failure = MediaDeviceFailure.getFailure(e);
  if (failure === MediaDeviceFailure.NotFound) {
    // Khi quyền đã bị chặn, trình duyệt có thể giấu thiết bị và báo như không có.
    const permission = await navigator.permissions?.query({ name: kind as PermissionName }).catch(() => undefined);
    if (permission?.state === 'denied') failure = MediaDeviceFailure.PermissionDenied;
  }
  switch (failure) {
    case MediaDeviceFailure.PermissionDenied: return `Chưa có quyền dùng ${name}. Hãy cho phép trong cài đặt của trình duyệt rồi bật lại.`;
    case MediaDeviceFailure.NotFound: return `Không tìm thấy ${name} trên thiết bị này.`;
    case MediaDeviceFailure.DeviceInUse: return `Không mở được ${name}, có thể ứng dụng khác đang dùng.`;
    default: return `Không bật được ${name}.`;
  }
}

// Một phòng gọi video: xem trước thiết bị, vào phòng, theo dõi bên kia và dọn dẹp khi rời.
export function useVideoRoom() {
  const phase = ref<'setup' | 'joining' | 'live' | 'left'>('setup');
  const leftReason = ref<'self' | 'ended' | 'replaced' | 'lost'>('self');
  const local = reactive({
    camera: { on: false, busy: false, error: '', device: '' },
    microphone: { on: false, busy: false, error: '', device: '' },
  });
  // shallowRef: đối tượng LiveKit không được bọc reactive.
  const tracks = { camera: shallowRef<LocalVideoTrack>(), microphone: shallowRef<LocalAudioTrack>() };
  const remote = reactive({ present: false, name: '', cameraOn: false, micOn: false, weak: false });
  const remoteVideo = shallowRef<RemoteTrack>();
  const remoteAudio = shallowRef<RemoteTrack>();
  const reconnecting = ref(false);
  const soundBlocked = ref(false);
  const weakNetwork = ref(false);
  const devices = ref<MediaDeviceInfo[]>([]);
  const seconds = ref(0);

  let room: Room | null = null;
  let disposed = false;
  let timer: ReturnType<typeof setInterval> | undefined;

  async function refreshDevices() {
    devices.value = (await navigator.mediaDevices?.enumerateDevices().catch(() => [])) || [];
  }
  navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);

  function drop(kind: Kind) {
    tracks[kind].value?.stop();
    tracks[kind].value = undefined;
    local[kind].on = false;
  }

  async function acquire(kind: Kind) {
    const state = local[kind];
    const deviceId = state.device ? { ideal: state.device } : undefined;
    let track: LocalTrack | undefined;
    try {
      track = kind === 'camera'
        ? await createLocalVideoTrack({ deviceId, resolution: VideoPresets.h720.resolution, facingMode: 'user' })
        : await createLocalAudioTrack({ deviceId, echoCancellation: true, noiseSuppression: true, autoGainControl: true });
      if (disposed || phase.value === 'left') { track.stop(); return; }
      if (kind === 'camera') tracks.camera.value = track as LocalVideoTrack;
      else tracks.microphone.value = track as LocalAudioTrack;
      if (phase.value === 'live' && room) await room.localParticipant.publishTrack(track);
      const current = track;
      track.on(TrackEvent.Ended, () => {
        if (tracks[kind].value !== current) return;
        void room?.localParticipant.unpublishTrack(current).catch(() => undefined);
        drop(kind);
        state.error = `Đã mất kết nối với ${LABEL[kind]}. Hãy cắm lại hoặc chọn thiết bị khác.`;
      });
      state.on = true;
      state.error = '';
      state.device = (await track.getDeviceId(false)) || '';
    } catch (e) {
      track?.stop();
      drop(kind);
      state.error = await deviceError(kind, e);
    }
  }

  async function guarded(kind: Kind, fn: () => Promise<void>) {
    const state = local[kind];
    if (state.busy) return;
    state.busy = true;
    try { await fn(); } catch (e) { state.error = await deviceError(kind, e); } finally { state.busy = false; }
  }

  // Xin micro và camera riêng: thiếu một thứ vẫn gọi được bằng thứ còn lại.
  async function startPreview() {
    leftReason.value = 'self';
    phase.value = 'setup';
    await guarded('microphone', () => acquire('microphone'));
    await guarded('camera', () => acquire('camera'));
    await refreshDevices();
  }

  const toggle = (kind: Kind) => guarded(kind, async () => {
    const track = tracks[kind].value;
    if (!track) return acquire(kind);
    if (local[kind].on) await track.mute();
    else await track.unmute();
    local[kind].on = !track.isMuted;
    local[kind].error = '';
  });

  const chooseDevice = (kind: Kind, id: string) => guarded(kind, async () => {
    local[kind].device = id;
    const track = tracks[kind].value;
    if (!track) return acquire(kind);
    await track.setDeviceId(id);
    local[kind].error = '';
  });

  function refreshRemote() {
    const peer = room ? [...room.remoteParticipants.values()][0] : undefined;
    const cam = peer?.getTrackPublication(Track.Source.Camera);
    const mic = peer?.getTrackPublication(Track.Source.Microphone);
    remote.present = !!peer;
    remote.name = peer?.name || '';
    remote.cameraOn = !!cam?.track && !cam.isMuted;
    remote.micOn = !!mic?.track && !mic.isMuted;
    if (!peer) remote.weak = false;
    remoteVideo.value = cam?.track as RemoteTrack | undefined;
    remoteAudio.value = mic?.track as RemoteTrack | undefined;
    if (peer && !timer) timer = setInterval(() => { seconds.value += 1; }, 1000);
  }

  function cleanup() {
    clearInterval(timer);
    timer = undefined;
    drop('camera');
    drop('microphone');
    room = null;
    reconnecting.value = false;
    soundBlocked.value = false;
    weakNetwork.value = false;
    refreshRemote();
  }

  async function connect(getJoin: () => Promise<VideoJoin>) {
    if (phase.value !== 'setup') return;
    phase.value = 'joining';
    const r = new Room({
      adaptiveStream: true, // chỉ nhận độ nét vừa với khung đang hiển thị
      dynacast: true, // không gửi lớp hình không ai xem
      publishDefaults: { videoCodec: 'vp8', simulcast: true, videoEncoding: VideoPresets.h720.encoding },
    });
    for (const ev of [RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.TrackSubscribed,
      RoomEvent.TrackUnsubscribed, RoomEvent.TrackMuted, RoomEvent.TrackUnmuted, RoomEvent.ParticipantNameChanged]) {
      r.on(ev as RoomEvent.TrackMuted, () => { if (room === r) refreshRemote(); });
    }
    r.on(RoomEvent.Reconnecting, () => { reconnecting.value = true; });
    r.on(RoomEvent.Reconnected, () => { reconnecting.value = false; });
    r.on(RoomEvent.AudioPlaybackStatusChanged, () => { soundBlocked.value = !r.canPlaybackAudio; });
    r.on(RoomEvent.ConnectionQualityChanged, (q, who) => {
      const weak = q === ConnectionQuality.Poor || q === ConnectionQuality.Lost;
      if (who.isLocal) weakNetwork.value = weak;
      else remote.weak = weak;
    });
    r.on(RoomEvent.Disconnected, (reason) => {
      if (room !== r || phase.value !== 'live') return;
      leftReason.value = reason === DisconnectReason.CLIENT_INITIATED ? 'self'
        : reason === DisconnectReason.DUPLICATE_IDENTITY ? 'replaced'
          : reason === DisconnectReason.ROOM_DELETED || reason === DisconnectReason.ROOM_CLOSED ? 'ended' : 'lost';
      phase.value = 'left';
      cleanup();
    });
    room = r;
    try {
      const join = await getJoin();
      if (disposed) return;
      await r.connect(join.url, join.token);
      if (disposed) { await r.disconnect(); return; }
      phase.value = 'live';
      seconds.value = 0;
      soundBlocked.value = !r.canPlaybackAudio;
      refreshRemote();
      for (const kind of ['microphone', 'camera'] as Kind[]) {
        const track = tracks[kind].value;
        if (!track) continue;
        await r.localParticipant.publishTrack(track).catch(async (e) => {
          if (room === r) { drop(kind); local[kind].error = await deviceError(kind, e); }
        });
      }
    } catch (e) {
      room = null;
      await r.disconnect().catch(() => undefined);
      phase.value = 'setup';
      throw e;
    }
  }

  const allowSound = () => room?.startAudio().catch(() => undefined);

  async function leave() {
    if (room) await room.disconnect();
    else { phase.value = 'left'; cleanup(); }
  }

  onBeforeUnmount(() => {
    disposed = true;
    navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices);
    const r = room;
    cleanup();
    void r?.disconnect();
  });

  const cameras = computed(() => devices.value.filter((d) => d.kind === 'videoinput' && d.deviceId));
  const microphones = computed(() => devices.value.filter((d) => d.kind === 'audioinput' && d.deviceId));

  return { phase, leftReason, local, camera: tracks.camera, remote, remoteVideo, remoteAudio, reconnecting, soundBlocked,
    weakNetwork, cameras, microphones, seconds, startPreview, toggle, chooseDevice, connect, allowSound, leave };
}
