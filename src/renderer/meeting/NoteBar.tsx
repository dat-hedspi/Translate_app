import { useState, type FormEvent } from 'react';
import { NotebookPen } from 'lucide-react';
import type { LiveNote } from '@shared/meeting-live';
import { t } from '../i18n';
import { clock } from './TwoPane';

/** FR-DSP-013: ghi chú tay, lưu kèm mốc thời gian họp. */
export function NoteBar({
  meetingId,
  notes,
  onAdded,
}: {
  meetingId: string;
  notes: LiveNote[];
  onAdded: (n: LiveNote) => void;
}) {
  const [text, setText] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const note = await window.api.invoke('note:add', meetingId, text);
    if (note) {
      onAdded(note);
      setText('');
    }
  };
  return (
    <form className="note-bar" onSubmit={(e) => void submit(e)}>
      <NotebookPen size={16} aria-hidden="true" className="note-icon" />
      <label className="sr-only" htmlFor="note-input">
        {t('meeting.notes.label')}
      </label>
      <input
        id="note-input"
        className="input"
        value={text}
        maxLength={2000}
        placeholder={t('meeting.notes.placeholder')}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" className="btn" disabled={!text.trim()}>
        {t('meeting.notes.add')}
      </button>
      {notes.length > 0 && (
        <details className="note-list">
          <summary data-testid="note-count">{t('meeting.notes.count', { n: notes.length })}</summary>
          <ol>
            {notes.map((n) => (
              <li key={n.id}>
                <span className="cell-time">{clock(n.tMs)}</span> {n.text}
              </li>
            ))}
          </ol>
        </details>
      )}
    </form>
  );
}
