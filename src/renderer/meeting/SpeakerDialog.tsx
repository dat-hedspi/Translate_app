import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { LiveSegment, SpeakerName } from '@shared/meeting-live';
import { t } from '../i18n';
import { clock } from './TwoPane';

/** FR-SPK-002 (đổi tên cho cả cuộc họp) và FR-SPK-003 (đổi người nói của riêng câu này). */
export function SpeakerDialog(props: {
  meetingId: string;
  seg: LiveSegment;
  speakers: SpeakerName[];
  speakerName: (label: string | null) => string;
  onClose: () => void;
  onRenamed: (list: SpeakerName[]) => void;
  onReassigned: (s: LiveSegment) => void;
}) {
  const { seg, speakers, speakerName, onClose } = props;
  const ref = useRef<HTMLDialogElement>(null);
  const current = speakers.find((s) => s.label === seg.speakerLabel);
  const [name, setName] = useState(current?.displayName ?? '');
  const [target, setTarget] = useState<string>(seg.speakerLabel ?? '');

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  const rename = async (e: FormEvent) => {
    e.preventDefault();
    if (seg.speakerLabel === null) return;
    props.onRenamed(await window.api.invoke('speaker:rename', props.meetingId, seg.speakerLabel, name));
    onClose();
  };
  const reassign = async () => {
    const updated = await window.api.invoke('segment:set-speaker', seg.id, target === '' ? null : target);
    if (updated) props.onReassigned(updated);
    onClose();
  };

  return (
    <dialog
      ref={ref}
      className="confirm-dialog speaker-dialog"
      aria-labelledby="speaker-dialog-title"
      onClose={onClose}
    >
      <div className="panel">
        <div className="panel-head">
          <h2 id="speaker-dialog-title">{t('meeting.speakerEdit.title', { time: clock(seg.tStartMs) })}</h2>
        </div>
        <div className="panel-body">
          {seg.speakerLabel !== null && (
            <form className="field" onSubmit={(e) => void rename(e)}>
              <label className="label" htmlFor="speaker-name">
                {t('meeting.speakerEdit.renameLabel', { speaker: speakerName(seg.speakerLabel) })}
              </label>
              <div className="key-row">
                <input
                  id="speaker-name"
                  className="input"
                  value={name}
                  maxLength={60}
                  autoFocus
                  placeholder={speakerName(seg.speakerLabel)}
                  onChange={(e) => setName(e.target.value)}
                />
                <button type="submit" className="btn primary">
                  {t('meeting.speakerEdit.rename')}
                </button>
              </div>
            </form>
          )}
          <div className="field">
            <label className="label" htmlFor="speaker-reassign">
              {t('meeting.speakerEdit.reassignLabel')}
            </label>
            <div className="key-row">
              <select
                id="speaker-reassign"
                className="input"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                {speakers.map((s) => (
                  <option key={s.label} value={s.label}>
                    {speakerName(s.label)}
                  </option>
                ))}
                <option value="">{t('meeting.speakerEdit.unknown')}</option>
              </select>
              <button
                type="button"
                className="btn"
                disabled={target === (seg.speakerLabel ?? '')}
                onClick={() => void reassign()}
              >
                {t('meeting.speakerEdit.reassign')}
              </button>
            </div>
          </div>
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            {t('meeting.speakerEdit.close')}
          </button>
        </div>
      </div>
    </dialog>
  );
}
