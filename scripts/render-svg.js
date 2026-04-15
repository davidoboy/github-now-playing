// Pure SVG renderer — no I/O, just string building.

const CARD_W = 404;
const CARD_H = 114;
const ART_X = 8;
const ART_Y = 8;
const ART_SIZE = 98;
const TEXT_X = 122;
const FIELD_WIDTH = 260;

const CARD_STYLE = `.card { fill: #16161a; stroke: #26262b; }`;
const CARD_RECT = `<rect class="card" x="0" y="0" width="${CARD_W}" height="${CARD_H}" rx="16"/>`;

const TEXT_STYLES = `
    .title { fill: #f4f4f6; font: 600 15px -apple-system, "SF Pro Display", system-ui, sans-serif; }
    .artist { fill: #c8c8cf; font: 500 13px -apple-system, "SF Pro Text", system-ui, sans-serif; }
    .album { fill: #8a8a92; font: 400 12px -apple-system, "SF Pro Text", system-ui, sans-serif; }
    .meta { fill: #8a8a92; font: 500 12px -apple-system, "SF Pro Text", system-ui, sans-serif; }`;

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

const CHAR_WIDTH = { title: 8.2, artist: 7.0, album: 6.4 };

function renderField(field, text, y) {
  const cls = field;
  const safe = String(text ?? "");
  const estWidth = safe.length * CHAR_WIDTH[field];
  if (estWidth <= FIELD_WIDTH) {
    return {
      el: `<text class="${cls}" x="${TEXT_X}" y="${y}">${escapeXml(safe)}</text>`,
      style: "",
    };
  }
  const gap = 60;
  const cycle = Math.round(estWidth + gap);
  const dur = Math.max(10, Math.round(cycle / 28));
  const el = `<g clip-path="url(#clip-${field})">
    <g class="marquee-${field}">
      <text class="${cls}" x="${TEXT_X}" y="${y}">${escapeXml(safe)}</text>
      <text class="${cls}" x="${TEXT_X + cycle}" y="${y}">${escapeXml(safe)}</text>
    </g>
  </g>`;
  const style = `
    @keyframes kf-${field} { from { transform: translateX(0); } to { transform: translateX(-${cycle}px); } }
    .marquee-${field} { animation: kf-${field} ${dur}s linear infinite; }`;
  return { el, style };
}

const MARQUEE_CLIPS = `
    <clipPath id="clip-title"><rect x="${TEXT_X}" y="14" width="${FIELD_WIDTH}" height="22"/></clipPath>
    <clipPath id="clip-artist"><rect x="${TEXT_X}" y="36" width="${FIELD_WIDTH}" height="18"/></clipPath>
    <clipPath id="clip-album"><rect x="${TEXT_X}" y="54" width="${FIELD_WIDTH}" height="16"/></clipPath>`;

function renderCdIcon(dimmed = false) {
  const opacity = dimmed ? 0.65 : 1;
  const cx = ART_X + ART_SIZE / 2;
  const cy = ART_Y + ART_SIZE / 2;
  return `<g opacity="${opacity}">
    <rect x="${ART_X}" y="${ART_Y}" width="${ART_SIZE}" height="${ART_SIZE}" rx="12" fill="#1a1a1f"/>
    <circle cx="${cx}" cy="${cy}" r="41" fill="#26262d"/>
    <circle cx="${cx}" cy="${cy}" r="14" fill="#16161a"/>
  </g>`;
}

function renderArtwork(artworkDataUri, dimmed = false) {
  if (!artworkDataUri) return renderCdIcon(dimmed);
  const opacity = dimmed ? 0.7 : 1;
  return `<image href="${artworkDataUri}" x="${ART_X}" y="${ART_Y}" width="${ART_SIZE}" height="${ART_SIZE}" preserveAspectRatio="xMidYMid slice" clip-path="url(#artClip)" opacity="${opacity}"/>`;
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

const VISUALIZER_STYLE = `.vb {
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
    @keyframes vb-l { 0%, 100% { transform: scaleY(0.18); } 50% { transform: scaleY(1); } }`;

function renderLastPlayedLabel() {
  return `<g transform="translate(${TEXT_X},82)">
    <circle cx="7" cy="7" r="6" fill="none" stroke="#8a8a92" stroke-width="1.3"/>
    <path d="M7 3.5 V7 L9.6 8.6" stroke="#8a8a92" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    <text class="meta" x="20" y="11">Last played</text>
  </g>`;
}

function renderTrackCard({ name, artist, album, artworkDataUri }, mode) {
  const playing = mode === "playing";
  const titleF = renderField("title", name, 30);
  const artistF = renderField("artist", artist, 50);
  const albumF = renderField("album", album, 67);

  const bottomRow = playing
    ? renderVisualizer({ x: TEXT_X, y: 78, width: FIELD_WIDTH, height: 24 })
    : renderLastPlayedLabel();

  const aria = playing
    ? `Now playing on Apple Music: ${escapeXml(name)} by ${escapeXml(artist)}`
    : `Last played on Apple Music: ${escapeXml(name)} by ${escapeXml(artist)}`;

  const dynamicStyles =
    (playing ? VISUALIZER_STYLE : "") +
    titleF.style + artistF.style + albumF.style;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}" role="img" aria-label="${aria}">
  <defs>
    <clipPath id="artClip"><rect x="${ART_X}" y="${ART_Y}" width="${ART_SIZE}" height="${ART_SIZE}" rx="12"/></clipPath>
    ${MARQUEE_CLIPS}
  </defs>
  <style>
    ${CARD_STYLE}
    ${TEXT_STYLES}
    ${dynamicStyles}
  </style>
  ${CARD_RECT}
  ${renderArtwork(artworkDataUri, !playing)}
  ${titleF.el}
  ${artistF.el}
  ${albumF.el}
  ${bottomRow}
</svg>`;
}

function renderIdle() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}" role="img" aria-label="Apple Music: not playing">
  <style>
    ${CARD_STYLE}
    ${TEXT_STYLES}
  </style>
  ${CARD_RECT}
  ${renderCdIcon(true)}
  <text class="title" x="${TEXT_X}" y="50">Not playing</text>
  <text class="album" x="${TEXT_X}" y="70">Apple Music is idle</text>
</svg>`;
}

/** @param {Track} track */
function renderCard(track) {
  return renderTrackCard(track, "playing");
}

/** @param {Track} track */
function renderLastPlayed(track) {
  return renderTrackCard(track, "last-played");
}

module.exports = { renderCard, renderIdle, renderLastPlayed };
