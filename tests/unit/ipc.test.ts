import { describe, expect, it } from 'vitest';
import { IPC_CHANNELS, isIpcChannel } from '../../src/shared/ipc-contract';
import { registerIpcHandlers, type IpcRegistrar } from '../../src/main/ipc';
import { readAppInfo } from '../../src/main/app-info';

describe('hợp đồng IPC', () => {
  it('C00: chỉ chấp nhận kênh có trong hợp đồng', () => {
    expect(isIpcChannel('app:get-info')).toBe(true);
    expect(isIpcChannel('fs:read')).toBe(false);
    expect(isIpcChannel(42)).toBe(false);
  });

  it('C00: đăng ký đủ handler và kênh mẫu trả về thông tin app', async () => {
    const registered = new Map<string, (...args: unknown[]) => unknown>();
    const fakeIpc: IpcRegistrar = {
      handle: (channel, listener) => {
        registered.set(channel, (...args) => listener({} as never, ...args));
      },
    };

    registerIpcHandlers(fakeIpc, {
      'app:get-info': () =>
        readAppInfo({ getName: () => 'translate-app', getVersion: () => '0.1.0', platform: 'linux' }),
    });

    expect([...registered.keys()]).toEqual([...IPC_CHANNELS]);
    await expect(Promise.resolve(registered.get('app:get-info')?.())).resolves.toEqual({
      name: 'translate-app',
      version: '0.1.0',
      platform: 'linux',
    });
  });
});
