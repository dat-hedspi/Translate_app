/**
 * Bộ đổi tần số lấy mẫu chạy theo luồng (stream), dùng nội suy windowed-sinc (cửa sổ Blackman).
 * Khi hạ tần số (vd 48 kHz → 16 kHz) có lọc thông thấp để tránh méo (aliasing).
 * Giữ trạng thái giữa các khối, nên xử lý theo khối nhỏ cho kết quả như xử lý một lần.
 * Gọi flush() khi dừng để lấy nốt các mẫu cuối: tổng số mẫu ra = ceil(N_vào / tỉ lệ).
 */
export class StreamingResampler {
  private readonly ratio: number;
  private readonly cutoff: number;
  private readonly half: number;
  private buffer: Float32Array;
  private pos: number;

  constructor(
    readonly inRate: number,
    readonly outRate: number,
    zeroCrossings = 16,
  ) {
    if (!(inRate > 0 && outRate > 0)) throw new Error('Tần số lấy mẫu phải > 0');
    this.ratio = inRate / outRate;
    // Tần số cắt tính theo chu kỳ/mẫu của tín hiệu vào; chừa 10% dải chuyển tiếp.
    this.cutoff = (0.5 / Math.max(1, this.ratio)) * 0.9;
    this.half = Math.ceil(zeroCrossings * Math.max(1, this.ratio));
    this.buffer = new Float32Array(this.half);
    this.pos = this.half;
  }

  process(input: Float32Array): Float32Array {
    if (this.ratio === 1) return input.slice();
    const buf = new Float32Array(this.buffer.length + input.length);
    buf.set(this.buffer);
    buf.set(input, this.buffer.length);

    const out: number[] = [];
    while (Math.floor(this.pos) + this.half <= buf.length - 1) {
      out.push(this.sampleAt(buf, this.pos));
      this.pos += this.ratio;
    }

    const keepFrom = Math.max(0, Math.floor(this.pos) - this.half);
    this.buffer = buf.slice(keepFrom);
    this.pos -= keepFrom;
    return Float32Array.from(out);
  }

  flush(): Float32Array {
    if (this.ratio === 1) return new Float32Array(0);
    const out = this.process(new Float32Array(this.half));
    this.buffer = new Float32Array(this.half);
    this.pos = this.half;
    return out;
  }

  private sampleAt(buf: Float32Array, t: number): number {
    const center = Math.floor(t);
    let acc = 0;
    let weights = 0;
    for (let k = center - this.half + 1; k <= center + this.half; k++) {
      const d = t - k;
      const w = this.kernel(d);
      acc += (buf[k] ?? 0) * w;
      weights += w;
    }
    return weights === 0 ? 0 : acc / weights;
  }

  private kernel(d: number): number {
    const x = d / this.half;
    if (Math.abs(x) >= 1) return 0;
    const arg = 2 * this.cutoff * d;
    const sinc = arg === 0 ? 1 : Math.sin(Math.PI * arg) / (Math.PI * arg);
    const n = (x + 1) / 2; // 0..1
    const blackman = 0.42 - 0.5 * Math.cos(2 * Math.PI * n) + 0.08 * Math.cos(4 * Math.PI * n);
    return sinc * blackman;
  }
}
