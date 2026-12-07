import type { AppInfo } from '@shared/ipc-contract';

export interface AppInfoSource {
  getName(): string;
  getVersion(): string;
  platform: string;
}

export function readAppInfo(source: AppInfoSource): AppInfo {
  return { name: source.getName(), version: source.getVersion(), platform: source.platform };
}
