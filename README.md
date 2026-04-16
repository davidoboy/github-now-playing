# github-now-playing

An SVG card of the currently playing track in Apple Music, for embedding on GitHub profile. Updates within about 2 seconds of a track change and sits at ~0 CPU when nothing is playing.

Reads Apple Music only.

![preview](docs/preview.svg)

## How it works

Two halves that meet at `/api/push`:

- A **local macOS agent** subscribes to Music.app's `com.apple.Music.playerInfo` distributed notification. On each change it reads the track via AppleScript, pulls artwork with `sips`, builds an SVG, and POSTs it to the Vercel deployment. Runs under launchd, sleeps on mach-port IPC when idle.
- A **Vercel app** accepts the POST, stores the SVG in Vercel Blob, and serves it back from `/now-playing.svg` with a 1-second cache.

## Put it on your profile

After setup (below), paste one line into your profile README:

```md
![now playing](https://<your-project>.vercel.app/now-playing.svg)
```

## Setup

You'll need: macOS, Xcode Command Line Tools (`xcode-select --install`), Node, and a Vercel account.

1. Click Deploy. It will prompt for a `PUSH_TOKEN` — make one with `openssl rand -hex 32` and keep a copy.

   [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fdavidoboy%2Fgithub-now-playing&project-name=github-now-playing&repository-name=github-now-playing&env=PUSH_TOKEN&envDescription=Shared%20secret%20the%20local%20agent%20uses%20to%20authenticate%20POSTs%20to%20%2Fapi%2Fpush.%20Generate%20with%20openssl%20rand%20-hex%2032.&envLink=https%3A%2F%2Fgithub.com%2Fdavidoboy%2Fgithub-now-playing%23environment-variables)

2. In the Vercel dashboard, open the new project and attach a Vercel Blob store (Storage → Create → Blob). That injects `BLOB_READ_WRITE_TOKEN` automatically.

3. Clone this repo locally and install:

   ```sh
   git clone https://github.com/davidoboy/github-now-playing
   cd github-now-playing
   npm install
   ```

4. Install the launchd agent. Use the same `PUSH_TOKEN` you gave Vercel:

   ```sh
   PUSH_URL=https://<your-project>.vercel.app/api/push \
   PUSH_TOKEN=<same value from step 1> \
   npm run install-agent
   ```

5. Play a song in Music. `curl https://<your-project>.vercel.app/now-playing.svg` should return an SVG with that track. Drop the markdown line from the section above into your profile README.

## Environment variables

| Variable | Where | Notes |
|---|---|---|
| `PUSH_TOKEN` | Vercel project + local agent | Must be the same value on both sides. `openssl rand -hex 32`. |
| `PUSH_URL` | Local agent | Your Vercel deployment's `/api/push` URL. |
| `BLOB_READ_WRITE_TOKEN` | Vercel (auto) | Injected when you attach a Blob store. Don't set by hand. |

The installer bakes `PUSH_URL` and `PUSH_TOKEN` into the launchd plist at `~/Library/LaunchAgents/com.user.applemusic-profile.plist`. Rotating either value means re-running `npm run install-agent`.

## Configuration

The installer writes a default config to `~/.config/github-now-playing/config.json`. Edit it and save — the next track change picks up the new values. No reinstall, no redeploy.

```json
{
  "theme": "dark",
  "accent": "#fa233b",
  "size": "medium",
  "compact": false,
  "private": false,
  "showAlbum": true,
  "showVisualizer": true,
  "artworkShape": "rounded",
  "idleMode": "last-played"
}
```

| Key | Values | Default | Notes |
|---|---|---|---|
| `theme` | `dark` / `light` / `auto` | `dark` | `auto` switches via CSS `prefers-color-scheme`. |
| `accent` | `#rrggbb` | `#fa233b` | Recolors the visualizer. |
| `size` | `small` / `medium` / `large` | `medium` | 320×88 / 404×114 / 540×144. |
| `compact` | `true` / `false` | `false` | Small artwork + title only. 360×60. |
| `private` | `true` / `false` | `false` | Hides title, artist, album, artwork. Shows "Listening to music". |
| `showAlbum` | `true` / `false` | `true` | Hide the album row. |
| `showVisualizer` | `true` / `false` | `true` | Hide the animated bars when a track is playing. |
| `artworkShape` | `rounded` / `square` / `circle` | `rounded` | Clip shape of the artwork slot. |
| `idleMode` | `last-played` / `card` / `hidden` | `last-played` | `hidden` returns an empty 1×1 SVG so the card disappears from your profile when nothing is playing. |

## Uninstall

```sh
npm run uninstall-agent
```

Stops the watcher and removes the plist. The compiled binary in `bin/` and the `output/` directory are left in place; delete them yourself if you want.

## Scope

- Music.app only, macOS only.
- SVG is usually 20–30 KB per track. Artwork is downscaled to 250px JPEG. The push endpoint rejects anything over 500 KB.
- Artwork is inlined as a `data:` URI so the SVG renders standalone on GitHub (external resources get stripped).

## Troubleshooting

Tail the agent logs:

```sh
npm run tail-logs
```

Is the watcher running?

```sh
launchctl list | grep com.user.applemusic-profile
```

If `now-playing.svg` keeps returning the "Waiting for first push…" placeholder, the local agent hasn't posted yet. Check the logs for a `401` (token mismatch between local and Vercel) or a missing `PUSH_URL`.

If artwork is missing but title/artist are fine, the `sips` pipeline failed — the renderer falls back to a CD disc icon.
