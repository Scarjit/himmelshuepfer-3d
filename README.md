# Himmelshüpfer 3D

Ein kleines 3D-Flugspiel für den Browser: Steuere einen blauen Vogel durch die
Lücken in heranrückenden Mauern. Jede Mauer bringt einen Punkt, und mit jedem
Punkt wird es schneller und enger.

## Spielen

**▶ Direkt im Browser spielen (auch am Handy):
https://m4jus.github.io/himmelshuepfer-3d/**

Oder lokal: Repo herunterladen (**Code → Download ZIP**, entpacken) oder klonen
und `index.html` im Browser öffnen. Es wird nichts installiert und keine
Internetverbindung gebraucht – alles liegt im Repo.

## Steuerung

| | Handy / Tablet | PC |
|---|---|---|
| Flattern | irgendwo tippen | Leertaste, ↑, W oder Klick |
| Seitlich lenken | Finger nach links/rechts wischen (auch mit zweitem Finger) | Maus bewegen, ← → oder A/D |

Der Bestwert wird lokal im Browser gespeichert.

## Technik

- Eine einzige Datei: HTML, CSS und JavaScript in `index.html`
- 3D-Grafik mit [three.js](https://threejs.org) r128, mitgeliefert in `lib/` (MIT-Lizenz, siehe `lib/three-LICENSE`)
- Sounds über die Web Audio API
- Läuft auf Handy (Hoch- und Querformat) und Desktop

## Veröffentlichen mit GitHub Pages

Einmalig in den Repo-Einstellungen:

1. **Settings → General → Danger Zone → Change visibility → Public**
2. **Settings → Pages → Source: Deploy from a branch → `main` / `/ (root)` → Save**

Nach ein bis zwei Minuten läuft das Spiel unter
https://m4jus.github.io/himmelshuepfer-3d/ und aktualisiert sich bei jedem Push auf `main`.
