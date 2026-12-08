import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppInfo } from '@shared/ipc-contract';
import type { MeetingSummary } from '@shared/meeting';
import type { SetupStatus } from '@shared/setup';
import { t } from './i18n';
import { AudioDebugPage } from './pages/AudioDebugPage';
import { HomePage } from './pages/HomePage';
import { MeetingPage } from './pages/MeetingPage';
import { DeviceCheckPage } from './pages/DeviceCheckPage';
import { GlossaryPage } from './pages/GlossaryPage';
import { HistoryPage } from './pages/HistoryPage';
import { MeetingDetailPage, type DetailTab } from './pages/MeetingDetailPage';
import { MemoPage } from './pages/MemoPage';
import { NewMeetingPage } from './pages/NewMeetingPage';
import { SettingsPage } from './pages/SettingsPage';
import { ReadinessPlate } from './setup/status-view';
import { useUpdateState } from './setup/UpdatePanels';
import { selectionLanguage } from './glossary/selection';
import { TermDialog } from './glossary/TermDialog';
import type { GlossaryInfo } from '@shared/glossary';
import type { MeetingLanguage } from '@shared/meeting';

type Page =
  | 'home'
  | 'history'
  | 'glossary'
  | 'settings'
  | 'device-check'
  | 'audio-debug'
  | 'new-meeting'
  | 'meeting'
  | 'memo'
  | 'detail';
type TabPage = 'home' | 'history' | 'glossary' | 'settings' | 'device-check';

const TABS: { id: TabPage; label: () => string }[] = [
  { id: 'home', label: () => t('nav.home') },
  { id: 'history', label: () => t('nav.history') },
  { id: 'glossary', label: () => t('nav.glossary') },
  { id: 'settings', label: () => t('nav.settings') },
  { id: 'device-check', label: () => t('nav.deviceCheck') },
];

export function App() {
  const [page, setPage] = useState<Page>('home');
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [infoError, setInfoError] = useState(false);
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [claudeChecking, setClaudeChecking] = useState(false);
  const [unfinished, setUnfinished] = useState<MeetingSummary | null>(null);
  const [memoMeetingId, setMemoMeetingId] = useState<string | null>(null);
  /** FR-MEET-016: hộp hỏi khi mở app có cuộc họp Gián đoạn (một lần mỗi lần mở app). */
  const [recoverAsked, setRecoverAsked] = useState(false);
  /**
   * Cuộc họp đã ở trạng thái Gián đoạn ngay lúc mở app (app bị tắt đột ngột lần trước). Chỉ cuộc họp này mới hỏi;
   * cuộc họp bị gián đoạn trong lúc đang dùng app (mất micro, key bị từ chối) thì xử lý ngay ở màn họp.
   */
  const [startupInterruptedId, setStartupInterruptedId] = useState<string | null>(null);
  const [resumeOnOpen, setResumeOnOpen] = useState(false);
  /** FR-SYS-002: có bản mới thì báo ở dải dưới thanh trên (không hiện trong lúc họp để khỏi rối mắt). */
  const update = useUpdateState();
  const [detail, setDetail] = useState<{ id: string; tab: DetailTab } | null>(null);
  /** FR-GLO-013: đoạn bôi đen cần thêm vào từ điển. */
  const [addTerm, setAddTerm] = useState<{ src: string; srcLang: MeetingLanguage; sets: GlossaryInfo[] } | null>(null);

  useEffect(
    () =>
      window.api.on('glossary:add-selection', ({ text }) => {
        const srcLang = selectionLanguage(text, window.getSelection()?.anchorNode ?? null);
        void window.api.invoke('glossary:list').then((sets) => setAddTerm({ src: text, srcLang, sets }));
      }),
    [],
  );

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
    window.api.invoke('meeting:get-unfinished').then(
      (m) => {
        setUnfinished(m);
        if (m?.status === 'interrupted') setStartupInterruptedId(m.id);
      },
      () => setUnfinished(null),
    );
  }, []);

  const loadUnfinished = useCallback(() => {
    window.api.invoke('meeting:get-unfinished').then(setUnfinished, () => setUnfinished(null));
  }, []);

  // FR-CFG-007: mở Cài đặt thì kiểm tra lại Claude Code; về màn chính thì đọc lại trạng thái đã có.
  const go = (next: Page) => {
    setPage(next);
    if (next === 'settings') void loadStatus(true);
    else if (next === 'home') {
      void loadStatus(false);
      loadUnfinished();
    }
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
              aria-current={
                page === tab.id ||
                (tab.id === 'history' && page === 'detail') ||
                (tab.id === 'device-check' && page === 'audio-debug')
                  ? 'page'
                  : undefined
              }
              onClick={() => go(tab.id)}
            >
              {tab.label()}
            </button>
          ))}
        </nav>
        <span className="sp" />
        <ReadinessPlate status={status} />
      </header>
      {update &&
        (update.phase === 'available' || update.phase === 'ready') &&
        page !== 'meeting' &&
        page !== 'settings' && (
          <div className="update-banner" role="status" data-testid="update-banner">
            <span>
              {t(update.phase === 'ready' ? 'update.bannerReady' : 'update.banner', { v: update.version ?? '' })}
            </span>
            <button type="button" className="link-btn" onClick={() => go('settings')}>
              {t('update.bannerOpen')}
            </button>
          </div>
        )}
      {page === 'home' && (
        <HomePage
          info={info}
          infoError={infoError}
          status={status}
          statusError={statusError}
          unfinished={unfinished}
          onOpenSettings={() => go('settings')}
          onStart={() => go('new-meeting')}
          onResume={() => {
            setResumeOnOpen(false);
            go('meeting');
          }}
        />
      )}
      {page === 'new-meeting' && (
        <NewMeetingPage
          onCancel={() => go('home')}
          onStarted={(m) => {
            setUnfinished(m);
            go('meeting');
          }}
        />
      )}
      {page === 'meeting' && unfinished && (
        <MeetingPage
          meeting={unfinished}
          resumeOnOpen={resumeOnOpen}
          onEnded={() => {
            setResumeOnOpen(false);
            // FR-MEMO-001: kết thúc họp → sang màn memo của cuộc họp đó (memo tự tạo ở main).
            setMemoMeetingId(unfinished.id);
            setUnfinished(null);
            go('memo');
          }}
        />
      )}
      {page === 'memo' && memoMeetingId && <MemoPage meetingId={memoMeetingId} onBack={() => go('home')} />}
      {page === 'history' && (
        <HistoryPage
          onOpen={(mid) => {
            setDetail({ id: mid, tab: 'transcript' });
            go('detail');
          }}
          onResume={(m) => {
            setUnfinished(m);
            go('meeting');
          }}
          onEnded={(mid) => {
            setMemoMeetingId(mid);
            setUnfinished(null);
            go('memo');
          }}
        />
      )}
      {page === 'detail' && detail && (
        <MeetingDetailPage
          key={detail.id}
          meetingId={detail.id}
          initialTab={detail.tab}
          onBack={() => go('history')}
          onResume={(m) => {
            setUnfinished(m);
            go('meeting');
          }}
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
      {page === 'device-check' && info && (
        <DeviceCheckPage platform={info.platform} onOpenRecorder={() => go('audio-debug')} />
      )}
      {!recoverAsked &&
        unfinished?.status === 'interrupted' &&
        unfinished.id === startupInterruptedId &&
        page === 'home' && (
          <RecoverDialog
            meeting={unfinished}
            onResume={() => {
              setRecoverAsked(true);
              setResumeOnOpen(true);
              go('meeting');
            }}
            onEnd={() => {
              setRecoverAsked(true);
              const mid = unfinished.id;
              void window.api.invoke('meeting:end', mid).then(() => {
                setMemoMeetingId(mid);
                setUnfinished(null);
                go('memo');
              });
            }}
            onLater={() => setRecoverAsked(true)}
          />
        )}
      {page === 'glossary' && <GlossaryPage />}
      {addTerm && (
        <TermDialog
          title={t('glossary.dialogTitle')}
          initial={{ src: addTerm.src, srcLang: addTerm.srcLang }}
          sets={addTerm.sets}
          onClose={() => setAddTerm(null)}
          onSaved={() => undefined}
        />
      )}
    </>
  );
}

/** FR-MEET-016, UC-08: mở app có cuộc họp Gián đoạn → Tiếp tục / Kết thúc và lưu / Để sau. */
function RecoverDialog(props: {
  meeting: MeetingSummary;
  onResume: () => void;
  onEnd: () => void;
  onLater: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const resumeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    resumeRef.current?.focus(); // hành động chính được chọn sẵn
    return () => d?.close();
  }, []);
  return (
    <dialog ref={ref} className="confirm-dialog" aria-labelledby="recover-title" onClose={props.onLater}>
      <div className="panel">
        <div className="panel-head">
          <h2 id="recover-title">{t('recover.title')}</h2>
        </div>
        <div className="panel-body">
          <p>{t('recover.message', { name: props.meeting.name })}</p>
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={props.onLater}>
            {t('recover.later')}
          </button>
          <button type="button" className="btn" onClick={props.onEnd}>
            {t('recover.end')}
          </button>
          <button type="button" className="btn primary" ref={resumeRef} onClick={props.onResume}>
            {t('recover.resume')}
          </button>
        </div>
      </div>
    </dialog>
  );
}
