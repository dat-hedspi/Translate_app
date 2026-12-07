/**
 * Hợp đồng IPC có kiểu giữa renderer và main (CLAUDE.md: renderer chỉ gọi qua file này).
 * Mỗi kênh khai báo kiểu tham số và kiểu kết quả. Main đăng ký handler theo đúng map này,
 * preload chỉ cho phép gọi các kênh có trong `IPC_CHANNELS`.
 */

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
}

export interface IpcContract {
  /** Kênh mẫu C00: lấy thông tin app. */
  'app:get-info': { args: []; result: AppInfo };
}

export type IpcChannel = keyof IpcContract;
export type IpcArgs<C extends IpcChannel> = IpcContract[C]['args'];
export type IpcResult<C extends IpcChannel> = IpcContract[C]['result'];

export const IPC_CHANNELS = ['app:get-info'] as const satisfies readonly IpcChannel[];

export function isIpcChannel(value: unknown): value is IpcChannel {
  return typeof value === 'string' && (IPC_CHANNELS as readonly string[]).includes(value);
}

/** API mà preload đưa vào `window.api`. */
export interface RendererApi {
  invoke<C extends IpcChannel>(channel: C, ...args: IpcArgs<C>): Promise<IpcResult<C>>;
}

export type IpcHandlers = {
  [C in IpcChannel]: (...args: IpcArgs<C>) => IpcResult<C> | Promise<IpcResult<C>>;
};
