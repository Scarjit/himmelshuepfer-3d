# Himmelshüpfer 3D

Ein kleines 3D-Flugspiel für den Browser: Steuere einen blauen Vogel durch die
Lücken in heranrückenden Mauern. Jede Mauer bringt einen Punkt, und mit jedem
Punkt wird es schneller und enger.

## Spielen

1. Oben auf dieser Seite auf **Code → Download ZIP** klicken
   (oder klonen: `git clone https://github.com/m4jus/himmelshuepfer-3d.git`).
2. Die ZIP-Datei entpacken.
3. `index.html` doppelklicken – das Spiel startet im Browser.

Es wird nichts installiert und keine Internetverbindung gebraucht, alles liegt
im Repo. Am besten am PC; auf dem Handy lassen sich heruntergeladene
HTML-Dateien oft nur umständlich öffnen.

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

