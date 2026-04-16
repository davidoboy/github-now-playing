const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const CONFIG_DIR = path.join(os.homedir(), ".config", "github-now-playing");
const CONFIG_PATH = path.join(CONFIG_DIR, "config.json");

const DEFAULTS = Object.freeze({
  theme: "dark",
  accent: "#fa233b",
  size: "medium",
  compact: false,
  private: false,
  showAlbum: true,
  showVisualizer: true,
  artworkShape: "rounded",
  idleMode: "last-played",
});

const VALID = {
  theme: ["dark", "light", "auto"],
  size: ["small", "medium", "large"],
  artworkShape: ["rounded", "square", "circle"],
  idleMode: ["card", "hidden", "last-played"],
};

function sanitize(user) {
  const out = { ...DEFAULTS };
  if (!user || typeof user !== "object") return out;
  for (const k of Object.keys(DEFAULTS)) {
    if (!(k in user)) continue;
    const v = user[k];
    if (k in VALID) {
      if (VALID[k].includes(v)) out[k] = v;
    } else if (typeof DEFAULTS[k] === "boolean") {
      if (typeof v === "boolean") out[k] = v;
    } else if (k === "accent") {
      if (typeof v === "string" && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v)) out[k] = v;
    }
  }
  return out;
}

function loadConfig() {
  try {
    return sanitize(JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8")));
  } catch {
    return { ...DEFAULTS };
  }
}

module.exports = { loadConfig, DEFAULTS, CONFIG_PATH, CONFIG_DIR };
