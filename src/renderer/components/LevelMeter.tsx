/** Thanh mức âm 0..1 (FR-AUD-004). */
export function LevelMeter({ label, level, testId }: { label: string; level: number; testId: string }) {
  const pct = Math.round(level * 100);
  return (
    <div className="meter">
      <span>{label}</span>
      <div
        className="meter-track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        data-testid={testId}
      >
        <div className="meter-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
