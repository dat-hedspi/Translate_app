import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { formatClock } from '@shared/memo';
import { useVirtualizer, type Virtualizer } from '@tanstack/react-virtual';
import {
  ArrowDown,
  CircleAlert,
  CircleCheck,
  CircleSlash,
  Clock,
  Flag,
  LoaderCircle,
  PencilLine,
  TriangleAlert,
} from 'lucide-react';
import type { AudioSourceKind } from '@shared/audio/types';
import type { MeetingLanguage } from '@shared/meeting';
import type { LiveSegment, PaneLayout } from '@shared/meeting-live';
import { t, type MessageKey } from '../i18n';

/**
 * C08: hai khung lời gốc / bản dịch (FR-DSP-001..007, 010, 015).
 * - Trái-phải: một vùng cuộn chung, mỗi hàng là [lời gốc | bản dịch] nên luôn ngang hàng (FR-DSP-002)
 *   và cuộn một khung là khung kia cuộn theo (FR-DSP-007).
 * - Trên-dưới: hai vùng cuộn, khung người dùng đang cuộn kéo khung kia về cùng câu.
 * - Danh sách ảo hóa: họp 4 giờ (~2.000 câu) chỉ vẽ các câu đang thấy.
 */

export type Row =
  | { kind: 'seg'; seg: LiveSegment; draft: string | undefined; flash: boolean }
  | { kind: 'partial'; channel: AudioSourceKind; text: string; translation: string };

export interface TwoPaneProps {
  rows: Row[];
  layout: PaneLayout;
  sourceLang: MeetingLanguage;
  targetLang: MeetingLanguage;
  listening: boolean;
  speakerName: (label: string | null) => string;
  speakerColor: (label: string | null) => number | null;
  onToggleImportant: (seg: LiveSegment) => void;
  /** C13 (xem lại sau họp): không tự cuộn xuống câu mới nhất, không tô câu cuối. */
  review?: boolean;
  /** FR-HIS-005, 006: mở hộp sửa câu. */
  onEditSegment?: (seg: LiveSegment) => void;
  onEditSpeaker: (seg: LiveSegment) => void;
}

const ESTIMATE = 72;
/** Cách đáy dưới mức này coi như đang ở câu mới nhất. */
const BOTTOM_SLACK = 48;
/** Sự kiện cuộn trong khoảng này sau khi người dùng lăn chuột / kéo / bấm phím là do người dùng. */
const USER_WINDOW_MS = 600;

/** Đồng hồ họp dạng mm:ss / h:mm:ss (dùng chung với memo). */
export const clock = formatClock;

const htmlLang = (lang: string | null | undefined) => lang?.split('-')[0];

const rowKey = (r: Row) => (r.kind === 'seg' ? `s${r.seg.id}` : `p-${r.channel}`);

function atBottom(el: HTMLElement): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight < BOTTOM_SLACK;
}

function firstVisibleIndex(v: Virtualizer<HTMLDivElement, Element>): number | null {
  const offset = v.scrollOffset ?? 0;
  return v.getVirtualItems().find((i) => i.end > offset + 1)?.index ?? null;
}

export function TwoPane(props: TwoPaneProps) {
  const { rows, layout } = props;
  const [follow, setFollow] = useState(!props.review);
  const userAt = useRef(0);
  const markUser = useCallback(() => {
    userAt.current = Date.now();
  }, []);

  const lr = useRef<HTMLDivElement>(null);
  const src = useRef<HTMLDivElement>(null);
  const tr = useRef<HTMLDivElement>(null);
  const count = rows.length;
  const getItemKey = useCallback((i: number) => (rows[i] ? rowKey(rows[i]) : i), [rows]);

  // TanStack Virtual trả hàm không memo được; component này không cần React Compiler tối ưu.
  // eslint-disable-next-line react-hooks/incompatible-library
  const vLr = useVirtualizer({
    count: layout === 'lr' ? count : 0,
    getScrollElement: () => lr.current,
    estimateSize: () => ESTIMATE,
    overscan: 6,
    getItemKey,
  });
  const vSrc = useVirtualizer({
    count: layout === 'tb' ? count : 0,
    getScrollElement: () => src.current,
    estimateSize: () => ESTIMATE,
    overscan: 6,
    getItemKey,
  });
  const vTr = useVirtualizer({
    count: layout === 'tb' ? count : 0,
    getScrollElement: () => tr.current,
    estimateSize: () => ESTIMATE,
    overscan: 6,
    getItemKey,
  });

  const toLatest = useCallback(() => {
    if (count === 0) return;
    const opts = { align: 'end' as const };
    if (layout === 'lr') vLr.scrollToIndex(count - 1, opts);
    else {
      vSrc.scrollToIndex(count - 1, opts);
      vTr.scrollToIndex(count - 1, opts);
    }
  }, [count, layout, vLr, vSrc, vTr]);

  // FR-DSP-004: có câu mới (hoặc câu cuối đổi chiều cao) thì tự cuộn khi đang theo dõi.
  const lastRow = rows.at(-1);
  const lastSig = lastRow
    ? lastRow.kind === 'seg'
      ? `${lastRow.seg.id}:${lastRow.seg.translation ?? ''}:${lastRow.draft ?? ''}`
      : `${lastRow.text}:${lastRow.translation}`
    : '';
  useLayoutEffect(() => {
    if (follow) toLatest();
  }, [follow, count, lastSig, layout, toLatest]);

  const onScroll = (el: HTMLDivElement | null, from: 'lr' | 'src' | 'tr') => {
    if (!el || Date.now() - userAt.current > USER_WINDOW_MS) return;
    // FR-DSP-005: người dùng cuộn lên thì ngừng tự cuộn; cuộn về đáy thì theo dõi lại.
    setFollow(atBottom(el));
    // FR-DSP-007 (trên-dưới): kéo khung còn lại về cùng câu.
    if (from !== 'lr') {
      const [me, other] = from === 'src' ? [vSrc, vTr] : [vTr, vSrc];
      const i = firstVisibleIndex(me);
      if (i !== null) other.scrollToIndex(i, { align: 'start' });
    }
  };

  // Đầu khung chừa đúng bề rộng thanh cuộn để thẳng cột với các ô bên dưới.
  const [gutter, setGutter] = useState(0);
  useLayoutEffect(() => {
    const el = layout === 'lr' ? lr.current : src.current;
    if (el) setGutter(el.offsetWidth - el.clientWidth);
  }, [layout, count]);

  const resume = () => {
    setFollow(true);
    toLatest();
  };

  const userHandlers = { onWheel: markUser, onPointerDown: markUser, onKeyDown: markUser, onTouchMove: markUser };
  const empty = count === 0;
  const listening = (
    <p className="status muted pane-listening">
      <LoaderCircle size={16} className="spin" aria-hidden="true" />
      {t('meeting.listening')}
    </p>
  );

  return (
    <div className={`two-pane ${layout}`} data-testid="two-pane" data-follow={follow}>
      {layout === 'lr' ? (
        <>
          <div className="pane-heads" style={{ marginRight: gutter }}>
            <PaneHead lang={props.sourceLang} role="source" />
            <PaneHead lang={props.targetLang} role="target" />
          </div>
          <div
            className="pane-scroll"
            ref={lr}
            tabIndex={0}
            data-testid="pane-scroll"
            aria-label={t('meeting.panes.transcript')}
            onScroll={() => onScroll(lr.current, 'lr')}
            {...userHandlers}
          >
            {empty && props.listening ? (
              <div className="pane-row">
                <div className="cell">{listening}</div>
                <div className="cell">{listening}</div>
              </div>
            ) : (
              <VirtualList v={vLr}>
                {(i) => <LrRow row={rows[i]} last={!props.review && i === count - 1} {...props} />}
              </VirtualList>
            )}
          </div>
        </>
      ) : (
        <>
          <section className="pane" aria-label={t('meeting.panes.source')}>
            <PaneHead lang={props.sourceLang} role="source" />
            <div
              className="pane-scroll"
              ref={src}
              tabIndex={0}
              data-testid="pane-scroll"
              onScroll={() => onScroll(src.current, 'src')}
              {...userHandlers}
            >
              {empty && props.listening ? (
                <div className="cell">{listening}</div>
              ) : (
                <VirtualList v={vSrc}>
                  {(i) => <SourceCell row={rows[i]} last={!props.review && i === count - 1} {...props} />}
                </VirtualList>
              )}
            </div>
          </section>
          <section className="pane" aria-label={t('meeting.panes.target')}>
            <PaneHead lang={props.targetLang} role="target" />
            <div
              className="pane-scroll"
              ref={tr}
              tabIndex={0}
              data-testid="pane-scroll"
              onScroll={() => onScroll(tr.current, 'tr')}
              {...userHandlers}
            >
              {empty && props.listening ? (
                <div className="cell">{listening}</div>
              ) : (
                <VirtualList v={vTr}>
                  {(i) => <TargetCell row={rows[i]} last={!props.review && i === count - 1} {...props} />}
                </VirtualList>
              )}
            </div>
          </section>
        </>
      )}
      {!follow && !props.review && (
        <button type="button" className="btn primary to-latest" onClick={resume}>
          <ArrowDown size={15} aria-hidden="true" />
          {t('meeting.toLatest')}
        </button>
      )}
    </div>
  );
}

function VirtualList({ v, children }: { v: Virtualizer<HTMLDivElement, Element>; children: (i: number) => ReactNode }) {
  const items = v.getVirtualItems();
  return (
    <div className="vlist" style={{ height: v.getTotalSize() }}>
      <div className="vlist-window" style={{ transform: `translateY(${items[0]?.start ?? 0}px)` }}>
        {items.map((item) => (
          <div key={item.key} data-index={item.index} ref={v.measureElement}>
            {children(item.index)}
          </div>
        ))}
      </div>
    </div>
  );
}

function PaneHead({ lang, role }: { lang: MeetingLanguage; role: 'source' | 'target' }) {
  return (
    <div className="pane-head">
      <span className="code">{t(`lang.${lang}.code`)}</span>
      <span className="pane-lang" lang={htmlLang(lang)}>
        {t(`lang.${lang}.native`)}
      </span>
      <span className="pane-role">
        {t(role === 'source' ? 'meeting.panes.sourceRole' : 'meeting.panes.targetRole')}
      </span>
    </div>
  );
}

type CellProps = TwoPaneProps & { row: Row | undefined; last: boolean };

function LrRow(p: CellProps) {
  if (!p.row) return null;
  const important = p.row.kind === 'seg' && p.row.seg.important;
  const flash = p.row.kind === 'seg' && p.row.flash;
  return (
    <div
      className={`pane-row${p.last ? ' is-now' : ''}${important ? ' important' : ''}${flash ? ' flash' : ''}`}
      data-testid={p.row.kind === 'seg' ? 'segment' : `partial-${p.row.channel}`}
    >
      <SourceBody {...p} row={p.row} />
      <TargetBody row={p.row} />
    </div>
  );
}

function SourceCell(p: CellProps) {
  if (!p.row) return null;
  const important = p.row.kind === 'seg' && p.row.seg.important;
  return (
    <div
      className={`pane-row single${p.last ? ' is-now' : ''}${important ? ' important' : ''}`}
      data-testid={p.row.kind === 'seg' ? 'segment' : `partial-${p.row.channel}`}
    >
      <SourceBody {...p} row={p.row} />
    </div>
  );
}

function TargetCell(p: CellProps) {
  if (!p.row) return null;
  const important = p.row.kind === 'seg' && p.row.seg.important;
  const flash = p.row.kind === 'seg' && p.row.flash;
  return (
    <div
      className={`pane-row single${p.last ? ' is-now' : ''}${important ? ' important' : ''}${flash ? ' flash' : ''}`}
    >
      <TargetBody row={p.row} />
    </div>
  );
}

function SourceBody(p: TwoPaneProps & { row: Row }) {
  const { row } = p;
  if (row.kind === 'partial') {
    return (
      <div className="cell">
        <div className="cell-meta">
          <span>{t(`meeting.channel.${row.channel}`)}</span>
        </div>
        <p className="cell-text draft">{row.text}</p>
      </div>
    );
  }
  const s = row.seg;
  const color = p.speakerColor(s.speakerLabel);
  return (
    <div className="cell">
      <div className="cell-meta">
        <span className="cell-time">{clock(s.tStartMs)}</span>
        <button
          type="button"
          className="speaker"
          onClick={() => p.onEditSpeaker(s)}
          title={t('meeting.speakerEdit.open')}
        >
          <span className={`spk-bar${color === null ? '' : ` spk-${color}`}`} aria-hidden="true" />
          {p.speakerName(s.speakerLabel)}
        </button>
        <span>{t(`meeting.channel.${s.sourceChannel}`)}</span>
        {s.lowConfidence && (
          <span className="status warn">
            <TriangleAlert size={14} aria-hidden="true" />
            {t('meeting.lowConfidence')}
          </span>
        )}
        {s.textEdited && (
          <span className="status info" data-testid="text-edited">
            <PencilLine size={13} aria-hidden="true" />
            {t('history.edited')}
          </span>
        )}
        <span className="sp" />
        {p.onEditSegment && (
          <button
            type="button"
            className="icon-btn"
            aria-label={t('history.editSegment', { time: clock(s.tStartMs) })}
            title={t('history.editSegmentShort')}
            onClick={() => p.onEditSegment?.(s)}
          >
            <PencilLine size={14} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className={`icon-btn mark${s.important ? ' on' : ''}`}
          aria-pressed={s.important}
          aria-label={t(s.important ? 'meeting.unmark' : 'meeting.mark')}
          title={t(s.important ? 'meeting.unmark' : 'meeting.mark')}
          onClick={() => p.onToggleImportant(s)}
        >
          <Flag size={14} aria-hidden="true" fill={s.important ? 'currentColor' : 'none'} />
          {s.important && <span>{t('meeting.marked')}</span>}
        </button>
      </div>
      <p className="cell-text" lang={htmlLang(s.lang)}>
        {s.text}
      </p>
    </div>
  );
}

function TargetBody({ row }: { row: Row }) {
  if (row.kind === 'partial') {
    return (
      <div className="cell">
        <div className="cell-meta" />
        {row.translation && <p className="cell-text draft">{row.translation}</p>}
      </div>
    );
  }
  const s = row.seg;
  return (
    <div className="cell">
      <div className="cell-meta" />
      <TranslationBody s={s} draft={row.draft} />
    </div>
  );
}

const VERIFY_LABEL = {
  unchecked: { key: 'meeting.translation.machine', tone: 'muted', Icon: Clock },
  checked: { key: 'meeting.translation.checked', tone: 'ok', Icon: CircleCheck },
  fixed: { key: 'meeting.translation.fixed', tone: 'info', Icon: PencilLine },
} as const;

/** FR-TRN-018, 020: bản dịch hiện tại + trạng thái kiểm tra; câu đã sửa xem được bản máy ban đầu. */
function TranslationBody({ s, draft }: { s: LiveSegment; draft: string | undefined }) {
  const [showMt, setShowMt] = useState(false);
  if (s.translationEdited && s.translation) {
    // FR-HIS-006, 007: bản dịch người dùng sửa tay.
    return (
      <>
        <p className="cell-text">{s.translation}</p>
        <p className="status info cell-note" data-testid="verify-status">
          <PencilLine size={13} aria-hidden="true" />
          {t('history.editedByUser')}
        </p>
      </>
    );
  }
  if (s.translationState === 'done' && s.translation) {
    const v = VERIFY_LABEL[s.verifyStatus];
    return (
      <>
        <p className="cell-text">{s.translation}</p>
        <p className={`status ${v.tone} cell-note`} data-testid="verify-status">
          <v.Icon size={13} aria-hidden="true" />
          {t(v.key)}
          {s.verifyStatus === 'fixed' && s.translationMt && (
            <button type="button" className="link-btn" aria-expanded={showMt} onClick={() => setShowMt((x) => !x)}>
              {t(showMt ? 'meeting.translation.hideMt' : 'meeting.translation.showMt')}
            </button>
          )}
        </p>
        {showMt && s.translationMt && (
          <p className="cell-mt">
            <span className="sr-only">{t('meeting.translation.mtLabel')}: </span>
            {s.translationMt}
          </p>
        )}
      </>
    );
  }
  if (s.translationState === 'pending' && draft) return <p className="cell-text draft">{draft}</p>;
  const state = s.translationState === 'done' ? 'failed' : s.translationState;
  const key: MessageKey = `meeting.translation.${state}`;
  const Icon = state === 'skipped' ? CircleSlash : state === 'failed' ? CircleAlert : LoaderCircle;
  return (
    <p className={`status ${state === 'failed' ? 'warn' : 'muted'} cell-note`}>
      <Icon size={13} aria-hidden="true" className={state === 'pending' ? 'spin' : undefined} />
      {t(key)}
    </p>
  );
}
