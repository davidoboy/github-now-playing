// Pure SVG renderer — no I/O, just string building.

const CARD_W = 404;
const CARD_H = 114;
const CARD_STYLE = `.card { fill: #16161a; stroke: #26262b; }`;
const CARD_RECT = `<rect class="card" x="0" y="0" width="${CARD_W}" height="${CARD_H}" rx="16"/>`;

/**
 * @typedef {Object} Track
 * @property {string} name
 * @property {string} artist
 * @property {string} album
 * @property {string|null} [artworkDataUri] data: URI for inlined artwork, or null when unavailable.
 */

function escapeXml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncate(s, max) {
  s = String(s ?? "");
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

function renderVisualizer({ x, y, width, height, count = 40 }) {
  const barW = 3;
  const gap = count > 1 ? (width - count * barW) / (count - 1) : 0;
  const amps = ["vb-s", "vb-m", "vb-l"];
  const bars = [];
  for (let i = 0; i < count; i++) {
    const bx = (x + i * (barW + gap)).toFixed(2);
    const dur = (0.55 + ((i * 17) % 11) * 0.08).toFixed(2);
    const delay = (-((i * 53) % 17) * 0.09).toFixed(2);
    const cls = amps[(i * 7) % 3];
    bars.push(
      `<rect class="vb ${cls}" x="${bx}" y="${y}" width="${barW}" height="${height}" rx="1.5" style="animation-duration:${dur}s;animation-delay:${delay}s"/>`
    );
  }
  return bars.join("");
}

function renderIdle() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}" role="img" aria-label="Apple Music: not playing">
  <style>
    ${CARD_STYLE}
    .muted { fill: #8a8a92; font: 500 13px -apple-system, "SF Pro Text", system-ui, sans-serif; }
    .title { fill: #e6e6ea; font: 600 15px -apple-system, "SF Pro Display", system-ui, sans-serif; }
  </style>
  ${CARD_RECT}
  <g transform="translate(18,32)">
    <path d="M34 2a32 32 0 1 0 0 64 32 32 0 0 0 0-64Zm10 21.3v19.4c0 3.5-2.5 6.5-6 7.2l-4 .8c-3.7.7-7-2.1-7-5.8 0-2.8 2-5.2 4.7-5.7l5.3-1V28l-12 2.4v16c0 3.5-2.5 6.5-6 7.2l-4 .8c-3.7.7-7-2.1-7-5.8 0-2.8 2-5.2 4.7-5.7l5.3-1V22c0-1.9 1.3-3.5 3.2-3.9L42 15.1c1.2-.2 2 .7 2 1.9v6.3Z" fill="#fa233b"/>
  </g>
  <text class="title" x="102" y="50">Not playing</text>
  <text class="muted" x="102" y="72">Apple Music is idle</text>
</svg>`;
}

/** @param {Track} track */
function renderCard({ name, artist, album, artworkDataUri }) {
  const art = artworkDataUri
    ? `<image href="${artworkDataUri}" x="8" y="8" width="98" height="98" preserveAspectRatio="xMidYMid slice" clip-path="url(#artClip)"/>`
    : `<rect x="8" y="8" width="98" height="98" rx="12" fill="#1f1f24"/>
       <text x="57" y="63" text-anchor="middle" fill="#6b6b73" font-family="-apple-system, system-ui" font-size="32">♪</text>`;

  const visualizer = renderVisualizer({ x: 122, y: 78, width: 260, height: 24 });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}" role="img" aria-label="Now playing on Apple Music: ${escapeXml(name)} by ${escapeXml(artist)}">
  <defs>
    <clipPath id="artClip"><rect x="8" y="8" width="98" height="98" rx="12"/></clipPath>
  </defs>
  <style>
    ${CARD_STYLE}
    .title { fill: #f4f4f6; font: 600 15px -apple-system, "SF Pro Display", system-ui, sans-serif; }
    .artist { fill: #c8c8cf; font: 500 13px -apple-system, "SF Pro Text", system-ui, sans-serif; }
    .album { fill: #8a8a92; font: 400 12px -apple-system, "SF Pro Text", system-ui, sans-serif; }
    .vb {
      fill: #fa233b;
      transform-origin: center bottom;
      transform-box: fill-box;
      animation-iteration-count: infinite;
      animation-timing-function: ease-in-out;
    }
    .vb-s { animation-name: vb-s; }
    .vb-m { animation-name: vb-m; }
    .vb-l { animation-name: vb-l; }
    @keyframes vb-s { 0%, 100% { transform: scaleY(0.08); } 50% { transform: scaleY(0.45); } }
    @keyframes vb-m { 0%, 100% { transform: scaleY(0.12); } 50% { transform: scaleY(0.75); } }
    @keyframes vb-l { 0%, 100% { transform: scaleY(0.18); } 50% { transform: scaleY(1); } }
  </style>
  ${CARD_RECT}
  ${art}
  <text class="title" x="122" y="30">${escapeXml(truncate(name, 34))}</text>
  <text class="artist" x="122" y="50">${escapeXml(truncate(artist, 40))}</text>
  <text class="album" x="122" y="67">${escapeXml(truncate(album, 44))}</text>
  ${visualizer}
</svg>`;
}

module.exports = { renderCard, renderIdle };
