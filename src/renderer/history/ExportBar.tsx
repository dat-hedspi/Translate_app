import { useState } from 'react';
import { CircleAlert, CircleCheck, FileDown, TriangleAlert } from 'lucide-react';
import type { ExportResult } from '@shared/export';
import { t } from '../i18n';

/**
 * C14: xuất Word (FR-EXP-001..007). Chọn memo / bản ghi, main mở hộp chọn nơi lưu.
 * Lỗi ghi file → cho chọn nơi khác; chưa có memo → nút sang tab Memo để tạo.
 */
export function ExportBar(props: { meetingId: string; ended: boolean; onClose: () => void; onCreateMemo: () => void }) {
  const [memo, setMemo] = useState(true);
  const [transcript, setTranscript] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ExportResult | null>(null);

  const run = async () => {
    setBusy(true);
    setResult(await window.api.invoke('export:docx', props.meetingId, { memo, transcript }));
    setBusy(false);
  };

  const failed = result && !result.ok && result.reason !== 'canceled' ? result.reason : null;

  return (
    <div className="board-foot export-bar" data-testid="export-bar">
      <fieldset className="export-choice">
        <legend className="label">{t('export.title')}</legend>
        <label>
          <input type="checkbox" checked={memo} onChange={(e) => setMemo(e.target.checked)} />
          {t('export.memo')}
        </label>
        <label>
          <input type="checkbox" checked={transcript} onChange={(e) => setTranscript(e.target.checked)} />
          {t('export.transcript')}
        </label>
      </fieldset>
      {!props.ended && (
        <p className="status warn" id="export-blocked">
          <TriangleAlert size={16} aria-hidden="true" />
          {t('export.notEnded')}
        </p>
      )}
      {result?.ok && (
        <p className="status ok" role="status" data-testid="export-result">
          <CircleCheck size={16} aria-hidden="true" />
          {t('export.done', { name: result.fileName })}
        </p>
      )}
      {failed && (
        <div className="notice bad" role="alert" data-testid="export-result">
          <CircleAlert size={16} aria-hidden="true" />
          <p>
            {t(
              failed === 'no-memo'
                ? 'export.noMemo'
                : failed === 'write-failed'
                  ? 'export.writeFailed'
                  : failed === 'nothing'
                    ? 'export.nothing'
                    : failed === 'not-ended'
                      ? 'export.notEnded'
                      : 'export.notFound',
            )}
          </p>
          {failed === 'no-memo' && (
            <button type="button" className="btn" onClick={props.onCreateMemo}>
              {t('export.createMemo')}
            </button>
          )}
        </div>
      )}
      <span className="sp" />
      <button type="button" className="btn" onClick={props.onClose}>
        {t('export.cancel')}
      </button>
      <button
        type="button"
        className="btn primary"
        disabled={busy || !props.ended || (!memo && !transcript)}
        aria-describedby={props.ended ? undefined : 'export-blocked'}
        onClick={() => void run()}
      >
        <FileDown size={15} aria-hidden="true" />
        {failed === 'write-failed' ? t('export.chooseOther') : t('export.submit')}
      </button>
    </div>
  );
}
