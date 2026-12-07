/** Ghép các mảnh byte (stdout của parec/pw-record) thành khung Int16 little-endian cố định độ dài. */
export class PcmChunker {
  private pending = new Uint8Array(0);

  constructor(
    private readonly frameSamples: number,
    private readonly onFrame: (frame: Int16Array) => void,
  ) {}

  push(bytes: Uint8Array): void {
    const merged = new Uint8Array(this.pending.length + bytes.length);
    merged.set(this.pending);
    merged.set(bytes, this.pending.length);
    const frameBytes = this.frameSamples * 2;
    let offset = 0;
    while (merged.length - offset >= frameBytes) {
      this.onFrame(toInt16(merged.subarray(offset, offset + frameBytes)));
      offset += frameBytes;
    }
    this.pending = merged.slice(offset);
  }

  /** Trả phần còn dư (nếu có), bỏ byte lẻ cuối. */
  flush(): Int16Array | null {
    const usable = this.pending.length - (this.pending.length % 2);
    const rest = usable > 0 ? toInt16(this.pending.subarray(0, usable)) : null;
    this.pending = new Uint8Array(0);
    return rest;
  }
}

function toInt16(bytes: Uint8Array): Int16Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = new Int16Array(bytes.byteLength / 2);
  for (let i = 0; i < out.length; i++) out[i] = view.getInt16(i * 2, true);
  return out;
}
