import { useCallback, useEffect, useState } from 'react';
import type { AppInfo } from '@shared/ipc-contract';
import type { SetupStatus } from '@shared/setup';
import { t } from './i18n';
import { AudioDebugPage } from './pages/AudioDebugPage';
import { HomePage } from './pages/HomePage';
import { SettingsPage } from './pages/SettingsPage';
import { ReadinessPlate } from './setup/status-view';

type Page = 'home' | 'settings' | 'audio-debug';

const TABS: { id: Page; label: () => string }[] = [
  { id: 'home', label: () => t('nav.home') },
  { id: 'settings', label: () => t('nav.settings') },
  { id: 'audio-debug', label: () => t('nav.audioDebug') },
];

export function App() {
  const [page, setPage] = useState<Page>('home');
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [infoError, setInfoError] = useState(false);
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [claudeChecking, setClaudeChecking] = useState(false);

  const loadStatus = useCallback(async (refreshClaudeCode: boolean) => {
    if (refreshClaudeCode) setClaudeChecking(true);
    try {
      setStatus(await window.api.invoke('setup:get-status', { refreshClaudeCode }));
      setStatusError(false);
    } catch {
      setStatusError(true);
    } finally {
      if (refreshClaudeCode) setClaudeChecking(false);
    }
  }, []);

  useEffect(() => {
    window.api.invoke('app:get-info').then(setInfo, () => setInfoError(true));
    window.api.invoke('setup:get-status', { refreshClaudeCode: false }).then(setStatus, () => setStatusError(true));
  }, []);

  // FR-CFG-007: mở Cài đặt thì kiểm tra lại Claude Code; về màn chính thì đọc lại trạng thái đã có.
  const go = (next: Page) => {
    setPage(next);
    if (next === 'settings') void loadStatus(true);
    else if (next === 'home') void loadStatus(false);
  };

  return (
    <>
      <header className="topbar">
        <span className="brand">{t('app.title')}</span>
        <nav className="tabs" aria-label={t('nav.label')}>
          {TABS.map((tab) => (
            <button
              key={tab.id}
              className="tab"
              aria-current={page === tab.id ? 'page' : undefined}
              onClick={() => go(tab.id)}
            >
              {tab.label()}
            </button>
          ))}
        </nav>
        <span className="sp" />
        <ReadinessPlate status={status} />
      </header>
      {page === 'home' && (
        <HomePage
          info={info}
          infoError={infoError}
          status={status}
          statusError={statusError}
          onOpenSettings={() => go('settings')}
        />
      )}
      {page === 'settings' && (
        <SettingsPage
          status={status}
          claudeChecking={claudeChecking}
          onRecheckClaude={() => void loadStatus(true)}
          onChanged={() => void loadStatus(false)}
        />
      )}
      {page === 'audio-debug' && info && <AudioDebugPage platform={info.platform} />}
    </>
  );
}
