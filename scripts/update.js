#!/usr/bin/env node
// Queries Music.app via AppleScript, renders an SVG card, writes it to ./output/now-playing.svg.
// Optionally POSTs the SVG to PUSH_URL with a Bearer PUSH_TOKEN when both are set.

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { renderCard, renderIdle, renderLastPlayed, renderHidden } = require("./render-svg.js");
const { loadConfig } = require("./config.js");
/** @typedef {import("./render-svg.js").Track} Track */

const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "output");
const OUT_FILE = path.join(OUT_DIR, "now-playing.svg");
const LAST_PLAYED_FILE = path.join(OUT_DIR, "last-played.json");
const ART_TMP = "/tmp/am-profile-artwork.dat";
const ART_SMALL = "/tmp/am-profile-artwork.jpg";
const TRACK_SCRIPT = path.join(__dirname, "fetch-track.applescript");
const ART_SCRIPT = path.join(__dirname, "fetch-artwork.applescript");

fs.mkdirSync(OUT_DIR, { recursive: true });

function runOsa(scriptPath, args = []) {
  return execFileSync("/usr/bin/osascript", [scriptPath, ...args], {
    encoding: "utf8",
    timeout: 10000,
  }).trim();
}

/** @returns {string|null} data: URI for artwork, or null when unavailable. */
function loadArtwork() {
  fs.rmSync(ART_TMP, { force: true });
  fs.rmSync(ART_SMALL, { force: true });

  let result;
  try { result = runOsa(ART_SCRIPT, [ART_TMP]); } catch { return null; }
  if (result !== "ok") return null;

  try {
    execFileSync(
      "/usr/bin/sips",
      ["-Z", "250", "-s", "format", "jpeg", "-s", "formatOptions", "80", ART_TMP, "--out", ART_SMALL],
      { stdio: "ignore", timeout: 5000 }
    );
    const buf = fs.readFileSync(ART_SMALL);
    return `data:image/jpeg;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

function writeSvg(svg) {
  const tmp = OUT_FILE + ".tmp";
  fs.writeFileSync(tmp, svg);
  fs.renameSync(tmp, OUT_FILE);
}

async function maybePushEndpoint(svg) {
  const url = process.env.PUSH_URL;
  const token = process.env.PUSH_TOKEN;
  if (!url || !token) return;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "image/svg+xml",
      },
      body: svg,
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error(`push failed: ${res.status} ${text}`);
    }
  } catch (err) {
    console.error("push failed:", err.message);
  }
}

function saveLastPlayed(track) {
  try {
    fs.writeFileSync(LAST_PLAYED_FILE, JSON.stringify({ ...track, at: Date.now() }));
  } catch {}
}

function loadLastPlayed() {
  try {
    return JSON.parse(fs.readFileSync(LAST_PLAYED_FILE, "utf8"));
  } catch {
    return null;
  }
}

function renderIdleState(opts) {
  if (opts.idleMode === "hidden") return renderHidden();
  if (opts.idleMode === "last-played") {
    const last = loadLastPlayed();
    if (last) return renderLastPlayed(last, opts);
  }
  return renderIdle(opts);
}

async function main() {
  const opts = loadConfig();

  let raw;
  try {
    raw = runOsa(TRACK_SCRIPT);
  } catch (err) {
    console.error("osascript failed:", err.message);
    return;
  }

  let svg;
  if (raw === "idle" || raw === "") {
    svg = renderIdleState(opts);
  } else {
    const parts = raw.split("\t");
    if (parts.length < 3) {
      svg = renderIdleState(opts);
    } else {
      const [name, artist, album] = parts;
      const track = { name, artist, album, artworkDataUri: loadArtwork() };
      saveLastPlayed(track);
      svg = renderCard(track, opts);
    }
  }

  writeSvg(svg);
  await maybePushEndpoint(svg);
}

main().catch((err) => {
  console.error("fatal:", err);
  process.exit(1);
});
