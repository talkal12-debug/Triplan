/**
 * A simple drawing of a wall socket by IEC letter (A–O): what the traveller will see on the
 * wall. Not to scale; the hole layout is what tells the types apart.
 */
export function SocketFace({ type, className }: { type: string; className?: string }) {
  const hole = "fill-foreground/80";
  const round = (cx: number, cy: number, r = 4) => <circle cx={cx} cy={cy} r={r} className={hole} />;
  const slot = (x: number, y: number, w: number, h: number, rot = 0) => (
    <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1.2} className={hole} transform={rot ? `rotate(${rot} ${x} ${y})` : undefined} />
  );
  const faces: Record<string, React.ReactNode> = {
    A: <>{slot(38, 50, 5, 18)}{slot(62, 50, 5, 18)}</>,
    B: <>{slot(38, 44, 5, 18)}{slot(62, 44, 5, 18)}<path d="M45 64 a5 5 0 0 1 10 0 v6 h-10 z" className={hole} /></>,
    C: <>{round(38, 50)}{round(62, 50)}</>,
    D: <>{round(36, 60, 5)}{round(64, 60, 5)}{round(50, 36, 6.5)}</>,
    E: <>{round(36, 54)}{round(64, 54)}<circle cx={50} cy={34} r={4.5} className="fill-background stroke-foreground/80" strokeWidth={2.5} /></>,
    F: <>{round(36, 50)}{round(64, 50)}{slot(50, 21, 12, 4)}{slot(50, 79, 12, 4)}</>,
    G: <>{slot(50, 34, 6, 16)}{slot(36, 62, 14, 6)}{slot(64, 62, 14, 6)}</>,
    H: <>{round(37, 40)}{round(63, 40)}{round(50, 65)}</>,
    I: <>{slot(38, 42, 5, 16, 30)}{slot(62, 42, 5, 16, -30)}{slot(50, 66, 5, 14)}</>,
    J: <>{round(36, 46)}{round(64, 46)}{round(50, 62)}</>,
    K: <>{round(36, 44)}{round(64, 44)}<path d="M44 70 a6 6 0 0 1 12 0 v-8 h-12 z" className={hole} /></>,
    L: <>{round(32, 50)}{round(50, 50)}{round(68, 50)}</>,
    M: <>{round(34, 62, 6)}{round(66, 62, 6)}{round(50, 34, 7.5)}</>,
    N: <>{round(36, 44)}{round(64, 44)}{round(50, 62)}</>,
    O: <>{round(36, 42)}{round(64, 42)}{round(50, 64)}</>,
  };
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <rect x={4} y={4} width={92} height={92} rx={18} className="fill-card stroke-foreground/25" strokeWidth={2} />
      <circle cx={50} cy={50} r={34} className="fill-muted stroke-foreground/15" strokeWidth={1.5} />
      {faces[type] ?? null}
    </svg>
  );
}
