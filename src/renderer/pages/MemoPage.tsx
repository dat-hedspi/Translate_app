import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  CircleAlert,
  ClipboardCopy,
  ClipboardPaste,
  FileText,
  LoaderCircle,
  PencilLine,
  RefreshCw,
  Save,
  TriangleAlert,
} from 'lucide-react';
import type { LiveSegment, SpeakerName } from '@shared/meeting-live';
import { formatClock, type MemoView } from '@shared/memo';
import { t } from '../i18n';
import { MemoMarkdown } from '../memo/MemoMarkdown';

/**
 * C12: memo cuộc họp (FR-MEMO-001..013). Trái: memo (xem / sửa); phải: bản ghi, bấm mốc trong memo thì
 * cuộn tới câu tương ứng (FR-MEMO-007). Tạo memo chạy ở main, trạng thái về qua `memo:update`.
 */
export function MemoPanel({
  meetingId,
  head,
}: {
  meetingId: string;
  /** Đầu bảng (màn Memo riêng); màn Chi tiết dùng đầu bảng của nó. */
  head?: (memo: MemoView | null) => ReactNode;
}) {
  const [memo, setMemo] = useState<MemoView | null>(null);
  const [segments, setSegments] = useState<LiveSegment[]>([]);
  const [speakers, setSpeakers] = useState<SpeakerName[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [flash, setFlash] = useState<'copied' | 'saved' | 'pasteEmpty' | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    let alive = true;
    void Promise.all([
      window.api.invoke('memo:get', meetingId),
      window.api.invoke('meeting:list-segments', meetingId),
      window.api.invoke('speaker:list', meetingId),
    ]).then(([m, segs, sps]) => {
      if (!alive) return;
      setMemo(m);
      setSegments(segs);
      setSpeakers(sps);
    });
    const off = window.api.on('memo:update', (v) => {
      if (v.meetingId === meetingId) setMemo(v);
    });
    return () => {
      alive = false;
      off();
    };
  }, [meetingId]);

  // Kiểm tra bù có thể đổi bản dịch: tạo xong memo thì đọc lại bản ghi.
  const status = memo?.status;
  useEffect(() => {
    if (status === 'ready' || status === 'failed') {
      void window.api.invoke('meeting:list-segments', meetingId).then(setSegments);
    }
  }, [status, meetingId]);

  const speakerName = useCallback(
    (label: string | null) => {
      if (label === null) return t('meeting.unknownSpeaker');
      const i = speakers.findIndex((s) => s.label === label);
      return speakers[i]?.displayName || t('meeting.speaker', { n: (i < 0 ? speakers.length : i) + 1 });
    },
    [speakers],
  );

  const jump = useCallback(
    (ms: number) => {
      if (segments.length === 0) return;
      // Mốc trong memo là giây đầu của câu (bản ghi gửi Claude làm tròn xuống giây): lấy câu đầu tiên từ mốc đó.
      const pick = segments.find((s) => Math.floor(s.tStartMs / 1000) * 1000 >= ms) ?? segments[segments.length - 1];
      if (!pick) return;
      setTarget(pick.id);
      const el = listRef.current?.querySelector<HTMLElement>(`[data-seg="${pick.id}"]`);
      el?.scrollIntoView({ block: 'center' });
      el?.focus({ preventScroll: true });
    },
    [segments],
  );

  const show = (f: typeof flash) => {
    setFlash(f);
    window.setTimeout(() => setFlash((cur) => (cur === f ? null : cur)), 4000);
  };

  const generate = async (force: boolean) => {
    const res = await window.api.invoke('memo:generate', meetingId, { force });
    if (res?.ok) setMemo(res.memo);
    else if (res?.reason === 'needs-confirm') setConfirmRegen(true);
  };

  const save = async () => {
    if (editing === null) return;
    const v = await window.api.invoke('memo:save', meetingId, editing);
    if (v) {
      setMemo(v);
      setEditing(null);
      show('saved');
    }
  };

  const paste = async () => {
    const res = await window.api.invoke('memo:paste', meetingId, pasteText);
    if (res?.ok) {
      setMemo(res.memo);
      setPasteText('');
    } else show('pasteEmpty');
  };

  const copyPrompt = async () => {
    if (await window.api.invoke('memo:copy-prompt', meetingId)) show('copied');
  };

  const generating = memo?.status === 'generating';
  const hasMemo = memo?.markdown != null;
  const reason = memo?.error ? t(`meeting.verifyReasons.${memo.error}`) : '';

  return (
    <>
      {head?.(memo)}
      <div className="memo-cols">
        <div className="memo-main" data-testid="memo-main">
          {generating && (
            <div className="notice info" role="status" data-testid="memo-generating">
              <LoaderCircle size={16} className="spin" aria-hidden="true" />
              <p>{t('memo.page.generating')}</p>
            </div>
          )}
          {memo?.status === 'failed' && (
            <div className="notice bad" role="alert" data-testid="memo-error">
              <CircleAlert size={16} aria-hidden="true" />
              <p>
                {t('memo.page.failed', { reason })} {hasMemo && t('memo.page.failedKeep')}
              </p>
            </div>
          )}
          {memo?.status === 'none' && (
            <div className="notice info" role="status">
              <FileText size={16} aria-hidden="true" />
              <p>{memo.meeting.status === 'ended' ? t('memo.page.none') : t('memo.page.notEnded')}</p>
            </div>
          )}
          {flash === 'saved' && (
            <div className="notice ok" role="status">
              <Save size={16} aria-hidden="true" />
              <p>{t('memo.page.saved')}</p>
            </div>
          )}

          {editing !== null ? (
            <div className="memo-editor">
              <label className="label" htmlFor="memo-edit">
                {t('memo.page.editorLabel')}
              </label>
              <textarea
                id="memo-edit"
                className="input"
                value={editing}
                onChange={(e) => setEditing(e.target.value)}
                spellCheck={false}
              />
            </div>
          ) : (
            hasMemo && <MemoMarkdown text={memo.markdown ?? ''} onJump={jump} />
          )}

          {memo?.status === 'failed' && (
            <section className="memo-fallback" aria-labelledby="memo-fallback-title" data-testid="memo-fallback">
              <h2 id="memo-fallback-title">{t('memo.page.fallbackTitle')}</h2>
              <p className="hint">{t('memo.page.fallbackHelp')}</p>
              <div className="row">
                <button type="button" className="btn" onClick={() => void copyPrompt()}>
                  <ClipboardCopy size={15} aria-hidden="true" />
                  {t('memo.page.copyPrompt')}
                </button>
                {flash === 'copied' && (
                  <span className="status ok" role="status">
                    {t('memo.page.copied')}
                  </span>
                )}
              </div>
              <label className="label" htmlFor="memo-paste">
                {t('memo.page.pasteLabel')}
              </label>
              <textarea
                id="memo-paste"
                className="input"
                rows={6}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
              />
              <div className="row">
                <button type="button" className="btn" onClick={() => void paste()}>
                  <ClipboardPaste size={15} aria-hidden="true" />
                  {t('memo.page.pasteSubmit')}
                </button>
                {flash === 'pasteEmpty' && (
                  <span className="status warn" role="status">
                    {t('memo.page.pasteEmpty')}
                  </span>
                )}
              </div>
            </section>
          )}
        </div>

        <section className="memo-transcript" aria-labelledby="memo-transcript-title">
          <h2 id="memo-transcript-title" className="memo-side-title">
            {t('memo.page.transcript')}
          </h2>
          <ol ref={listRef} data-testid="memo-transcript">
            {segments.map((s) => (
              <li
                key={s.id}
                data-seg={s.id}
                tabIndex={-1}
                className={`${s.important ? 'important ' : ''}${target === s.id ? 'is-target' : ''}`}
              >
                <div className="cell-meta">
                  <span className="cell-time">{formatClock(s.tStartMs)}</span>
                  <span>{speakerName(s.speakerLabel)}</span>
                </div>
                <p lang={s.lang?.split('-')[0]}>{s.text}</p>
                {s.translation && <p className="tr">{s.translation}</p>}
              </li>
            ))}
          </ol>
        </section>
      </div>

      {confirmRegen ? (
        <div className="board-foot">
          <div className="notice warn" role="alertdialog" aria-labelledby="regen-text">
            <TriangleAlert size={16} aria-hidden="true" />
            <p id="regen-text">{t('memo.page.regenerateConfirm')}</p>
          </div>
          <span className="sp" />
          <button type="button" className="btn" autoFocus onClick={() => setConfirmRegen(false)}>
            {t('memo.page.cancel')}
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              setConfirmRegen(false);
              setEditing(null);
              void generate(true);
            }}
          >
            <RefreshCw size={15} aria-hidden="true" />
            {t('memo.page.regenerateYes')}
          </button>
        </div>
      ) : editing !== null ? (
        <div className="board-foot">
          <span className="sp" />
          <button type="button" className="btn" onClick={() => setEditing(null)}>
            {t('memo.page.cancel')}
          </button>
          <button type="button" className="btn primary" onClick={() => void save()}>
            <Save size={15} aria-hidden="true" />
            {t('memo.page.save')}
          </button>
        </div>
      ) : (
        <div className="board-foot">
          {hasMemo && (
            <button type="button" className="btn" disabled={generating} onClick={() => setEditing(memo.markdown)}>
              <PencilLine size={15} aria-hidden="true" />
              {t('memo.page.edit')}
            </button>
          )}
          <span className="sp" />
          {memo?.meeting.status === 'ended' && !generating && (
            <button
              type="button"
              className={hasMemo ? 'btn' : 'btn primary'}
              onClick={() => (hasMemo ? setConfirmRegen(true) : void generate(false))}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {hasMemo
                ? t('memo.page.regenerate')
                : memo.status === 'failed'
                  ? t('memo.page.retry')
                  : t('memo.page.create')}
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** C12: màn memo sau khi kết thúc họp (FR-MEMO-001). */
export function MemoPage({ meetingId, onBack }: { meetingId: string; onBack: () => void }) {
  return (
    <main className="page memo-page">
      <section className="panel memo-board" aria-labelledby="memo-title">
        <MemoPanel
          meetingId={meetingId}
          head={(memo) => (
            <div className="panel-head board-head">
              <span className="code">{t('memo.page.code')}</span>
              <h1 id="memo-title" className="board-title">
                {t('memo.page.heading')}
                <span className="memo-name">{memo?.meeting.name ?? ''}</span>
              </h1>
              {memo?.edited && <span className="status">{t('memo.page.editedBadge')}</span>}
              <span className="sp" />
              <button type="button" className="btn" onClick={onBack}>
                {t('memo.page.back')}
              </button>
            </div>
          )}
        />
      </section>
    </main>
  );
}
