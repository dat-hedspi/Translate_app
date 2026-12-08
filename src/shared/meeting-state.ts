/**
 * Máy trạng thái cuộc họp (C07, UC-02..04): Đang họp ⇄ Tạm dừng → Đã kết thúc; Gián đoạn khi app
 * bị tắt ngang hoặc mất kết nối không tự nối lại được (C09, C15).
 *
 *   active  --pause-->     paused
 *   paused  --resume-->    active
 *   active|paused --interrupt--> interrupted
 *   interrupted --resume-->  active        (FR-MEET-016: tiếp tục cuộc họp bị gián đoạn)
 *   active|paused|interrupted --end--> ended  (FR-MEET-014)
 *   ended: trạng thái cuối, không đi đâu nữa.
 */
export type MeetingState = 'active' | 'paused' | 'interrupted' | 'ended';
export type MeetingAction = 'pause' | 'resume' | 'interrupt' | 'end';

const TABLE: Record<MeetingState, Partial<Record<MeetingAction, MeetingState>>> = {
  active: { pause: 'paused', interrupt: 'interrupted', end: 'ended' },
  paused: { resume: 'active', interrupt: 'interrupted', end: 'ended' },
  interrupted: { resume: 'active', end: 'ended' },
  ended: {},
};

/** Trạng thái kế tiếp, hoặc null nếu thao tác không hợp lệ ở trạng thái hiện tại. */
export function nextMeetingState(state: MeetingState, action: MeetingAction): MeetingState | null {
  return TABLE[state][action] ?? null;
}

/** Cuộc họp chưa kết thúc: chặn tạo cuộc họp khác (FR-MEET-017), hỏi khi đóng cửa sổ (FR-MEET-018). */
export const isUnfinished = (state: MeetingState): boolean => state !== 'ended';
