import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CircleAlert, LoaderCircle, RefreshCw } from 'lucide-react';
import type { LiveSegment } from '@shared/meeting-live';
import { t } from '../i18n';
import { clock } from '../meeting/TwoPane';

/**
 * FR-HIS-005..007: sửa lời gốc / bản dịch của một câu. Sửa lời gốc thì cho chọn dịch lại bằng Claude Code;
 * để trống = quay về nội dung máy tạo.
 */
export function EditSegmentDialog(props: {
  seg: LiveSegment;
  onClose: () => void;
  onSaved: (seg: LiveSegment) => void;
}) {
  const { seg, onClose } = props;
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(seg.text);
  const [translation, setTranslation] = useState(seg.translation ?? '');
  const [busy, setBusy] = useState<'save' | 'retranslate' | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  const textChanged = text.trim() !== seg.text;
  const canRetranslate = textChanged && seg.translationState !== 'skipped';

  const save = async (retranslate: boolean) => {
    setBusy(retranslate ? 'retranslate' : 'save');
    setFailed(null);
    let latest = seg;
    if (textChanged) latest = (await window.api.invoke('segment:edit-text', seg.id, text)) ?? latest;
    if (!retranslate && translation.trim() !== (seg.translation ?? '')) {
      latest = (await window.api.invoke('segment:edit-translation', seg.id, translation)) ?? latest;
    }
    props.onSaved(latest);
    if (retranslate) {
      const res = await window.api.invoke('segment:retranslate', seg.id);
      if (!res.ok) {
        setBusy(null);
        setFailed(
          t('history.editDialog.retranslateFailed', {
            reason:
              res.code === 'not-found' ? t('meeting.verifyReasons.error') : t(`meeting.verifyReasons.${res.code}`),
          }),
        );
        return;
      }
      props.onSaved(res.segment);
    }
    onClose();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void save(false);
  };

  return (
    <dialog ref={ref} className="confirm-dialog edit-dialog" aria-labelledby="edit-dialog-title" onClose={onClose}>
      <form className="panel" onSubmit={submit}>
        <div className="panel-head">
          <h2 id="edit-dialog-title">{t('history.editDialog.title', { time: clock(seg.tStartMs) })}</h2>
        </div>
        <div className="panel-body">
          <div className="field">
            <label className="label" htmlFor="edit-source">
              {t('history.editDialog.source')}
            </label>
            <textarea
              id="edit-source"
              className="input"
              rows={3}
              maxLength={5000}
              lang={seg.lang?.split('-')[0]}
              value={text}
              autoFocus
              onChange={(e) => setText(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="edit-translation">
              {t('history.editDialog.translation')}
            </label>
            <textarea
              id="edit-translation"
              className="input"
              rows={3}
              maxLength={5000}
              value={translation}
              disabled={busy === 'retranslate'}
              onChange={(e) => setTranslation(e.target.value)}
            />
          </div>
          <p className="hint">
            {canRetranslate ? t('history.editDialog.retranslateHint') : t('history.editDialog.hint')}
          </p>
          {failed && (
            <div className="notice bad" role="alert" data-testid="retranslate-error">
              <CircleAlert size={16} aria-hidden="true" />
              <p>{failed}</p>
            </div>
          )}
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            {t('history.editDialog.cancel')}
          </button>
          {canRetranslate && (
            <button type="button" className="btn" disabled={busy !== null} onClick={() => void save(true)}>
              {busy === 'retranslate' ? (
                <LoaderCircle size={15} className="spin" aria-hidden="true" />
              ) : (
                <RefreshCw size={15} aria-hidden="true" />
              )}
              {busy === 'retranslate' ? t('history.editDialog.retranslating') : t('history.editDialog.saveRetranslate')}
            </button>
          )}
          <button type="submit" className="btn primary" disabled={busy !== null}>
            {t('history.editDialog.save')}
          </button>
        </div>
      </form>
    </dialog>
  );
}
