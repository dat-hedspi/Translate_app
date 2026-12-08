import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CircleAlert, CircleCheck, FileDown, FileUp, PencilLine, Plus, Trash2, TriangleAlert } from 'lucide-react';
import type { FileResult, GlossaryInfo, ImportResult, TermView } from '@shared/glossary';
import { t } from '../i18n';
import { TermDialog } from '../glossary/TermDialog';

type Notice = { tone: 'ok' | 'bad' | 'warn'; text: string; rows?: string[] };

const LANG_CODE = { 'vi-VN': 'VI', 'en-US': 'EN', 'ja-JP': 'JA' } as const;

/** C10: quản lý bộ từ điển và thuật ngữ, nhập / xuất Excel (FR-GLO-001..005, 009..012). */
export function GlossaryPage() {
  const [sets, setSets] = useState<GlossaryInfo[]>([]);
  const [current, setCurrent] = useState<number | null>(null);
  const [terms, setTerms] = useState<TermView[]>([]);
  const [newName, setNewName] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [dialog, setDialog] = useState<{ term?: TermView } | null>(null);

  const reloadSets = useCallback(async () => {
    const list = await window.api.invoke('glossary:list');
    setSets(list);
    return list;
  }, []);
  const reloadTerms = useCallback(async (id: number) => {
    setTerms(await window.api.invoke('glossary:list-terms', id));
  }, []);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const list = await window.api.invoke('glossary:list');
      const first = list[0];
      const firstTerms = first ? await window.api.invoke('glossary:list-terms', first.id) : [];
      if (!alive) return;
      setSets(list);
      setCurrent(first?.id ?? null);
      setTerms(firstTerms);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const select = (id: number) => {
    setCurrent(id);
    setRenaming(null);
    setConfirmDelete(false);
    setNotice(null);
    void reloadTerms(id);
  };

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const r = await window.api.invoke('glossary:create', newName);
    if (!r.ok) {
      setCreateError(t(r.reason === 'duplicate' ? 'glossary.nameDuplicate' : 'glossary.nameEmpty'));
      return;
    }
    setCreateError(null);
    setNewName('');
    await reloadSets();
    select(r.glossary.id);
  };

  const rename = async (e: FormEvent) => {
    e.preventDefault();
    if (current === null || renaming === null) return;
    const r = await window.api.invoke('glossary:rename', current, renaming);
    if (!r.ok) {
      setNotice({ tone: 'bad', text: t(r.reason === 'duplicate' ? 'glossary.nameDuplicate' : 'glossary.nameEmpty') });
      return;
    }
    setRenaming(null);
    setNotice(null);
    await reloadSets();
  };

  const remove = async () => {
    if (current === null) return;
    await window.api.invoke('glossary:delete', current);
    setConfirmDelete(false);
    const list = await reloadSets();
    const next = list[0]?.id ?? null;
    setCurrent(next);
    if (next !== null) void reloadTerms(next);
    else setTerms([]);
  };

  const fileNotice = (r: FileResult) => {
    if (r.ok) setNotice({ tone: 'ok', text: t('glossary.saved', { name: r.fileName }) });
    else if (r.reason === 'write-failed') setNotice({ tone: 'bad', text: t('glossary.writeFailed') });
  };

  const importNotice = (r: ImportResult) => {
    if (r.ok) {
      const rows = r.errors.map((e) =>
        t('glossary.rowError', { row: e.row, reason: t(`glossary.reasons.${e.reason}`) }),
      );
      setNotice({
        tone: r.errors.length ? 'warn' : 'ok',
        text: `${t('glossary.imported', { n: r.added })}${r.errors.length ? ` ${t('glossary.importErrors', { n: r.errors.length })}` : ''}`,
        rows,
      });
    } else if (r.reason === 'bad-template') setNotice({ tone: 'bad', text: t('glossary.badTemplate') });
    else if (r.reason === 'unreadable') setNotice({ tone: 'bad', text: t('glossary.unreadable') });
  };

  const deleteTerm = async (term: TermView) => {
    await window.api.invoke('glossary:delete-term', term.id);
    if (current !== null) await reloadTerms(current);
    await reloadSets();
  };

  const set = sets.find((g) => g.id === current) ?? null;

  return (
    <main className="page glossary-page">
      <div className="page-title-row">
        <div>
          <h1 className="page-title">{t('glossary.heading')}</h1>
          <p className="page-lead">{t('glossary.lead')}</p>
        </div>
        <span className="sp" />
        <button
          type="button"
          className="btn"
          onClick={() => void window.api.invoke('glossary:save-template').then(fileNotice)}
        >
          <FileDown size={15} aria-hidden="true" />
          {t('glossary.template')}
        </button>
      </div>

      <div className="glossary-cols">
        <section className="panel" aria-labelledby="sets-title">
          <div className="panel-head">
            <h2 id="sets-title">{t('glossary.sets')}</h2>
          </div>
          <form className="panel-body glossary-create" onSubmit={(e) => void create(e)}>
            <label className="sr-only" htmlFor="new-set">
              {t('glossary.newSet')}
            </label>
            <input
              id="new-set"
              className="input"
              placeholder={t('glossary.newSet')}
              value={newName}
              maxLength={100}
              onChange={(e) => setNewName(e.target.value)}
            />
            <button type="submit" className="btn">
              <Plus size={15} aria-hidden="true" />
              {t('glossary.create')}
            </button>
            {createError && (
              <p className="status bad" role="alert">
                <CircleAlert size={16} aria-hidden="true" />
                {createError}
              </p>
            )}
          </form>
          {sets.length === 0 ? (
            <p className="glossary-empty">{t('glossary.empty')}</p>
          ) : (
            <ul className="glossary-sets">
              {sets.map((g) => (
                <li key={g.id}>
                  <button
                    type="button"
                    aria-current={g.id === current ? 'true' : undefined}
                    onClick={() => select(g.id)}
                  >
                    <span className="name">{g.name}</span>
                    <span className="desc num">{t('glossary.termCount', { n: g.termCount })}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel glossary-terms" aria-labelledby="terms-title">
          {set === null ? (
            <p className="glossary-empty">{t('glossary.pick')}</p>
          ) : (
            <>
              <div className="panel-head">
                {renaming === null ? (
                  <>
                    <h2 id="terms-title">{set.name}</h2>
                    <span className="sub num">{t('glossary.termCount', { n: set.termCount })}</span>
                    <span className="sp" />
                    <button type="button" className="btn" onClick={() => setRenaming(set.name)}>
                      {t('glossary.rename')}
                    </button>
                    <button type="button" className="btn danger" onClick={() => setConfirmDelete(true)}>
                      <Trash2 size={15} aria-hidden="true" />
                      {t('glossary.delete')}
                    </button>
                  </>
                ) : (
                  <form className="glossary-rename" onSubmit={(e) => void rename(e)}>
                    <label className="sr-only" htmlFor="rename-set">
                      {t('glossary.rename')}
                    </label>
                    <input
                      id="rename-set"
                      className="input"
                      value={renaming}
                      maxLength={100}
                      autoFocus
                      onChange={(e) => setRenaming(e.target.value)}
                    />
                    <button type="submit" className="btn primary">
                      {t('glossary.renameSave')}
                    </button>
                    <button type="button" className="btn" onClick={() => setRenaming(null)}>
                      {t('glossary.cancel')}
                    </button>
                  </form>
                )}
              </div>

              {confirmDelete && (
                <div className="board-foot">
                  <div className="notice warn" role="alertdialog" aria-labelledby="del-set-text">
                    <TriangleAlert size={16} aria-hidden="true" />
                    <p id="del-set-text">{t('glossary.deleteConfirm', { name: set.name, n: set.termCount })}</p>
                  </div>
                  <span className="sp" />
                  <button type="button" className="btn" autoFocus onClick={() => setConfirmDelete(false)}>
                    {t('glossary.cancel')}
                  </button>
                  <button type="button" className="btn danger" onClick={() => void remove()}>
                    <Trash2 size={15} aria-hidden="true" />
                    {t('glossary.deleteYes')}
                  </button>
                </div>
              )}

              <div className="glossary-actions">
                <button type="button" className="btn primary" onClick={() => setDialog({})}>
                  <Plus size={15} aria-hidden="true" />
                  {t('glossary.addTerm')}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    void window.api.invoke('glossary:import', set.id).then(async (r) => {
                      importNotice(r);
                      await reloadTerms(set.id);
                      await reloadSets();
                    })
                  }
                >
                  <FileUp size={15} aria-hidden="true" />
                  {t('glossary.import')}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => void window.api.invoke('glossary:export', set.id).then(fileNotice)}
                >
                  <FileDown size={15} aria-hidden="true" />
                  {t('glossary.export')}
                </button>
              </div>

              {notice && (
                <div className={`notice ${notice.tone} glossary-notice`} role="status" data-testid="glossary-notice">
                  {notice.tone === 'ok' ? (
                    <CircleCheck size={16} aria-hidden="true" />
                  ) : (
                    <CircleAlert size={16} aria-hidden="true" />
                  )}
                  <div>
                    <p>{notice.text}</p>
                    {notice.rows && notice.rows.length > 0 && (
                      <ul className="import-errors">
                        {notice.rows.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {terms.length === 0 ? (
                <p className="glossary-empty">{t('glossary.noTerms')}</p>
              ) : (
                <table className="term-table" data-testid="term-table">
                  <thead>
                    <tr>
                      <th scope="col">{t('glossary.cols.src')}</th>
                      <th scope="col">{t('glossary.cols.vi')}</th>
                      <th scope="col">{t('glossary.cols.en')}</th>
                      <th scope="col">{t('glossary.cols.ja')}</th>
                      <th scope="col">
                        <span className="sr-only">{t('glossary.cols.actions')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {terms.map((term) => (
                      <tr key={term.id}>
                        <th scope="row">
                          <span className="code">{LANG_CODE[term.srcLang]}</span>
                          <span lang={term.srcLang.split('-')[0]}>{term.src}</span>
                        </th>
                        <td>{term.vi ?? ''}</td>
                        <td>{term.en ?? ''}</td>
                        <td lang="ja">{term.ja ?? ''}</td>
                        <td className="term-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={t('glossary.editTermOf', { src: term.src })}
                            onClick={() => setDialog({ term })}
                          >
                            <PencilLine size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={t('glossary.deleteTermOf', { src: term.src })}
                            onClick={() => void deleteTerm(term)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
        </section>
      </div>

      {dialog && set && (
        <TermDialog
          title={dialog.term ? t('glossary.editTerm') : t('glossary.addTerm')}
          {...(dialog.term ? { term: dialog.term } : {})}
          glossaryId={set.id}
          onClose={() => setDialog(null)}
          onSaved={() => {
            void reloadTerms(set.id);
            void reloadSets();
          }}
        />
      )}
    </main>
  );
}
