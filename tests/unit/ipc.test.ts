import { describe, expect, it } from 'vitest';
import {
  IPC_CHANNELS,
  IPC_SEND_CHANNELS,
  isIpcChannel,
  isIpcEventChannel,
  isIpcSendChannel,
  type IpcHandlers,
} from '../../src/shared/ipc-contract';
import { registerIpcHandlers, type IpcRegistrar } from '../../src/main/ipc';
import { readAppInfo } from '../../src/main/app-info';

const notUsed = () => {
  throw new Error('không dùng trong test');
};

const handlers: IpcHandlers = {
  'app:get-info': () => readAppInfo({ getName: () => 'translate-app', getVersion: () => '0.1.0', platform: 'linux' }),
  'audio:start': notUsed,
  'audio:stop': notUsed,
  'audio:record': notUsed,
  'audio:open-recordings-folder': notUsed,
  'audio:get-monitor-volume': notUsed,
  'audio:set-monitor-volume-full': notUsed,
  'setup:get-status': notUsed,
  'setup:save-soniox-key': notUsed,
  'setup:delete-soniox-key': notUsed,
  'setup:check-claude-code': notUsed,
  'meeting:get-setup': notUsed,
  'meeting:check-glossaries': notUsed,
  'meeting:create': notUsed,
  'meeting:get-unfinished': notUsed,
  'meeting:end': notUsed,
  'meeting:open': notUsed,
  'meeting:pause': notUsed,
  'meeting:resume': notUsed,
  'meeting:swap': notUsed,
  'meeting:change-source': notUsed,
  'meeting:list-segments': notUsed,
  'display:get-prefs': notUsed,
  'display:set-prefs': notUsed,
  'segment:set-important': notUsed,
  'segment:set-speaker': notUsed,
  'speaker:list': notUsed,
  'speaker:rename': notUsed,
  'note:list': notUsed,
  'note:add': notUsed,
  'memo:get': notUsed,
  'memo:generate': notUsed,
  'memo:save': notUsed,
  'memo:paste': notUsed,
  'memo:copy-prompt': notUsed,
  'history:list': notUsed,
  'history:get': notUsed,
  'history:update-info': notUsed,
  'history:delete': notUsed,
  'segment:edit-text': notUsed,
  'segment:edit-translation': notUsed,
  'segment:retranslate': notUsed,
  'export:docx': notUsed,
  'glossary:list': notUsed,
  'glossary:create': notUsed,
  'glossary:rename': notUsed,
  'glossary:delete': notUsed,
  'glossary:list-terms': notUsed,
  'glossary:add-term': notUsed,
  'glossary:update-term': notUsed,
  'glossary:delete-term': notUsed,
  'glossary:save-template': notUsed,
  'glossary:export': notUsed,
  'glossary:import': notUsed,
  'mini:open': notUsed,
  'mini:close': notUsed,
  'mini:is-open': notUsed,
  'device:check-connections': notUsed,
  'device:start-test': notUsed,
  'device:stop-test': notUsed,
  'update:get-state': notUsed,
  'update:check': notUsed,
  'update:download': notUsed,
  'update:install': notUsed,
  'update:open-page': notUsed,
  'data:wipe-all': notUsed,
};

function fakeIpc() {
  const invoke = new Map<string, (...args: unknown[]) => unknown>();
  const send = new Map<string, (...args: unknown[]) => void>();
  const ipc: IpcRegistrar = {
    handle: (channel, listener) => invoke.set(channel, (...args) => listener({} as never, ...args)),
    on: (channel, listener) => send.set(channel, (...args) => listener({} as never, ...args)),
  };
  return { ipc, invoke, send };
}

describe('hợp đồng IPC', () => {
  it('C00: chỉ chấp nhận kênh có trong hợp đồng', () => {
    expect(isIpcChannel('app:get-info')).toBe(true);
    expect(isIpcChannel('fs:read')).toBe(false);
    expect(isIpcChannel(42)).toBe(false);
    expect(isIpcSendChannel('audio:frame')).toBe(true);
    expect(isIpcSendChannel('app:get-info')).toBe(false);
    expect(isIpcEventChannel('audio:level')).toBe(true);
  });

  it('C00: đăng ký đủ handler và kênh mẫu trả về thông tin app', async () => {
    const { ipc, invoke } = fakeIpc();
    registerIpcHandlers(ipc, handlers);
    expect([...invoke.keys()]).toEqual([...IPC_CHANNELS]);
    await expect(Promise.resolve(invoke.get('app:get-info')?.())).resolves.toEqual({
      name: 'translate-app',
      version: '0.1.0',
      platform: 'linux',
    });
  });

  it('C01: đăng ký kênh send và chặn người gửi không hợp lệ', () => {
    const { ipc, invoke, send } = fakeIpc();
    const frames: unknown[] = [];
    registerIpcHandlers(
      ipc,
      handlers,
      { 'audio:frame': (kind) => frames.push(kind), 'audio:renderer-error': () => undefined },
      () => false,
    );
    expect([...send.keys()]).toEqual([...IPC_SEND_CHANNELS]);
    send.get('audio:frame')?.('mic', new ArrayBuffer(2));
    expect(frames).toEqual([]);
    expect(() => invoke.get('app:get-info')?.()).toThrow('Người gửi IPC không hợp lệ');
  });
});
