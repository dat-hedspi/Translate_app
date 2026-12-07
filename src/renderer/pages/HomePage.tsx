import type { AppInfo } from '@shared/ipc-contract';
import { t } from '../i18n';

export function HomePage({ info, error }: { info: AppInfo | null; error: boolean }) {
  return (
    <main className="page">
      <h1>{t('app.title')}</h1>
      <p>{t('app.tagline')}</p>
      {!info && !error && <p>{t('home.loading')}</p>}
      {error && <p role="alert">{t('home.loadError')}</p>}
      {info && (
        <dl data-testid="app-info">
          <dt>{t('home.versionLabel')}</dt>
          <dd data-testid="app-version">{info.version}</dd>
          <dt>{t('home.platformLabel')}</dt>
          <dd>{info.platform}</dd>
        </dl>
      )}
    </main>
  );
}
