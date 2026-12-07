import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/**
 * Mã hóa một chuỗi bí mật bằng kho khóa của hệ điều hành (ADR-005, NFR-SEC-001/002).
 * Bản thật: Electron `safeStorage` (electron-secret-box.ts). Bản giả cho test: `FakeSecretBox`.
 */
export interface SecretBox {
  isAvailable(): Promise<boolean>;
  /**
   * `weak`: dữ liệu chỉ được che bằng mật khẩu cố định, không gắn với tài khoản hệ điều hành
   * (Linux không có GNOME Keyring / KWallet → backend `basic_text`). C05 cảnh báo người dùng.
   */
  protection(): 'os' | 'weak';
  encrypt(plain: string): Promise<Buffer>;
  /** `shouldReEncrypt`: kho khóa đã xoay khóa, nên mã hóa lại và ghi đè. */
  decrypt(data: Buffer): Promise<{ value: string; shouldReEncrypt: boolean }>;
}

const MAGIC = Buffer.from('FSB1');

/**
 * Bản giả: AES-256-GCM với khóa suy ra từ `accountSecret`. Hai `accountSecret` khác nhau mô phỏng
 * hai máy / hai tài khoản hệ điều hành: bản này không giải mã được dữ liệu của bản kia.
 * Dùng cho unit test và E2E (bản chưa đóng gói), không dùng trong app thật.
 */
export class FakeSecretBox implements SecretBox {
  private readonly key: Buffer;

  constructor(
    accountSecret: string,
    private readonly options: { available?: boolean; weak?: boolean } = {},
  ) {
    this.key = createHash('sha256').update(accountSecret).digest();
  }

  isAvailable(): Promise<boolean> {
    return Promise.resolve(this.options.available ?? true);
  }

  protection(): 'os' | 'weak' {
    return this.options.weak ? 'weak' : 'os';
  }

  encrypt(plain: string): Promise<Buffer> {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    return Promise.resolve(Buffer.concat([MAGIC, iv, cipher.getAuthTag(), body]));
  }

  decrypt(data: Buffer): Promise<{ value: string; shouldReEncrypt: boolean }> {
    if (data.length < 32 || !data.subarray(0, 4).equals(MAGIC)) {
      return Promise.reject(new Error('Dữ liệu mã hóa không đúng định dạng'));
    }
    try {
      const decipher = createDecipheriv('aes-256-gcm', this.key, data.subarray(4, 16));
      decipher.setAuthTag(data.subarray(16, 32));
      const value = Buffer.concat([decipher.update(data.subarray(32)), decipher.final()]).toString('utf8');
      return Promise.resolve({ value, shouldReEncrypt: false });
    } catch {
      return Promise.reject(new Error('Không giải mã được'));
    }
  }
}
