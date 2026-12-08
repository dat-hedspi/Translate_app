/**
 * C05: key Soniox và trạng thái sẵn sàng trước khi họp.
 * - FR-CFG-001/002: kiểm tra key trước khi lưu; key bị từ chối thì không lưu.
 * - FR-CFG-003: ra ngoài main chỉ có 4 ký tự cuối.
 * - FR-CFG-004: key đọc lại mỗi lần bắt đầu họp (`getSonioxKey`), nên thay/xóa áp dụng cho cuộc họp sau.
 * - FR-CFG-005: chặn bắt đầu họp khi chưa có key; thiếu Claude Code chỉ cảnh báo.
 * - NFR-SEC-002: key nằm trong bảng settings của CSDL mã hóa (ADR-005), không ghi log.
 */
import { z } from 'zod';
import {
  canStartMeeting,
  type ClaudeCodeStatus,
  type SaveSonioxKeyResult,
  type SetupStatus,
  type SonioxKeyStatus,
  type StorageState,
} from '@shared/setup';
import type { SettingsRepository } from '../storage/repos/settings';
import type { SonioxKeyChecker } from './soniox-key-checker';

export const SONIOX_KEY_SETTING = 'soniox.apiKey';

const storedKeySchema = z.object({
  key: z.string().min(1),
  /** false: lưu lúc không kết nối được Soniox để kiểm tra. */
  verified: z.boolean(),
});

/** Key Soniox dài hơn nhiều; giới hạn chỉ để chặn dữ liệu rác từ renderer. */
const MAX_KEY_LENGTH = 512;

export interface SetupServiceDeps {
  settings: SettingsRepository | null;
  storage: StorageState;
  keyChecker: SonioxKeyChecker;
  checkClaudeCode: () => Promise<ClaudeCodeStatus>;
}

export class SetupService {
  private claudeCode: ClaudeCodeStatus | null = null;

  constructor(private readonly deps: SetupServiceDeps) {}

  /** Key đầy đủ, chỉ dùng trong main (C07 mở phiên Soniox). */
  getSonioxKey(): string | null {
    return this.deps.settings?.get(SONIOX_KEY_SETTING, storedKeySchema)?.key ?? null;
  }

  sonioxStatus(): SonioxKeyStatus {
    const stored = this.deps.settings?.get(SONIOX_KEY_SETTING, storedKeySchema);
    if (!stored) return { state: 'missing', last4: null };
    return { state: stored.verified ? 'valid' : 'unverified', last4: stored.key.slice(-4) };
  }

  /** `refreshClaudeCode`: chạy lại lệnh kiểm tra (FR-CFG-007, khi mở Cài đặt hoặc bấm Kiểm tra lại). */
  async getStatus(refreshClaudeCode = false): Promise<SetupStatus> {
    if (refreshClaudeCode || !this.claudeCode) this.claudeCode = await this.deps.checkClaudeCode();
    const soniox = this.sonioxStatus();
    return {
      soniox,
      claudeCode: this.claudeCode,
      storage: this.deps.storage,
      canStartMeeting: canStartMeeting(soniox, this.deps.storage),
    };
  }

  async saveSonioxKey(input: unknown): Promise<SaveSonioxKeyResult> {
    const key = typeof input === 'string' ? input.trim() : '';
    if (key.length === 0 || key.length > MAX_KEY_LENGTH || /\s/.test(key)) return { ok: false, reason: 'empty' };
    const settings = this.deps.settings;
    if (!settings) return { ok: false, reason: 'storage' };

    const check = await this.deps.keyChecker.check(key);
    if (check.result === 'invalid') return { ok: false, reason: 'invalid', detail: check.detail };
    settings.set(SONIOX_KEY_SETTING, { key, verified: check.result === 'valid' });
    return { ok: true, status: this.sonioxStatus() };
  }

  /** FR-SYS-007: kiểm tra lại key đã lưu với Soniox (màn Kiểm tra thiết bị). Hợp lệ thì đánh dấu đã xác minh. */
  async recheckSavedKey(): Promise<'missing' | 'valid' | 'invalid' | 'unreachable'> {
    const settings = this.deps.settings;
    const stored = settings?.get(SONIOX_KEY_SETTING, storedKeySchema);
    if (!settings || !stored) return 'missing';
    const check = await this.deps.keyChecker.check(stored.key);
    if (check.result === 'valid' && !stored.verified) settings.set(SONIOX_KEY_SETTING, { ...stored, verified: true });
    return check.result;
  }

  deleteSonioxKey(): SonioxKeyStatus {
    this.deps.settings?.delete(SONIOX_KEY_SETTING);
    return this.sonioxStatus();
  }
}
