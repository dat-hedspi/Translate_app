import { floatToInt16 } from '@shared/audio/pcm';
import { StreamingResampler } from '@shared/audio/resample';
import { FRAME_SAMPLES, TARGET_SAMPLE_RATE, type AudioSourceKind } from '@shared/audio/types';
import type { PermissionReason } from '@shared/ipc-contract';
import workletUrl from './capture-worklet.ts?worker&url';

export interface CaptureHandle {
  stop(): Promise<void>;
}

export class CaptureError extends Error {
  constructor(readonly reason: PermissionReason) {
    super(reason);
  }
}

/**
 * Micro qua getUserMedia (ADR-002): bật khử vọng và lọc ồn.
 * Tắt tự chỉnh âm lượng: trên Linux nó đổi âm lượng nguồn thu của hệ điều hành (đã gặp: hạ còn 8%).
 */
export async function openMicStream(deviceId: string | null): Promise<MediaStream> {
  const audio: MediaTrackConstraints = {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: false,
    channelCount: 1,
  };
  if (deviceId) audio.deviceId = { exact: deviceId };
  try {
    return await navigator.mediaDevices.getUserMedia({ audio });
  } catch (err) {
    throw new CaptureError(
      err instanceof DOMException && err.name === 'NotAllowedError' ? 'mic-denied' : 'capture-failed',
    );
  }
}

/**
 * Âm thanh hệ thống trên Windows/macOS: getDisplayMedia, main trả về `audio: 'loopback'`.
 * Chỉ giữ track âm thanh. Trên macOS 14.2+, thiếu quyền System Audio Recording thì track ở trạng thái `ended`.
 */
export async function openSystemStream(): Promise<MediaStream> {
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (err) {
    throw new CaptureError(
      err instanceof DOMException && err.name === 'NotAllowedError' ? 'screen-denied' : 'capture-failed',
    );
  }
  for (const t of stream.getVideoTracks()) t.stop();
  const audio = stream.getAudioTracks();
  if (audio.length === 0) throw new CaptureError('capture-failed');
  if (audio.every((t) => t.readyState === 'ended')) throw new CaptureError('system-audio-denied');
  return new MediaStream(audio);
}

/**
 * Đưa MediaStream qua AudioWorklet → resample về 16 kHz → Int16 → khung 100 ms gửi sang main.
 * `onEnded` được gọi khi thiết bị bị rút / track kết thúc ngoài ý muốn (FR-AUD-006 dùng ở chunk sau).
 */
export async function pipeStreamToMain(
  kind: AudioSourceKind,
  stream: MediaStream,
  onEnded: () => void,
): Promise<CaptureHandle> {
  const ctx = new AudioContext();
  await ctx.audioWorklet.addModule(workletUrl);
  await ctx.resume();

  const source = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, 'capture-processor', {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    outputChannelCount: [1],
  });
  // Nối ra loa qua gain 0 để đồ thị âm thanh luôn được xử lý mà không phát lại tiếng.
  const mute = ctx.createGain();
  mute.gain.value = 0;
  source.connect(node);
  node.connect(mute).connect(ctx.destination);

  const resampler = new StreamingResampler(ctx.sampleRate, TARGET_SAMPLE_RATE);
  let frame = new Int16Array(FRAME_SAMPLES);
  let filled = 0;
  const pushSamples = (samples: Int16Array) => {
    for (const s of samples) {
      frame[filled++] = s;
      if (filled === FRAME_SAMPLES) {
        window.api.send('audio:frame', kind, frame.buffer);
        frame = new Int16Array(FRAME_SAMPLES);
        filled = 0;
      }
    }
  };
  node.port.onmessage = (e: MessageEvent<Float32Array>) => pushSamples(floatToInt16(resampler.process(e.data)));

  let stopped = false;
  for (const track of stream.getAudioTracks()) {
    track.addEventListener('ended', () => {
      if (!stopped) onEnded();
    });
  }

  return {
    async stop() {
      if (stopped) return;
      stopped = true;
      node.port.onmessage = null;
      for (const t of stream.getTracks()) t.stop();
      pushSamples(floatToInt16(resampler.flush()));
      if (filled > 0) window.api.send('audio:frame', kind, frame.slice(0, filled).buffer);
      await ctx.close();
    },
  };
}
