import { execFile } from 'node:child_process';

/**
 * Trên Linux, âm lượng của nguồn "Monitor of …" có thể bị đặt rất thấp (gặp thực tế ở spike C01: 8%),
 * khi đó thu được gần như im lặng. App đọc mức này để cảnh báo và cho người dùng bấm nút đặt về 100%.
 */
export function parsePactlVolumePercent(output: string): number | null {
  const matches = [...output.matchAll(/(\d+)%/g)].map((m) => Number(m[1]));
  return matches.length > 0 ? Math.min(...matches) : null;
}

function pactl(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('pactl', args, { timeout: 3000 }, (err, stdout) => (err ? reject(err) : resolve(stdout)));
  });
}

export async function getMonitorVolumePercent(): Promise<number | null> {
  try {
    return parsePactlVolumePercent(await pactl(['get-source-volume', '@DEFAULT_MONITOR@']));
  } catch {
    return null;
  }
}

/** Chỉ chạy khi người dùng bấm nút; không tự đổi cấu hình âm thanh của máy. */
export async function setMonitorVolumeFull(): Promise<number | null> {
  try {
    await pactl(['set-source-volume', '@DEFAULT_MONITOR@', '100%']);
  } catch {
    // bỏ qua, đọc lại để báo kết quả thực tế
  }
  return getMonitorVolumePercent();
}
