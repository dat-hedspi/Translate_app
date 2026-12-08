import { useEffect, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import type { MeetingSummary } from '@shared/meeting';
import { DEFAULT_DISPLAY_PREFS, type DisplayPrefs, type LiveSegment } from '@shared/meeting-live';
import { t } from '../i18n';

/** FR-DSP-011: số câu gần nhất hiện trong cửa sổ nhỏ (tham số). */
export const MINI_LINES = 3;

const PLATE_TONE: Record<MeetingSummary['status'], 'ok' | 'warn' | 'bad' | 'muted'> = {
  active: 'ok',
  paused: 'warn',
  interrupted: 'bad',
  ended: 'muted',
};

/**
 * C11: nội dung cửa sổ nhỏ luôn nổi. Hiện bản dịch của 3 câu gần nhất (câu thuộc ngôn ngữ đích thì hiện lời gốc)
 * và bản dịch tạm của câu đang nói; bản dịch Claude sửa được thay ngay (cùng sự kiện `segment`).
 */
export function MiniApp() {
  const [meeting, setMeeting] = useState<MeetingSummary | null | undefined>(undefined);
  const [segments, setSegments] = useState<LiveSegment[]>([]);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [partial, setPartial] = useState('');
  const [prefs, setPrefs] = useState<DisplayPrefs>(DEFAULT_DISPLAY_PREFS);

  useEffect(() => {
    let alive = true;
    let id: string | null = null;
    void (async () => {
      const m = await window.api.invoke('meeting:get-unfinished');
      const p = await window.api.invoke('display:get-prefs');
      const segs = m ? await window.api.invoke('meeting:list-segments', m.id) : [];
      if (!alive) return;
      id = m?.id ?? null;
      setMeeting(m);
      setPrefs(p);
      setSegments(segs);
    })();
    const off = window.api.on('meeting:live', (e) => {
      if (e.type === 'state') {
        if (id === null || e.meeting.id === id) {
          id = e.meeting.id;
          setMeeting(e.meeting);
        }
        return;
      }
      if (e.meetingId !== id) return;
      if (e.type === 'segment') {
        setSegments((list) => {
          const i = list.findIndex((s) => s.id === e.segment.id);
          if (i >= 0) return list.map((s) => (s.id === e.segment.id ? e.segment : s));
          let at = list.length;
          while (at > 0 && (list[at - 1]?.tStartMs ?? 0) > e.segment.tStartMs) at--;
          return [...list.slice(0, at), e.segment, ...list.slice(at)];
        });
        if (e.segment.translationState !== 'pending') {
          setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => Number(k) !== e.segment.id)));
        }
      } else if (e.type === 'translation-draft') {
        setDrafts((d) => ({ ...d, [e.segmentId]: e.text }));
      } else if (e.type === 'partial') {
        setPartial(e.translation);
      } else if (e.type === 'segment-removed') {
        setSegments((list) => list.filter((s) => s.id !== e.segmentId));
      }
    });
    return () => {
      alive = false;
      off();
    };
  }, []);

  const lines = segments.slice(-MINI_LINES).map((s) => {
    const text = s.translation ?? drafts[s.id] ?? (s.translationState === 'skipped' ? s.text : '');
    return { id: s.id, text, draft: s.translationState === 'pending', important: s.important };
  });

  return (
    <main className={`mini fs-${prefs.fontScale}`}>
      <header className="mini-head" title={t('mini.drag')}>
        {meeting && (
          <span className={`plate ${PLATE_TONE[meeting.status]}`} data-testid="mini-state">
            {t(`meeting.state.${meeting.status}`)}
          </span>
        )}
        <span className="mini-title">{meeting?.name ?? t('app.title')}</span>
        <span className="sp" />
        <button
          type="button"
          className="icon-btn mini-close"
          aria-label={t('mini.close')}
          title={t('mini.close')}
          onClick={() => void window.api.invoke('mini:close')}
        >
          <Maximize2 size={16} aria-hidden="true" />
        </button>
      </header>
      <ol className="mini-lines" aria-label={t('mini.label')} aria-live="polite" data-testid="mini-lines">
        {meeting === null && <li className="mini-muted">{t('mini.noMeeting')}</li>}
        {meeting && lines.length === 0 && !partial && <li className="mini-muted">{t('mini.waiting')}</li>}
        {lines.map((l) => (
          <li key={l.id} className={`${l.draft ? 'draft' : ''}${l.important ? ' important' : ''}`}>
            {l.text}
          </li>
        ))}
        {partial && <li className="draft">{partial}</li>}
      </ol>
    </main>
  );
}
