import { useEffect, useState } from 'react';
import type { AppInfo } from '@shared/ipc-contract';
import { t } from '../i18n';

type LoadState = { kind: 'loading' } | { kind: 'ready'; info: AppInfo } | { kind: 'error' };

export function HomePage() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;
    window.api
      .invoke('app:get-info')
      .then((info) => {
        if (!cancelled) setState({ kind: 'ready', info });
      })
      .catch(() => {
        if (!cancelled) setState({ kind: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="home">
      <h1>{t('app.title')}</h1>
      <p>{t('app.tagline')}</p>
      {state.kind === 'loading' && <p>{t('home.loading')}</p>}
      {state.kind === 'error' && <p role="alert">{t('home.loadError')}</p>}
      {state.kind === 'ready' && (
        <dl data-testid="app-info">
          <dt>{t('home.versionLabel')}</dt>
          <dd data-testid="app-version">{state.info.version}</dd>
          <dt>{t('home.platformLabel')}</dt>
          <dd>{state.info.platform}</dd>
        </dl>
      )}
    </main>
  );
}
