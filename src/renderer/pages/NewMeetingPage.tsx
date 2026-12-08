import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeftRight, CircleAlert, LoaderCircle, Megaphone, Play, TriangleAlert } from 'lucide-react';
import type { CaptureMode } from '@shared/audio/types';
import {
  CAPTURE_MODES,
  MEETING_LANGUAGES,
  type CreateMeetingError,
  type GlossaryConflict,
  type MeetingLanguage,
  type MeetingSetupInfo,
  type MeetingSummary,
} from '@shared/meeting';
import { t } from '../i18n';

interface Props {
  onCancel: () => void;
  onStarted: (meeting: MeetingSummary) => void;
}

export function defaultMeetingName(now: Date): string {
  const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(now);
  return t('newMeeting.defaultName', { date });
}

/** Nhóm chọn một trong nhiều, mỗi lựa chọn là một biển mã (radio thật, bàn phím dùng được). */
function Segmented<T extends string>(props: {
  name: string;
  legend: string;
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  code?: (v: T) => string;
  label: (v: T) => string;
}) {
  return (
    <fieldset className="seg">
      <legend className="label">{props.legend}</legend>
      <div className="seg-row">
        {props.options.map((o) => (
          <label key={o} className="seg-opt">
            <input
              type="radio"
              name={props.name}
              value={o}
              checked={props.value === o}
              onChange={() => props.onChange(o)}
            />
            {props.code && <span className="code">{props.code(o)}</span>}
            <span>{props.label(o)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const langCode = (l: MeetingLanguage) => t(`lang.${l}.code`);
const langName = (l: MeetingLanguage) => t(`lang.${l}.name`);

/** C06: FR-MEET-001..007, FR-MEET-017, FR-GLO-006/007, FR-AUD-001. */
export function NewMeetingPage({ onCancel, onStarted }: Props) {
  const [setup, setSetup] = useState<MeetingSetupInfo | null>(null);
  const [name, setName] = useState(() => defaultMeetingName(new Date()));
  const [customer, setCustomer] = useState('');
  const [participants, setParticipants] = useState('');
  const [topic, setTopic] = useState('');
  const [sourceLang, setSourceLang] = useState<MeetingLanguage>('ja-JP');
  const [targetLang, setTargetLang] = useState<MeetingLanguage>('vi-VN');
  const [audioMode, setAudioMode] = useState<CaptureMode>('mic');
  const [micDeviceId, setMicDeviceId] = useState('');
  const [glossaryIds, setGlossaryIds] = useState<number[]>([]);
  const [conflicts, setConflicts] = useState<GlossaryConflict[]>([]);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [error, setError] = useState<CreateMeetingError | 'failed' | null>(null);
  const [starting, setStarting] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    window.api.invoke('meeting:get-setup').then(
      (info) => {
        setSetup(info);
        setSourceLang(info.defaults.sourceLang);
        setTargetLang(info.defaults.targetLang);
        setAudioMode(info.defaults.audioMode);
        setMicDeviceId(info.defaults.micDeviceId ?? '');
        setGlossaryIds(info.defaults.glossaryIds);
      },
      () => setError('failed'),
    );
  }, []);

  // FR-AUD-001: liệt kê micro đang kết nối, cập nhật khi cắm / rút.
  const refreshDevices = useCallback(() => {
    navigator.mediaDevices.enumerateDevices().then(
      (all) => setDevices(all.filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default')),
      () => setDevices([]),
    );
  }, []);
  useEffect(() => {
    refreshDevices();
    navigator.mediaDevices.addEventListener('devicechange', refreshDevices);
    return () => navigator.mediaDevices.removeEventListener('devicechange', refreshDevices);
  }, [refreshDevices]);

  // FR-GLO-007: kiểm tra trùng thuật ngữ mỗi khi đổi lựa chọn.
  useEffect(() => {
    if (glossaryIds.length < 2) return;
    let live = true;
    window.api.invoke('meeting:check-glossaries', glossaryIds).then(
      (c) => live && setConflicts(c),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [glossaryIds]);

  const sameLang = sourceLang === targetLang;
  const emptyName = name.trim() === '';
  const unfinished = setup?.unfinished ?? null;
  const canSubmit = setup !== null && !sameLang && !emptyName && !unfinished && !starting;
  const shownConflicts = glossaryIds.length < 2 ? [] : conflicts;

  function toggleGlossary(id: number) {
    setGlossaryIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  function swap() {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    dialog.current?.showModal();
  }

  async function confirmStart() {
    dialog.current?.close();
    setStarting(true);
    try {
      const r = await window.api.invoke('meeting:create', {
        name,
        customer,
        participants,
        topic,
        sourceLang,
        targetLang,
        audioMode,
        micDeviceId: audioMode === 'system' || micDeviceId === '' ? null : micDeviceId,
        glossaryIds,
      });
      if (r.ok) onStarted(r.meeting);
      else setError(r.reason);
    } catch {
      setError('failed');
    } finally {
      setStarting(false);
    }
  }

  const footMessage = unfinished
    ? t('home.unfinished', { name: unfinished.name })
    : sameLang
      ? t('newMeeting.langs.same')
      : error
        ? t(`newMeeting.error.${error}`)
        : null;

  return (
    <main className="page">
      <form className="panel" aria-labelledby="new-title" onSubmit={submit} noValidate>
        <div className="panel-head board-head">
          <h1 id="new-title" className="board-title">
            {t('newMeeting.heading')}
          </h1>
          <span className="sub">{t('newMeeting.sub')}</span>
        </div>

        <section className="form-row" aria-labelledby="sec-info">
          <div className="form-side">
            <h2 id="sec-info">{t('newMeeting.info.title')}</h2>
            <p>{t('newMeeting.info.desc')}</p>
          </div>
          <div className="form-main fields-2">
            <div className="field wide">
              <label htmlFor="m-name">{t('newMeeting.info.name')}</label>
              <input
                id="m-name"
                className="input"
                value={name}
                maxLength={200}
                aria-invalid={emptyName}
                aria-describedby={emptyName ? 'm-name-err' : undefined}
                onChange={(e) => setName(e.target.value)}
              />
              {emptyName && (
                <span id="m-name-err" className="field-error">
                  <CircleAlert size={14} aria-hidden="true" />
                  {t('newMeeting.info.emptyName')}
                </span>
              )}
            </div>
            {(
              [
                ['m-customer', 'customer', customer, setCustomer],
                ['m-participants', 'participants', participants, setParticipants],
                ['m-topic', 'topic', topic, setTopic],
              ] as const
            ).map(([id, key, value, set]) => (
              <div className="field" key={id}>
                <label htmlFor={id}>
                  {t(`newMeeting.info.${key}`)} <span className="opt">({t('newMeeting.info.optional')})</span>
                </label>
                <input id={id} className="input" value={value} maxLength={500} onChange={(e) => set(e.target.value)} />
              </div>
            ))}
          </div>
        </section>

        <section className="form-row" aria-labelledby="sec-langs">
          <div className="form-side">
            <h2 id="sec-langs">{t('newMeeting.langs.title')}</h2>
            <p>{t('newMeeting.langs.desc')}</p>
          </div>
          <div className="form-main">
            <div className="lang-pair">
              <Segmented
                name="source"
                legend={t('newMeeting.langs.source')}
                options={MEETING_LANGUAGES}
                value={sourceLang}
                onChange={setSourceLang}
                code={langCode}
                label={langName}
              />
              <button type="button" className="btn swap" onClick={swap} aria-label={t('newMeeting.langs.swap')}>
                <ArrowLeftRight size={16} aria-hidden="true" />
              </button>
              <Segmented
                name="target"
                legend={t('newMeeting.langs.target')}
                options={MEETING_LANGUAGES}
                value={targetLang}
                onChange={setTargetLang}
                code={langCode}
                label={langName}
              />
            </div>
            {sameLang && (
              <p className="field-error" role="alert" data-testid="same-lang-error">
                <CircleAlert size={14} aria-hidden="true" />
                {t('newMeeting.langs.same')}
              </p>
            )}
          </div>
        </section>

        <section className="form-row" aria-labelledby="sec-audio">
          <div className="form-side">
            <h2 id="sec-audio">{t('newMeeting.audio.title')}</h2>
            <p>{t('newMeeting.audio.desc')}</p>
          </div>
          <div className="form-main">
            <Segmented
              name="audio"
              legend={t('newMeeting.audio.title')}
              options={CAPTURE_MODES}
              value={audioMode}
              onChange={setAudioMode}
              label={(m) => t(`newMeeting.audio.mode.${m}`)}
            />
            <p className="hint tight-top">{t(`newMeeting.audio.modeHint.${audioMode}`)}</p>
            {audioMode !== 'system' && (
              <div className="field">
                <label htmlFor="m-device">{t('newMeeting.audio.device')}</label>
                <select
                  id="m-device"
                  className="input"
                  value={micDeviceId}
                  onChange={(e) => setMicDeviceId(e.target.value)}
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
          </div>
        </section>

        <section className="form-row" aria-labelledby="sec-glossary">
          <div className="form-side">
            <h2 id="sec-glossary">{t('newMeeting.glossary.title')}</h2>
            <p>{t('newMeeting.glossary.desc')}</p>
          </div>
          <div className="form-main">
            {setup && setup.glossaries.length === 0 && <p className="hint tight">{t('newMeeting.glossary.none')}</p>}
            {setup && setup.glossaries.length > 0 && (
              <ul className="checks">
                {setup.glossaries.map((g) => {
                  const pos = glossaryIds.indexOf(g.id);
                  return (
                    <li key={g.id}>
                      <label>
                        <input type="checkbox" checked={pos >= 0} onChange={() => toggleGlossary(g.id)} />
                        <span className="name">{g.name}</span>
                        <span className="muted">{t('newMeeting.glossary.terms', { count: g.termCount })}</span>
                        {pos >= 0 && glossaryIds.length > 1 && (
                          <span className="priority">{t('newMeeting.glossary.priority', { n: pos + 1 })}</span>
                        )}
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            {shownConflicts.length > 0 && (
              <div className="notice warn" role="status" data-testid="glossary-conflicts">
                <TriangleAlert size={16} aria-hidden="true" />
                <div>
                  <p>{t('newMeeting.glossary.conflictTitle')}</p>
                  {shownConflicts.map((c) => (
                    <p key={`${c.src}|${c.ignored}`}>{t('newMeeting.glossary.conflictLine', { ...c })}</p>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <div className="board-foot">
          <div className="verdict" role="status" data-testid="new-meeting-message">
            {footMessage && (
              <span className="status bad">
                <CircleAlert size={18} aria-hidden="true" />
                <span>{footMessage}</span>
              </span>
            )}
          </div>
          <button type="button" className="btn large" onClick={onCancel}>
            {t('newMeeting.cancel')}
          </button>
          <button type="submit" className="btn primary large" disabled={!canSubmit}>
            {starting ? (
              <LoaderCircle size={16} className="spin" aria-hidden="true" />
            ) : (
              <Play size={16} aria-hidden="true" />
            )}
            {starting ? t('newMeeting.starting') : t('newMeeting.start')}
          </button>
        </div>
      </form>

      {/* FR-MEET-007: chỉ bắt đầu sau khi người dùng xác nhận đã thông báo ghi âm. */}
      <dialog ref={dialog} className="confirm-dialog" aria-labelledby="confirm-title">
        <div className="panel-head">
          <Megaphone size={18} aria-hidden="true" />
          <h2 id="confirm-title">{t('newMeeting.confirm.title')}</h2>
        </div>
        <div className="panel-body">
          <p>{t('newMeeting.confirm.body')}</p>
          <p className="ask">{t('newMeeting.confirm.ask')}</p>
          <div className="dialog-actions">
            <button type="button" className="btn" autoFocus onClick={() => dialog.current?.close()}>
              {t('newMeeting.confirm.back')}
            </button>
            <button type="button" className="btn primary" onClick={() => void confirmStart()}>
              {t('newMeeting.confirm.ok')}
            </button>
          </div>
        </div>
      </dialog>
    </main>
  );
}
