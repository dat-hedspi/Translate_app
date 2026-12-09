/**
 * FR-AUD-001: thiết bị được hiện trong ô chọn micro.
 * Trên Linux (PulseAudio / PipeWire), Chromium có thể liệt kê nguồn "Monitor of …" như một micro.
 * Đó là tiếng loa, đã được thu riêng qua `parec`; chọn nhầm làm thu trùng và bộ tự chỉnh âm lượng
 * của trình duyệt hạ âm lượng nguồn đó, khiến âm thanh máy gần như câm.
 */
export function isMicInput(d: { kind: string; deviceId: string; label: string }): boolean {
  return d.kind === 'audioinput' && d.deviceId !== 'default' && !/^monitor of /i.test(d.label.trim());
}
