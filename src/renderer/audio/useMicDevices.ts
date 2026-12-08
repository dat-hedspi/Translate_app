import { useCallback, useEffect, useState } from 'react';

/** FR-AUD-001, 006: micro đang kết nối, cập nhật khi cắm / rút. */
export function useMicDevices(): MediaDeviceInfo[] {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const refresh = useCallback(() => {
    navigator.mediaDevices.enumerateDevices().then(
      (all) => setDevices(all.filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default')),
      () => setDevices([]),
    );
  }, []);
  useEffect(() => {
    refresh();
    navigator.mediaDevices.addEventListener('devicechange', refresh);
    return () => navigator.mediaDevices.removeEventListener('devicechange', refresh);
  }, [refresh]);
  return devices;
}
