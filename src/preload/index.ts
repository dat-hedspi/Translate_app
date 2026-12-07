import { contextBridge, ipcRenderer } from 'electron';
import { isIpcChannel, type RendererApi } from '@shared/ipc-contract';

const api: RendererApi = {
  invoke: (channel, ...args) => {
    if (!isIpcChannel(channel)) {
      return Promise.reject(new Error(`Kênh IPC không hợp lệ: ${String(channel)}`));
    }
    return ipcRenderer.invoke(channel, ...args);
  },
};

contextBridge.exposeInMainWorld('api', api);
