/**
 * FR-CFG-001, FR-CFG-002: kiểm tra key Soniox trước khi lưu.
 * Theo docs.soniox.com/api-reference/stt/get_models (đọc ngày 2026-12-07): `GET https://api.soniox.com/v1/models`
 * với header `Authorization: Bearer <key>` trả 200 khi key hợp lệ, 401 `unauthenticated` khi sai key;
 * 403 `permission_denied` khi key không có quyền. Không gửi âm thanh nên không tốn phút nhận dạng.
 * Không ghi key hay thân phản hồi vào log.
 */
import { z } from 'zod';

export const SONIOX_MODELS_URL = 'https://api.soniox.com/v1/models';

export type SonioxKeyCheck =
  | { result: 'valid' }
  | { result: 'invalid'; detail: string }
  /** Không có mạng, hết thời gian chờ, hoặc Soniox lỗi phía máy chủ: chưa kết luận được. */
  | { result: 'unreachable' };

export interface SonioxKeyChecker {
  check(apiKey: string): Promise<SonioxKeyCheck>;
}

const errorBody = z.object({ error_type: z.string().optional(), message: z.string().optional() });

/** Bỏ key khỏi chuỗi lỗi trước khi đưa lên giao diện, phòng khi dịch vụ lặp lại key. */
export function redactKey(text: string, apiKey: string): string {
  return apiKey.length > 0 ? text.split(apiKey).join('••••') : text;
}

type FetchLike = (
  url: string,
  init: { headers: Record<string, string>; signal: AbortSignal },
) => Promise<{
  status: number;
  text(): Promise<string>;
}>;

export class HttpSonioxKeyChecker implements SonioxKeyChecker {
  constructor(
    private readonly fetchImpl: FetchLike = fetch,
    private readonly timeoutMs = 10_000,
  ) {}

  async check(apiKey: string): Promise<SonioxKeyCheck> {
    let status: number;
    let body: string;
    try {
      const res = await this.fetchImpl(SONIOX_MODELS_URL, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      status = res.status;
      body = await res.text();
    } catch {
      return { result: 'unreachable' };
    }
    if (status >= 200 && status < 300) return { result: 'valid' };
    if (status === 401 || status === 403) return { result: 'invalid', detail: describeError(status, body, apiKey) };
    return { result: 'unreachable' };
  }
}

function describeError(status: number, body: string, apiKey: string): string {
  let parsed: z.infer<typeof errorBody> = {};
  try {
    const r = errorBody.safeParse(JSON.parse(body));
    if (r.success) parsed = r.data;
  } catch {
    // Thân phản hồi không phải JSON: chỉ báo mã lỗi.
  }
  const parts = [String(status), parsed.error_type, parsed.message].filter((p): p is string => Boolean(p));
  return redactKey(parts.join(' · ').slice(0, 300), apiKey);
}

/**
 * Bản giả cho test và E2E (CLAUDE.md: test không gọi dịch vụ thật).
 * Key bắt đầu bằng `offline` → không kết nối được; có chữ `valid` (không phải `invalid`) → hợp lệ; còn lại → bị từ chối.
 */
export class FakeSonioxKeyChecker implements SonioxKeyChecker {
  readonly checked: string[] = [];

  check(apiKey: string): Promise<SonioxKeyCheck> {
    this.checked.push(apiKey);
    if (apiKey.startsWith('offline')) return Promise.resolve({ result: 'unreachable' });
    if (apiKey.includes('valid') && !apiKey.includes('invalid')) return Promise.resolve({ result: 'valid' });
    return Promise.resolve({
      result: 'invalid',
      detail: '401 · unauthenticated · Incorrect API key provided.',
    });
  }
}
