/**
 * Hợp đồng IPC có kiểu giữa renderer và main (CLAUDE.md: renderer chỉ gọi qua file này).
 * - `IpcContract`: renderer gọi main và chờ kết quả (invoke).
 * - `IpcSendContract`: renderer đẩy dữ liệu sang main, không chờ (vd khung âm thanh).
 * - `IpcEventContract`: main đẩy sự kiện sang renderer.
 * Preload chỉ cho phép các kênh có trong các danh sách `*_CHANNELS` bên dưới.
 */
import type { AudioSourceKind, CaptureMode } from './audio/types';
import type {
  CreateMeetingInput,
  CreateMeetingResult,
  GlossaryConflict,
  MeetingSetupInfo,
  MeetingSummary,
} from './meeting';
import type {
  ChangeSourceInput,
  DisplayPrefs,
  LiveNote,
  LiveSegment,
  MeetingLiveEvent,
  SessionResult,
  SpeakerName,
} from './meeting-live';
import type {
  DeleteMeetingsResult,
  HistoryFilter,
  HistoryItem,
  MeetingDetail,
  MeetingInfoInput,
  RetranslateResult,
  UpdateInfoResult,
} from './history';
import type { ConnectionCheck, DeviceTestEvent, DeviceTestInput, DeviceTestStart } from './device-check';
import type { ExportOptions, ExportResult } from './export';
import type {
  FileResult,
  GlossaryInfo,
  GlossaryResult,
  ImportResult,
  TermInputView,
  TermResult,
  TermView,
} from './glossary';
import type { GenerateMemoResult, MemoView, PasteMemoResult } from './memo';
import type { UpdateActionResult, UpdateState } from './update';
import type { ClaudeCodeStatus, SaveSonioxKeyResult, SetupStatus, SonioxKeyStatus } from './setup';

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
}

/** Lý do không thu được một nguồn âm (FR-AUD-007). Renderer đổi sang hướng dẫn theo hệ điều hành. */
export type PermissionReason =
  'mic-denied' | 'screen-denied' | 'system-audio-denied' | 'linux-tool-missing' | 'capture-failed';

export interface PermissionIssue {
  source: AudioSourceKind;
  reason: PermissionReason;
}

export interface StartCaptureRequest {
  mode: CaptureMode;
}

export type StartCaptureResult =
  | {
      ok: true;
      /** Các nguồn renderer phải tự thu và gửi khung qua `audio:frame`. */ rendererCaptures: AudioSourceKind[];
    }
  | { ok: false; issues: PermissionIssue[] };

export interface RecordingFile {
  kind: AudioSourceKind;
  path: string;
  seconds: number;
}

export interface MonitorVolumeInfo {
  /** null khi không phải Linux hoặc không đọc được. */
  percent: number | null;
}

export interface IpcContract {
  /** Kênh mẫu C00: lấy thông tin app. */
  'app:get-info': { args: []; result: AppInfo };
  'audio:start': { args: [StartCaptureRequest]; result: StartCaptureResult };
  'audio:stop': { args: []; result: undefined };
  /** Ghi thử N giây (màn hình debug C01), mỗi nguồn một file WAV. */
  'audio:record': { args: [{ seconds: number }]; result: RecordingFile[] };
  'audio:open-recordings-folder': { args: []; result: undefined };
  'audio:get-monitor-volume': { args: []; result: MonitorVolumeInfo };
  'audio:set-monitor-volume-full': { args: []; result: MonitorVolumeInfo };
  /** C05. `refreshClaudeCode`: chạy lại kiểm tra Claude Code (FR-CFG-007). */
  'setup:get-status': { args: [{ refreshClaudeCode: boolean }]; result: SetupStatus };
  /** FR-CFG-001/002: kiểm tra với Soniox rồi mới lưu. Kết quả không chứa key. */
  'setup:save-soniox-key': { args: [key: string]; result: SaveSonioxKeyResult };
  'setup:delete-soniox-key': { args: []; result: SonioxKeyStatus };
  'setup:check-claude-code': { args: []; result: ClaudeCodeStatus };
  /** C06: mặc định lần trước, bộ từ điển, cuộc họp chưa kết thúc (FR-MEET-006, 017; FR-GLO-006). */
  'meeting:get-setup': { args: []; result: MeetingSetupInfo };
  /** FR-GLO-007: thuật ngữ trùng khác cách dịch giữa các bộ đã chọn (theo thứ tự chọn). */
  'meeting:check-glossaries': { args: [glossaryIds: number[]]; result: GlossaryConflict[] };
  /** Gọi sau khi người dùng xác nhận hộp nhắc ghi âm (FR-MEET-007). */
  'meeting:create': { args: [input: CreateMeetingInput]; result: CreateMeetingResult };
  'meeting:get-unfinished': { args: []; result: MeetingSummary | null };
  /** FR-MEET-014: gọi sau khi người dùng xác nhận; dừng thu âm và chốt câu còn chờ. */
  'meeting:end': { args: [id: string]; result: MeetingSummary | null };
  /** C07: mở màn họp; cuộc họp đang ở trạng thái Đang họp thì bắt đầu thu âm (FR-MEET-008). */
  'meeting:open': { args: [id: string]; result: SessionResult };
  'meeting:pause': { args: [id: string]; result: SessionResult };
  'meeting:resume': { args: [id: string]; result: SessionResult };
  'meeting:swap': { args: [id: string]; result: SessionResult };
  'meeting:change-source': { args: [id: string, input: ChangeSourceInput]; result: SessionResult };
  'meeting:list-segments': { args: [id: string]; result: LiveSegment[] };
  /** C08: FR-DSP-008, 009. */
  'display:get-prefs': { args: []; result: DisplayPrefs };
  'display:set-prefs': { args: [prefs: DisplayPrefs]; result: DisplayPrefs };
  /** FR-DSP-010. null = không tìm thấy câu. */
  'segment:set-important': { args: [id: number, important: boolean]; result: LiveSegment | null };
  /** FR-SPK-003: đổi người nói của một câu; null = Không xác định. */
  'segment:set-speaker': { args: [id: number, label: string | null]; result: LiveSegment | null };
  'speaker:list': { args: [meetingId: string]; result: SpeakerName[] };
  /** FR-SPK-002: đổi tên cho mọi câu mang nhãn này; chuỗi rỗng = về tên mặc định. */
  'speaker:rename': { args: [meetingId: string, label: string, name: string]; result: SpeakerName[] };
  'note:list': { args: [meetingId: string]; result: LiveNote[] };
  /** FR-DSP-013: mốc thời gian lấy theo đồng hồ họp ở main. */
  'note:add': { args: [meetingId: string, text: string]; result: LiveNote | null };
  /** C12: memo của cuộc họp; null = không tìm thấy cuộc họp. */
  'memo:get': { args: [meetingId: string]; result: MemoView | null };
  /** FR-MEMO-010, 011, 012: chạy nền, kết quả qua `memo:update`. Đã có memo thì cần `force` (sau khi hỏi). */
  'memo:generate': { args: [meetingId: string, opts: { force: boolean }]; result: GenerateMemoResult | null };
  /** FR-MEMO-009. */
  'memo:save': { args: [meetingId: string, markdown: string]; result: MemoView | null };
  /** FR-MEMO-013: dán kết quả JSON hoặc markdown từ ứng dụng Claude khác. */
  'memo:paste': { args: [meetingId: string, text: string]; result: PasteMemoResult | null };
  /** FR-MEMO-013: main ghi prompt + bản ghi vào clipboard. */
  'memo:copy-prompt': { args: [meetingId: string]; result: boolean };
  /** C13: FR-HIS-001..003. */
  'history:list': { args: [filter: HistoryFilter]; result: HistoryItem[] };
  /** FR-HIS-004. null = không tìm thấy. */
  'history:get': { args: [meetingId: string]; result: MeetingDetail | null };
  /** FR-HIS-008. */
  'history:update-info': { args: [meetingId: string, info: MeetingInfoInput]; result: UpdateInfoResult };
  /** FR-HIS-010, 012. */
  'history:delete': { args: [meetingIds: string[]]; result: DeleteMeetingsResult };
  /** FR-HIS-005..007: chuỗi rỗng = bỏ bản sửa tay. */
  'segment:edit-text': { args: [segmentId: number, text: string]; result: LiveSegment | null };
  'segment:edit-translation': { args: [segmentId: number, text: string]; result: LiveSegment | null };
  /** FR-HIS-005: dịch lại câu bằng Claude Code. */
  'segment:retranslate': { args: [segmentId: number]; result: RetranslateResult };
  /** C14: FR-EXP-001..007; main mở hộp chọn nơi lưu. */
  'export:docx': { args: [meetingId: string, options: ExportOptions]; result: ExportResult };
  /** C10: FR-GLO-001..005, 009..012. */
  'glossary:list': { args: []; result: GlossaryInfo[] };
  'glossary:create': { args: [name: string]; result: GlossaryResult };
  'glossary:rename': { args: [glossaryId: number, name: string]; result: GlossaryResult };
  'glossary:delete': { args: [glossaryId: number]; result: boolean };
  'glossary:list-terms': { args: [glossaryId: number]; result: TermView[] };
  'glossary:add-term': { args: [glossaryId: number, term: TermInputView]; result: TermResult };
  'glossary:update-term': { args: [termId: number, term: TermInputView]; result: TermResult };
  'glossary:delete-term': { args: [termId: number]; result: boolean };
  'glossary:save-template': { args: []; result: FileResult };
  'glossary:export': { args: [glossaryId: number]; result: FileResult };
  'glossary:import': { args: [glossaryId: number]; result: ImportResult };
  /** C11: FR-DSP-011, 012. */
  'mini:open': { args: []; result: boolean };
  'mini:close': { args: []; result: boolean };
  'mini:is-open': { args: []; result: boolean };
  /** C15: FR-SYS-006, 007. */
  'device:check-connections': { args: []; result: ConnectionCheck };
  'device:start-test': { args: [input: DeviceTestInput]; result: DeviceTestStart };
  'device:stop-test': { args: []; result: undefined };
  /** C16: FR-SYS-002..005. */
  'update:get-state': { args: []; result: UpdateState };
  'update:check': { args: []; result: UpdateState };
  'update:download': { args: []; result: UpdateActionResult };
  'update:install': { args: []; result: UpdateActionResult };
  'update:open-page': { args: []; result: boolean };
  /** C16, FR-SYS-009 (macOS / Linux, TBD-13): xóa toàn bộ dữ liệu rồi khởi động lại app. */
  'data:wipe-all': { args: []; result: { ok: false; reason: 'meeting' } };
}

export interface IpcSendContract {
  /** Khung PCM 16 kHz mono Int16, 100 ms, renderer → main. */
  'audio:frame': [kind: AudioSourceKind, pcm: ArrayBuffer];
  /** Renderer báo nguồn âm của nó bị lỗi / mất thiết bị / bị từ chối quyền. */
  'audio:renderer-error': [kind: AudioSourceKind, reason: 'device-lost' | PermissionReason];
}

export interface IpcEventContract {
  'audio:level': { kind: AudioSourceKind; level: number };
  'audio:device-lost': { kind: AudioSourceKind };
  /** C07: câu tạm, câu chốt, bản dịch, trạng thái, lỗi của cuộc họp đang mở. */
  'meeting:live': MeetingLiveEvent;
  /** C12: trạng thái / nội dung memo thay đổi. */
  'memo:update': MemoView;
  /** C10, FR-GLO-013: người dùng chọn "Thêm vào từ điển" trên đoạn chữ đã bôi đen. */
  'glossary:add-selection': { text: string };
  /** C11: cửa sổ nhỏ vừa bật / tắt. */
  'mini:state': { open: boolean };
  /** C15: lời nhận dạng thử / kết thúc thu thử. */
  'device:test': DeviceTestEvent;
  /** C16: trạng thái cập nhật thay đổi. */
  'update:state': UpdateState;
}

export type IpcChannel = keyof IpcContract;
export type IpcArgs<C extends IpcChannel> = IpcContract[C]['args'];
export type IpcResult<C extends IpcChannel> = IpcContract[C]['result'];
export type IpcSendChannel = keyof IpcSendContract;
export type IpcEventChannel = keyof IpcEventContract;

export const IPC_CHANNELS = [
  'app:get-info',
  'audio:start',
  'audio:stop',
  'audio:record',
  'audio:open-recordings-folder',
  'audio:get-monitor-volume',
  'audio:set-monitor-volume-full',
  'setup:get-status',
  'setup:save-soniox-key',
  'setup:delete-soniox-key',
  'setup:check-claude-code',
  'meeting:get-setup',
  'meeting:check-glossaries',
  'meeting:create',
  'meeting:get-unfinished',
  'meeting:end',
  'meeting:open',
  'meeting:pause',
  'meeting:resume',
  'meeting:swap',
  'meeting:change-source',
  'meeting:list-segments',
  'display:get-prefs',
  'display:set-prefs',
  'segment:set-important',
  'segment:set-speaker',
  'speaker:list',
  'speaker:rename',
  'note:list',
  'note:add',
  'memo:get',
  'memo:generate',
  'memo:save',
  'memo:paste',
  'memo:copy-prompt',
  'history:list',
  'history:get',
  'history:update-info',
  'history:delete',
  'segment:edit-text',
  'segment:edit-translation',
  'segment:retranslate',
  'export:docx',
  'glossary:list',
  'glossary:create',
  'glossary:rename',
  'glossary:delete',
  'glossary:list-terms',
  'glossary:add-term',
  'glossary:update-term',
  'glossary:delete-term',
  'glossary:save-template',
  'glossary:export',
  'glossary:import',
  'mini:open',
  'mini:close',
  'mini:is-open',
  'device:check-connections',
  'device:start-test',
  'device:stop-test',
  'update:get-state',
  'update:check',
  'update:download',
  'update:install',
  'update:open-page',
  'data:wipe-all',
] as const satisfies readonly IpcChannel[];
export const IPC_SEND_CHANNELS = ['audio:frame', 'audio:renderer-error'] as const satisfies readonly IpcSendChannel[];
export const IPC_EVENT_CHANNELS = [
  'audio:level',
  'audio:device-lost',
  'meeting:live',
  'memo:update',
  'glossary:add-selection',
  'mini:state',
  'device:test',
  'update:state',
] as const satisfies readonly IpcEventChannel[];

// Bắt lỗi lúc typecheck nếu thêm kênh vào contract mà quên khai báo trong danh sách.
type Missing<All, Listed> = Exclude<All, Listed>;
const _checkInvoke: Missing<IpcChannel, (typeof IPC_CHANNELS)[number]> extends never ? true : never = true;
const _checkSend: Missing<IpcSendChannel, (typeof IPC_SEND_CHANNELS)[number]> extends never ? true : never = true;
const _checkEvent: Missing<IpcEventChannel, (typeof IPC_EVENT_CHANNELS)[number]> extends never ? true : never = true;
void _checkInvoke;
void _checkSend;
void _checkEvent;

function inList<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

export const isIpcChannel = (v: unknown): v is IpcChannel => inList(IPC_CHANNELS, v);
export const isIpcSendChannel = (v: unknown): v is IpcSendChannel => inList(IPC_SEND_CHANNELS, v);
export const isIpcEventChannel = (v: unknown): v is IpcEventChannel => inList(IPC_EVENT_CHANNELS, v);

/** API mà preload đưa vào `window.api`. */
export interface RendererApi {
  invoke<C extends IpcChannel>(channel: C, ...args: IpcArgs<C>): Promise<IpcResult<C>>;
  send<C extends IpcSendChannel>(channel: C, ...args: IpcSendContract[C]): void;
  /** Đăng ký nhận sự kiện từ main; trả về hàm hủy đăng ký. */
  on<C extends IpcEventChannel>(channel: C, listener: (payload: IpcEventContract[C]) => void): () => void;
}

export type IpcHandlers = {
  [C in IpcChannel]: (...args: IpcArgs<C>) => IpcResult<C> | Promise<IpcResult<C>>;
};

export type IpcSendHandlers = {
  [C in IpcSendChannel]: (...args: IpcSendContract[C]) => void;
};
