// Himmelshüpfer 3D: liefert das Spiel aus und betreibt eine gemeinsame Arena per WebSocket.
// Wer die Seite öffnet, ist dabei. Rennen starten automatisch nach Zeit.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const seconds = (name, def) => { const v = Number(process.env[name]); return (v > 0 ? v : def) * 1000; };
const PORT = +process.env.PORT || 8080;
const STATIC_DIR = process.env.STATIC_DIR || path.join(__dirname, '..');
const PAUSE_MS = seconds('PAUSE_SECONDS', 8);  // Pause zwischen zwei Rennen
const RACE_MS = seconds('RACE_SECONDS', 90);   // längste Dauer eines Rennens
const COUNTDOWN_MS = 3000;
const IDLE_MS = 10000; // wer im Rennen so lange nichts sendet, scheidet aus
const MAX_PLAYERS = 32;
const COLORS = ['#ff5a1f', '#5fd8ff', '#ffd23f', '#b07cff', '#5dff7a', '#ff4d9d', '#ffffff', '#ff9a3c'];

// SERVER: öffentliche Adresse, mit der sich die Browser verbinden. Leer = die Adresse, unter der die Seite geöffnet wurde.
function serverUrl(raw) {
  raw = (raw || '').trim();
  if (!raw) return '';
  if (!/^[a-z]+:\/\//i.test(raw)) raw = 'https://' + raw;
  let u; try { u = new URL(raw.replace(/^ws/i, 'http')); } catch (e) { u = null; }
  if (!u || !/^https?:$/.test(u.protocol)) { console.error('SERVER ist keine gültige Adresse, z. B. SERVER=http://localhost:8080'); process.exit(1); }
  return (u.origin + u.pathname).replace(/\/+$/, '');
}
const SERVER = serverUrl(process.env.SERVER);

const esc = s => s.replace(/[&"<>]/g, c => '&#' + c.charCodeAt(0) + ';');
const page = fs.readFileSync(path.join(STATIC_DIR, 'index.html'), 'utf8')
  .replace('<meta name="game-server" content="">', () => '<meta name="game-server" content="' + esc(SERVER) + '">');
const lib = f => fs.readFileSync(path.join(STATIC_DIR, 'lib', f));
// Nur diese Dateien werden ausgeliefert
const FILES = {
  '/': [page, 'text/html; charset=utf-8'],
  '/index.html': [page, 'text/html; charset=utf-8'],
  '/lib/three.min.js': [lib('three.min.js'), 'text/javascript; charset=utf-8'],
  '/lib/three-LICENSE': [lib('three-LICENSE'), 'text/plain; charset=utf-8'],
  '/healthz': ['ok', 'text/plain']
};
const server = http.createServer((req, res) => {
  const f = FILES[(req.url || '/').split('?')[0]];
  if (!f || (req.method !== 'GET' && req.method !== 'HEAD')) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': f[1], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
  res.end(req.method === 'HEAD' ? undefined : f[0]);
});

// ---------- Arena ----------
const players = new Map(); // id -> Spieler
let nextId = 1, phase = 'wait', until = 0, last = [];

const cleanName = (n, id) => String(n || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 16) || 'Vogel ' + id;
const num = (v, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0; };
const send = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
const broadcast = msg => { const s = JSON.stringify(msg); for (const p of players.values()) if (p.ws.readyState === 1) p.ws.send(s); };
const info = p => ({ id: p.id, name: p.name, color: p.color, racing: p.racing, alive: p.alive, score: p.score });
function sendState() {
  const list = [...players.values()].map(info), left = Math.max(0, until - Date.now());
  for (const p of players.values()) send(p.ws, { t: 'state', you: p.id, phase, left, players: list, last });
}
function startRace() {
  phase = 'play'; until = Date.now() + COUNTDOWN_MS + RACE_MS;
  for (const p of players.values()) Object.assign(p, { racing: true, alive: true, score: 0, diedAt: 0, pos: null, seen: Date.now() + COUNTDOWN_MS });
  sendState();
  broadcast({ t: 'start', seed: crypto.randomInt(2 ** 32 - 1), world: crypto.randomInt(2) ? 'hell' : 'sky', delay: COUNTDOWN_MS });
}
function endRace() {
  const now = Date.now();
  // Bei Gleichstand gewinnt, wer länger überlebt hat
  last = [...players.values()].filter(p => p.racing)
    .sort((a, b) => b.score - a.score || (b.diedAt || now) - (a.diedAt || now)).map(info);
  phase = 'wait'; until = now + PAUSE_MS;
  for (const p of players.values()) p.racing = p.alive = false;
  broadcast({ t: 'end', results: last });
  sendState();
}
function kill(p, score) {
  p.alive = false; p.diedAt = Date.now(); p.pos = null;
  if (score !== undefined) p.score = score;
  broadcast({ t: 'dead', id: p.id, s: p.score });
}
setInterval(() => {
  const now = Date.now(), all = [...players.values()];
  if (!all.length) { phase = 'wait'; last = []; return; }
  if (phase === 'wait') { if (now >= until) startRace(); return; }
  for (const p of all) if (p.alive && now - p.seen > IDLE_MS) kill(p);
  if (now >= until || !all.some(p => p.alive)) { endRace(); return; }
  const pos = all.filter(p => p.alive && p.pos).map(p => [p.id, ...p.pos, p.score]);
  if (pos.length) broadcast({ t: 'snap', p: pos });
}, 100);

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024 });
wss.on('connection', ws => {
  let me = null, budget = 60;
  const refill = setInterval(() => { budget = 60; }, 1000);
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('error', () => {});
  ws.on('message', raw => {
    if (--budget < 0) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m) return;
    if (m.t === 'join' && !me) {
      if (players.size >= MAX_PLAYERS) { send(ws, { t: 'full' }); return; }
      if (!players.size) { phase = 'wait'; last = []; until = Date.now() + PAUSE_MS; }
      const id = nextId++, used = [...players.values()].map(p => p.color);
      me = { id, ws, name: cleanName(m.name, id), color: COLORS.find(c => !used.includes(c)) || COLORS[id % COLORS.length], racing: false, alive: false, score: 0, diedAt: 0, seen: 0, pos: null };
      players.set(id, me); sendState();
    } else if (!me) return;
    else if (m.t === 'name') { me.name = cleanName(m.name, me.id); sendState(); }
    else if (m.t === 'pos' && phase === 'play' && me.alive) {
      me.seen = Date.now(); me.score = Math.round(num(m.s, 0, 1e6));
      me.pos = [num(m.x, -10, 10), num(m.y, -5, 20), num(m.d, 0, 1e7)];
    } else if (m.t === 'dead' && phase === 'play' && me.alive) kill(me, Math.round(num(m.s, 0, 1e6)));
  });
  ws.on('close', () => {
    clearInterval(refill);
    if (me) { players.delete(me.id); broadcast({ t: 'left', id: me.id }); sendState(); }
  });
});
// Tote Verbindungen aufräumen
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); }
}, 15000);

server.listen(PORT, () => console.log('Himmelshüpfer 3D läuft auf Port ' + PORT + ', Spieler verbinden sich mit ' + (SERVER || 'der aufgerufenen Adresse')));
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => process.exit(0));
