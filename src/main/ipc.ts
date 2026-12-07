import type { IpcMainInvokeEvent } from 'electron';
import { IPC_CHANNELS, type IpcChannel, type IpcHandlers } from '@shared/ipc-contract';

export interface IpcRegistrar {
  handle(channel: string, listener: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown): void;
}

/**
 * Đăng ký đúng các kênh trong hợp đồng. Kiểu tham số đã được TypeScript kiểm ở phía renderer;
 * kênh nào cần dữ liệu từ người dùng sẽ kiểm thêm bằng zod ở chunk sau.
 */
export function registerIpcHandlers(ipc: IpcRegistrar, handlers: IpcHandlers): IpcChannel[] {
  for (const channel of IPC_CHANNELS) {
    const handler = handlers[channel] as (...args: unknown[]) => unknown;
    ipc.handle(channel, (_event, ...args) => handler(...args));
  }
  return [...IPC_CHANNELS];
}
