import { safeStorage } from 'electron';
import type { SecretBox } from './secret-box';

/**
 * `safeStorage` của Electron: Windows DPAPI, macOS Keychain, Linux libsecret / KWallet (ADR-005).
 * Dùng API bất đồng bộ vì bản đồng bộ đã deprecated từ Electron 45. Chỉ gọi sau `app.whenReady()`.
 */
export class ElectronSecretBox implements SecretBox {
  isAvailable(): Promise<boolean> {
    return safeStorage.isAsyncEncryptionAvailable();
  }

  protection(): 'os' | 'weak' {
    if (process.platform !== 'linux') return 'os';
    return safeStorage.getSelectedStorageBackend() === 'basic_text' ? 'weak' : 'os';
  }

  encrypt(plain: string): Promise<Buffer> {
    return safeStorage.encryptStringAsync(plain);
  }

  async decrypt(data: Buffer): Promise<{ value: string; shouldReEncrypt: boolean }> {
    const r = await safeStorage.decryptStringAsync(data);
    return { value: r.result, shouldReEncrypt: r.shouldReEncrypt };
  }
}
