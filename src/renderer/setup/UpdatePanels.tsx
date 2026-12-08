import { useEffect, useState } from 'react';
import {
  CircleAlert,
  CircleCheck,
  Download,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import type { UpdateState } from '@shared/update';
import { t } from '../i18n';

/** Trạng thái cập nhật từ main, cập nhật theo sự kiện `update:state`. */
export function useUpdateState(): UpdateState | null {
  const [state, setState] = useState<UpdateState | null>(null);
  useEffect(() => {
    void window.api.invoke('update:get-state').then(setState);
    return window.api.on('update:state', setState);
  }, []);
  return state;
}

/** C16: FR-SYS-002..005. */
export function UpdatePanel() {
  const st = useUpdateState();
  const [blocked, setBlocked] = useState(false);
  if (!st) return null;
  const v = st.version ?? '';
  const text =
    st.phase === 'error' && st.error === 'network'
      ? t('update.errorNetwork')
      : t(`update.phase.${st.phase}`, { v, p: st.percent ?? 0 });
  const tone = st.phase === 'error' ? 'bad' : st.phase === 'available' || st.phase === 'ready' ? 'ok' : 'muted';
  const Icon =
    st.phase === 'error'
      ? CircleAlert
      : st.phase === 'checking' || st.phase === 'downloading'
        ? LoaderCircle
        : CircleCheck;

  const act = async (channel: 'update:download' | 'update:install') => {
    const r = await window.api.invoke(channel);
    setBlocked(!r.ok && r.reason === 'meeting');
  };

  return (
    <section className="panel" aria-labelledby="update-title">
      <div className="panel-head">
        <span className="code">{t('update.code')}</span>
        <h2 id="update-title">{t('update.title')}</h2>
        <span className="sub num">{t('update.current', { v: st.current })}</span>
      </div>
      <div className="panel-body">
        <p className={`status ${tone}`} data-testid="update-status">
          <Icon size={16} aria-hidden="true" className={Icon === LoaderCircle ? 'spin' : undefined} />
          {text}
        </p>
        {st.manualOnly && st.phase === 'available' && <p className="hint">{t('update.manualHint')}</p>}
        {blocked && (
          <div className="notice warn" role="alert">
            <TriangleAlert size={16} aria-hidden="true" />
            <p>{t('update.meeting')}</p>
          </div>
        )}
        <div className="row update-actions">
          {st.phase !== 'unsupported' && (
            <button
              type="button"
              className="btn"
              disabled={['checking', 'downloading', 'ready'].includes(st.phase)}
              onClick={() => void window.api.invoke('update:check')}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {t('update.check')}
            </button>
          )}
          {(st.phase === 'available' || (st.phase === 'error' && st.version)) && (
            <button type="button" className="btn primary" onClick={() => void act('update:download')}>
              {st.manualOnly ? (
                <ExternalLink size={15} aria-hidden="true" />
              ) : (
                <Download size={15} aria-hidden="true" />
              )}
              {st.manualOnly ? t('update.downloadManual') : t('update.download')}
            </button>
          )}
          {st.phase === 'ready' && (
            <button type="button" className="btn primary" onClick={() => void act('update:install')}>
              <RefreshCw size={15} aria-hidden="true" />
              {t('update.install')}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

/** C16: FR-SYS-009 thay thế trên macOS / Linux (TBD-13); Windows cũng dùng được. */
export function WipePanel() {
  const [confirm, setConfirm] = useState(false);
  const [blocked, setBlocked] = useState(false);
  return (
    <section className="panel" aria-labelledby="wipe-title">
      <div className="panel-head">
        <span className="code">{t('wipe.code')}</span>
        <h2 id="wipe-title">{t('wipe.title')}</h2>
      </div>
      <div className="panel-body">
        <p className="hint tight">{t('wipe.help')}</p>
        {blocked && (
          <div className="notice warn" role="alert">
            <TriangleAlert size={16} aria-hidden="true" />
            <p>{t('wipe.meeting')}</p>
          </div>
        )}
        {confirm ? (
          <div className="row wipe-confirm">
            <div className="notice warn" role="alertdialog" aria-labelledby="wipe-confirm-text">
              <TriangleAlert size={16} aria-hidden="true" />
              <p id="wipe-confirm-text">{t('wipe.confirm')}</p>
            </div>
            <button type="button" className="btn" autoFocus onClick={() => setConfirm(false)}>
              {t('wipe.cancel')}
            </button>
            <button
              type="button"
              className="btn danger"
              onClick={() =>
                void window.api.invoke('data:wipe-all').then((r) => {
                  setConfirm(false);
                  setBlocked(!r.ok);
                })
              }
            >
              <Trash2 size={15} aria-hidden="true" />
              {t('wipe.yes')}
            </button>
          </div>
        ) : (
          <div className="row">
            <button type="button" className="btn danger" onClick={() => setConfirm(true)}>
              <Trash2 size={15} aria-hidden="true" />
              {t('wipe.button')}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
