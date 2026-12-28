// Generates soft, illustrated placeholder "photos" (couple silhouettes in
// romantic settings) into public/images/memories. Replace them with real
// photos and update config/birthday.ts. Run with: node scripts/make-placeholders.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = 'public/images/memories';
mkdirSync(OUT, { recursive: true });

const S = 1200;

function rng(seed) {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}

/** Two figures leaning toward each other, feet at (x, y), height h. */
function couple(x, y, h, color, { hands = true, saree = true } = {}) {
  const s = h / 520;
  const t = (px, py) => `${(x + px * s).toFixed(1)},${(y + py * s).toFixed(1)}`;
  const him = `M${t(-150, 0)} L${t(-150, -260)} Q${t(-155, -330)} ${t(-110, -350)} L${t(-40, -360)} Q${t(0, -350)} ${t(5, -300)} L${t(0, -150)} L${t(-10, 0)} Z`;
  const herBody = saree
    ? `M${t(-10, 0)} Q${t(10, -120)} ${t(25, -250)} Q${t(30, -330)} ${t(70, -345)} L${t(110, -345)} Q${t(150, -330)} ${t(150, -260)} Q${t(160, -140)} ${t(190, 0)} Z`
    : `M${t(10, 0)} L${t(25, -250)} Q${t(30, -330)} ${t(70, -345)} L${t(110, -345)} Q${t(150, -330)} ${t(150, -260)} L${t(150, 0)} Z`;
  const drape = saree ? `<path d="M${t(105, -345)} Q${t(190, -300)} ${t(175, -120)} Q${t(170, -60)} ${t(200, 0)} L${t(185, 0)} Q${t(150, -150)} ${t(140, -300)} Z" fill="${color}" opacity="0.85"/>` : '';
  const arm = hands ? `<path d="M${t(-20, -300)} Q${t(40, -230)} ${t(70, -215)}" stroke="${color}" stroke-width="${(26 * s).toFixed(1)}" stroke-linecap="round" fill="none"/>` : '';
  return `
  <g>
    <path d="${him}" fill="${color}"/>
    <circle cx="${(x - 75 * s).toFixed(1)}" cy="${(y - 410 * s).toFixed(1)}" r="${(55 * s).toFixed(1)}" fill="${color}"/>
    <path d="${herBody}" fill="${color}"/>
    <circle cx="${(x + 82 * s).toFixed(1)}" cy="${(y - 395 * s).toFixed(1)}" r="${(48 * s).toFixed(1)}" fill="${color}"/>
    <path d="M${t(40, -420)} Q${t(95, -470)} ${t(130, -410)} Q${t(150, -330)} ${t(150, -250)} L${t(120, -260)} Q${t(110, -340)} ${t(70, -360)} Z" fill="${color}"/>
    ${drape}${arm}
  </g>`;
}

function bokeh(seed, count, color, yMin, yMax) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < count; i++) {
    const cx = r() * S;
    const cy = yMin + r() * (yMax - yMin);
    const rad = 10 + r() * 46;
    out += `<circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${rad.toFixed(0)}" fill="${color}" opacity="${(0.12 + r() * 0.35).toFixed(2)}" filter="url(#blur)"/>`;
  }
  return out;
}

function svg(body, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
  <defs>
    <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="30"/></filter>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.4  0 0 0 0 0.35  0 0 0 0.06 0"/></filter>
    <radialGradient id="vig" cx="50%" cy="45%" r="70%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#14060c" stop-opacity="0.55"/></radialGradient>
    ${defs}
  </defs>
  ${body}
  <rect width="${S}" height="${S}" filter="url(#grain)"/>
  <rect width="${S}" height="${S}" fill="url(#vig)"/>
</svg>`;
}

const scenes = {
  // First meeting: warm café evening with string lights.
  'memory-1.svg': svg(`
    <rect width="${S}" height="${S}" fill="url(#bg1)"/>
    ${bokeh(3, 40, '#ffcf8a', 80, 700)}
    <path d="M0 260 Q300 330 600 260 T1200 260" stroke="#3a2016" stroke-width="3" fill="none"/>
    ${Array.from({ length: 14 }, (_, i) => `<circle cx="${40 + i * 86}" cy="${280 + Math.sin(i * 0.9) * 22}" r="9" fill="#ffe2a8"/><circle cx="${40 + i * 86}" cy="${280 + Math.sin(i * 0.9) * 22}" r="30" fill="#ffcb83" opacity="0.35" filter="url(#blur)"/>`).join('')}
    <rect y="900" width="${S}" height="300" fill="#2a130f" opacity="0.9"/>
    ${couple(610, 980, 620, '#1a0b10', { saree: false })}`,
    `<linearGradient id="bg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2330"/><stop offset="0.6" stop-color="#b4664a"/><stop offset="1" stop-color="#3a1a18"/></linearGradient>`),

  // Wedding: arch of marigold garlands and warm light.
  'memory-2.svg': svg(`
    <rect width="${S}" height="${S}" fill="url(#bg2)"/>
    ${bokeh(7, 30, '#ffd48a', 60, 900)}
    <path d="M250 1100 L250 420 Q600 120 950 420 L950 1100" stroke="#e8a33c" stroke-width="46" fill="none" stroke-dasharray="2 26" stroke-linecap="round"/>
    <path d="M250 1100 L250 420 Q600 120 950 420 L950 1100" stroke="#c0392b" stroke-width="18" fill="none" stroke-dasharray="2 40" stroke-linecap="round" opacity="0.8"/>
    <ellipse cx="600" cy="620" rx="380" ry="320" fill="#ffcf8a" opacity="0.28" filter="url(#soft)"/>
    <rect y="1000" width="${S}" height="200" fill="#3a1414"/>
    ${couple(600, 1040, 640, '#240a10')}`,
    `<linearGradient id="bg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a1a2a"/><stop offset="0.55" stop-color="#c06a3a"/><stop offset="1" stop-color="#4a1a1a"/></linearGradient>`),

  // Favourite trip: sunset over the sea.
  'memory-3.svg': svg(`
    <rect width="${S}" height="${S}" fill="url(#bg3)"/>
    <circle cx="600" cy="640" r="120" fill="#ffe0a0"/>
    <circle cx="600" cy="640" r="260" fill="#ffb070" opacity="0.4" filter="url(#soft)"/>
    <rect y="700" width="${S}" height="500" fill="url(#sea)"/>
    ${Array.from({ length: 18 }, (_, i) => `<rect x="${430 + ((i * 53) % 340)}" y="${720 + i * 14}" width="${60 + ((i * 37) % 90)}" height="3" fill="#ffd9a0" opacity="${(0.6 - i * 0.03).toFixed(2)}"/>`).join('')}
    <path d="M0 1010 Q600 960 1200 1010 L1200 1200 L0 1200 Z" fill="#2a1418"/>
    ${couple(560, 1030, 560, '#170810')}`,
    `<linearGradient id="bg3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2a52"/><stop offset="0.45" stop-color="#c0607a"/><stop offset="0.6" stop-color="#ffa36a"/></linearGradient>
     <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b0546a"/><stop offset="1" stop-color="#3a2040"/></linearGradient>`),

  // Beautiful memories: city lights at night.
  'memory-4.svg': svg(`
    <rect width="${S}" height="${S}" fill="url(#bg4)"/>
    ${bokeh(11, 70, '#ffcb83', 300, 900)}
    ${bokeh(13, 30, '#f4a0b4', 300, 800)}
    <path d="M0 880 L80 820 L80 760 L160 760 L160 840 L260 840 L260 700 L340 700 L340 820 L460 820 L460 740 L540 740 L540 860 L700 860 L700 720 L800 720 L800 820 L920 820 L920 680 L1000 680 L1000 840 L1200 840 L1200 1200 L0 1200 Z" fill="#1c1024"/>
    <rect y="960" width="${S}" height="240" fill="#140a18"/>
    ${couple(620, 1000, 600, '#0e060c', { saree: false })}`,
    `<linearGradient id="bg4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14183a"/><stop offset="0.7" stop-color="#5a2a50"/><stop offset="1" stop-color="#2a1430"/></linearGradient>`),

  // Always us: golden hour meadow.
  'memory-5.svg': svg(`
    <rect width="${S}" height="${S}" fill="url(#bg5)"/>
    <circle cx="820" cy="560" r="150" fill="#fff0c8" opacity="0.9"/>
    <circle cx="820" cy="560" r="340" fill="#ffd08a" opacity="0.45" filter="url(#soft)"/>
    <path d="M0 760 Q300 700 600 750 T1200 720 L1200 1200 L0 1200 Z" fill="#a0603a" opacity="0.8"/>
    <path d="M0 900 Q400 820 800 880 T1200 860 L1200 1200 L0 1200 Z" fill="#5a2e24"/>
    ${bokeh(17, 36, '#fff0c8', 650, 1150)}
    ${couple(520, 1030, 600, '#2a120e')}`,
    `<linearGradient id="bg5" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8a47a"/><stop offset="0.55" stop-color="#ffcf98"/><stop offset="1" stop-color="#c07850"/></linearGradient>`),

  // Final gift photo: under the stars.
  'final.svg': svg(`
    <rect width="${S}" height="${S}" fill="url(#bg6)"/>
    ${bokeh(19, 120, '#fff4dc', 0, 700).replaceAll('filter="url(#blur)"', '')}
    <circle cx="300" cy="260" r="70" fill="#fff3dc"/>
    <circle cx="300" cy="260" r="200" fill="#ffd9a0" opacity="0.25" filter="url(#soft)"/>
    <path d="M0 880 Q600 800 1200 880 L1200 1200 L0 1200 Z" fill="#1c0c1c"/>
    ${bokeh(23, 20, '#ffcb83', 880, 1150)}
    ${couple(640, 960, 560, '#0c050a')}`,
    `<linearGradient id="bg6" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#11182e"/><stop offset="0.7" stop-color="#3a1a40"/><stop offset="1" stop-color="#64243c"/></linearGradient>`),

  // Secret chapter: a candlelit embrace beneath a heart of lights.
  'secret.svg': svg(`
    <rect width="${S}" height="${S}" fill="url(#bg7)"/>
    ${bokeh(29, 60, '#ffcb83', 80, 760)}
    ${Array.from({ length: 36 }, (_, i) => {
      const t = (i / 36) * Math.PI * 2;
      const x = 600 + 16 * Math.pow(Math.sin(t), 3) * 22;
      const y = 470 - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 22;
      return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="8" fill="#ffe8b8"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="26" fill="#ffcb83" opacity="0.4" filter="url(#blur)"/>`;
    }).join('')}
    <ellipse cx="600" cy="560" rx="360" ry="300" fill="#ffcf8a" opacity="0.22" filter="url(#soft)"/>
    <rect y="960" width="${S}" height="240" fill="#2a0f1c"/>
    ${Array.from({ length: 9 }, (_, i) => `<rect x="${120 + i * 120}" y="${930 - (i % 3) * 18}" width="18" height="${40 + (i % 3) * 18}" fill="#f6e3c6"/><circle cx="${129 + i * 120}" cy="${920 - (i % 3) * 18}" r="22" fill="#ffcb83" opacity="0.55" filter="url(#blur)"/>`).join('')}
    ${couple(600, 1000, 600, '#140610')}`,
    `<linearGradient id="bg7" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1430"/><stop offset="0.6" stop-color="#5a2040"/><stop offset="1" stop-color="#2a0f1c"/></linearGradient>`),
};

// Optional file names on the command line limit which placeholders are written.
const only = process.argv.slice(2);
for (const [file, content] of Object.entries(scenes)) {
  if (only.length > 0 && !only.includes(file)) continue;
  writeFileSync(`${OUT}/${file}`, content);
  console.log(`placeholder: ${OUT}/${file}`);
}
