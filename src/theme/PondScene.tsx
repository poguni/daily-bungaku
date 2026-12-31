// [x, y, 회전, 반지름, 잎 색, 잎맥 색]
const LEAVES = [
  [80, 70, 40, 120, '#3f8f78', '#5fa891'],
  [300, 30, 130, 90, '#2f7a66', '#4f967f'],
  [960, 90, 160, 170, '#3f8f78', '#5fa891'],
  [700, 40, 20, 62, '#6db59c', '#8ac8b2'],
  [930, 420, 200, 130, '#2f7a66', '#4f967f'],
  [985, 690, 190, 170, '#3f8f78', '#5fa891'],
  [700, 690, 280, 80, '#6db59c', '#8ac8b2'],
  [330, 250, 80, 62, '#6db59c', '#8ac8b2'],
] as const

// [x, y, 크기, 바깥 꽃잎 색]
const FLOWERS = [
  [170, 150, 1.5, '#e8759f'],
  [905, 250, 1.35, '#d95f8d'],
  [850, 560, 1.15, '#e8759f'],
  [420, 120, 0.7, '#e8759f'],
] as const

const VEINS = Array.from({ length: 9 }, (_, i) => ((i + 1) * 36 * Math.PI) / 180)
const RIPPLES = [60, 110, 170, 240, 320]

function petals(count: number, start: number, d: string, fill: string) {
  return Array.from({ length: count }, (_, i) => (
    <path key={`${d}${i}`} transform={`rotate(${start + (i * 360) / count})`} d={d} fill={fill} />
  ))
}

function Koi({ transform, body, spot }: { transform: string; body: string; spot: string }) {
  return (
    <g transform={transform}>
      <path d="M-70 0C-40 -26 20 -26 52 0C20 26 -40 26 -70 0Z" fill={body} />
      <path d="M-62 0L-104 -24C-94 -6 -94 6 -104 24Z" fill={body} />
      <path d="M0 -20L-14 -42L22 -18ZM0 20L-14 42L22 18Z" fill={body} />
      <circle cx="34" cy="-8" r="3.5" fill="#12332f" />
      <circle cx="34" cy="8" r="3.5" fill="#12332f" />
      <path d="M-30 -12C-14 -20 0 -16 4 -4C-6 4 -24 2 -30 -12Z" fill={spot} />
    </g>
  )
}

export function PondScene() {
  return (
    <svg className="scene" viewBox="0 0 1000 800" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
      <rect width="1000" height="800" fill="#a9d6c8" />
      <g fill="none" stroke="#c9e8de" strokeWidth="5">
        {RIPPLES.map((r) => (
          <circle key={r} cx="600" cy="205" r={r} />
        ))}
      </g>
      {LEAVES.map(([x, y, turn, r, leaf, vein]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <path d={`M0 0L${r * 0.976} ${r * 0.217}A${r} ${r} 0 1 1 ${r * 0.976} ${r * -0.217}Z`} fill={leaf} />
          <g stroke={vein} strokeWidth="2.5" strokeLinecap="round">
            {VEINS.map((a) => (
              <path key={a} d={`M0 0L${Math.cos(a) * r * 0.82} ${Math.sin(a) * r * 0.82}`} />
            ))}
          </g>
        </g>
      ))}
      {FLOWERS.map(([x, y, scale, outer]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${scale})`}>
          {petals(8, 0, 'M0 0C-25 -28 -18 -50 0 -62C18 -50 25 -28 0 0Z', outer)}
          {petals(8, 22, 'M0 0C-20 -21 -14 -38 0 -47C14 -38 20 -21 0 0Z', '#f8c3d5')}
          {petals(6, 22, 'M0 0C-14 -14 -10 -24 0 -30C10 -24 14 -14 0 0Z', '#fff0f5')}
          <circle r="10" fill="#e9b93a" />
        </g>
      ))}
      <Koi transform="translate(520 130) rotate(70)" body="#e2572f" spot="#fdfdfb" />
      <Koi transform="translate(742 560) rotate(98)" body="#fdfdfb" spot="#e2572f" />
    </svg>
  )
}
