/**
 * C06: tạo cuộc họp.
 * - FR-MEET-001..005: tên (bắt buộc), thông tin thêm, ngôn ngữ nguồn/đích khác nhau, nguồn âm.
 * - FR-MEET-006: nhớ lựa chọn lần trước (bảng settings), lần đầu Nhật → Việt.
 * - FR-MEET-017: đang có cuộc họp chưa kết thúc thì không tạo được cuộc họp mới.
 * - FR-GLO-006/007: chọn bộ từ điển theo thứ tự; báo thuật ngữ trùng mà khác cách dịch.
 * - FR-CFG-005: chưa sẵn sàng (thiếu key Soniox, CSDL lỗi) thì không tạo.
 * Hộp nhắc ghi âm (FR-MEET-007) ở renderer: chỉ gọi `create` sau khi người dùng xác nhận.
 * Không ghi tên/khách/chủ đề cuộc họp vào log.
 */
import { z } from 'zod';
import {
  CAPTURE_MODES,
  FIRST_RUN_DEFAULTS,
  MEETING_LANGUAGES,
  type CreateMeetingResult,
  type GlossaryConflict,
  type MeetingSetupDefaults,
  type MeetingSetupInfo,
  type MeetingSummary,
} from '@shared/meeting';
import type { Repositories } from '../storage';
import type { Meeting, Term } from '../storage/types';

export const LAST_SETUP_SETTING = 'meeting.lastSetup';

const MAX_TEXT = 500;
const MAX_NAME = 200;

const lang = z.enum(MEETING_LANGUAGES);
const mode = z.enum(CAPTURE_MODES);

const defaultsSchema = z.object({
  sourceLang: lang,
  targetLang: lang,
  audioMode: mode,
  micDeviceId: z.string().max(MAX_TEXT).nullable(),
  glossaryIds: z.array(z.number().int().positive()).max(100),
});

const inputSchema = defaultsSchema.extend({
  name: z.string().max(MAX_NAME),
  customer: z.string().max(MAX_TEXT),
  participants: z.string().max(MAX_TEXT),
  topic: z.string().max(MAX_TEXT),
});

export function toSummary(m: Meeting): MeetingSummary {
  return {
    id: m.id,
    name: m.name,
    sourceLang: m.sourceLang,
    targetLang: m.targetLang,
    audioMode: m.audioMode,
    status: m.status,
    startedAt: m.startedAt,
  };
}

/** Bỏ id trùng, giữ thứ tự chọn đầu tiên. */
const uniq = (ids: readonly number[]): number[] => [...new Set(ids)];

/** Chuẩn hóa thuật ngữ để so trùng: không phân biệt hoa thường, bỏ khoảng trắng thừa (khớp COLLATE NOCASE). */
const termKey = (t: Term): string => `${t.srcLang}\u0000${t.src.trim().toLowerCase()}`;
const termTranslation = (t: Term): string => JSON.stringify([t.vi, t.en, t.ja]);

export interface MeetingSetupDeps {
  repos: Repositories | null;
  /** FR-CFG-005. */
  canStartMeeting: () => boolean;
}

export class MeetingSetupService {
  constructor(private readonly deps: MeetingSetupDeps) {}

  getDefaults(): MeetingSetupDefaults {
    const repos = this.deps.repos;
    const saved = repos?.settings.get(LAST_SETUP_SETTING, defaultsSchema);
    if (!saved || saved.sourceLang === saved.targetLang) return { ...FIRST_RUN_DEFAULTS };
    // Bộ từ điển đã bị xóa thì bỏ khỏi lựa chọn nhớ lại.
    const existing = new Set(repos?.glossaries.list().map((g) => g.id) ?? []);
    return { ...saved, glossaryIds: saved.glossaryIds.filter((id) => existing.has(id)) };
  }

  getSetupInfo(): MeetingSetupInfo {
    const repos = this.deps.repos;
    const glossaries =
      repos?.glossaries
        .list()
        .map((g) => ({ id: g.id, name: g.name, termCount: repos.glossaries.listTerms(g.id).length })) ?? [];
    const unfinished = repos?.meetings.listUnfinished()[0];
    return { defaults: this.getDefaults(), glossaries, unfinished: unfinished ? toSummary(unfinished) : null };
  }

  /** FR-GLO-007: so từng cặp bộ theo thứ tự chọn; bộ đứng trước được dùng. */
  findConflicts(input: unknown): GlossaryConflict[] {
    const repos = this.deps.repos;
    const parsed = z.array(z.number().int().positive()).max(100).safeParse(input);
    if (!repos || !parsed.success) return [];
    const seen = new Map<string, { term: Term; glossary: string }>();
    const conflicts: GlossaryConflict[] = [];
    for (const id of uniq(parsed.data)) {
      const glossary = repos.glossaries.get(id);
      if (!glossary) continue;
      for (const term of repos.glossaries.listTerms(id)) {
        const key = termKey(term);
        const first = seen.get(key);
        if (!first) seen.set(key, { term, glossary: glossary.name });
        else if (termTranslation(first.term) !== termTranslation(term)) {
          conflicts.push({ src: term.src, kept: first.glossary, ignored: glossary.name });
        }
      }
    }
    return conflicts;
  }

  unfinished(): MeetingSummary | null {
    const m = this.deps.repos?.meetings.listUnfinished()[0];
    return m ? toSummary(m) : null;
  }

  create(input: unknown, now: number = Date.now()): CreateMeetingResult {
    const parsed = inputSchema.safeParse(input);
    if (!parsed.success) return { ok: false, reason: 'invalid' };
    const v = parsed.data;
    const name = v.name.trim();
    if (name === '') return { ok: false, reason: 'empty-name' };
    if (v.sourceLang === v.targetLang) return { ok: false, reason: 'same-language' };
    const repos = this.deps.repos;
    if (!repos || !this.deps.canStartMeeting()) return { ok: false, reason: 'not-ready' };
    if (repos.meetings.listUnfinished().length > 0) return { ok: false, reason: 'meeting-in-progress' };

    const existing = new Set(repos.glossaries.list().map((g) => g.id));
    const glossaryIds = uniq(v.glossaryIds).filter((id) => existing.has(id));
    const optional = (s: string) => (s.trim() === '' ? null : s.trim());
    const micDeviceId = v.audioMode === 'system' ? null : v.micDeviceId;

    const meeting = repos.meetings.create({
      name,
      customer: optional(v.customer),
      participants: optional(v.participants),
      topic: optional(v.topic),
      sourceLang: v.sourceLang,
      targetLang: v.targetLang,
      audioMode: v.audioMode,
      micDeviceId,
      status: 'active',
      startedAt: now,
    });
    repos.glossaries.setMeetingGlossaries(meeting.id, glossaryIds);
    repos.settings.set(LAST_SETUP_SETTING, {
      sourceLang: v.sourceLang,
      targetLang: v.targetLang,
      audioMode: v.audioMode,
      micDeviceId: v.micDeviceId,
      glossaryIds,
    } satisfies MeetingSetupDefaults);
    return { ok: true, meeting: toSummary(meeting) };
  }

  /**
   * Kết thúc cuộc họp. C07 sẽ thêm dừng thu âm / đóng phiên Soniox trước bước này;
   * ở C06 màn họp chỉ là màn tạm nên chỉ cần đổi trạng thái để FR-MEET-017 không chặn mãi.
   */
  end(id: unknown): MeetingSummary | null {
    const repos = this.deps.repos;
    if (!repos || typeof id !== 'string') return null;
    const m = repos.meetings.get(id);
    if (!m) return null;
    return toSummary(m.status === 'ended' ? m : repos.meetings.setStatus(id, 'ended'));
  }
}
