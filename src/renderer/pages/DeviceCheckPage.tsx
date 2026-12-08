import { useEffect, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, LoaderCircle, Mic, Square, TriangleAlert } from 'lucide-react';
import { kindsForMode, type AudioSourceKind, type CaptureMode } from '@shared/audio/types';
import type { ConnectionCheck } from '@shared/device-check';
import type { PermissionIssue } from '@shared/ipc-contract';
import { CAPTURE_MODES } from '@shared/meeting';
import { CaptureError, openMicStream, openSystemStream, pipeStreamToMain, type CaptureHandle } from '../audio/capture';
import { guidanceKey } from '../audio/guidance';
import { useMicDevices } from '../audio/useMicDevices';
import { LevelMeter } from '../components/LevelMeter';
import { Segmented } from '../components/Segmented';
import { t, type MessageKey } from '../i18n';

type Tone = 'ok' | 'warn' | 'bad' | 'muted';
const TONE_ICON = { ok: CircleCheck, warn: TriangleAlert, bad: CircleAlert, muted: LoaderCircle } as const;

function Status({ tone, text, testId }: { tone: Tone; text: string; testId: string }) {
  const Icon = TONE_ICON[tone];
  return (
    <span className={`status ${tone}`} data-testid={testId}>
      <Icon size={16} aria-hidden="true" className={tone === 'muted' ? 'spin' : undefined} />
      {text}
    </span>
  );
}

/** C15: Kiểm tra thiết bị (FR-SYS-006, 007). */
export function DeviceCheckPage({ platform, onOpenRecorder }: { platform: string; onOpenRecorder: () => void }) {
  const [conn, setConn] = useState<ConnectionCheck | null>(null);
  const [checking, setChecking] = useState(false);
  const [mode, setMode] = useState<CaptureMode>('mic');
  const [deviceId, setDeviceId] = useState('');
  const devices = useMicDevices();
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(20);
  const [levels, setLevels] = useState<Record<AudioSourceKind, number>>({ mic: 0, system: 0 });
  const [lines, setLines] = useState<{ kind: AudioSourceKind; text: string }[]>([]);
  const [partial, setPartial] = useState<Partial<Record<AudioSourceKind, string>>>({});
  const [message, setMessage] = useState<{ tone: 'ok' | 'bad' | 'warn'; key: MessageKey } | null>(null);
  const [issues, setIssues] = useState<PermissionIssue[]>([]);
  const handles = useRef<CaptureHandle[]>([]);

  const stopCapture = async () => {
    const hs = handles.current;
    handles.current = [];
    await Promise.all(hs.map((h) => h.stop()));
  };

  useEffect(() => {
    const offLevel = window.api.on('audio:level', (e) => setLevels((l) => ({ ...l, [e.kind]: e.level })));
    const offTest = window.api.on('device:test', (e) => {
      if (e.type === 'transcript') {
        if (e.final) {
          setLines((l) => [...l, { kind: e.kind, text: e.text }].slice(-12));
          setPartial((p) => ({ ...p, [e.kind]: '' }));
        } else setPartial((p) => ({ ...p, [e.kind]: e.text }));
        return;
      }
      setRunning(false);
      setPartial({});
      void stopCapture();
      setMessage({ tone: e.reason === 'error' ? 'bad' : 'ok', key: `device.stopped.${e.reason}` });
    });
    return () => {
      offLevel();
      offTest();
      void stopCapture();
      void window.api.invoke('device:stop-test');
    };
  }, []);

  const check = async () => {
    setChecking(true);
    setConn(await window.api.invoke('device:check-connections'));
    setChecking(false);
  };

  const start = async () => {
    setMessage(null);
    setIssues([]);
    setLines([]);
    const res = await window.api.invoke('device:start-test', { mode, micDeviceId: deviceId || null });
    if (!res.ok) {
      setMessage({
        tone: 'bad',
        key: res.reason === 'busy' ? 'device.busy' : res.reason === 'no-key' ? 'device.noKey' : 'device.sttFailed',
      });
      return;
    }
    if (!res.capture.ok) {
      setIssues(res.capture.issues);
      return;
    }
    setSeconds(res.seconds);
    setRunning(true);
    for (const kind of res.capture.rendererCaptures) {
      try {
        const stream = kind === 'mic' ? await openMicStream(deviceId || null) : await openSystemStream();
        handles.current.push(
          await pipeStreamToMain(kind, stream, () => window.api.send('audio:renderer-error', kind, 'device-lost')),
        );
      } catch (err) {
        setIssues([{ source: kind, reason: err instanceof CaptureError ? err.reason : 'capture-failed' }]);
        await window.api.invoke('device:stop-test');
        return;
      }
    }
  };

  const stop = async () => {
    await stopCapture();
    await window.api.invoke('device:stop-test');
  };

  const sonioxTone: Record<ConnectionCheck['soniox'], Tone> = {
    valid: 'ok',
    invalid: 'bad',
    unreachable: 'warn',
    missing: 'bad',
  };
  const claudeTone = (s: ConnectionCheck['claudeCode']): Tone => (s === 'ready' ? 'ok' : 'warn');

  return (
    <main className="page device-page">
      <h1 className="page-title">{t('device.heading')}</h1>
      <p className="page-lead">{t('device.lead')}</p>
      <div className="stack">
        <section className="panel" aria-labelledby="dev-conn">
          <div className="panel-head">
            <h2 id="dev-conn">{t('device.connections')}</h2>
            <span className="sp" />
            <button type="button" className="btn" disabled={checking} onClick={() => void check()}>
              {checking && <LoaderCircle size={15} className="spin" aria-hidden="true" />}
              {checking ? t('device.checking') : t('device.check')}
            </button>
          </div>
          <div className="device-rows">
            {(['internet', 'soniox', 'claude'] as const).map((k) => (
              <div className="device-row" key={k}>
                <span className="name">{t(`device.items.${k}`)}</span>
                {conn === null ? (
                  <span className="status muted">–</span>
                ) : k === 'internet' ? (
                  <Status
                    testId="dev-internet"
                    tone={conn.internet === 'ok' ? 'ok' : 'bad'}
                    text={t(`device.result.internet.${conn.internet}`)}
                  />
                ) : k === 'soniox' ? (
                  <Status
                    testId="dev-soniox"
                    tone={sonioxTone[conn.soniox]}
                    text={t(`device.result.soniox.${conn.soniox}`)}
                  />
                ) : (
                  <Status
                    testId="dev-claude"
                    tone={claudeTone(conn.claudeCode)}
                    text={t(`device.result.claude.${conn.claudeCode}`)}
                  />
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="panel" aria-labelledby="dev-test">
          <div className="panel-head">
            <h2 id="dev-test">{t('device.test')}</h2>
          </div>
          <div className="panel-body">
            <p className="hint tight">{t('device.testHint', { s: seconds })}</p>
            <div className="device-controls">
              <Segmented
                name="device-mode"
                legend={t('newMeeting.audio.title')}
                options={CAPTURE_MODES}
                value={mode}
                onChange={setMode}
                label={(m) => t(`newMeeting.audio.mode.${m}`)}
              />
              {mode !== 'system' && (
                <div className="field">
                  <label className="label" htmlFor="dev-device">
                    {t('newMeeting.audio.device')}
                  </label>
                  <select
                    id="dev-device"
                    className="input"
                    value={deviceId}
                    disabled={running}
                    onChange={(e) => setDeviceId(e.target.value)}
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
              {running ? (
                <button type="button" className="btn" onClick={() => void stop()}>
                  <Square size={15} aria-hidden="true" />
                  {t('device.stop')}
                </button>
              ) : (
                <button type="button" className="btn primary" onClick={() => void start()}>
                  <Mic size={15} aria-hidden="true" />
                  {t('device.start')}
                </button>
              )}
            </div>
            {running && (
              <div className="device-levels">
                {kindsForMode(mode).map((k) => (
                  <LevelMeter key={k} label={t(`meeting.channel.${k}`)} level={levels[k]} testId={`dev-level-${k}`} />
                ))}
              </div>
            )}
            {message && (
              <div className={`notice ${message.tone}`} role="status" data-testid="dev-message">
                <CircleAlert size={16} aria-hidden="true" />
                <p>{t(message.key, { s: seconds })}</p>
              </div>
            )}
            {issues.map((i) => (
              <div key={i.source} className="notice bad" role="alert">
                <CircleAlert size={16} aria-hidden="true" />
                <p>{t(guidanceKey(i.reason, platform))}</p>
              </div>
            ))}
            <h3 className="device-sub">{t('device.transcript')}</h3>
            <ol className="device-transcript" data-testid="dev-transcript" aria-live="polite">
              {lines.length === 0 && !Object.values(partial).some(Boolean) && (
                <li className="muted">{running ? t('device.running') : t('device.transcriptEmpty')}</li>
              )}
              {lines.map((l, i) => (
                <li key={i}>
                  <span className="code">{t(`meeting.channel.${l.kind}`)}</span> {l.text}
                </li>
              ))}
              {(Object.entries(partial) as [AudioSourceKind, string][])
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <li key={`p-${k}`} className="draft">
                    <span className="code">{t(`meeting.channel.${k}`)}</span> {v}
                  </li>
                ))}
            </ol>
            <p>
              <button type="button" className="link-btn" onClick={onOpenRecorder}>
                {t('device.recorder')}
              </button>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
