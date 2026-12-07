import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { isIpcChannel, isIpcEventChannel, isIpcSendChannel, type RendererApi } from '@shared/ipc-contract';

const api: RendererApi = {
  invoke: (channel, ...args) => {
    if (!isIpcChannel(channel)) {
      return Promise.reject(new Error(`Kênh IPC không hợp lệ: ${String(channel)}`));
    }
    return ipcRenderer.invoke(channel, ...args);
  },
  send: (channel, ...args) => {
    if (isIpcSendChannel(channel)) ipcRenderer.send(channel, ...args);
  },
  on: (channel, listener) => {
    if (!isIpcEventChannel(channel)) return () => undefined;
    const wrapped = (_e: IpcRendererEvent, payload: unknown) => listener(payload as never);
    ipcRenderer.on(channel, wrapped);
    return () => {
      ipcRenderer.removeListener(channel, wrapped);
    };
  },
};

contextBridge.exposeInMainWorld('api', api);
