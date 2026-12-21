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

## Spielprinzip

Jede Mauer hat genau **eine** Lücke, kaum größer als der Vogel. Dafür liegen die
Mauern weiter auseinander, sodass Zeit zum Zielen bleibt. Ein Ring auf der
nächsten Mauer zeigt, wo du gerade durchfliegen würdest: **grün** = passt,
**rot** = Aufprall.

Zwei Welten, wählbar auf dem Start- und Endbildschirm:

- **Himmel** – Abendhimmel, Wiesen, Bäume und Wolken
- **Hölle** – Lavaboden, Obsidian-Spitzen und Feuersäulen, die aus der Lava schlagen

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


## Container-Image

Bei jedem Push auf `main` baut GitHub Actions ein Image (amd64 + arm64) und legt
es in der GitHub Container Registry ab:

```bash
docker run -d -p 8080:8080 ghcr.io/m4jus/himmelshuepfer-3d:latest
```

Danach läuft das Spiel unter http://localhost:8080. Das Image basiert auf
`nginx-unprivileged`, läuft ohne root und lauscht auf Port **8080**.

Tags: `latest` (Stand von `main`), der kurze Commit-Hash und bei Git-Tags wie
`v1.0.0` die Versionsnummer.

Beispiel für Kubernetes:

```bash
kubectl create deployment himmelshuepfer --image=ghcr.io/m4jus/himmelshuepfer-3d:latest --port=8080
kubectl expose deployment himmelshuepfer --port=80 --target-port=8080
```
