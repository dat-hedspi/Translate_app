import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  CircleAlert,
  CircleSlash,
  Clock,
  Mic,
  Pause,
  Play,
  Square,
  TriangleAlert,
} from 'lucide-react';
import type { AudioSourceKind, CaptureMode } from '@shared/audio/types';
import type { PermissionIssue, StartCaptureResult } from '@shared/ipc-contract';
import { CAPTURE_MODES, type MeetingSummary } from '@shared/meeting';
import type { LiveSegment, MeetingLiveEvent, SessionResult } from '@shared/meeting-live';
import { CaptureError, openMicStream, openSystemStream, pipeStreamToMain, type CaptureHandle } from '../audio/capture';
import { guidanceKey } from '../audio/guidance';
import { Segmented } from '../components/Segmented';
import { t, type MessageKey } from '../i18n';

type ErrorKey = Extract<SessionResult, { ok: false }>['reason'] | Extract<MeetingLiveEvent, { type: 'error' }>['code'];

interface LivePartial {
  text: string;
  translation: string;
}

const PLATE_TONE: Record<MeetingSummary['status'], 'ok' | 'warn' | 'bad' | 'muted'> = {
  active: 'ok',
  paused: 'warn',
  interrupted: 'bad',
  ended: 'muted',
};

function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  const hh = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return hh > 0 ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`;
}

function speakerName(label: string | null): string {
  const n = label?.split(':')[1];
  return n ? t('meeting.speaker', { n }) : t('meeting.unknownSpeaker');
}

const jaLang = (lang: string | null) => (lang?.startsWith('ja') ? 'ja' : undefined);

/**
 * C07: màn họp có điều khiển (FR-MEET-008..014) và danh sách câu realtime (FR-TRN-002..006, 009, 013;
 * FR-SPK-001, 004, 005). C08 thay danh sách bằng màn hai khung.
 * Renderer tự thu micro / loopback (Windows, macOS) và gửi khung PCM sang main; main điều khiển phiên Soniox.
 */
export function MeetingPage({ meeting: initial, onEnded }: { meeting: MeetingSummary; onEnded: () => void }) {
  const [meeting, setMeeting] = useState(initial);
  const [micDeviceId, setMicDeviceId] = useState<string | null>(null);
  const [segments, setSegments] = useState<LiveSegment[]>([]);
  const [partials, setPartials] = useState<Partial<Record<AudioSourceKind, LivePartial>>>({});
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [error, setError] = useState<ErrorKey | null>(null);
  const [issues, setIssues] = useState<PermissionIssue[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [sourceMode, setSourceMode] = useState<CaptureMode>(initial.audioMode);
  const [platform, setPlatform] = useState('');
  const handles = useRef<CaptureHandle[]>([]);
  const bottom = useRef<HTMLDivElement>(null);
  const id = initial.id;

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
      setError(null);
      if (res.capture) await startCapture(res.capture, res.micDeviceId);
    },
    [startCapture],
  );

  useEffect(() => {
    const off = window.api.on('meeting:live', (e) => {
      if (e.type === 'state') {
        if (e.meeting.id !== id) return;
        setMeeting(e.meeting);
        if (e.meeting.status !== 'active') void stopCapture();
        return;
      }
      if (e.meetingId !== id) return;
      switch (e.type) {
        case 'partial':
          setPartials((p) => ({ ...p, [e.channel]: { text: e.text, translation: e.translation } }));
          break;
        case 'segment':
          setSegments((list) => {
            const i = list.findIndex((s) => s.id === e.segment.id);
            if (i < 0) return [...list, e.segment];
            const next = [...list];
            next[i] = e.segment;
            return next;
          });
          if (e.segment.translationState !== 'pending') {
            setDrafts((d) => {
              if (!(e.segment.id in d)) return d;
              return Object.fromEntries(Object.entries(d).filter(([k]) => Number(k) !== e.segment.id));
            });
          }
          break;
        case 'translation-draft':
          setDrafts((d) => ({ ...d, [e.segmentId]: e.text }));
          break;
        case 'error':
          setError(e.code);
          break;
      }
    });
    void (async () => {
      setPlatform((await window.api.invoke('app:get-info')).platform);
      setSegments(await window.api.invoke('meeting:list-segments', id));
      await apply(await window.api.invoke('meeting:open', id));
    })();
    return () => {
      off();
      void stopCapture();
    };
  }, [id, apply, stopCapture]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [segments.length, partials]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  const pause = () =>
    run(async () => {
      await stopCapture();
      await apply(await window.api.invoke('meeting:pause', id));
    });
  const resume = () => run(async () => apply(await window.api.invoke('meeting:resume', id)));
  const swap = () => run(async () => apply(await window.api.invoke('meeting:swap', id)));
  const changeSource = () =>
    run(async () => {
      await stopCapture();
      await apply(
        await window.api.invoke('meeting:change-source', id, {
          audioMode: sourceMode,
          micDeviceId: sourceMode === 'system' ? null : micDeviceId,
        }),
      );
      setSourceOpen(false);
    });
  const end = () =>
    run(async () => {
      await stopCapture();
      await window.api.invoke('meeting:end', id);
      onEnded();
    });

  const status = meeting.status;
  const started = meeting.startedAt
    ? new Intl.DateTimeFormat('vi-VN', { timeStyle: 'short' }).format(new Date(meeting.startedAt))
    : null;
  const livePartials = (Object.entries(partials) as [AudioSourceKind, LivePartial][]).filter(([, p]) => p.text);

  return (
    <main className="page meeting-page">
      <section className="panel" aria-labelledby="meeting-title">
        <div className="panel-head board-head">
          <span className={`plate ${PLATE_TONE[status]}`} key={status} data-testid="meeting-state">
            {t(`meeting.state.${status}`)}
          </span>
          <h1 id="meeting-title" className="board-title">
            {meeting.name}
          </h1>
          <span
            className="langs"
            data-testid="meeting-direction"
            aria-label={`${t(`lang.${meeting.sourceLang}.name`)} → ${t(`lang.${meeting.targetLang}.name`)}`}
          >
            <span className="code">{t(`lang.${meeting.sourceLang}.code`)}</span>
            <ArrowRight size={14} aria-hidden="true" />
            <span className="code">{t(`lang.${meeting.targetLang}.code`)}</span>
          </span>
          <span className="sp" />
          {started && <span className="sub">{t('meeting.startedAt', { time: started })}</span>}
        </div>

        <div className="panel-body transcript" aria-live="polite" data-testid="transcript">
          {status !== 'active' && (
            <div className={`notice ${status === 'paused' ? 'warn' : 'bad'}`} role="status">
              {status === 'paused' ? (
                <Pause size={16} aria-hidden="true" />
              ) : (
                <CircleAlert size={16} aria-hidden="true" />
              )}
              <p>{t(status === 'paused' ? 'meeting.pausedHint' : 'meeting.interruptedHint')}</p>
            </div>
          )}
          {error && (
            <div className="notice bad" role="alert" data-testid="meeting-error">
              <CircleAlert size={16} aria-hidden="true" />
              <p>{t(`meeting.errors.${error}`)}</p>
            </div>
          )}
          {issues.map((i) => (
            <div key={i.source} className="notice bad" role="alert">
              <Mic size={16} aria-hidden="true" />
              <p>{t(guidanceKey(i.reason, platform))}</p>
            </div>
          ))}

          {segments.length === 0 && livePartials.length === 0 && <p className="hint tight">{t('meeting.empty')}</p>}
          <ol className="lines">
            {segments.map((s) => (
              <SegmentLine key={s.id} s={s} draft={drafts[s.id]} />
            ))}
          </ol>
          {livePartials.map(([kind, p]) => (
            <div key={kind} className="line partial" data-testid={`partial-${kind}`}>
              <span className="line-meta">{t(`meeting.channel.${kind}`)}</span>
              <p className="line-src">{p.text}</p>
              {p.translation && <p className="line-tr">{p.translation}</p>}
            </div>
          ))}
          {status === 'active' && (
            <p className="status muted listening">
              <Clock size={16} aria-hidden="true" />
              {t('meeting.listening')}
            </p>
          )}
          <div ref={bottom} />
        </div>

        {sourceOpen && (
          <div className="board-foot source-pick">
            <Segmented
              name="meeting-source"
              legend={t('newMeeting.audio.title')}
              options={CAPTURE_MODES}
              value={sourceMode}
              onChange={setSourceMode}
              label={(m) => t(`newMeeting.audio.mode.${m}`)}
            />
            <span className="sp" />
            <button type="button" className="btn" onClick={() => setSourceOpen(false)}>
              {t('meeting.cancel')}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => void changeSource()}>
              {t('meeting.applySource')}
            </button>
          </div>
        )}

        {confirmEnd ? (
          <div className="board-foot">
            <div className="notice warn confirm-end" role="alertdialog" aria-labelledby="end-confirm-text">
              <TriangleAlert size={16} aria-hidden="true" />
              <p id="end-confirm-text">{t('meeting.endConfirm')}</p>
            </div>
            <span className="sp" />
            <button type="button" className="btn" autoFocus onClick={() => setConfirmEnd(false)}>
              {t('meeting.endConfirmNo')}
            </button>
            <button type="button" className="btn primary" disabled={busy} onClick={() => void end()}>
              <Square size={15} aria-hidden="true" />
              {busy ? t('meeting.ending') : t('meeting.endConfirmYes')}
            </button>
          </div>
        ) : (
          <div className="board-foot">
            {status === 'active' ? (
              <button type="button" className="btn" disabled={busy} onClick={() => void pause()}>
                <Pause size={15} aria-hidden="true" />
                {t('meeting.pause')}
              </button>
            ) : (
              <button type="button" className="btn" disabled={busy} onClick={() => void resume()}>
                <Play size={15} aria-hidden="true" />
                {t('meeting.resume')}
              </button>
            )}
            <button type="button" className="btn" disabled={busy} onClick={() => void swap()}>
              <ArrowLeftRight size={15} aria-hidden="true" />
              {t('meeting.swap')}
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy}
              aria-expanded={sourceOpen}
              onClick={() => {
                setSourceMode(meeting.audioMode);
                setSourceOpen((o) => !o);
              }}
            >
              <Mic size={15} aria-hidden="true" />
              {t('meeting.changeSource')}
            </button>
            <span className="sp" />
            <button type="button" className="btn primary large" disabled={busy} onClick={() => setConfirmEnd(true)}>
              <Square size={15} aria-hidden="true" />
              {t('meeting.end')}
            </button>
          </div>
        )}
      </section>
    </main>
  );
}

function SegmentLine({ s, draft }: { s: LiveSegment; draft: string | undefined }) {
  return (
    <li className="line" data-testid="segment" data-state={s.translationState}>
      <span className="line-meta">
        <span className="line-time">{clock(s.tStartMs)}</span>
        <span>{speakerName(s.speakerLabel)}</span>
        <span>{t(`meeting.channel.${s.sourceChannel}`)}</span>
        {s.lowConfidence && (
          <span className="status warn">
            <TriangleAlert size={14} aria-hidden="true" />
            {t('meeting.lowConfidence')}
          </span>
        )}
      </span>
      <p className="line-src" lang={jaLang(s.lang)}>
        {s.text}
      </p>
      <TranslationLine s={s} draft={draft} />
    </li>
  );
}

function TranslationLine({ s, draft }: { s: LiveSegment; draft: string | undefined }) {
  if (s.translationState === 'done' && s.translation) return <p className="line-tr">{s.translation}</p>;
  if (s.translationState === 'pending' && draft) return <p className="line-tr draft">{draft}</p>;
  const state = s.translationState === 'done' ? 'failed' : s.translationState;
  const key: MessageKey = `meeting.translation.${state}`;
  const Icon = state === 'skipped' ? CircleSlash : state === 'failed' ? CircleAlert : Clock;
  return (
    <p className={`status ${state === 'failed' ? 'warn' : 'muted'} line-note`}>
      <Icon size={14} aria-hidden="true" />
      {t(key)}
    </p>
  );
}
