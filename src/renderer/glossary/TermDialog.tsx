import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CircleAlert } from 'lucide-react';
import type { GlossaryInfo, TermInputView, TermView } from '@shared/glossary';
import { MEETING_LANGUAGES, type MeetingLanguage } from '@shared/meeting';
import { t } from '../i18n';

const COL = { 'vi-VN': 'vi', 'en-US': 'en', 'ja-JP': 'ja' } as const;

/**
 * FR-GLO-003..005 (thêm / sửa thuật ngữ) và FR-GLO-013 (thêm từ đoạn bôi đen: điền sẵn thuật ngữ gốc, ngôn ngữ,
 * cho chọn bộ). Ô dịch trùng ngôn ngữ gốc được ẩn.
 */
export function TermDialog(props: {
  title: string;
  /** Sửa thuật ngữ có sẵn. */
  term?: TermView;
  initial?: { src: string; srcLang: MeetingLanguage };
  /** Có thì cho chọn bộ (thêm từ đoạn bôi đen); không thì dùng `glossaryId`. */
  sets?: GlossaryInfo[];
  glossaryId?: number;
  onClose: () => void;
  onSaved: (term: TermView, glossaryId: number) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const base = props.term;
  const [form, setForm] = useState<TermInputView>({
    src: base?.src ?? props.initial?.src ?? '',
    srcLang: base?.srcLang ?? props.initial?.srcLang ?? 'ja-JP',
    vi: base?.vi ?? '',
    en: base?.en ?? '',
    ja: base?.ja ?? '',
  });
  const [setId, setSetId] = useState<number | null>(props.glossaryId ?? props.sets?.[0]?.id ?? null);
  const [error, setError] = useState<'invalid' | 'duplicate' | null>(null);

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (setId === null) return;
    const res = base
      ? await window.api.invoke('glossary:update-term', base.id, form)
      : await window.api.invoke('glossary:add-term', setId, form);
    if (!res.ok) {
      setError(res.reason === 'duplicate' ? 'duplicate' : 'invalid');
      return;
    }
    props.onSaved(res.term, setId);
    props.onClose();
  };

  const noSets = props.sets !== undefined && props.sets.length === 0;

  return (
    <dialog
      ref={ref}
      className="confirm-dialog term-dialog"
      aria-labelledby="term-dialog-title"
      onClose={props.onClose}
    >
      <form className="panel" onSubmit={(e) => void submit(e)}>
        <div className="panel-head">
          <h2 id="term-dialog-title">{props.title}</h2>
        </div>
        <div className="panel-body">
          {noSets ? (
            <p>{t('glossary.noSetForAdd')}</p>
          ) : (
            <>
              {props.sets && (
                <div className="field">
                  <label className="label" htmlFor="term-set">
                    {t('glossary.targetSet')}
                  </label>
                  <select
                    id="term-set"
                    className="input"
                    value={setId ?? ''}
                    onChange={(e) => setSetId(Number(e.target.value))}
                  >
                    {props.sets.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="fields-2">
                <div className="field">
                  <label className="label" htmlFor="term-src">
                    {t('glossary.cols.src')}
                  </label>
                  <input
                    id="term-src"
                    className="input"
                    value={form.src}
                    maxLength={300}
                    autoFocus
                    lang={COL[form.srcLang]}
                    onChange={(e) => setForm((f) => ({ ...f, src: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="term-lang">
                    {t('glossary.cols.lang')}
                  </label>
                  <select
                    id="term-lang"
                    className="input"
                    value={form.srcLang}
                    onChange={(e) => setForm((f) => ({ ...f, srcLang: e.target.value as MeetingLanguage }))}
                  >
                    {MEETING_LANGUAGES.map((l) => (
                      <option key={l} value={l}>
                        {t(`lang.${l}.name`)}
                      </option>
                    ))}
                  </select>
                </div>
                {MEETING_LANGUAGES.filter((l) => l !== form.srcLang).map((l) => (
                  <div className="field" key={l}>
                    <label className="label" htmlFor={`term-${COL[l]}`}>
                      {t(`glossary.cols.${COL[l]}`)}
                    </label>
                    <input
                      id={`term-${COL[l]}`}
                      className="input"
                      value={form[COL[l]]}
                      maxLength={300}
                      lang={COL[l]}
                      onChange={(e) => setForm((f) => ({ ...f, [COL[l]]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
              {error && (
                <div className="notice bad" role="alert">
                  <CircleAlert size={16} aria-hidden="true" />
                  <p>{t(error === 'duplicate' ? 'glossary.termDuplicate' : 'glossary.termInvalid')}</p>
                </div>
              )}
            </>
          )}
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={props.onClose}>
            {t('glossary.cancel')}
          </button>
          {!noSets && (
            <button type="submit" className="btn primary">
              {t('glossary.save')}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
