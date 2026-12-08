import { useCallback, useEffect, useState } from 'react';
import type { AppInfo } from '@shared/ipc-contract';
import type { MeetingSummary } from '@shared/meeting';
import type { SetupStatus } from '@shared/setup';
import { t } from './i18n';
import { AudioDebugPage } from './pages/AudioDebugPage';
import { HomePage } from './pages/HomePage';
import { MeetingPage } from './pages/MeetingPage';
import { GlossaryPage } from './pages/GlossaryPage';
import { HistoryPage } from './pages/HistoryPage';
import { MeetingDetailPage, type DetailTab } from './pages/MeetingDetailPage';
import { MemoPage } from './pages/MemoPage';
import { NewMeetingPage } from './pages/NewMeetingPage';
import { SettingsPage } from './pages/SettingsPage';
import { ReadinessPlate } from './setup/status-view';
import { selectionLanguage } from './glossary/selection';
import { TermDialog } from './glossary/TermDialog';
import type { GlossaryInfo } from '@shared/glossary';
import type { MeetingLanguage } from '@shared/meeting';

type Page =
  'home' | 'history' | 'glossary' | 'settings' | 'audio-debug' | 'new-meeting' | 'meeting' | 'memo' | 'detail';
type TabPage = 'home' | 'history' | 'glossary' | 'settings' | 'audio-debug';

const TABS: { id: TabPage; label: () => string }[] = [
  { id: 'home', label: () => t('nav.home') },
  { id: 'history', label: () => t('nav.history') },
  { id: 'glossary', label: () => t('nav.glossary') },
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
  const [unfinished, setUnfinished] = useState<MeetingSummary | null>(null);
  const [memoMeetingId, setMemoMeetingId] = useState<string | null>(null);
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
    window.api.invoke('meeting:get-unfinished').then(setUnfinished, () => setUnfinished(null));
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
              aria-current={page === tab.id || (tab.id === 'history' && page === 'detail') ? 'page' : undefined}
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
          unfinished={unfinished}
          onOpenSettings={() => go('settings')}
          onStart={() => go('new-meeting')}
          onResume={() => go('meeting')}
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
          onEnded={() => {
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
