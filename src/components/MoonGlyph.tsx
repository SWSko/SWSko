/** Jednoduché grafické znázornenie fázy Mesiaca (0–360°, 180 = spln). */
export function MoonGlyph({ angle, size = 40 }: { angle: number; size?: number }) {
  const r = size / 2;
  // šírka terminátora: kladná pri dorastaní, záporná pri cúvaní
  const k = Math.cos((angle * Math.PI) / 180);
  const waxing = angle < 180;
  const rx = Math.abs(k) * r;
  const sweepOuter = waxing ? 1 : 0;
  const sweepInner = k > 0 === waxing ? 0 : 1;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={r} cy={r} r={r - 1} className="fill-muted/40" />
      <path
        d={`M ${r} 1 A ${r - 1} ${r - 1} 0 0 ${sweepOuter} ${r} ${size - 1} A ${rx} ${r - 1} 0 0 ${sweepInner} ${r} 1 Z`}
        className="fill-primary"
      />
      <circle cx={r} cy={r} r={r - 1} className="fill-none stroke-border" strokeWidth="1" />
    </svg>
  );
}
