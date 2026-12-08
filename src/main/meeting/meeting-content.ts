/**
 * C08: thao tác trên nội dung cuộc họp từ màn hai khung.
 * - FR-DSP-008, 009: cỡ chữ, bố cục, nhớ cho lần sau (bảng settings).
 * - FR-DSP-010: đánh dấu câu quan trọng. FR-DSP-013: ghi chú tay kèm mốc thời gian họp.
 * - FR-SPK-002: đổi tên một nhãn người nói cho cả cuộc họp. FR-SPK-003: đổi người nói của một câu.
 * Mọi đầu vào từ renderer được kiểm tra; không ghi nội dung vào log.
 */
import { z } from 'zod';
import {
  DEFAULT_DISPLAY_PREFS,
  FONT_SCALES,
  PANE_LAYOUTS,
  type DisplayPrefs,
  type LiveNote,
  type LiveSegment,
  type SpeakerName,
} from '@shared/meeting-live';
import type { Repositories } from '../storage';
import { isStorageError } from '../storage';
import { toLiveSegment } from './meeting-session';

export const DISPLAY_PREFS_SETTING = 'display.prefs';
const MAX_NOTE = 2000;
const MAX_NAME = 60;
const MAX_LABEL = 40;

const prefsSchema = z.object({ fontScale: z.enum(FONT_SCALES), layout: z.enum(PANE_LAYOUTS) });
const id = z.number().int().positive();
const meetingId = z.string().min(1).max(64);
const label = z.string().min(1).max(MAX_LABEL);

export interface MeetingContentDeps {
  repos: Repositories | null;
  /** Mốc thời gian họp hiện tại (ms) cho ghi chú. */
  elapsedMs(meetingId: string): number;
}

export class MeetingContentService {
  constructor(private readonly deps: MeetingContentDeps) {}

  getPrefs(): DisplayPrefs {
    return this.deps.repos?.settings.get(DISPLAY_PREFS_SETTING, prefsSchema) ?? DEFAULT_DISPLAY_PREFS;
  }

  setPrefs(input: unknown): DisplayPrefs {
    const p = prefsSchema.safeParse(input);
    if (!p.success) return this.getPrefs();
    this.deps.repos?.settings.set(DISPLAY_PREFS_SETTING, p.data);
    return p.data;
  }

  setImportant(segmentId: unknown, important: unknown): LiveSegment | null {
    const s = id.safeParse(segmentId);
    if (!s.success || typeof important !== 'boolean') return null;
    return this.guard(() => toLiveSegment(this.repos().segments.setImportant(s.data, important)));
  }

  /** FR-SPK-003: chỉ đổi câu này. null = "Không xác định". */
  setSpeaker(segmentId: unknown, speakerLabel: unknown): LiveSegment | null {
    const s = id.safeParse(segmentId);
    const l = label.nullable().safeParse(speakerLabel);
    if (!s.success || !l.success) return null;
    return this.guard(() => toLiveSegment(this.repos().segments.setSpeaker(s.data, l.data)));
  }

  listSpeakers(meeting: unknown): SpeakerName[] {
    const m = meetingId.safeParse(meeting);
    if (!m.success || !this.deps.repos) return [];
    return this.deps.repos.speakers.list(m.data).map((sp) => ({ label: sp.label, displayName: sp.displayName }));
  }

  /** FR-SPK-002: tên rỗng = về "Người nói N". */
  renameSpeaker(meeting: unknown, speakerLabel: unknown, name: unknown): SpeakerName[] {
    const m = meetingId.safeParse(meeting);
    const l = label.safeParse(speakerLabel);
    if (!m.success || !l.success || typeof name !== 'string' || !this.deps.repos) return this.listSpeakers(meeting);
    const trimmed = name.trim().slice(0, MAX_NAME);
    this.deps.repos.speakers.rename(m.data, l.data, trimmed === '' ? null : trimmed);
    return this.listSpeakers(m.data);
  }

  listNotes(meeting: unknown): LiveNote[] {
    const m = meetingId.safeParse(meeting);
    if (!m.success || !this.deps.repos) return [];
    return this.deps.repos.notes.list(m.data).map((n) => ({ id: n.id, tMs: n.tMs, text: n.text }));
  }

  addNote(meeting: unknown, text: unknown): LiveNote | null {
    const m = meetingId.safeParse(meeting);
    if (!m.success || typeof text !== 'string' || !this.deps.repos) return null;
    const body = text.trim().slice(0, MAX_NOTE);
    if (!body || !this.deps.repos.meetings.get(m.data)) return null;
    const n = this.deps.repos.notes.add(m.data, this.deps.elapsedMs(m.data), body);
    return { id: n.id, tMs: n.tMs, text: n.text };
  }

  private repos(): Repositories {
    if (!this.deps.repos) throw new Error('no-storage');
    return this.deps.repos;
  }

  private guard<T>(fn: () => T): T | null {
    try {
      return fn();
    } catch (e) {
      if (isStorageError(e) || (e instanceof Error && e.message === 'no-storage')) return null;
      throw e;
    }
  }
}
