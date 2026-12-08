import { useCallback, useEffect, useRef, useState } from 'react';
import type { AudioSourceKind, CaptureMode } from '@shared/audio/types';
import type { PermissionIssue, StartCaptureResult } from '@shared/ipc-contract';
import type { MeetingSummary } from '@shared/meeting';
import type { LiveSegment, MeetingClock, MeetingLiveEvent, SessionResult, VerifyErrorCode } from '@shared/meeting-live';
import { CaptureError, openMicStream, openSystemStream, pipeStreamToMain, type CaptureHandle } from '../audio/capture';

export type SessionErrorKey =
  Extract<SessionResult, { ok: false }>['reason'] | Extract<MeetingLiveEvent, { type: 'error' }>['code'];

/** FR-TRN-020: thời gian làm nổi bật câu vừa được sửa (tham số). */
export const FLASH_MS = 5000;

export type ConnectionState = Extract<MeetingLiveEvent, { type: 'connection' }>;

export interface LivePartial {
  text: string;
  translation: string;
}

/**
 * C07/C08: trạng thái phiên họp ở renderer.
 * Renderer tự thu micro / loopback (Windows, macOS) theo yêu cầu của main và gửi khung PCM sang main;
 * main điều khiển phiên Soniox và đẩy câu / bản dịch / trạng thái qua `meeting:live`.
 */
/** `resumeOnOpen`: mở cuộc họp Gián đoạn rồi tiếp tục ghi ngay (người dùng chọn Tiếp tục ở hộp khôi phục, FR-MEET-016). */
export function useMeetingSession(initial: MeetingSummary, resumeOnOpen = false) {
  const id = initial.id;
  const [meeting, setMeeting] = useState(initial);
  const [micDeviceId, setMicDeviceId] = useState<string | null>(null);
  const [segments, setSegments] = useState<LiveSegment[]>([]);
  const [partials, setPartials] = useState<Partial<Record<AudioSourceKind, LivePartial>>>({});
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [error, setError] = useState<SessionErrorKey | null>(null);
  const [issues, setIssues] = useState<PermissionIssue[]>([]);
  const [clock, setClock] = useState<MeetingClock & { at: number }>({ elapsedMs: 0, running: false, at: 0 });
  const [verifyError, setVerifyError] = useState<VerifyErrorCode | null>(null);
  /** C09: trạng thái kết nối / dịch bù (FR-TRN-012, 017) và cảnh báo im lặng (FR-AUD-005). */
  const [connection, setConnection] = useState<ConnectionState | null>(null);
  const [silent, setSilent] = useState(false);
  /** FR-AUD-006: số lần mất thiết bị (màn họp mở ô chọn nguồn khi có lần mới). */
  const [deviceLost, setDeviceLost] = useState(0);
  /** FR-TRN-020: câu vừa được Claude sửa, làm nổi bật 5 giây. */
  const [flash, setFlash] = useState<ReadonlySet<number>>(new Set());
  const handles = useRef<CaptureHandle[]>([]);

  const stopCapture = useCallback(async () => {
    const current = handles.current;
    handles.current = [];
    await Promise.all(current.map((h) => h.stop()));
  }, []);

  /** Mở các nguồn renderer phải tự thu; lỗi quyền / thiết bị thì báo main để chuyển Gián đoạn. */
  const startCapture = useCallback(
    async (capture: StartCaptureResult, deviceId: string | null) => {
      await stopCapture();
      if (!capture.ok) {
        setIssues(capture.issues);
        return;
      }
      setIssues([]);
      for (const kind of capture.rendererCaptures) {
        try {
          const stream = kind === 'mic' ? await openMicStream(deviceId) : await openSystemStream();
          handles.current.push(
            await pipeStreamToMain(kind, stream, () => window.api.send('audio:renderer-error', kind, 'device-lost')),
          );
        } catch (err) {
          const reason = err instanceof CaptureError ? err.reason : 'capture-failed';
          setIssues([{ source: kind, reason }]);
          window.api.send('audio:renderer-error', kind, reason);
          return;
        }
      }
    },
    [stopCapture],
  );

  /** Kết quả của open / resume / đổi nguồn: cập nhật trạng thái và mở lại thu âm nếu main yêu cầu. */
  const apply = useCallback(
    async (res: SessionResult) => {
      if (!res.ok) {
        setError(res.reason);
        return;
      }
      setMeeting(res.meeting);
      setMicDeviceId(res.micDeviceId);
      setClock({ ...res.clock, at: Date.now() });
      setError(null);
      if (res.capture) await startCapture(res.capture, res.micDeviceId);
    },
    [startCapture],
  );

  const upsert = useCallback((seg: LiveSegment) => {
    setSegments((list) => {
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i]?.id === seg.id) {
          const next = [...list];
          next[i] = seg;
          return next;
        }
      }
      // Câu dịch bù (C09) có mốc sớm hơn câu đang hiện: chèn đúng vị trí theo thời gian.
      let at = list.length;
      while (at > 0 && (list[at - 1]?.tStartMs ?? 0) > seg.tStartMs) at--;
      return [...list.slice(0, at), seg, ...list.slice(at)];
    });
  }, []);

  useEffect(() => {
    const off = window.api.on('meeting:live', (e) => {
      if (e.type === 'state') {
        if (e.meeting.id !== id) return;
        setMeeting(e.meeting);
        setClock({ ...e.clock, at: Date.now() });
        if (e.meeting.status !== 'active') void stopCapture();
        return;
      }
      if (e.meetingId !== id) return;
      switch (e.type) {
        case 'partial':
          setPartials((p) => ({ ...p, [e.channel]: { text: e.text, translation: e.translation } }));
          break;
        case 'segment':
          upsert(e.segment);
          if (e.fixedNow) {
            const segId = e.segment.id;
            setFlash((f) => new Set(f).add(segId));
            setTimeout(() => {
              setFlash((f) => {
                const next = new Set(f);
                next.delete(segId);
                return next;
              });
            }, FLASH_MS);
          }
          if (e.segment.translationState !== 'pending') {
            setDrafts((d) =>
              e.segment.id in d ? Object.fromEntries(Object.entries(d).filter(([k]) => Number(k) !== e.segment.id)) : d,
            );
          }
          break;
        case 'translation-draft':
          setDrafts((d) => ({ ...d, [e.segmentId]: e.text }));
          break;
        case 'error':
          setError(e.code);
          if (e.code === 'device-lost') setDeviceLost((n) => n + 1);
          break;
        case 'verify-error':
          setVerifyError(e.code);
          break;
        case 'connection':
          setConnection(e.online && !e.catchingUp ? null : e);
          break;
        case 'silence':
          setSilent(e.silent);
          break;
        case 'segment-removed':
          setSegments((list) => list.filter((s) => s.id !== e.segmentId));
          break;
      }
    });
    void (async () => {
      setSegments(await window.api.invoke('meeting:list-segments', id));
      const opened = await window.api.invoke('meeting:open', id);
      await apply(opened);
      if (resumeOnOpen && opened.ok && opened.meeting.status === 'interrupted') {
        await apply(await window.api.invoke('meeting:resume', id));
      }
    })();
    return () => {
      off();
      void stopCapture();
    };
  }, [id, apply, stopCapture, upsert, resumeOnOpen]);

  const pause = useCallback(async () => {
    await stopCapture();
    await apply(await window.api.invoke('meeting:pause', id));
  }, [apply, id, stopCapture]);
  const resume = useCallback(async () => apply(await window.api.invoke('meeting:resume', id)), [apply, id]);
  const swap = useCallback(async () => apply(await window.api.invoke('meeting:swap', id)), [apply, id]);
  /** FR-MEET-013, FR-AUD-006: đổi nguồn âm / micro. `deviceId` undefined = giữ micro hiện tại. */
  const changeSource = useCallback(
    async (audioMode: CaptureMode, deviceId?: string | null) => {
      await stopCapture();
      await apply(
        await window.api.invoke('meeting:change-source', id, {
          audioMode,
          micDeviceId: audioMode === 'system' ? null : deviceId === undefined ? micDeviceId : deviceId,
        }),
      );
    },
    [apply, id, micDeviceId, stopCapture],
  );
  const end = useCallback(async () => {
    await stopCapture();
    await window.api.invoke('meeting:end', id);
  }, [id, stopCapture]);

  return {
    meeting,
    segments,
    partials,
    drafts,
    error,
    issues,
    clock,
    verifyError,
    connection,
    silent,
    deviceLost,
    micDeviceId,
    flash,
    upsert,
    pause,
    resume,
    swap,
    changeSource,
    end,
  };
}
