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

## Controls

| | Phone / tablet | Computer |
|---|---|---|
| Flap | tap anywhere | Space, ↑, W or click |
| Steer sideways | swipe left/right (works with a second finger too) | move the mouse, ← → or A/D |

Your high score is saved locally in the browser.

## Tech

- A single file: HTML, CSS and JavaScript in `index.html`
- 3D graphics with [three.js](https://threejs.org) r128, bundled in `lib/` (MIT license, see `lib/three-LICENSE`)
- Sound via the Web Audio API
- Runs on phones (portrait and landscape) and desktop

## Container image

On every push to `main`, GitHub Actions builds an image (amd64 + arm64) and
pushes it to the GitHub Container Registry:

```bash
docker run -d -p 8080:8080 ghcr.io/m4jus/himmelshuepfer-3d:latest
```

The game is then available at http://localhost:8080. The image is based on
`nginx-unprivileged`, runs as a non-root user and listens on port **8080**.

Tags: `latest` (current `main`), the short commit hash, and for Git tags such
as `v1.0.0` the version number.

Kubernetes example:

```bash
kubectl create deployment himmelshuepfer --image=ghcr.io/m4jus/himmelshuepfer-3d:latest --port=8080
kubectl expose deployment himmelshuepfer --port=80 --target-port=8080
```
