# Himmelshüpfer 3D

Ein kleines 3D-Flugspiel für den Browser: Steuere einen blauen Vogel durch die
Lücken in heranrückenden Mauern. Jede Mauer bringt einen Punkt, und mit jedem
Punkt wird es schneller und enger.

## Spielen

**▶ Direkt im Browser spielen (auch am Handy):
https://claude.ai/artifact/Va56vfzhAHnEfBqZS8DJ4E**

Oder lokal: `index.html` herunterladen und im Browser öffnen. Es wird nichts installiert, nur eine
Internetverbindung ist nötig, weil die 3D-Bibliothek
[three.js](https://threejs.org) (r128) von cdnjs geladen wird.

## Steuerung

| | Handy / Tablet | PC |
|---|---|---|
| Flattern | irgendwo tippen | Leertaste, ↑, W oder Klick |
| Seitlich lenken | Finger nach links/rechts wischen (auch mit zweitem Finger) | Maus bewegen, ← → oder A/D |

Der Bestwert wird lokal im Browser gespeichert.

## Technik

- Eine einzige Datei: HTML, CSS und JavaScript in `index.html`
- 3D-Grafik mit three.js, Sounds über die Web Audio API
- Läuft auf Handy (Hoch- und Querformat) und Desktop
