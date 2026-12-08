import { useEffect, useMemo, useState } from 'react';
import {
  AArrowDown,
  AArrowUp,
  ArrowLeftRight,
  ArrowRight,
  CircleAlert,
  CloudOff,
  Columns2,
  LoaderCircle,
  Mic,
  Pause,
  PictureInPicture2,
  Play,
  Rows2,
  Square,
  TriangleAlert,
  VolumeX,
} from 'lucide-react';
import type { AudioSourceKind, CaptureMode } from '@shared/audio/types';
import { CAPTURE_MODES, type MeetingSummary } from '@shared/meeting';
import {
  DEFAULT_DISPLAY_PREFS,
  FONT_SCALES,
  type DisplayPrefs,
  type LiveNote,
  type LiveSegment,
} from '@shared/meeting-live';
import { guidanceKey } from '../audio/guidance';
import { useMicDevices } from '../audio/useMicDevices';
import { Segmented } from '../components/Segmented';
import { t } from '../i18n';
import { clock, TwoPane, type Row } from '../meeting/TwoPane';
import { NoteBar } from '../meeting/NoteBar';
import { SpeakerDialog } from '../meeting/SpeakerDialog';
import { useMeetingSession, type LivePartial } from '../meeting/useMeetingSession';
import { useSpeakers } from '../meeting/useSpeakers';

const PLATE_TONE: Record<MeetingSummary['status'], 'ok' | 'warn' | 'bad' | 'muted'> = {
  active: 'ok',
  paused: 'warn',
  interrupted: 'bad',
  ended: 'muted',
};

/**
 * Màn họp: hai khung lời gốc / bản dịch (C08) và điều khiển cuộc họp (C07).
 * FR-DSP-001..010, 013..015; FR-SPK-002, 003; FR-MEET-008..014.
 */
export function MeetingPage({
  meeting: initial,
  onEnded,
  resumeOnOpen = false,
}: {
  meeting: MeetingSummary;
  onEnded: () => void;
  resumeOnOpen?: boolean;
}) {
  const session = useMeetingSession(initial, resumeOnOpen);
  const { meeting, segments, partials, drafts, error, issues } = session;
  const id = initial.id;
  const [busy, setBusy] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [sourceMode, setSourceMode] = useState<CaptureMode>(initial.audioMode);
  const [sourceDevice, setSourceDevice] = useState<string>('');
  const devices = useMicDevices();
  const { connection, silent } = session;

  // FR-AUD-006: mất thiết bị → mở sẵn ô chọn nguồn âm / micro khác (tới khi người dùng chọn hoặc hủy).
  const [lostHandled, setLostHandled] = useState(0);
  // C11: cửa sổ nhỏ luôn nổi đang bật hay không (main báo qua `mini:state`).
  const [miniOpen, setMiniOpen] = useState(false);
  useEffect(() => {
    void window.api.invoke('mini:is-open').then(setMiniOpen);
    return window.api.on('mini:state', (e) => setMiniOpen(e.open));
  }, []);
  const pickerOpen = sourceOpen || session.deviceLost > lostHandled;
  const closePicker = () => {
    setSourceOpen(false);
    setLostHandled(session.deviceLost);
  };
  const [platform, setPlatform] = useState('');
  const [prefs, setPrefs] = useState<DisplayPrefs>(DEFAULT_DISPLAY_PREFS);
  const [notes, setNotes] = useState<LiveNote[]>([]);
  const [editing, setEditing] = useState<LiveSegment | null>(null);

  useEffect(() => {
    void (async () => {
      setPlatform((await window.api.invoke('app:get-info')).platform);
      setPrefs(await window.api.invoke('display:get-prefs'));
      setNotes(await window.api.invoke('note:list', id));
    })();
  }, [id]);

  const { speakers, setSpeakers, speakerName, speakerColor } = useSpeakers(id, segments);

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = segments.map((seg) => ({
      kind: 'seg',
      seg,
      draft: drafts[seg.id],
      flash: session.flash.has(seg.id),
    }));
    for (const [channel, p] of Object.entries(partials) as [AudioSourceKind, LivePartial][]) {
      if (p.text) out.push({ kind: 'partial', channel, text: p.text, translation: p.translation });
    }
    return out;
  }, [segments, drafts, partials, session.flash]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  const savePrefs = (next: DisplayPrefs) => {
    setPrefs(next);
    void window.api.invoke('display:set-prefs', next);
  };
  const scaleIdx = FONT_SCALES.indexOf(prefs.fontScale);
  const setScale = (delta: number) => {
    const next = FONT_SCALES[Math.min(FONT_SCALES.length - 1, Math.max(0, scaleIdx + delta))];
    if (next) savePrefs({ ...prefs, fontScale: next });
  };

  const toggleImportant = async (seg: LiveSegment) => {
    const updated = await window.api.invoke('segment:set-important', seg.id, !seg.important);
    if (updated) session.upsert(updated);
  };

  const status = meeting.status;

  return (
    <main className={`page meeting-page fs-${prefs.fontScale}`}>
      <section className="panel meeting-board" aria-labelledby="meeting-title">
        <div className="panel-head board-head">
          <span className={`plate ${PLATE_TONE[status]}`} key={status} data-testid="meeting-state">
            {t(`meeting.state.${status}`)}
          </span>
          <MeetingClockView clock={session.clock} />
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
          <button
            type="button"
            className="icon-btn mini-toggle"
            aria-pressed={miniOpen}
            title={t('mini.openHint')}
            disabled={status !== 'active' && status !== 'paused'}
            onClick={() => void window.api.invoke(miniOpen ? 'mini:close' : 'mini:open')}
          >
            <PictureInPicture2 size={17} aria-hidden="true" />
            {t('mini.open')}
          </button>
          <div
            className="view-tools"
            role="group"
            aria-label={t('meeting.display.fontScale', { size: t(`meeting.display.sizes.${prefs.fontScale}`) })}
          >
            <button
              type="button"
              className="icon-btn"
              aria-label={t('meeting.display.smaller')}
              title={t('meeting.display.smaller')}
              disabled={scaleIdx === 0}
              onClick={() => setScale(-1)}
            >
              <AArrowDown size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label={t('meeting.display.larger')}
              title={t('meeting.display.larger')}
              disabled={scaleIdx === FONT_SCALES.length - 1}
              onClick={() => setScale(1)}
            >
              <AArrowUp size={17} aria-hidden="true" />
            </button>
            <span className="tool-sep" aria-hidden="true" />
            <button
              type="button"
              className="icon-btn"
              aria-pressed={prefs.layout === 'lr'}
              aria-label={t('meeting.display.lr')}
              title={t('meeting.display.lr')}
              onClick={() => savePrefs({ ...prefs, layout: 'lr' })}
            >
              <Columns2 size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-pressed={prefs.layout === 'tb'}
              aria-label={t('meeting.display.tb')}
              title={t('meeting.display.tb')}
              onClick={() => savePrefs({ ...prefs, layout: 'tb' })}
            >
              <Rows2 size={17} aria-hidden="true" />
            </button>
          </div>
        </div>

        {(status !== 'active' || error || issues.length > 0 || session.verifyError || connection || silent) && (
          <div className="meeting-notices">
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
            {connection && !connection.online && (
              <div className={`notice ${connection.full ? 'bad' : 'warn'}`} role="status" data-testid="connection">
                <CloudOff size={16} aria-hidden="true" />
                <p>
                  {connection.full
                    ? t('meeting.connection.full', { from: clock(connection.gapFromMs ?? 0) })
                    : status === 'active'
                      ? t('meeting.connection.offline', {
                          held: clock(connection.heldMs),
                          limit: Math.round(connection.limitMs / 60_000),
                        })
                      : t('meeting.connection.offlineHeld', { held: clock(connection.heldMs) })}
                </p>
              </div>
            )}
            {connection?.online && connection.catchingUp && (
              <div className="notice info" role="status" data-testid="catching-up">
                <LoaderCircle size={16} className="spin" aria-hidden="true" />
                <p>{t('meeting.connection.catchingUp')}</p>
              </div>
            )}
            {silent && status === 'active' && (
              <div className="notice warn" role="status" data-testid="silence">
                <VolumeX size={16} aria-hidden="true" />
                <p>{t('meeting.silence')}</p>
              </div>
            )}
            {session.verifyError && (
              <div className="notice warn" role="status" data-testid="verify-error">
                <TriangleAlert size={16} aria-hidden="true" />
                <p>{t('meeting.verifyError', { reason: t(`meeting.verifyReasons.${session.verifyError}`) })}</p>
              </div>
            )}
            {issues.map((i) => (
              <div key={i.source} className="notice bad" role="alert">
                <Mic size={16} aria-hidden="true" />
                <p>{t(guidanceKey(i.reason, platform))}</p>
              </div>
            ))}
          </div>
        )}

        <TwoPane
          rows={rows}
          layout={prefs.layout}
          sourceLang={meeting.sourceLang}
          targetLang={meeting.targetLang}
          listening={status === 'active'}
          speakerName={speakerName}
          speakerColor={speakerColor}
          onToggleImportant={(s) => void toggleImportant(s)}
          onEditSpeaker={setEditing}
        />

        <NoteBar meetingId={id} notes={notes} onAdded={(n) => setNotes((list) => [...list, n])} />

        {pickerOpen && (
          <div className="board-foot source-pick">
            <Segmented
              name="meeting-source"
              legend={t('newMeeting.audio.title')}
              options={CAPTURE_MODES}
              value={sourceMode}
              onChange={setSourceMode}
              label={(m) => t(`newMeeting.audio.mode.${m}`)}
            />
            {sourceMode !== 'system' && (
              <div className="field source-device">
                <label htmlFor="meeting-device">{t('newMeeting.audio.device')}</label>
                <select
                  id="meeting-device"
                  className="input"
                  value={sourceDevice}
                  onChange={(e) => setSourceDevice(e.target.value)}
                >
                  <option value="">{t('newMeeting.audio.defaultDevice')}</option>
                  {devices.map((d, i) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || t('newMeeting.audio.unnamedDevice', { n: i + 1 })}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <span className="sp" />
            <button type="button" className="btn" onClick={closePicker}>
              {t('meeting.cancel')}
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await session.changeSource(sourceMode, sourceDevice || null);
                  closePicker();
                })
              }
            >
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
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await session.end();
                  onEnded();
                })
              }
            >
              <Square size={15} aria-hidden="true" />
              {busy ? t('meeting.ending') : t('meeting.endConfirmYes')}
            </button>
          </div>
        ) : (
          <div className="board-foot">
            {status === 'active' ? (
              <button type="button" className="btn" disabled={busy} onClick={() => void run(session.pause)}>
                <Pause size={15} aria-hidden="true" />
                {t('meeting.pause')}
              </button>
            ) : (
              <button type="button" className="btn" disabled={busy} onClick={() => void run(session.resume)}>
                <Play size={15} aria-hidden="true" />
                {t('meeting.resume')}
              </button>
            )}
            <button type="button" className="btn" disabled={busy} onClick={() => void run(session.swap)}>
              <ArrowLeftRight size={15} aria-hidden="true" />
              {t('meeting.swap')}
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy}
              aria-expanded={pickerOpen}
              onClick={() => {
                setSourceMode(meeting.audioMode);
                setSourceDevice(session.micDeviceId ?? '');
                if (pickerOpen) closePicker();
                else setSourceOpen(true);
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

      {editing && (
        <SpeakerDialog
          meetingId={id}
          seg={editing}
          speakers={speakers}
          speakerName={speakerName}
          onClose={() => setEditing(null)}
          onRenamed={setSpeakers}
          onReassigned={(s) => session.upsert(s)}
        />
      )}
    </main>
  );
}

/** Đồng hồ họp tabular, đếm tiếp ở renderer khi đang họp. */
function MeetingClockView({ clock: c }: { clock: { elapsedMs: number; running: boolean; at: number } }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!c.running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [c.running]);
  const ms = c.elapsedMs + (c.running ? Math.max(0, now - c.at) : 0);
  const text = clock(ms);
  return (
    <span className="meeting-clock" aria-label={t('meeting.clock', { time: text })} data-testid="meeting-clock">
      {text}
    </span>
  );
}
