import { LoaderCircle, Play, Settings, SquareArrowRight } from 'lucide-react';
import type { AppInfo } from '@shared/ipc-contract';
import type { MeetingSummary } from '@shared/meeting';
import type { SetupStatus } from '@shared/setup';
import { t } from '../i18n';
import { claudeView, readinessView, sonioxView, StatusLabel, storageView, type StatusView } from '../setup/status-view';

interface Props {
  info: AppInfo | null;
  infoError: boolean;
  status: SetupStatus | null;
  statusError: boolean;
  /** FR-MEET-017: có cuộc họp chưa kết thúc thì mở lại cuộc họp đó, không tạo mới. */
  unfinished: MeetingSummary | null;
  onOpenSettings: () => void;
  onStart: () => void;
  onResume: () => void;
}

interface RowProps {
  code: string;
  name: string;
  desc: string;
  view: StatusView;
  testId: string;
  action: boolean;
  onAction: () => void;
}

function Row(props: RowProps) {
  return (
    <div className="board-row">
      <span className="code">{props.code}</span>
      <div>
        <div className="name">{props.name}</div>
        <div className="desc">{props.desc}</div>
      </div>
      <StatusLabel view={props.view} testId={props.testId} />
      <span className="board-action">
        {props.action && (
          <button className="btn" onClick={props.onAction}>
            <Settings size={15} aria-hidden="true" />
            {t('home.openSettings')}
          </button>
        )}
      </span>
    </div>
  );
}

/** FR-CFG-005: màn đầu tiên cho thấy app đã sẵn sàng họp chưa và chặn bắt đầu khi thiếu key Soniox. */
export function HomePage(props: Props) {
  const { info, infoError, status, statusError, unfinished, onOpenSettings, onStart, onResume } = props;
  const checking: StatusView = { tone: 'muted', Icon: LoaderCircle, text: t('home.loading') };

  let verdict: StatusView = checking;
  if (statusError) verdict = { ...readinessView(null), tone: 'bad', text: t('home.statusError') };
  else if (status) {
    const base = readinessView(status);
    let text = t('home.readyAll');
    if (status.storage === 'error') text = t('home.blockedStorage');
    else if (status.soniox.state === 'missing') text = t('home.blockedKey');
    else if (status.claudeCode.state !== 'ready') text = t('home.readyNoClaude');
    verdict = { ...base, text };
    if (unfinished && status.canStartMeeting) {
      verdict = { tone: 'warn', Icon: SquareArrowRight, text: t('home.unfinished', { name: unfinished.name }) };
    }
  }

  return (
    <main className="page">
      <section className="panel" aria-labelledby="home-title">
        <div className="panel-head board-head">
          <h1 id="home-title" className="board-title">
            {t('home.heading')}
          </h1>
          <span className="sub">{t('home.sub')}</span>
          <span className="sp" />
          <span className="langs" aria-label={t('home.langsLabel')}>
            <span className="code">{t('lang.ja-JP.code')}</span>
            <span className="code">{t('lang.en-US.code')}</span>
            <span className="code">{t('lang.vi-VN.code')}</span>
          </span>
        </div>
        <div className="board-cols" aria-hidden="true">
          <span>{t('home.colCode')}</span>
          <span>{t('home.colItem')}</span>
          <span>{t('home.colStatus')}</span>
          <span />
        </div>
        <Row
          code={t('setup.soniox.code')}
          name={t('setup.soniox.name')}
          desc={t('setup.soniox.desc')}
          view={status ? sonioxView(status.soniox) : checking}
          testId="status-soniox"
          action={status !== null && status.soniox.state !== 'valid'}
          onAction={onOpenSettings}
        />
        <Row
          code={t('setup.claude.code')}
          name={t('setup.claude.name')}
          desc={t('setup.claude.desc')}
          view={status ? claudeView(status.claudeCode) : checking}
          testId="status-claude"
          action={status !== null && status.claudeCode.state !== 'ready'}
          onAction={onOpenSettings}
        />
        <Row
          code={t('setup.storage.code')}
          name={t('setup.storage.name')}
          desc={t('setup.storage.desc')}
          view={status ? storageView(status.storage) : checking}
          testId="status-storage"
          action={status !== null && status.storage !== 'ok'}
          onAction={onOpenSettings}
        />
        <div className="board-foot">
          <div className="verdict" id="start-message" role="status">
            <StatusLabel view={verdict} testId="start-message" />
          </div>
          {unfinished ? (
            <button className="btn primary large" onClick={onResume}>
              <SquareArrowRight size={16} aria-hidden="true" />
              {t('home.resume')}
            </button>
          ) : (
            <button
              className="btn primary large"
              disabled={!status?.canStartMeeting}
              aria-describedby="start-message"
              onClick={onStart}
            >
              <Play size={16} aria-hidden="true" />
              {t('home.start')}
            </button>
          )}
        </div>
      </section>

      <p className="meta">
        {infoError && t('home.loadError')}
        {info && (
          <span data-testid="app-version-line">
            {t('home.versionLine', { version: info.version, platform: info.platform })}
          </span>
        )}
      </p>
    </main>
  );
}
