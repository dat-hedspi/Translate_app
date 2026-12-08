import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, CircleAlert, FileDown, PencilLine, Play } from 'lucide-react';
import type { MeetingDetail } from '@shared/history';
import type { MeetingSummary } from '@shared/meeting';
import { DEFAULT_DISPLAY_PREFS, type DisplayPrefs, type LiveNote, type LiveSegment } from '@shared/meeting-live';
import { EditSegmentDialog } from '../history/EditSegmentDialog';
import { ExportBar } from '../history/ExportBar';
import { formatDateTime, formatDuration } from '../history/format';
import { t } from '../i18n';
import { NoteBar } from '../meeting/NoteBar';
import { SpeakerDialog } from '../meeting/SpeakerDialog';
import { TwoPane, type Row } from '../meeting/TwoPane';
import { useSpeakers } from '../meeting/useSpeakers';
import { MemoPanel } from './MemoPage';

export type DetailTab = 'transcript' | 'memo';

const PLATE_TONE: Record<MeetingSummary['status'], 'ok' | 'warn' | 'bad' | 'muted'> = {
  active: 'ok',
  paused: 'warn',
  interrupted: 'bad',
  ended: 'muted',
};

/**
 * C13: chi tiết một cuộc họp (FR-HIS-004..009, 011): thông tin (sửa được), bản ghi hai khung (sửa câu, đổi người nói,
 * đánh dấu), ghi chú, memo. Cuộc họp Gián đoạn có nút Tiếp tục họp.
 */
export function MeetingDetailPage(props: {
  meetingId: string;
  initialTab: DetailTab;
  onBack: () => void;
  onResume: (m: MeetingSummary) => void;
}) {
  const id = props.meetingId;
  const [tab, setTab] = useState<DetailTab>(props.initialTab);
  const [detail, setDetail] = useState<MeetingDetail | null | undefined>(undefined);
  const [segments, setSegments] = useState<LiveSegment[]>([]);
  const [notes, setNotes] = useState<LiveNote[]>([]);
  const [prefs, setPrefs] = useState<DisplayPrefs>(DEFAULT_DISPLAY_PREFS);
  const [editingInfo, setEditingInfo] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [editingSeg, setEditingSeg] = useState<LiveSegment | null>(null);
  const [editingSpeaker, setEditingSpeaker] = useState<LiveSegment | null>(null);
  const { speakers, setSpeakers, speakerName, speakerColor } = useSpeakers(id, segments);

  const upsert = useCallback((seg: LiveSegment) => {
    setSegments((list) => list.map((s) => (s.id === seg.id ? seg : s)));
  }, []);

  useEffect(() => {
    let alive = true;
    void Promise.all([
      window.api.invoke('history:get', id),
      window.api.invoke('meeting:list-segments', id),
      window.api.invoke('note:list', id),
      window.api.invoke('display:get-prefs'),
    ]).then(([d, segs, n, p]) => {
      if (!alive) return;
      setDetail(d);
      setSegments(segs);
      setNotes(n);
      setPrefs(p);
    });
    // Dịch lại / kiểm tra bù chạy ở main: cập nhật câu khi có kết quả.
    const off = window.api.on('meeting:live', (e) => {
      if (e.type === 'segment' && e.meetingId === id) upsert(e.segment);
    });
    return () => {
      alive = false;
      off();
    };
  }, [id, upsert]);

  const rows = useMemo<Row[]>(
    () => segments.map((seg) => ({ kind: 'seg', seg, draft: undefined, flash: false })),
    [segments],
  );

  const toggleImportant = async (seg: LiveSegment) => {
    const updated = await window.api.invoke('segment:set-important', seg.id, !seg.important);
    if (updated) upsert(updated);
  };

  if (detail === undefined) return <main className="page" />;
  if (detail === null) {
    return (
      <main className="page">
        <div className="notice bad" role="alert">
          <CircleAlert size={16} aria-hidden="true" />
          <p>{t('history.notFoundMeeting')}</p>
        </div>
        <p>
          <button type="button" className="btn" onClick={props.onBack}>
            {t('history.back')}
          </button>
        </p>
      </main>
    );
  }

  return (
    <main className={`page meeting-page detail-page fs-${prefs.fontScale}`}>
      <section className="panel meeting-board" aria-labelledby="detail-title">
        <div className="panel-head board-head">
          <span className={`plate ${PLATE_TONE[detail.status]}`} data-testid="detail-state">
            {t(`meeting.state.${detail.status}`)}
          </span>
          <h1 id="detail-title" className="board-title">
            {detail.name}
          </h1>
          <span className="langs">
            <span className="code">{t(`lang.${detail.sourceLang}.code`)}</span>
            <ArrowRight size={14} aria-hidden="true" />
            <span className="code">{t(`lang.${detail.targetLang}.code`)}</span>
          </span>
          <span className="sp" />
          <button type="button" className="btn" aria-expanded={exporting} onClick={() => setExporting((v) => !v)}>
            <FileDown size={15} aria-hidden="true" />
            {t('export.button')}
          </button>
          <div className="detail-tabs" role="tablist" aria-label={t('history.tabs.label')}>
            {(['transcript', 'memo'] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                className="icon-btn"
                onClick={() => setTab(k)}
              >
                {t(`history.tabs.${k}`)}
              </button>
            ))}
          </div>
          <button type="button" className="btn" onClick={props.onBack}>
            {t('history.back')}
          </button>
        </div>

        {exporting && (
          <ExportBar
            meetingId={id}
            ended={detail.status === 'ended'}
            onClose={() => setExporting(false)}
            onCreateMemo={() => {
              setExporting(false);
              setTab('memo');
            }}
          />
        )}

        <InfoStrip detail={detail} editing={editingInfo} onEdit={setEditingInfo} onSaved={setDetail} />

        {detail.status === 'interrupted' && (
          <div className="meeting-notices">
            <div className="notice bad" role="status">
              <CircleAlert size={16} aria-hidden="true" />
              <p>{t('meeting.interruptedHint')}</p>
            </div>
          </div>
        )}

        {tab === 'transcript' ? (
          <>
            {segments.length === 0 ? (
              <p className="history-empty">{t('history.noSegments')}</p>
            ) : (
              <TwoPane
                rows={rows}
                layout={prefs.layout}
                sourceLang={detail.sourceLang}
                targetLang={detail.targetLang}
                listening={false}
                review
                speakerName={speakerName}
                speakerColor={speakerColor}
                onToggleImportant={(s) => void toggleImportant(s)}
                onEditSpeaker={setEditingSpeaker}
                onEditSegment={setEditingSeg}
              />
            )}
            <NoteBar meetingId={id} notes={notes} onAdded={(n) => setNotes((list) => [...list, n])} />
            {detail.status === 'interrupted' && (
              <div className="board-foot">
                <span className="sp" />
                <button type="button" className="btn primary" onClick={() => props.onResume(detail.summary)}>
                  <Play size={15} aria-hidden="true" />
                  {t('history.resume')}
                </button>
              </div>
            )}
          </>
        ) : (
          <MemoPanel meetingId={id} />
        )}
      </section>

      {editingSeg && <EditSegmentDialog seg={editingSeg} onClose={() => setEditingSeg(null)} onSaved={upsert} />}
      {editingSpeaker && (
        <SpeakerDialog
          meetingId={id}
          seg={editingSpeaker}
          speakers={speakers}
          speakerName={speakerName}
          onClose={() => setEditingSpeaker(null)}
          onRenamed={setSpeakers}
          onReassigned={upsert}
        />
      )}
    </main>
  );
}

/** FR-HIS-004, 008: thông tin cuộc họp, sửa tại chỗ. */
function InfoStrip(props: {
  detail: MeetingDetail;
  editing: boolean;
  onEdit: (v: boolean) => void;
  onSaved: (d: MeetingDetail) => void;
}) {
  const { detail } = props;
  const [form, setForm] = useState({ name: '', customer: '', participants: '', topic: '' });
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const value = (v: string | null) => (v?.trim() ? v : t('history.info.none'));

  const open = () => {
    setForm({
      name: detail.name,
      customer: detail.customer ?? '',
      participants: detail.participants ?? '',
      topic: detail.topic ?? '',
    });
    setError(false);
    setSaved(false);
    props.onEdit(true);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await window.api.invoke('history:update-info', detail.id, form);
    if (!res.ok) {
      setError(true);
      return;
    }
    props.onSaved(res.meeting);
    props.onEdit(false);
    setSaved(true);
  };

  if (props.editing) {
    const field = (key: keyof typeof form, max: number) => (
      <div className="field">
        <label className="label" htmlFor={`info-${key}`}>
          {t(`history.info.${key}`)}
        </label>
        <input
          id={`info-${key}`}
          className="input"
          value={form[key]}
          maxLength={max}
          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
        />
      </div>
    );
    return (
      <form className="detail-info editing" onSubmit={(e) => void submit(e)}>
        <div className="fields-2">
          {field('name', 200)}
          {field('customer', 500)}
          {field('participants', 500)}
          {field('topic', 500)}
        </div>
        {error && (
          <div className="notice bad" role="alert">
            <CircleAlert size={16} aria-hidden="true" />
            <p>{t('history.info.emptyName')}</p>
          </div>
        )}
        <div className="row">
          <button type="button" className="btn" onClick={() => props.onEdit(false)}>
            {t('history.info.cancel')}
          </button>
          <button type="submit" className="btn primary">
            {t('history.info.save')}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="detail-info" data-testid="detail-info">
      <dl>
        <div>
          <dt>{t('history.info.started')}</dt>
          <dd className="num">{formatDateTime(detail.startedAt)}</dd>
        </div>
        <div>
          <dt>{t('history.info.duration')}</dt>
          <dd className="num">{formatDuration(detail.durationMs)}</dd>
        </div>
        <div>
          <dt>{t('history.info.customer')}</dt>
          <dd>{value(detail.customer)}</dd>
        </div>
        <div>
          <dt>{t('history.info.participants')}</dt>
          <dd>{value(detail.participants)}</dd>
        </div>
        <div>
          <dt>{t('history.info.topic')}</dt>
          <dd>{value(detail.topic)}</dd>
        </div>
      </dl>
      {saved && (
        <span className="status ok" role="status">
          {t('history.info.saved')}
        </span>
      )}
      <button type="button" className="btn" onClick={open}>
        <PencilLine size={15} aria-hidden="true" />
        {t('history.info.edit')}
      </button>
    </div>
  );
}
