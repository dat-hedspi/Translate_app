import { useState, type FormEvent } from 'react';
import {
  CircleAlert,
  CircleCheck,
  CircleHelp,
  ExternalLink,
  KeyRound,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { maskKey, type SaveSonioxKeyResult, type SetupStatus } from '@shared/setup';
import { t } from '../i18n';
import { claudeView, sonioxView, StatusLabel, storageView } from '../setup/status-view';
import { UpdatePanel, WipePanel } from '../setup/UpdatePanels';

const SONIOX_CONSOLE_URL = 'https://console.soniox.com';
const CLAUDE_INSTALL_URL = 'https://code.claude.com/docs/en/setup';
const CLAUDE_PRIVACY_URL = 'https://claude.ai/settings/data-privacy-controls';

interface Props {
  status: SetupStatus | null;
  claudeChecking: boolean;
  onRecheckClaude: () => void;
  onChanged: () => void;
}

type Notice = { tone: 'ok' | 'warn' | 'bad'; lines: string[] };

const NOTICE_ICON: Record<Notice['tone'], LucideIcon> = { ok: CircleCheck, warn: CircleHelp, bad: CircleAlert };

function NoticeBox({ notice, testId }: { notice: Notice; testId?: string }) {
  const Icon = NOTICE_ICON[notice.tone];
  return (
    <div className={`notice ${notice.tone}`} role={notice.tone === 'bad' ? 'alert' : 'status'} data-testid={testId}>
      <Icon size={16} aria-hidden="true" />
      <div>
        {notice.lines.map((l) => (
          <p key={l}>{l}</p>
        ))}
      </div>
    </div>
  );
}

function ExtLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
      <ExternalLink size={13} aria-hidden="true" className="ext" />
    </a>
  );
}

function noticeFor(r: SaveSonioxKeyResult): Notice {
  if (r.ok) {
    return r.status.state === 'valid'
      ? { tone: 'ok', lines: [t('settings.soniox.savedValid')] }
      : { tone: 'warn', lines: [t('settings.soniox.savedUnverified')] };
  }
  switch (r.reason) {
    case 'invalid':
      return {
        tone: 'bad',
        lines: [
          t('settings.soniox.invalid'),
          t('settings.soniox.invalidReason', { detail: r.detail }),
          t('settings.soniox.invalidHelp'),
        ],
      };
    case 'empty':
      return { tone: 'bad', lines: [t('settings.soniox.empty')] };
    case 'storage':
      return { tone: 'bad', lines: [t('settings.soniox.storage')] };
  }
}

function SonioxPanel({ status, onChanged }: { status: SetupStatus; onChanged: () => void }) {
  const [key, setKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const soniox = status.soniox;
  const hasKey = soniox.state !== 'missing';

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const r = await window.api.invoke('setup:save-soniox-key', key);
      setNotice(noticeFor(r));
      if (r.ok) setKey('');
      onChanged();
    } catch {
      setNotice({ tone: 'bad', lines: [t('settings.soniox.failed')] });
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setConfirming(false);
    await window.api.invoke('setup:delete-soniox-key');
    setNotice({ tone: 'ok', lines: [t('settings.soniox.deleted')] });
    onChanged();
  }

  return (
    <section className="panel" aria-labelledby="soniox-title">
      <div className="panel-head">
        <span className="code">{t('setup.soniox.code')}</span>
        <h2 id="soniox-title">{t('settings.soniox.title')}</h2>
        <span className="sub">{t('settings.soniox.sub')}</span>
      </div>
      <div className="panel-body split">
        <div>
          <div className="current">
            {hasKey ? (
              <>
                <span className="label">{t('settings.soniox.current')}</span>
                <span className="masked" data-testid="soniox-masked">
                  {maskKey(soniox.last4)}
                </span>
                <StatusLabel view={sonioxView(soniox, true)} />
                {!confirming && (
                  <button className="btn danger" onClick={() => setConfirming(true)}>
                    <Trash2 size={15} aria-hidden="true" />
                    {t('settings.soniox.delete')}
                  </button>
                )}
              </>
            ) : (
              <StatusLabel view={{ ...sonioxView(soniox), text: t('settings.soniox.none') }} />
            )}
          </div>
          {confirming && (
            <div className="notice warn confirm" role="alertdialog" aria-label={t('settings.soniox.delete')}>
              <Trash2 size={16} aria-hidden="true" />
              <div>
                <p>{t('settings.soniox.confirmDelete')}</p>
                <div className="key-row spaced">
                  <button className="btn danger" onClick={() => void remove()}>
                    {t('settings.soniox.confirmYes')}
                  </button>
                  <button className="btn" onClick={() => setConfirming(false)} autoFocus>
                    {t('settings.soniox.confirmNo')}
                  </button>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={(e) => void save(e)}>
            <label className="label" htmlFor="soniox-key">
              {hasKey ? t('settings.soniox.inputLabelReplace') : t('settings.soniox.inputLabel')}
            </label>
            <div className="key-row spaced">
              <input
                id="soniox-key"
                className="input"
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder={t('settings.soniox.placeholder')}
                value={key}
                disabled={saving}
                onChange={(e) => setKey(e.target.value)}
              />
              <button className="btn primary" type="submit" disabled={saving || key.trim() === ''}>
                {saving ? (
                  <LoaderCircle size={15} className="spin" aria-hidden="true" />
                ) : (
                  <KeyRound size={15} aria-hidden="true" />
                )}
                {saving ? t('settings.soniox.saving') : t('settings.soniox.save')}
              </button>
            </div>
          </form>
          {notice && <NoticeBox notice={notice} testId="soniox-notice" />}
        </div>
        <p className="hint aside">
          {t('settings.soniox.hint')} <ExtLink href={SONIOX_CONSOLE_URL}>{t('settings.soniox.consoleLink')}</ExtLink>
        </p>
      </div>
    </section>
  );
}

function ClaudePanel({
  status,
  checking,
  onRecheck,
}: {
  status: SetupStatus;
  checking: boolean;
  onRecheck: () => void;
}) {
  const cc = status.claudeCode;
  return (
    <section className="panel" aria-labelledby="claude-title">
      <div className="panel-head">
        <span className="code">{t('setup.claude.code')}</span>
        <h2 id="claude-title">{t('settings.claude.title')}</h2>
        <span className="sub">{t('settings.claude.sub')}</span>
      </div>
      <div className="panel-body split">
        <div>
          <div className="current">
            <StatusLabel view={claudeView(checking ? null : cc)} testId="settings-claude-status" />
            <button className="btn" onClick={onRecheck} disabled={checking}>
              <RefreshCw size={15} aria-hidden="true" className={checking ? 'spin' : undefined} />
              {t('settings.claude.recheck')}
            </button>
          </div>
          {cc.state === 'ready' && <p className="hint tight">{t('settings.claude.readyHelp')}</p>}
          {cc.state === 'not-installed' && (
            <p className="hint tight">
              {t('settings.claude.notInstalledHelp')}{' '}
              <ExtLink href={CLAUDE_INSTALL_URL}>{t('settings.claude.installLink')}</ExtLink>
            </p>
          )}
          {cc.state === 'not-logged-in' && (
            <p className="hint tight">
              {t('settings.claude.notLoggedInHelp')} <code>{t('settings.claude.loginCommand')}</code>
            </p>
          )}
          {cc.state === 'error' && <p className="hint tight">{t('settings.claude.errorHelp')}</p>}
          {cc.state !== 'ready' && <p className="hint">{t('settings.claude.optional')}</p>}
        </div>

        <div className="notice info aside" data-testid="claude-privacy">
          <ShieldCheck size={16} aria-hidden="true" />
          <div>
            <p>
              <strong>{t('settings.claude.privacyTitle')}</strong>
            </p>
            <p>{t('settings.claude.privacyBody')}</p>
            <p>
              <ExtLink href={CLAUDE_PRIVACY_URL}>{t('settings.claude.privacyLink')}</ExtLink>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function StoragePanel({ status }: { status: SetupStatus }) {
  const help = {
    ok: t('settings.storage.okHelp'),
    weak: t('settings.storage.weakHelp'),
    error: t('settings.storage.errorHelp'),
  }[status.storage];
  return (
    <section className="panel" aria-labelledby="storage-title">
      <div className="panel-head">
        <span className="code">{t('setup.storage.code')}</span>
        <h2 id="storage-title">{t('settings.storage.title')}</h2>
        <span className="sub">{t('settings.storage.sub')}</span>
      </div>
      <div className="panel-body">
        <StatusLabel view={storageView(status.storage)} testId="settings-storage-status" />
        <p className="hint">{help}</p>
      </div>
    </section>
  );
}

/** C05: FR-CFG-001..004 (key Soniox), FR-CFG-007 + NFR-SEC-004 (Claude Code), cảnh báo lưu trữ (ADR-005). */
export function SettingsPage({ status, claudeChecking, onRecheckClaude, onChanged }: Props) {
  return (
    <main className="page">
      <h1 className="page-title">{t('settings.heading')}</h1>
      <p className="page-lead">{t('settings.lead')}</p>
      {!status ? (
        <p className="muted">{t('home.loading')}</p>
      ) : (
        <div className="stack">
          <SonioxPanel status={status} onChanged={onChanged} />
          <ClaudePanel status={status} checking={claudeChecking} onRecheck={onRecheckClaude} />
          <StoragePanel status={status} />
          <UpdatePanel />
          <WipePanel />
        </div>
      )}
    </main>
  );
}
