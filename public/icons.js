/* Small inline SVG weather icons (48×48 grid). Static strings only: no user data is interpolated. */
const C = {
  sun: '#f5a000',
  moon: '#8790c8',
  cloud: '#d3d9e2',
  cloudEdge: '#9aa5b4',
  storm: '#8e98a8',
  stormEdge: '#5f6978',
  rain: '#2b7de9',
  bolt: '#ffbf1f',
  boltEdge: '#b37a00',
  snow: '#4aa3e6',
  fog: '#9aa3ad',
  wind: '#4f86b5',
};

function sun(cx, cy, r) {
  let rays = '';
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    const x1 = (cx + Math.cos(a) * (r + 3)).toFixed(1);
    const y1 = (cy + Math.sin(a) * (r + 3)).toFixed(1);
    const x2 = (cx + Math.cos(a) * (r + 6.5)).toFixed(1);
    const y2 = (cy + Math.sin(a) * (r + 6.5)).toFixed(1);
    rays += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }
  return `<g stroke="${C.sun}" stroke-width="2.6" stroke-linecap="round">${rays}</g><circle cx="${cx}" cy="${cy}" r="${r}" fill="${C.sun}"/>`;
}

const MOON_D = 'M31 9.5A14 14 0 1 0 38.5 33 11.5 11.5 0 0 1 31 9.5z';
const moon = (tx, ty, s) => `<path transform="translate(${tx} ${ty}) scale(${s})" d="${MOON_D}" fill="${C.moon}"/>`;

const CLOUD_D = 'M15 37a8 8 0 0 1-.6-16 11 11 0 0 1 21.2-2.2A8.5 8.5 0 1 1 35 37z';
const cloud = (tx, ty, s, fill = C.cloud, edge = C.cloudEdge) =>
  `<path transform="translate(${tx} ${ty}) scale(${s})" d="${CLOUD_D}" fill="${fill}" stroke="${edge}" stroke-width="${(1.6 / s).toFixed(2)}" stroke-linejoin="round"/>`;

const drops = (xs) =>
  `<g stroke="${C.rain}" stroke-width="2.6" stroke-linecap="round">${xs.map((x) => `<line x1="${x}" y1="34" x2="${x - 2.5}" y2="42"/>`).join('')}</g>`;
const flakes = (pts) => `<g fill="${C.snow}">${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3"/>`).join('')}</g>`;

const SHAPES = {
  clear: (night) => (night ? moon(-4, 0, 1) : sun(24, 24, 8.5)),
  partly: (night) => (night ? moon(-5, -3, 0.72) : sun(17, 16, 6.5)) + cloud(9, 12, 0.78),
  cloudy: () => cloud(-1, 1, 1),
  rain: () => cloud(3, -4, 0.85) + drops([17, 25, 33]),
  storm: () =>
    cloud(3, -4, 0.85, C.storm, C.stormEdge) +
    `<path d="M25 27l-7 10h5.5l-3 10 10-13h-5.5l3.5-7z" fill="${C.bolt}" stroke="${C.boltEdge}" stroke-width="1.2" stroke-linejoin="round"/>`,
  snow: () => cloud(3, -4, 0.85) + flakes([[16, 36], [24, 40], [32, 36], [20, 45], [28, 45]]),
  mix: () => cloud(3, -4, 0.85) + drops([17, 31]) + flakes([[24, 38], [24, 46]]),
  fog: () =>
    `<g stroke="${C.fog}" stroke-width="3.2" stroke-linecap="round"><line x1="9" y1="16" x2="39" y2="16"/><line x1="5" y1="24" x2="43" y2="24"/><line x1="9" y1="32" x2="39" y2="32"/><line x1="14" y1="40" x2="34" y2="40"/></g>`,
  wind: () =>
    `<g fill="none" stroke="${C.wind}" stroke-width="3" stroke-linecap="round"><path d="M6 18h24a5.5 5.5 0 1 0-5.5-5.5"/><path d="M6 26h32a5.5 5.5 0 1 1-5.5 5.5"/><path d="M6 34h17"/></g>`,
};

/** SVG markup for a condition from weather.js conditionIcon(), or '' when unknown. */
export function iconSvg(cond, size = 44) {
  const draw = cond && SHAPES[cond.kind];
  if (!draw) return '';
  return `<svg class="wx-icon" viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true" focusable="false">${draw(Boolean(cond.night))}</svg>`;
}

/** Tiny raindrop used beside precipitation chances. */
export const DROP_SVG = `<svg class="drop" viewBox="0 0 12 12" width="9" height="9" aria-hidden="true" focusable="false"><path d="M6 1C4.5 3.6 2.5 5.6 2.5 7.6a3.5 3.5 0 0 0 7 0C9.5 5.6 7.5 3.6 6 1z" fill="${C.rain}"/></svg>`;
