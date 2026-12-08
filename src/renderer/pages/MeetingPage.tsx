import { useState } from 'react';
import { ArrowRight, Square } from 'lucide-react';
import type { MeetingSummary } from '@shared/meeting';
import { t } from '../i18n';

/**
 * Màn họp tạm của C06: cho thấy cuộc họp đã tạo và cho kết thúc, để FR-MEET-017 không chặn mãi.
 * C07 nối pipeline thu âm / Soniox, C08 thay bằng màn hai khung.
 */
export function MeetingPage({ meeting, onEnded }: { meeting: MeetingSummary; onEnded: () => void }) {
  const [ending, setEnding] = useState(false);
  const time = meeting.startedAt
    ? new Intl.DateTimeFormat('vi-VN', { timeStyle: 'short' }).format(new Date(meeting.startedAt))
    : null;

  async function end() {
    setEnding(true);
    try {
      await window.api.invoke('meeting:end', meeting.id);
      onEnded();
    } finally {
      setEnding(false);
    }
  }

  return (
    <main className="page">
      <section className="panel" aria-labelledby="meeting-title">
        <div className="panel-head board-head">
          <span className="plate ok">{t('meeting.live')}</span>
          <h1 id="meeting-title" className="board-title">
            {meeting.name}
          </h1>
          <span
            className="langs"
            aria-label={`${t(`lang.${meeting.sourceLang}.name`)} → ${t(`lang.${meeting.targetLang}.name`)}`}
          >
            <span className="code">{t(`lang.${meeting.sourceLang}.code`)}</span>
            <ArrowRight size={14} aria-hidden="true" />
            <span className="code">{t(`lang.${meeting.targetLang}.code`)}</span>
          </span>
          <span className="sp" />
          {time && <span className="sub">{t('meeting.startedAt', { time })}</span>}
        </div>
        <div className="panel-body">
          <p className="hint tight">{t('meeting.placeholder')}</p>
        </div>
        <div className="board-foot">
          <span className="sp" />
          <button className="btn primary large" onClick={() => void end()} disabled={ending}>
            <Square size={15} aria-hidden="true" />
            {ending ? t('meeting.ending') : t('meeting.end')}
          </button>
        </div>
      </section>
    </main>
  );
}
