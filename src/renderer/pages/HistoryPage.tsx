import { useEffect, useState } from 'react';
import { ArrowRight, CircleAlert, FileText, Play, Search, Square, Trash2, TriangleAlert } from 'lucide-react';
import type { HistoryFilter, HistoryItem } from '@shared/history';
import type { MeetingSummary } from '@shared/meeting';
import { formatClock } from '@shared/memo';
import { formatDateTime, formatDuration } from '../history/format';
import { t } from '../i18n';

const PLATE_TONE: Record<MeetingSummary['status'], 'ok' | 'warn' | 'bad' | 'muted'> = {
  active: 'ok',
  paused: 'warn',
  interrupted: 'bad',
  ended: 'muted',
};
const IN_PROGRESS: readonly MeetingSummary['status'][] = ['active', 'paused'];

/** "yyyy-mm-dd" (ô chọn ngày) → mốc ms đầu / cuối ngày theo giờ máy. */
function dayMs(value: string, end: boolean): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return end ? d.getTime() + 86_400_000 - 1 : d.getTime();
}

/**
 * C13: Lịch sử (FR-HIS-001..003, 010..012). Danh sách mới nhất trước, lọc ngay khi gõ;
 * chọn nhiều để xóa (xác nhận tại chỗ); cuộc họp Gián đoạn cho Tiếp tục / Kết thúc.
 */
export function HistoryPage(props: {
  onOpen: (id: string) => void;
  onResume: (m: MeetingSummary) => void;
  onEnded: (id: string) => void;
}) {
  const [name, setName] = useState('');
  const [customer, setCustomer] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [keyword, setKeyword] = useState('');
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [confirm, setConfirm] = useState<{ kind: 'delete' } | { kind: 'end'; item: HistoryItem } | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [version, setVersion] = useState(0);

  const filtered = Boolean(name.trim() || customer.trim() || from || to || keyword.trim());

  useEffect(() => {
    const filter: HistoryFilter = {
      name,
      customer,
      fromMs: dayMs(from, false),
      toMs: dayMs(to, true),
      keyword,
    };
    let alive = true;
    const timer = window.setTimeout(() => {
      void window.api.invoke('history:list', filter).then((list) => {
        if (!alive) return;
        setItems(list);
        setSelected((sel) => new Set([...sel].filter((id) => list.some((m) => m.id === id))));
      });
    }, 200);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [name, customer, from, to, keyword, version]);

  const deletable = (items ?? []).filter((m) => !IN_PROGRESS.includes(m.status));
  const allSelected = deletable.length > 0 && deletable.every((m) => selected.has(m.id));

  const toggle = (id: string) =>
    setSelected((sel) => {
      const next = new Set(sel);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const doDelete = async () => {
    const res = await window.api.invoke('history:delete', [...selected]);
    setConfirm(null);
    if (res.ok) {
      setNotice({ tone: 'ok', text: t('history.deleted', { n: res.deleted }) });
      setSelected(new Set());
    } else {
      setNotice({
        tone: 'bad',
        text: t(res.reason === 'in-progress' ? 'history.deleteInProgress' : 'history.deleteFailed'),
      });
    }
    setVersion((v) => v + 1);
  };

  const resume = async (item: HistoryItem) => {
    const detail = await window.api.invoke('history:get', item.id);
    if (detail) props.onResume(detail.summary);
  };

  const end = async (item: HistoryItem) => {
    setConfirm(null);
    await window.api.invoke('meeting:end', item.id);
    props.onEnded(item.id);
  };

  const clear = () => {
    setName('');
    setCustomer('');
    setFrom('');
    setTo('');
    setKeyword('');
  };

  return (
    <main className="page history-page">
      <h1 className="page-title">{t('history.heading')}</h1>
      <p className="page-lead">{t('history.lead')}</p>

      <section className="panel" aria-labelledby="history-filter-title">
        <div className="panel-head">
          <Search size={16} aria-hidden="true" />
          <h2 id="history-filter-title">{t('history.filter.label')}</h2>
          <span className="sp" />
          {filtered && (
            <button type="button" className="btn" onClick={clear}>
              {t('history.filter.clear')}
            </button>
          )}
        </div>
        <div className="panel-body history-filter">
          <div className="field">
            <label className="label" htmlFor="h-keyword">
              {t('history.filter.keyword')}
            </label>
            <input
              id="h-keyword"
              className="input"
              type="search"
              value={keyword}
              maxLength={200}
              onChange={(e) => setKeyword(e.target.value)}
              aria-describedby="h-keyword-hint"
            />
            <p className="hint tight" id="h-keyword-hint">
              {t('history.filter.keywordHint')}
            </p>
          </div>
          <div className="field">
            <label className="label" htmlFor="h-name">
              {t('history.filter.name')}
            </label>
            <input
              id="h-name"
              className="input"
              value={name}
              maxLength={200}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="h-customer">
              {t('history.filter.customer')}
            </label>
            <input
              id="h-customer"
              className="input"
              value={customer}
              maxLength={200}
              onChange={(e) => setCustomer(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="h-from">
              {t('history.filter.from')}
            </label>
            <input id="h-from" className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="field">
            <label className="label" htmlFor="h-to">
              {t('history.filter.to')}
            </label>
            <input id="h-to" className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      </section>

      <section className="panel history-list" aria-labelledby="history-list-title">
        <div className="panel-head">
          <h2 id="history-list-title">{t('history.count', { n: items?.length ?? 0 })}</h2>
          <span className="sp" />
          <button
            type="button"
            className="btn danger"
            disabled={selected.size === 0}
            onClick={() => setConfirm({ kind: 'delete' })}
          >
            <Trash2 size={15} aria-hidden="true" />
            {t('history.delete', { n: selected.size })}
          </button>
        </div>

        {notice && (
          <div className="history-notice">
            <div className={`notice ${notice.tone}`} role="status" data-testid="history-notice">
              <CircleAlert size={16} aria-hidden="true" />
              <p>{notice.text}</p>
            </div>
          </div>
        )}

        {items !== null && items.length === 0 ? (
          <p className="history-empty" data-testid="history-empty">
            {t(filtered ? 'history.notFound' : 'history.empty')}
          </p>
        ) : (
          <>
            <div className="history-row history-cols">
              <span>
                <input
                  type="checkbox"
                  aria-label={t('history.selectAll')}
                  checked={allSelected}
                  disabled={deletable.length === 0}
                  onChange={() => setSelected(allSelected ? new Set() : new Set(deletable.map((m) => m.id)))}
                />
              </span>
              <span>{t('history.cols.name')}</span>
              <span>{t('history.cols.started')}</span>
              <span>{t('history.cols.duration')}</span>
              <span>{t('history.cols.langs')}</span>
              <span>{t('history.cols.status')}</span>
              <span>{t('history.cols.memo')}</span>
            </div>
            <ul className="history-rows" data-testid="history-rows">
              {(items ?? []).map((m) => (
                <li key={m.id} className="history-row" data-testid="history-row">
                  <span>
                    <input
                      type="checkbox"
                      aria-label={t('history.select', { name: m.name })}
                      checked={selected.has(m.id)}
                      disabled={IN_PROGRESS.includes(m.status)}
                      onChange={() => toggle(m.id)}
                    />
                  </span>
                  <span className="history-name">
                    <button
                      type="button"
                      className="history-open"
                      aria-label={t('history.open', { name: m.name })}
                      onClick={() => props.onOpen(m.id)}
                    >
                      {m.name}
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                    <span className="desc">{m.customer ?? t('history.noCustomer')}</span>
                  </span>
                  <span className="num">{formatDateTime(m.startedAt)}</span>
                  <span className="num" title={formatClock(m.durationMs)}>
                    {formatDuration(m.durationMs)}
                  </span>
                  <span className="langs">
                    <span className="code">{t(`lang.${m.sourceLang}.code`)}</span>
                    <ArrowRight size={12} aria-hidden="true" />
                    <span className="code">{t(`lang.${m.targetLang}.code`)}</span>
                  </span>
                  <span>
                    <span className={`plate ${PLATE_TONE[m.status]}`}>{t(`meeting.state.${m.status}`)}</span>
                  </span>
                  <span className={`status ${m.hasMemo ? 'ok' : 'muted'}`}>
                    <FileText size={14} aria-hidden="true" />
                    {t(m.hasMemo ? 'history.memoYes' : 'history.memoNo')}
                  </span>
                  {m.status === 'interrupted' && (
                    <span className="history-actions">
                      <button type="button" className="btn" onClick={() => void resume(m)}>
                        <Play size={15} aria-hidden="true" />
                        {t('history.resume')}
                      </button>
                      <button type="button" className="btn" onClick={() => setConfirm({ kind: 'end', item: m })}>
                        <Square size={15} aria-hidden="true" />
                        {t('history.endMeeting')}
                      </button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}

        {confirm && (
          <div className="board-foot">
            <div className="notice warn" role="alertdialog" aria-labelledby="history-confirm-text">
              <TriangleAlert size={16} aria-hidden="true" />
              <p id="history-confirm-text">
                {confirm.kind === 'delete'
                  ? t('history.deleteConfirm', { n: selected.size })
                  : t('history.endConfirm', { name: confirm.item.name })}
              </p>
            </div>
            <span className="sp" />
            <button type="button" className="btn" autoFocus onClick={() => setConfirm(null)}>
              {t('history.cancel')}
            </button>
            {confirm.kind === 'delete' ? (
              <button type="button" className="btn danger" onClick={() => void doDelete()}>
                <Trash2 size={15} aria-hidden="true" />
                {t('history.deleteYes')}
              </button>
            ) : (
              <button type="button" className="btn primary" onClick={() => void end(confirm.item)}>
                <Square size={15} aria-hidden="true" />
                {t('history.endYes')}
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
