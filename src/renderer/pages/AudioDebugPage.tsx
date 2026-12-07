import { useCallback, useEffect, useRef, useState } from 'react';
import { kindsForMode, type AudioSourceKind, type CaptureMode } from '@shared/audio/types';
import type { PermissionIssue, RecordingFile } from '@shared/ipc-contract';
import { CaptureError, openMicStream, openSystemStream, pipeStreamToMain, type CaptureHandle } from '../audio/capture';
import { guidanceKey } from '../audio/guidance';
import { LevelMeter } from '../components/LevelMeter';
import { t } from '../i18n';

const MODES: CaptureMode[] = ['mic', 'system', 'both'];
const MONITOR_LOW_PERCENT = 50;
const RECORD_SECONDS = 10;

type Status = 'idle' | 'starting' | 'running';

/**
 * Màn hình debug tạm của C01: chọn nguồn và thiết bị, xem mức âm, ghi thử 10 giây ra WAV.
 * FR-AUD-001 (liệt kê micro), 002/003 (hệ thống / cả hai), 004 (mức âm), 007 (hướng dẫn quyền).
 */
export function AudioDebugPage({ platform }: { platform: string }) {
  const [mode, setMode] = useState<CaptureMode>('mic');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string>('');
  const [status, setStatus] = useState<Status>('idle');
  const [levels, setLevels] = useState<Record<AudioSourceKind, number>>({ mic: 0, system: 0 });
  const [issues, setIssues] = useState<PermissionIssue[]>([]);
  const [lost, setLost] = useState<AudioSourceKind[]>([]);
  const [recording, setRecording] = useState(false);
  const [files, setFiles] = useState<RecordingFile[]>([]);
  const [monitorPercent, setMonitorPercent] = useState<number | null>(null);
  const handles = useRef<CaptureHandle[]>([]);

  const refreshDevices = useCallback(() => {
    navigator.mediaDevices.enumerateDevices().then(
      (all) => setDevices(all.filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default')),
      () => setDevices([]),
    );
  }, []);

  useEffect(() => {
    refreshDevices();
    navigator.mediaDevices.addEventListener('devicechange', refreshDevices);
    const offLevel = window.api.on('audio:level', ({ kind, level }) =>
      setLevels((prev) => ({ ...prev, [kind]: level })),
    );
    const offLost = window.api.on('audio:device-lost', ({ kind }) =>
      setLost((prev) => (prev.includes(kind) ? prev : [...prev, kind])),
    );
    const captures = handles;
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', refreshDevices);
      offLevel();
      offLost();
      for (const h of captures.current) void h.stop();
      captures.current = [];
      void window.api.invoke('audio:stop');
    };
  }, [refreshDevices]);

  const stop = useCallback(async () => {
    const current = handles.current;
    handles.current = [];
    await Promise.all(current.map((h) => h.stop()));
    await window.api.invoke('audio:stop');
    setStatus('idle');
    setLevels({ mic: 0, system: 0 });
  }, []);

  const start = useCallback(async () => {
    setIssues([]);
    setLost([]);
    setStatus('starting');
    const res = await window.api.invoke('audio:start', { mode });
    if (!res.ok) {
      setIssues(res.issues);
      setStatus('idle');
      return;
    }
    try {
      for (const kind of res.rendererCaptures) {
        const stream = kind === 'mic' ? await openMicStream(deviceId || null) : await openSystemStream();
        const handle = await pipeStreamToMain(kind, stream, () => {
          window.api.send('audio:renderer-error', kind, 'device-lost');
        });
        handles.current.push(handle);
      }
    } catch (err) {
      const kind = res.rendererCaptures[handles.current.length] ?? 'mic';
      const reason = err instanceof CaptureError ? err.reason : 'capture-failed';
      await stop();
      setIssues([{ source: kind, reason }]);
      return;
    }
    setStatus('running');
    refreshDevices(); // có quyền rồi thì nhãn thiết bị mới hiện đủ
    if (platform === 'linux' && kindsForMode(mode).includes('system')) {
      setMonitorPercent((await window.api.invoke('audio:get-monitor-volume')).percent);
    } else {
      setMonitorPercent(null);
    }
  }, [mode, deviceId, platform, refreshDevices, stop]);

  const record = useCallback(async () => {
    setRecording(true);
    try {
      const result = await window.api.invoke('audio:record', { seconds: RECORD_SECONDS });
      setFiles((prev) => [...result, ...prev]);
    } finally {
      setRecording(false);
    }
  }, []);

  const fixMonitor = useCallback(async () => {
    setMonitorPercent((await window.api.invoke('audio:set-monitor-volume-full')).percent);
  }, []);

  const kinds = kindsForMode(mode);
  const busy = status !== 'idle';

  return (
    <main className="page">
      <h1>{t('audio.heading')}</h1>
      <p className="muted">{t('audio.note')}</p>

      <fieldset disabled={busy}>
        <legend>{t('audio.modeLabel')}</legend>
        {MODES.map((m) => (
          <label key={m} className="radio">
            <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} />
            {t(`audio.mode.${m}`)}
          </label>
        ))}
      </fieldset>

      {kinds.includes('mic') && (
        <label className="field">
          {t('audio.deviceLabel')}
          <select value={deviceId} disabled={busy} onChange={(e) => setDeviceId(e.target.value)}>
            <option value="">{t('audio.defaultDevice')}</option>
            {devices.map((d, i) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `${t('audio.mode.mic')} ${i + 1}`}
              </option>
            ))}
          </select>
          {devices.length === 0 && <span className="muted">{t('audio.noDevice')}</span>}
        </label>
      )}

      <div className="actions">
        {status === 'idle' ? (
          <button onClick={() => void start()}>{t('audio.start')}</button>
        ) : (
          <button onClick={() => void stop()} disabled={status === 'starting'}>
            {status === 'starting' ? t('audio.starting') : t('audio.stop')}
          </button>
        )}
        <button onClick={() => void record()} disabled={status !== 'running' || recording}>
          {recording ? t('audio.recording') : t('audio.record')}
        </button>
        <button onClick={() => void window.api.invoke('audio:open-recordings-folder')}>{t('audio.openFolder')}</button>
      </div>

      {issues.length > 0 && (
        <div role="alert" className="alert" data-testid="permission-issues">
          <strong>{t('audio.cannotStart')}</strong>
          <ul>
            {issues.map((i) => (
              <li key={`${i.source}-${i.reason}`}>{t(guidanceKey(i.reason, platform))}</li>
            ))}
          </ul>
        </div>
      )}

      {lost.map((k) => (
        <p key={k} role="alert" className="alert">
          {t(`audio.deviceLost.${k}`)}
        </p>
      ))}

      {monitorPercent !== null && monitorPercent < MONITOR_LOW_PERCENT && (
        <p role="alert" className="alert">
          {t('audio.monitorLow', { percent: monitorPercent })}{' '}
          <button onClick={() => void fixMonitor()}>{t('audio.monitorFix')}</button>
        </p>
      )}

      {kinds.includes('mic') && <LevelMeter label={t('audio.levelMic')} level={levels.mic} testId="level-mic" />}
      {kinds.includes('system') && (
        <LevelMeter label={t('audio.levelSystem')} level={levels.system} testId="level-system" />
      )}

      {files.length > 0 && (
        <section>
          <h2>{t('audio.recordedFiles')}</h2>
          <ul data-testid="recorded-files">
            {files.map((f) => (
              <li key={f.path}>
                {t(`audio.mode.${f.kind}`)}: {f.path} ({f.seconds.toFixed(1)} {t('audio.seconds')})
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
