import { CircleAlert, CircleCheck, CircleHelp, LoaderCircle, TriangleAlert, type LucideIcon } from 'lucide-react';
import {
  maskKey,
  type ClaudeCodeStatus,
  type SetupStatus,
  type SonioxKeyStatus,
  type StorageState,
} from '@shared/setup';
import { t } from '../i18n';

export type Tone = 'ok' | 'warn' | 'bad' | 'muted';

export interface StatusView {
  tone: Tone;
  Icon: LucideIcon;
  text: string;
}

/**
 * Trạng thái luôn có icon + chữ, không chỉ dựa vào màu (PRODUCT.md, Accessibility).
 * `key` theo nội dung để khi trạng thái đổi, nhãn hiện lại bằng một chuyển động ngắn (CSS `status-in`).
 */
export function StatusLabel({ view, testId }: { view: StatusView; testId?: string }) {
  const { Icon } = view;
  return (
    <span key={`${view.tone}:${view.text}`} className={`status ${view.tone}`} data-testid={testId}>
      <Icon size={16} strokeWidth={2.25} aria-hidden="true" className={Icon === LoaderCircle ? 'spin' : undefined} />
      <span>{view.text}</span>
    </span>
  );
}

/** `short`: không kèm key đã che (dùng khi key đã hiện ngay bên cạnh). */
export function sonioxView(s: SonioxKeyStatus, short = false): StatusView {
  if (short && s.state === 'valid') return { tone: 'ok', Icon: CircleCheck, text: t('setup.soniox.validShort') };
  if (short && s.state === 'unverified')
    return { tone: 'warn', Icon: CircleHelp, text: t('setup.soniox.unverifiedShort') };
  switch (s.state) {
    case 'valid':
      return { tone: 'ok', Icon: CircleCheck, text: t('setup.soniox.valid', { masked: maskKey(s.last4) }) };
    case 'unverified':
      return { tone: 'warn', Icon: CircleHelp, text: t('setup.soniox.unverified', { masked: maskKey(s.last4) }) };
    case 'missing':
      return { tone: 'bad', Icon: CircleAlert, text: t('setup.soniox.missing') };
  }
}

export function claudeView(s: ClaudeCodeStatus | null): StatusView {
  if (!s) return { tone: 'muted', Icon: LoaderCircle, text: t('setup.claude.checking') };
  switch (s.state) {
    case 'ready':
      return {
        tone: 'ok',
        Icon: CircleCheck,
        text: s.version ? t('setup.claude.ready', { version: s.version }) : t('setup.claude.readyNoVersion'),
      };
    case 'not-installed':
      return { tone: 'warn', Icon: TriangleAlert, text: t('setup.claude.notInstalled') };
    case 'not-logged-in':
      return { tone: 'warn', Icon: TriangleAlert, text: t('setup.claude.notLoggedIn') };
    case 'error':
      return { tone: 'warn', Icon: CircleHelp, text: t('setup.claude.error') };
  }
}

export function storageView(s: StorageState): StatusView {
  switch (s) {
    case 'ok':
      return { tone: 'ok', Icon: CircleCheck, text: t('setup.storage.ok') };
    case 'weak':
      return { tone: 'warn', Icon: TriangleAlert, text: t('setup.storage.weak') };
    case 'error':
      return { tone: 'bad', Icon: CircleAlert, text: t('setup.storage.error') };
  }
}

/** Kết luận chung: thanh trên và chân bảng "Trước khi họp". */
export function readinessView(s: SetupStatus | null): StatusView {
  if (!s) return { tone: 'muted', Icon: LoaderCircle, text: t('plate.checking') };
  if (s.storage === 'error') return { tone: 'bad', Icon: CircleAlert, text: t('plate.storage') };
  if (s.soniox.state === 'missing') return { tone: 'bad', Icon: CircleAlert, text: t('plate.noKey') };
  if (s.claudeCode.state !== 'ready') return { tone: 'warn', Icon: TriangleAlert, text: t('plate.noClaude') };
  return { tone: 'ok', Icon: CircleCheck, text: t('plate.ready') };
}

/** Biển trạng thái ở thanh trên, như biển "đang chạy" của ga. */
export function ReadinessPlate({ status }: { status: SetupStatus | null }) {
  const view = readinessView(status);
  const { Icon } = view;
  return (
    <span key={view.text} className={`plate ${view.tone}`} data-testid="readiness-plate">
      <Icon size={14} strokeWidth={2.5} aria-hidden="true" className={Icon === LoaderCircle ? 'spin' : undefined} />
      {view.text}
    </span>
  );
}
