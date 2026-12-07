import type { IpcMainEvent, IpcMainInvokeEvent } from 'electron';
import {
  IPC_CHANNELS,
  IPC_SEND_CHANNELS,
  type IpcChannel,
  type IpcHandlers,
  type IpcSendHandlers,
} from '@shared/ipc-contract';

export interface IpcRegistrar {
  handle(channel: string, listener: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown): void;
  on?(channel: string, listener: (event: IpcMainEvent, ...args: unknown[]) => void): unknown;
}

/** Kiểm tra người gửi là cửa sổ của app (không phải frame lạ). */
export type SenderGuard = (event: IpcMainInvokeEvent | IpcMainEvent) => boolean;

/**
 * Đăng ký đúng các kênh trong hợp đồng. Tham số từ renderer được kiểm tra trong từng handler
 * (xem `validate*` ở main/index.ts) vì renderer không được tin tuyệt đối.
 */
export function registerIpcHandlers(
  ipc: IpcRegistrar,
  handlers: IpcHandlers,
  sendHandlers?: IpcSendHandlers,
  guard: SenderGuard = () => true,
): IpcChannel[] {
  for (const channel of IPC_CHANNELS) {
    const handler = handlers[channel] as (...args: unknown[]) => unknown;
    ipc.handle(channel, (event, ...args) => {
      if (!guard(event)) throw new Error('Người gửi IPC không hợp lệ');
      return handler(...args);
    });
  }
  if (sendHandlers && ipc.on) {
    for (const channel of IPC_SEND_CHANNELS) {
      const handler = sendHandlers[channel] as (...args: unknown[]) => void;
      ipc.on(channel, (event, ...args) => {
        if (guard(event)) handler(...args);
      });
    }
  }
  return [...IPC_CHANNELS];
}
