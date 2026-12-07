/** Float [-1, 1] → Int16, có kẹp biên. */
export function floatToInt16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const v = Math.max(-1, Math.min(1, input[i] ?? 0));
    out[i] = v < 0 ? Math.round(v * 32768) : Math.round(v * 32767);
  }
  return out;
}

/**
 * Mức âm 0..1 để vẽ thanh mức (FR-AUD-004).
 * Tính RMS theo dBFS, ánh xạ dải -60 dB..0 dB về 0..1 để tiếng nói nhỏ vẫn thấy được.
 */
export function levelFromInt16(samples: Int16Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const s of samples) sum += (s / 32768) ** 2;
  const rms = Math.sqrt(sum / samples.length);
  if (rms <= 0) return 0;
  const db = 20 * Math.log10(rms);
  return Math.max(0, Math.min(1, (db + 60) / 60));
}
