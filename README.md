# Himmelshüpfer 3D

A small 3D flying game for the browser: steer a little blue bird through the
gaps in oncoming walls. Every wall you pass scores a point, and with every
point the game gets faster and tighter.

*Himmelshüpfer* is German for "sky hopper". The in-game text is in German.

## Play

1. Click **Code → Download ZIP** at the top of this page
   (or clone it: `git clone https://github.com/m4jus/himmelshuepfer-3d.git`).
2. Unzip the file.
3. Double-click `index.html` and the game starts in your browser.

Nothing to install and no internet connection needed: everything is in this
repo. Works best on a computer; on phones, opening downloaded HTML files is
often awkward. To play on a phone, use the container image below or any static
web host.

## How it works

Every wall has exactly **one** gap, barely bigger than the bird. In return the
walls are spaced further apart, so you have time to line up. A ring on the next
wall shows where you would fly through right now: **green** = you fit,
**red** = crash.

Two worlds, selectable on the start and game-over screens:

- **Sky** (*Himmel*): evening sky, meadows, trees and clouds
- **Hell** (*Hölle*): a lava floor, obsidian spikes and columns of fire bursting out of the lava

## Progression

- **Perfect combo**: pass a gap close to its center for a *Perfekt*. Perfects in
  a row multiply the points for each wall (×2, ×3 … up to ×5).
- **Embers** (*Glut*): float between some walls and are also earned for every
  perfect. They carry over between runs and buy new birds (phoenix, raven, gold,
  ghost) and trails (sparks, fire).
- **Medals** per world: bronze at 10, silver at 30, gold at 60 points.
- **Daily level** (*Tageslevel*): one fixed course per day, the same for
  everyone. Links ending in `#tag-YYYYMMDD-world` open a specific day.

Progress is stored locally in the browser.

## Boosts

Boosts float between some walls, starting with the fourth:

- **Shield** (*Schild*, blue): survives one crash into a wall or the ground
- **Slow motion** (*Zeitlupe*, purple): slows the walls down for 5 seconds
- **Magnet** (red): pulls embers towards you for 10 seconds

## Multiplayer

- **Live arena**, the default when the game runs from the container image: open
  the link and you are in. No rooms, no codes. A new race starts automatically
  a few seconds after the last one ended, and everyone (up to 32 players) flies
  the same course in a randomly picked world. Highest score wins; ties go to
  whoever survived longer. Late joiners are in the next race.
- **Ghost race** (*Gegen Geist*), works everywhere, no server needed: after a
  solo run, *Herausfordern* copies a message containing your whole flight.
  Friends open the link, or paste the message under *Gegen Geist*, and race your
  ghost on the same course.

*Allein spielen* leaves the arena for solo play, the daily level and ghost
races. Without a reachable server the game falls back to solo by itself.

Scores are reported by the players' browsers, so online play is meant for
friends, not for cheat-proof competition.

## Controls

| | Phone / tablet | Computer |
|---|---|---|
| Flap | tap anywhere | Space, ↑, W or click |
| Steer sideways | swipe left/right (works with a second finger too) | move the mouse, ← → or A/D |

Your high score is saved locally in the browser.

## Tech

- The game is a single file: HTML, CSS and JavaScript in `index.html`
- The optional server in `server/` is Node.js with [ws](https://github.com/websockets/ws)
- 3D graphics with [three.js](https://threejs.org) r128, bundled in `lib/` (MIT license, see `lib/three-LICENSE`)
- Sound via the Web Audio API
- Runs on phones (portrait and landscape) and desktop

## Container image

On every push to `main`, GitHub Actions builds an image (amd64 + arm64) and
pushes it to the GitHub Container Registry:

```bash
docker run -d -p 8080:8080 -e SERVER=http://localhost:8080 ghcr.io/m4jus/himmelshuepfer-3d:latest
```

Open http://localhost:8080 and you are in the arena.

| Variable | Default | Meaning |
|---|---|---|
| `SERVER` | the address the page was opened with | Address the players' browsers connect to, e.g. `https://game.example.com`. It must be reachable for the players, and must be `https` if the page is served via `https`. |
| `PAUSE_SECONDS` | `8` | Pause between two races |
| `RACE_SECONDS` | `90` | Maximum length of a race |
| `PORT` | `8080` | Port the server listens on |

- Run exactly **one replica**: the arena lives in memory.
- A reverse proxy must forward `/ws` as a WebSocket.
- `/healthz` is the health check. The image is based on `node:22-alpine` and
  runs as a non-root user (UID 1000).

Without a container: `cd server && npm ci && npm start`.

Tags: `latest` (current `main`), the short commit hash, and for Git tags such
as `v1.0.0` the version number.

Kubernetes example:

```bash
kubectl create deployment himmelshuepfer --image=ghcr.io/m4jus/himmelshuepfer-3d:latest --port=8080
kubectl set env deployment/himmelshuepfer SERVER=https://game.example.com
kubectl expose deployment himmelshuepfer --port=80 --target-port=8080
```
