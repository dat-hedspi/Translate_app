import { useEffect, useState } from 'react';
import type { AppInfo } from '@shared/ipc-contract';
import { t } from './i18n';
import { AudioDebugPage } from './pages/AudioDebugPage';
import { HomePage } from './pages/HomePage';

type Page = 'home' | 'audio-debug';

export function App() {
  const [page, setPage] = useState<Page>('home');
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [infoError, setInfoError] = useState(false);

  useEffect(() => {
    window.api.invoke('app:get-info').then(setInfo, () => setInfoError(true));
  }, []);

  return (
    <>
      <nav className="nav">
        <button aria-current={page === 'home'} onClick={() => setPage('home')}>
          {t('nav.home')}
        </button>
        <button aria-current={page === 'audio-debug'} onClick={() => setPage('audio-debug')}>
          {t('nav.audioDebug')}
        </button>
      </nav>
      {page === 'home' && <HomePage info={info} error={infoError} />}
      {page === 'audio-debug' && info && <AudioDebugPage platform={info.platform} />}
    </>
  );
}
