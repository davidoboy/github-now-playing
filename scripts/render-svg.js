// Pure SVG renderer — no I/O, just string building.

const { DEFAULTS } = require("./config.js");

/**
 * @typedef {Object} Track
 * @property {string} name
 * @property {string} artist
 * @property {string} album
 * @property {string|null} [artworkDataUri]
 */

const LAYOUTS = {
  small: {
    w: 320, h: 88, artX: 8, artY: 8, art: 72, textX: 88, fieldW: 216,
    titleY: 24, artistY: 42, albumY: 58, visY: 64, visH: 16,
    titleFont: 13, artistFont: 11, albumFont: 10, metaFont: 10,
    titleCW: 7.1, artistCW: 6.0, albumCW: 5.4,
    titleClipY: 10, titleClipH: 18,
    artistClipY: 32, artistClipH: 14,
    albumClipY: 48, albumClipH: 14,
    artRadiusRounded: 10, lastY: 64, barCount: 32,
  },
  medium: {
    w: 404, h: 114, artX: 8, artY: 8, art: 98, textX: 122, fieldW: 260,
    titleY: 30, artistY: 50, albumY: 67, visY: 78, visH: 24,
    titleFont: 15, artistFont: 13, albumFont: 12, metaFont: 12,
    titleCW: 8.2, artistCW: 7.0, albumCW: 6.4,
    titleClipY: 14, titleClipH: 22,
    artistClipY: 36, artistClipH: 18,
    albumClipY: 54, albumClipH: 16,
    artRadiusRounded: 12, lastY: 82, barCount: 40,
  },
  large: {
    w: 540, h: 144, artX: 8, artY: 8, art: 128, textX: 148, fieldW: 376,
    titleY: 38, artistY: 62, albumY: 82, visY: 96, visH: 32,
    titleFont: 17, artistFont: 15, albumFont: 14, metaFont: 14,
    titleCW: 9.3, artistCW: 8.1, albumCW: 7.5,
    titleClipY: 18, titleClipH: 26,
    artistClipY: 46, artistClipH: 20,
    albumClipY: 66, albumClipH: 20,
    artRadiusRounded: 14, lastY: 108, barCount: 48,
  },
};

const COMPACT = {
  w: 360, h: 60, artX: 8, artY: 8, art: 44, textX: 64, fieldW: 288,
  titleY: 36, titleFont: 14, titleCW: 7.7,
  titleClipY: 22, titleClipH: 20,
  artRadiusRounded: 8,
};

function escapeXml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const DARK = {
  cardFill: "#16161a", cardStroke: "#26262b",
  title: "#f4f4f6", artist: "#c8c8cf", album: "#8a8a92", meta: "#8a8a92",
  cdBg: "#1a1a1f", cdDisc: "#26262d", cdHole: "#16161a",
};
const LIGHT = {
  cardFill: "#ffffff", cardStroke: "#d0d7de",
  title: "#1f2328", artist: "#57606a", album: "#656d76", meta: "#656d76",
  cdBg: "#f6f8fa", cdDisc: "#e6e8eb", cdHole: "#ffffff",
};

function themeBlock(t, layout) {
  const fonts = {
    title: `${layout.titleFont}px -apple-system, "SF Pro Display", system-ui, sans-serif`,
    rest: `-apple-system, "SF Pro Text", system-ui, sans-serif`,
  };
  return `.card { fill: ${t.cardFill}; stroke: ${t.cardStroke}; }
    .title { fill: ${t.title}; font: 600 ${fonts.title}; }
    .artist { fill: ${t.artist}; font: 500 ${layout.artistFont || 13}px ${fonts.rest}; }
    .album { fill: ${t.album}; font: 400 ${layout.albumFont || 12}px ${fonts.rest}; }
    .meta { fill: ${t.meta}; font: 500 ${layout.metaFont || 12}px ${fonts.rest}; }
    .cd-bg { fill: ${t.cdBg}; }
    .cd-disc { fill: ${t.cdDisc}; }
    .cd-hole { fill: ${t.cdHole}; }`;
}

function themeStyles(theme, layout) {
  if (theme === "light") return themeBlock(LIGHT, layout);
  if (theme === "dark") return themeBlock(DARK, layout);
  return `${themeBlock(DARK, layout)}
    @media (prefers-color-scheme: light) {
      ${themeBlock(LIGHT, layout)}
    }`;
}

function renderCdIcon(layout, dimmed) {
  const cx = layout.artX + layout.art / 2;
  const cy = layout.artY + layout.art / 2;
  const discR = layout.art * 0.42;
  const holeR = layout.art * 0.14;
  const opacity = dimmed ? 0.65 : 1;
  const rx = layout.artRadiusRounded;
  return `<g opacity="${opacity}">
    <rect class="cd-bg" x="${layout.artX}" y="${layout.artY}" width="${layout.art}" height="${layout.art}" rx="${rx}"/>
    <circle class="cd-disc" cx="${cx}" cy="${cy}" r="${discR}"/>
    <circle class="cd-hole" cx="${cx}" cy="${cy}" r="${holeR}"/>
  </g>`;
}

function artworkClip(layout, shape) {
  if (shape === "circle") {
    const cx = layout.artX + layout.art / 2;
    const cy = layout.artY + layout.art / 2;
    return `<circle cx="${cx}" cy="${cy}" r="${layout.art / 2}"/>`;
  }
  const rx = shape === "square" ? 0 : layout.artRadiusRounded;
  return `<rect x="${layout.artX}" y="${layout.artY}" width="${layout.art}" height="${layout.art}" rx="${rx}"/>`;
}

function renderArtwork(layout, artworkDataUri, dimmed) {
  if (!artworkDataUri) return renderCdIcon(layout, dimmed);
  const opacity = dimmed ? 0.7 : 1;
  return `<image href="${artworkDataUri}" x="${layout.artX}" y="${layout.artY}" width="${layout.art}" height="${layout.art}" preserveAspectRatio="xMidYMid slice" clip-path="url(#artClip)" opacity="${opacity}"/>`;
}

function renderVisualizer(layout, accent) {
  const x = layout.textX, y = layout.visY, width = layout.fieldW, height = layout.visH;
  const count = layout.barCount;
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

const VISUALIZER_STYLE = (accent) => `.vb {
      fill: ${accent};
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

function renderField(field, text, layout) {
  const cls = field;
  const safe = String(text ?? "");
  const charW = layout[`${field}CW`];
  const y = layout[`${field}Y`];
  const estWidth = safe.length * charW;
  if (estWidth <= layout.fieldW) {
    return {
      el: `<text class="${cls}" x="${layout.textX}" y="${y}">${escapeXml(safe)}</text>`,
      style: "",
    };
  }
  const gap = 60;
  const cycle = Math.round(estWidth + gap);
  const dur = Math.max(10, Math.round(cycle / 28));
  const el = `<g clip-path="url(#clip-${field})">
    <g class="marquee-${field}">
      <text class="${cls}" x="${layout.textX}" y="${y}">${escapeXml(safe)}</text>
      <text class="${cls}" x="${layout.textX + cycle}" y="${y}">${escapeXml(safe)}</text>
    </g>
  </g>`;
  const style = `
    @keyframes kf-${field} { from { transform: translateX(0); } to { transform: translateX(-${cycle}px); } }
    .marquee-${field} { animation: kf-${field} ${dur}s linear infinite; }`;
  return { el, style };
}

function clipDefs(layout) {
  const clips = [`<clipPath id="artClip">${artworkClipContent(layout)}</clipPath>`];
  for (const f of ["title", "artist", "album"]) {
    const y = layout[`${f}ClipY`];
    const h = layout[`${f}ClipH`];
    if (y == null) continue;
    clips.push(`<clipPath id="clip-${f}"><rect x="${layout.textX}" y="${y}" width="${layout.fieldW}" height="${h}"/></clipPath>`);
  }
  return clips.join("\n    ");
}

function artworkClipContent(layout) {
  return `<rect x="${layout.artX}" y="${layout.artY}" width="${layout.art}" height="${layout.art}" rx="${layout.artRadiusRounded}"/>`;
}

function renderLastPlayedLabel(layout) {
  return `<g transform="translate(${layout.textX},${layout.lastY})">
    <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" stroke-width="1.3" class="meta-stroke"/>
    <path d="M7 3.5 V7 L9.6 8.6" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round" class="meta-stroke"/>
    <text class="meta" x="20" y="11">Last played</text>
  </g>`;
}

const META_STROKE_STYLE = (dark, light, theme) => {
  if (theme === "light") return `.meta-stroke { color: ${light.meta}; }`;
  if (theme === "dark") return `.meta-stroke { color: ${dark.meta}; }`;
  return `.meta-stroke { color: ${dark.meta}; }
    @media (prefers-color-scheme: light) { .meta-stroke { color: ${light.meta}; } }`;
};

function getLayout(opts) {
  if (opts.compact) return COMPACT;
  return LAYOUTS[opts.size] || LAYOUTS.medium;
}

function applyPrivate(track, mode) {
  return {
    name: mode === "last-played" ? "Recently listening" : "Listening to music",
    artist: "",
    album: "",
    artworkDataUri: null,
  };
}

function renderCompactCard(track, mode, opts) {
  const layout = COMPACT;
  const isPlaying = mode === "playing";
  const t = opts.private ? applyPrivate(track, mode) : track;
  const dimmed = mode === "last-played";

  const titleF = renderField("title", t.name, layout);

  const aria = isPlaying
    ? `Now playing on Apple Music: ${escapeXml(t.name)}${t.artist ? ` by ${escapeXml(t.artist)}` : ""}`
    : `Last played on Apple Music: ${escapeXml(t.name)}${t.artist ? ` by ${escapeXml(t.artist)}` : ""}`;

  const dynamicStyles = titleF.style;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.w}" height="${layout.h}" viewBox="0 0 ${layout.w} ${layout.h}" role="img" aria-label="${aria}">
  <defs>
    <clipPath id="artClip">${artworkClipContent(layout)}</clipPath>
    <clipPath id="clip-title"><rect x="${layout.textX}" y="${layout.titleClipY}" width="${layout.fieldW}" height="${layout.titleClipH}"/></clipPath>
  </defs>
  <style>
    ${themeStyles(opts.theme, layout)}
    ${dynamicStyles}
  </style>
  <rect class="card" x="0" y="0" width="${layout.w}" height="${layout.h}" rx="12"/>
  ${opts.private ? renderCdIcon(layout, dimmed) : renderArtwork(layout, t.artworkDataUri, dimmed)}
  ${titleF.el}
</svg>`;
}

function renderTrackCard(track, mode, opts) {
  if (opts.compact) return renderCompactCard(track, mode, opts);

  const layout = LAYOUTS[opts.size] || LAYOUTS.medium;
  const isPlaying = mode === "playing";
  const t = opts.private ? applyPrivate(track, mode) : track;
  const dimmed = mode === "last-played";

  const titleF = renderField("title", t.name, layout);
  const artistF = t.artist ? renderField("artist", t.artist, layout) : { el: "", style: "" };
  const showAlbum = opts.showAlbum && t.album && !opts.private;
  const albumF = showAlbum ? renderField("album", t.album, layout) : { el: "", style: "" };

  const showVis = isPlaying && opts.showVisualizer;
  let bottomRow = "";
  if (showVis) bottomRow = renderVisualizer(layout, opts.accent);
  else if (!isPlaying) bottomRow = renderLastPlayedLabel(layout);

  const aria = isPlaying
    ? `Now playing on Apple Music: ${escapeXml(t.name)}${t.artist ? ` by ${escapeXml(t.artist)}` : ""}`
    : `Last played on Apple Music: ${escapeXml(t.name)}${t.artist ? ` by ${escapeXml(t.artist)}` : ""}`;

  const dynamicStyles =
    (showVis ? VISUALIZER_STYLE(opts.accent) : "") +
    (!isPlaying ? META_STROKE_STYLE(DARK, LIGHT, opts.theme) : "") +
    titleF.style + artistF.style + albumF.style;

  const artwork = opts.private
    ? renderCdIcon(layout, dimmed)
    : renderArtwork(layout, t.artworkDataUri, dimmed);

  // artwork clip defs use artworkShape
  const artClip = `<clipPath id="artClip">${(function() {
    if (opts.artworkShape === "circle") {
      const cx = layout.artX + layout.art / 2;
      const cy = layout.artY + layout.art / 2;
      return `<circle cx="${cx}" cy="${cy}" r="${layout.art / 2}"/>`;
    }
    const rx = opts.artworkShape === "square" ? 0 : layout.artRadiusRounded;
    return `<rect x="${layout.artX}" y="${layout.artY}" width="${layout.art}" height="${layout.art}" rx="${rx}"/>`;
  })()}</clipPath>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.w}" height="${layout.h}" viewBox="0 0 ${layout.w} ${layout.h}" role="img" aria-label="${aria}">
  <defs>
    ${artClip}
    <clipPath id="clip-title"><rect x="${layout.textX}" y="${layout.titleClipY}" width="${layout.fieldW}" height="${layout.titleClipH}"/></clipPath>
    <clipPath id="clip-artist"><rect x="${layout.textX}" y="${layout.artistClipY}" width="${layout.fieldW}" height="${layout.artistClipH}"/></clipPath>
    <clipPath id="clip-album"><rect x="${layout.textX}" y="${layout.albumClipY}" width="${layout.fieldW}" height="${layout.albumClipH}"/></clipPath>
  </defs>
  <style>
    ${themeStyles(opts.theme, layout)}
    ${dynamicStyles}
  </style>
  <rect class="card" x="0" y="0" width="${layout.w}" height="${layout.h}" rx="16"/>
  ${artwork}
  ${titleF.el}
  ${artistF.el}
  ${albumF.el}
  ${bottomRow}
</svg>`;
}

function renderIdle(opts = DEFAULTS) {
  const o = { ...DEFAULTS, ...opts };
  const layout = getLayout(o);
  const idleTitle = "Not playing";
  const idleSub = "Apple Music is idle";
  const titleF = { el: `<text class="title" x="${layout.textX}" y="${layout.compact ? layout.titleY : (layout.titleY + 10)}">${idleTitle}</text>`, style: "" };

  if (o.compact) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.w}" height="${layout.h}" viewBox="0 0 ${layout.w} ${layout.h}" role="img" aria-label="Apple Music: not playing">
  <style>
    ${themeStyles(o.theme, layout)}
  </style>
  <rect class="card" x="0" y="0" width="${layout.w}" height="${layout.h}" rx="12"/>
  ${renderCdIcon(layout, true)}
  <text class="title" x="${layout.textX}" y="${layout.titleY}">${idleTitle}</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.w}" height="${layout.h}" viewBox="0 0 ${layout.w} ${layout.h}" role="img" aria-label="Apple Music: not playing">
  <style>
    ${themeStyles(o.theme, layout)}
  </style>
  <rect class="card" x="0" y="0" width="${layout.w}" height="${layout.h}" rx="16"/>
  ${renderCdIcon(layout, true)}
  <text class="title" x="${layout.textX}" y="${Math.round(layout.h / 2 - 5)}">${idleTitle}</text>
  <text class="album" x="${layout.textX}" y="${Math.round(layout.h / 2 + 15)}">${idleSub}</text>
</svg>`;
}

function renderHidden() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1" viewBox="0 0 1 1"></svg>`;
}

/** @param {Track} track */
function renderCard(track, opts = DEFAULTS) {
  return renderTrackCard(track, "playing", { ...DEFAULTS, ...opts });
}

/** @param {Track} track */
function renderLastPlayed(track, opts = DEFAULTS) {
  return renderTrackCard(track, "last-played", { ...DEFAULTS, ...opts });
}

module.exports = { renderCard, renderIdle, renderLastPlayed, renderHidden };
