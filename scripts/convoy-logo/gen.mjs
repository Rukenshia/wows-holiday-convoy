// Generates the "holiday convoy" logo SVG: ship-type icons strung along a
// meandering, self-crossing dotted spline (a convoy with no sense of direction).
import { readFileSync, writeFileSync } from 'node:fs';

const DIR = new URL('.', import.meta.url).pathname;

// --- path definition (viewBox 900x300), M + C segments only ---
const d = `
M 50 245
C 140 150, 230 125, 300 180
C 350 222, 405 212, 430 165
C 455 118, 425 72, 380 82
C 333 92, 328 152, 375 172
C 440 199, 520 152, 590 128
C 660 105, 706 158, 686 200
C 668 237, 604 242, 594 205
C 586 173, 645 152, 705 162
C 785 175, 822 136, 848 88
`;

// parse into cubic segments
const nums = d.match(/-?\d+(\.\d+)?/g).map(Number);
let segs = [];
let cur = [nums[0], nums[1]];
for (let i = 2; i < nums.length; i += 6) {
  segs.push([
    cur,
    [nums[i], nums[i + 1]],
    [nums[i + 2], nums[i + 3]],
    [nums[i + 4], nums[i + 5]]
  ]);
  cur = [nums[i + 4], nums[i + 5]];
}

function bez(p, t) {
  const u = 1 - t;
  const x =
    u * u * u * p[0][0] +
    3 * u * u * t * p[1][0] +
    3 * u * t * t * p[2][0] +
    t * t * t * p[3][0];
  const y =
    u * u * u * p[0][1] +
    3 * u * u * t * p[1][1] +
    3 * u * t * t * p[2][1] +
    t * t * t * p[3][1];
  return [x, y];
}

// arc-length table
const samples = [];
let len = 0;
let prev = segs[0][0];
for (const seg of segs) {
  for (let i = 1; i <= 200; i++) {
    const pt = bez(seg, i / 200);
    len += Math.hypot(pt[0] - prev[0], pt[1] - prev[1]);
    samples.push({ len, pt });
    prev = pt;
  }
}
const total = len;

function at(frac) {
  const target = frac * total;
  let lo = 0,
    hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].len < target) lo = mid + 1;
    else hi = mid;
  }
  const a = samples[Math.max(0, lo - 2)].pt;
  const b = samples[Math.min(samples.length - 1, lo + 2)].pt;
  const pt = samples[lo].pt;
  const angle = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  return { x: pt[0], y: pt[1], angle };
}

// --- icons as data URIs ---
const icon = (f) =>
  `data:image/png;base64,${readFileSync(DIR + f).toString('base64')}`;
const icons = {
  destroyer: icon('destroyer.png'),
  cruiser: icon('cruiser.png'),
  battleship: icon('battleship.png'),
  carrier: icon('carrier.png'),
  submarine: icon('submarine.png')
};

// convoy line-up, rear (frac small) to lead (frac big)
const ships = [
  { type: 'submarine', frac: 0.045, drift: 16 }, // straggler, off the line
  { type: 'destroyer', frac: 0.14 },
  { type: 'cruiser', frac: 0.26 },
  { type: 'battleship', frac: 0.37 },
  { type: 'carrier', frac: 0.53 },
  { type: 'cruiser', frac: 0.645 },
  { type: 'battleship', frac: 0.75 },
  { type: 'destroyer', frac: 0.86 },
  { type: 'destroyer', frac: 0.97 } // lead ship, very lost
];

const SIZE = 58; // rendered icon size
const shipEls = ships
  .map(({ type, frac, drift = 0 }) => {
    const { x, y, angle } = at(frac);
    // drift pushes a ship perpendicular off the line (our straggler)
    const rad = ((angle + 90) * Math.PI) / 180;
    const px = x + Math.cos(rad) * drift;
    const py = y + Math.sin(rad) * drift;
    // keep ships keel-down when the route doubles back on itself
    const flip =
      Math.abs((((angle % 360) + 360) % 360) - 180) < 90 ? ' scale(1 -1)' : '';
    return `    <g transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${angle.toFixed(1)})${flip}">
      <image href="${icons[type]}" x="${-SIZE / 2}" y="${-SIZE / 2}" width="${SIZE}" height="${SIZE}"/>
    </g>`;
  })
  .join('\n');

const end = at(1);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 300" role="img" aria-label="A convoy of warships following a hopelessly tangled route">
  <defs>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#083344" flood-opacity="0.6"/>
    </filter>
  </defs>
  <g filter="url(#glow)">
    <path d="${d.trim().replace(/\s+/g, ' ')}"
      fill="none" stroke="#a5f3fc" stroke-opacity="0.75" stroke-width="3.5"
      stroke-linecap="round" stroke-dasharray="0.5 13"/>
${shipEls}
    <text x="${(end.x + 10).toFixed(1)}" y="${(end.y - 18).toFixed(1)}" fill="#a5f3fc" fill-opacity="0.9"
      font-family="ui-rounded, 'Comic Sans MS', cursive, sans-serif" font-size="52" font-weight="700"
      transform="rotate(14 ${(end.x + 10).toFixed(1)} ${(end.y - 18).toFixed(1)})">?</text>
  </g>
</svg>
`;

writeFileSync(DIR + '../../src/lib/assets/convoy.svg', svg);
console.log(
  'total path length',
  total.toFixed(0),
  '| wrote convoy.svg,',
  svg.length,
  'bytes'
);
