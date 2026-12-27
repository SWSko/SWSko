import type { ReactNode } from "react";

/** Kreslené obrázky pre sekciu Pre deti (SVG, bez sťahovania súborov). */

const INK = "#25324d";

function Cloud({
  x,
  y,
  s = 1,
  fill = "#fff",
  shade = "#dbe8f8",
  face = false,
}: {
  x: number;
  y: number;
  s?: number;
  fill?: string;
  shade?: string;
  face?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path
        d="M-88 40a38 38 0 0 1 2-74a56 56 0 0 1 104-22a44 44 0 0 1 66 36a32 32 0 0 1 6 60z"
        fill={shade}
      />
      <path
        d="M-84 30a32 32 0 0 1 4-62a52 52 0 0 1 98-20a40 40 0 0 1 60 34a27 27 0 0 1 6 48z"
        fill={fill}
      />
      {face ? (
        <g>
          <circle cx="-24" cy="-6" r="5" fill={INK} />
          <circle cx="22" cy="-6" r="5" fill={INK} />
          <path
            d="M-12 6q11 12 22 0"
            fill="none"
            stroke={INK}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="-40" cy="7" r="7" fill="#ffb3c4" />
          <circle cx="38" cy="7" r="7" fill="#ffb3c4" />
        </g>
      ) : null}
    </g>
  );
}

function Sun({ x, y, r = 40 }: { x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {Array.from({ length: 12 }, (_, i) => (
        <rect
          key={i}
          x={-r * 0.07}
          y={-r * 1.65}
          width={r * 0.14}
          height={r * 0.38}
          rx={r * 0.07}
          fill="#ffc531"
          transform={`rotate(${i * 30})`}
        />
      ))}
      <circle r={r} fill="#ffd34d" />
      <circle r={r * 0.82} fill="#ffe07a" />
    </g>
  );
}

function Hills({ back = "#8fd18a", front = "#5fb765" }: { back?: string; front?: string }) {
  return (
    <g>
      <path d="M0 290q150-80 330-20t310-30v120H0z" fill={back} />
      <path d="M0 322q180-46 340-8t300-14v60H0z" fill={front} />
    </g>
  );
}

function Drops({ points, fill = "#4da3f0" }: { points: [number, number][]; fill?: string }) {
  return (
    <g fill={fill}>
      {points.map(([x, y]) => (
        <path key={`${x}-${y}`} d={`M${x} ${y}q9 14 0 20q-9-6 0-20z`} />
      ))}
    </g>
  );
}

function House({ x, y, s = 1, lit = false }: { x: number; y: number; s?: number; lit?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-42" y="-50" width="84" height="70" fill={lit ? "#8b7cae" : "#fff1dc"} />
      <path d="M-54-48L0-96L54-48z" fill={lit ? "#574a7d" : "#e2694f"} />
      <rect x="-30" y="-36" width="22" height="22" rx="2" fill={lit ? "#ffd95a" : "#8fcdf4"} />
      <rect x="9" y="-36" width="22" height="22" rx="2" fill={lit ? "#ffd95a" : "#8fcdf4"} />
      <rect x="-9" y="-9" width="18" height="29" rx="2" fill={lit ? "#3f345f" : "#a8683d"} />
    </g>
  );
}

function Sky({ id, from, to }: { id: string; from: string; to: string }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill={`url(#${id})`} />
    </>
  );
}

const cirrus = (
  <g fill="none" stroke="#fff" strokeLinecap="round" opacity="0.92">
    <path d="M0 40q50-34 118-22" strokeWidth="9" />
    <path d="M22 54q60-28 140-14" strokeWidth="7" />
    <path d="M70 66q46-16 104-4" strokeWidth="5" />
    <path d="M118 18q18-2 22-16" strokeWidth="5" />
  </g>
);

const RAINBOW = ["#ef4a4a", "#ff9430", "#ffd93b", "#4fc26a", "#3fa2f2", "#4b63d6", "#9156cf"];

const drawSatellite = (
  <g>
    <g fill="#3b7fd9" stroke="#fff" strokeWidth="3">
      <rect x="-92" y="-18" width="52" height="36" rx="3" />
      <rect x="40" y="-18" width="52" height="36" rx="3" />
    </g>
    <path
      d="M-75-18v36M-58-18v36M57-18v36M74-18v36M-92 0h52M40 0h52"
      stroke="#fff"
      strokeWidth="2"
    />
    <path d="M-40 0h80" stroke="#8a97ad" strokeWidth="6" />
    <rect x="-24" y="-30" width="48" height="60" rx="8" fill="#f1f4fa" />
    <rect x="-24" y="-30" width="48" height="16" rx="8" fill="#ffb84a" />
    <path d="M-16 34q16 20 32 0z" fill="#8a97ad" />
  </g>
);

const drawAnemometer = (
  <g>
    <rect x="-4" y="0" width="8" height="150" rx="4" fill="#7f8ca3" />
    <path
      d="M0 0L-52 12M0 0L52 12M0 0L4-34"
      stroke="#7f8ca3"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <path d="M-72 0a20 20 0 0 0 20 26V0z" fill="#ef5a5a" />
    <path d="M52 0v26a20 20 0 0 0 20-26z" fill="#ef5a5a" />
    <path d="M4-54v26a20 20 0 0 0 20-26z" fill="#ff8a7a" />
    <circle r="9" fill="#4d5a73" />
  </g>
);

const drawRadar = (
  <g>
    <path d="M-20 0h40l12 90h-64z" fill="#e6ebf4" />
    <path d="M-26 45h52M-23 22h46M-29 68h58" stroke="#b9c4d6" strokeWidth="3" />
    <circle cy="-26" r="40" fill="#fff" />
    <path
      d="M-40-26h80M0-66q-26 40 0 80M0-66q26 40 0 80"
      fill="none"
      stroke="#c6d1e2"
      strokeWidth="3"
    />
    <g fill="none" stroke="#e5487d" strokeWidth="6" strokeLinecap="round">
      <path d="M58-52q18 26 0 52" />
      <path d="M78-66q28 40 0 80" />
    </g>
  </g>
);

const drawGauge = (
  <g>
    <path d="M-34-60h68l-10 26h-48z" fill="#f7a93b" />
    <rect
      x="-24"
      y="-36"
      width="48"
      height="104"
      rx="6"
      fill="#eef6ff"
      stroke="#9fb3cc"
      strokeWidth="4"
    />
    <rect x="-20" y="16" width="40" height="48" rx="4" fill="#4da3f0" />
    <path d="M-22-14h16M-22 4h12M-22 22h16M-22 40h12" stroke={INK} strokeWidth="3" />
  </g>
);

const SCENES: Record<string, ReactNode> = {
  oblaky: (
    <>
      <Sky id="kids-sky-oblaky" from="#58b4f5" to="#d8f1ff" />
      <Sun x={96} y={84} r={42} />
      <g transform="translate(400 34)">{cirrus}</g>
      <Cloud x={500} y={196} s={0.85} />
      <Cloud x={300} y={150} s={1.25} face />
      <Cloud x={92} y={226} s={0.6} />
      <Hills />
    </>
  ),
  blesk: (
    <>
      <Sky id="kids-sky-blesk" from="#2c2358" to="#7a5ea8" />
      <Hills back="#46406f" front="#332e57" />
      <House x={120} y={300} s={0.8} lit />
      <House x={520} y={306} s={0.7} lit />
      <Cloud x={170} y={92} s={1} fill="#6d679c" shade="#565084" />
      <Cloud x={480} y={88} s={1.1} fill="#6d679c" shade="#565084" />
      <Cloud x={322} y={92} s={1.4} fill="#8983b8" shade="#6a6398" />
      <path
        d="M334 120l-70 104h46l-28 92 104-126h-52l36-70z"
        fill="#ffe14d"
        stroke="#fff6c2"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path d="M196 140l-26 44h18l-14 40 42-54h-20l16-30z" fill="#ffd12e" opacity="0.85" />
    </>
  ),
  duha: (
    <>
      <Sky id="kids-sky-duha" from="#7cc4f2" to="#e6f6ff" />
      {RAINBOW.map((c, i) => (
        <circle
          key={c}
          cx="320"
          cy="312"
          r={252 - i * 17}
          fill="none"
          stroke={c}
          strokeWidth="17.5"
          opacity="0.9"
        />
      ))}
      <Drops
        points={[
          [60, 70],
          [120, 40],
          [205, 24],
          [450, 26],
          [530, 50],
          [592, 90],
          [260, 190],
          [320, 160],
          [384, 196],
        ]}
      />
      <Hills />
      <Cloud x={84} y={274} s={0.8} face />
      <Cloud x={560} y={276} s={0.75} />
    </>
  ),
  povodne: (
    <>
      <Sky id="kids-sky-povodne" from="#7d93b3" to="#cbd9e8" />
      <Cloud x={150} y={66} s={1.1} fill="#aebccf" shade="#8fa0b8" />
      <Cloud x={400} y={58} s={1.3} fill="#aebccf" shade="#8fa0b8" />
      <Drops
        points={[
          [90, 130],
          [170, 126],
          [240, 150],
          [320, 128],
          [400, 146],
          [480, 128],
          [560, 150],
          [600, 96],
        ]}
        fill="#4f8fd0"
      />
      <path d="M400 250q110-70 240-46v156H400z" fill="#74b573" />
      <House x={560} y={214} s={0.75} />
      <House x={226} y={282} s={1.15} />
      <g>
        <rect x="80" y="196" width="12" height="80" fill="#8a5b38" />
        <circle cx="86" cy="180" r="38" fill="#58a861" />
      </g>
      <path d="M0 262q40-18 80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0v98H0z" fill="#3f8fd2" />
      <path d="M0 294q40-16 80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0v66H0z" fill="#2f78bd" />
      <path d="M0 326q40-14 80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0v34H0z" fill="#2566a6" />
    </>
  ),
  meranie: (
    <>
      <Sky id="kids-sky-meranie" from="#6fc0f6" to="#e2f5ff" />
      <Cloud x={420} y={96} s={0.7} />
      <g transform="translate(150 74) rotate(-18) scale(0.95)">{drawSatellite}</g>
      <path d="M380 262q130-110 260-70v168H380z" fill="#8fd18a" />
      <g transform="translate(548 150) scale(0.85)">{drawRadar}</g>
      <Hills back="#7cc67b" />
      <g transform="translate(300 176)">
        <path d="M-44 60l-10 92M44 60l10 92" stroke="#b9c4d6" strokeWidth="9" />
        <path d="M-68-32L0-58L68-32z" fill="#e8eef7" stroke="#b9c4d6" strokeWidth="4" />
        <rect
          x="-56"
          y="-32"
          width="112"
          height="94"
          fill="#fff"
          stroke="#b9c4d6"
          strokeWidth="4"
        />
        <path
          d="M-46-14h92M-46 2h92M-46 18h92M-46 34h92M-46 50h92"
          stroke="#d3dcea"
          strokeWidth="5"
        />
      </g>
      <g transform="translate(422 176)">{drawAnemometer}</g>
      <g transform="translate(186 266) scale(0.85)">{drawGauge}</g>
    </>
  ),
};

const SMALL: Record<string, ReactNode> = {
  riasa: (
    <>
      <Sky id="kids-g-riasa" from="#2f8fe6" to="#a9dcff" />
      <g transform="translate(110 70) scale(2.1)">{cirrus}</g>
      <g transform="translate(330 210) scale(1.3)">{cirrus}</g>
      <Hills />
    </>
  ),
  kopa: (
    <>
      <Sky id="kids-g-kopa" from="#4fb0f4" to="#d5f0ff" />
      <Cloud x={300} y={150} s={1.6} />
      <Cloud x={540} y={90} s={0.65} />
      <Cloud x={84} y={78} s={0.6} />
      <Hills />
    </>
  ),
  sloha: (
    <>
      <Sky id="kids-g-sloha" from="#93a2b5" to="#cdd7e2" />
      <g fill="#a9b6c6">
        <path d="M0 0h640v96q-54 26-108 4t-110 6t-112-2t-108 6t-108-8t-94 2z" />
      </g>
      <path
        d="M0 104q60 30 120 8t130 8t130-6t130 6t130-10v62q-70 26-140 4t-140 8t-130-8t-130 4z"
        fill="#bcc7d4"
      />
      <g stroke="#7f95b0" strokeWidth="3" strokeLinecap="round">
        <path d="M90 206v12M170 222v12M260 204v12M350 224v12M440 206v12M540 220v12" />
      </g>
      <Hills back="#86b386" front="#679a69" />
    </>
  ),
  burkovy: (
    <>
      <Sky id="kids-g-burkovy" from="#4f86c6" to="#cfe3f3" />
      <Hills back="#6fae78" front="#4f9259" />
      {/* nákova hore, biela veža a tmavá spodná časť */}
      <path
        d="M118 34q36-22 112-14q90-14 184-2q86-8 116 16q6 26-48 32q-60 6-88 26H254q-34-22-92-26q-50-6-44-32z"
        fill="#f3f7fc"
      />
      <path d="M238 70h166q-10 60 18 110H214q30-50 24-110z" fill="#e6edf6" />
      <Cloud x={266} y={128} s={0.72} fill="#f3f7fc" shade="#d3deec" />
      <Cloud x={376} y={122} s={0.76} fill="#eaf0f8" shade="#cbd7e7" />
      <Cloud x={226} y={186} s={0.9} fill="#b4c1d4" shade="#93a2ba" />
      <Cloud x={410} y={184} s={0.95} fill="#a9b7cc" shade="#8a9ab3" />
      <Cloud x={320} y={206} s={1.35} fill="#76869f" shade="#5d6c86" />
      <path
        d="M330 244l-34 48h24l-16 48 56-66h-26l18-30z"
        fill="#ffe14d"
        stroke="#fff6c2"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <Drops
        points={[
          [214, 264],
          [252, 284],
          [396, 266],
          [434, 286],
        ]}
        fill="#cfe6ff"
      />
    </>
  ),
  teplomer: (
    <>
      <Sky id="kids-g-teplomer" from="#ffe9c7" to="#fff7ea" />
      <rect
        x="290"
        y="34"
        width="60"
        height="230"
        rx="30"
        fill="#fff"
        stroke="#9fb3cc"
        strokeWidth="8"
      />
      <circle cx="320" cy="282" r="50" fill="#fff" stroke="#9fb3cc" strokeWidth="8" />
      <circle cx="320" cy="282" r="36" fill="#ef4a4a" />
      <rect x="308" y="130" width="24" height="140" rx="12" fill="#ef4a4a" />
      <path
        d="M366 70h36M366 104h22M366 138h36M366 172h22M366 206h36"
        stroke={INK}
        strokeWidth="7"
        strokeLinecap="round"
      />
    </>
  ),
  zrazkomer: (
    <>
      <Sky id="kids-g-zrazkomer" from="#a9cdf0" to="#e4f2ff" />
      <Drops
        points={[
          [220, 40],
          [290, 20],
          [350, 48],
          [420, 26],
          [160, 90],
          [490, 92],
        ]}
      />
      <Hills />
      <g transform="translate(320 190) scale(1.75)">{drawGauge}</g>
    </>
  ),
  vetromer: (
    <>
      <Sky id="kids-g-vetromer" from="#8fe0c8" to="#e6faf3" />
      <g fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round">
        <path d="M40 90h120q34 0 34-28t-28-22" />
        <path d="M30 140h110" />
        <path d="M470 230h110q30 0 30 24t-24 20" />
      </g>
      <Hills />
      <g transform="translate(320 130) scale(1.5)">{drawAnemometer}</g>
    </>
  ),
  tlakomer: (
    <>
      <Sky id="kids-g-tlakomer" from="#e4dcfb" to="#f8f5ff" />
      <circle cx="320" cy="180" r="140" fill="#b07a45" />
      <circle cx="320" cy="180" r="118" fill="#fff" />
      <path d="M238 232A97 97 0 0 1 270 97" fill="none" stroke="#5b8def" strokeWidth="18" />
      <path d="M370 97A97 97 0 0 1 402 232" fill="none" stroke="#ffc531" strokeWidth="18" />
      <path d="M320 180L268 122" stroke="#ef4a4a" strokeWidth="11" strokeLinecap="round" />
      <circle cx="320" cy="180" r="14" fill={INK} />
      <Drops points={[[262, 172]]} />
      <g transform="translate(378 180)">
        <Sun x={0} y={0} r={12} />
      </g>
    </>
  ),
  druzica: (
    <>
      <Sky id="kids-g-druzica" from="#101b45" to="#2c3f86" />
      <g fill="#fff">
        {[
          [60, 60],
          [140, 130],
          [230, 40],
          [480, 50],
          [580, 120],
          [540, 210],
          [90, 220],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="4" />
        ))}
      </g>
      <circle cx="320" cy="560" r="300" fill="#3f9be0" />
      <path d="M170 312q60-34 120-8t90 26q-60 40-130 30t-80-48z" fill="#63bb6c" />
      <path d="M390 292q50 4 90 40l-60 28q-44-26-30-68z" fill="#63bb6c" />
      <path
        d="M220 340q70-30 150-4"
        stroke="#fff"
        strokeWidth="14"
        strokeLinecap="round"
        fill="none"
        opacity="0.85"
      />
      <g transform="translate(320 130) rotate(-14) scale(1.6)">{drawSatellite}</g>
    </>
  ),
  radar: (
    <>
      <Sky id="kids-g-radar" from="#7cc4f2" to="#e2f5ff" />
      <Cloud x={510} y={104} s={0.9} fill="#c3cfdf" shade="#a5b4c9" />
      <Drops
        points={[
          [460, 156],
          [500, 164],
          [540, 154],
          [576, 166],
        ]}
      />
      <Hills />
      <g transform="translate(260 178) scale(1.5)">{drawRadar}</g>
    </>
  ),
};

function Art({
  children,
  label,
  className,
}: {
  children: ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={label}
      className={className}
    >
      {children}
    </svg>
  );
}

export const hasScene = (slug: string) => slug in SCENES;

/** Veľká ilustrácia témy. */
export function KidsScene({
  slug,
  label,
  className,
}: {
  slug: string;
  label: string;
  className?: string;
}) {
  return (
    <Art label={label} className={className}>
      {SCENES[slug]}
    </Art>
  );
}

/** Malý obrázok do galérie (druhy oblakov, meracie prístroje). */
export function KidsPicture({
  id,
  label,
  className,
}: {
  id: string;
  label: string;
  className?: string;
}) {
  return (
    <Art label={label} className={className}>
      {SMALL[id]}
    </Art>
  );
}

export const KIDS_PICTURES = Object.keys(SMALL);
