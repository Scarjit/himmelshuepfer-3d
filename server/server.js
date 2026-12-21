// Himmelshüpfer 3D: liefert das Spiel aus und betreibt eine gemeinsame Arena per WebSocket.
// Wer die Seite öffnet, ist dabei. Rennen starten automatisch nach Zeit.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const seconds = (name, def) => { const v = parseFloat(process.env[name]); return (v >= 0 ? v : def) * 1000; };
const PORT = +process.env.PORT || 8080;
const STATIC_DIR = process.env.STATIC_DIR || path.join(__dirname, '..');
const PAUSE_MS = seconds('PAUSE_SECONDS', 3);  // Pause zwischen zwei Rennen
const RACE_MS = seconds('RACE_SECONDS', 0);    // längste Dauer eines Rennens, 0 = unbegrenzt
const HIGHSCORE_FILE = path.resolve(process.env.HIGHSCORE_FILE || path.join(__dirname, 'data', 'highscores.txt'));
const COUNTDOWN_MS = 3000;
const IDLE_MS = 4000;  // wer im Rennen so lange nichts sendet, scheidet aus
const MAX_PLAYERS = 32;
const COLORS = ['#ff5a1f', '#5fd8ff', '#ffd23f', '#b07cff', '#5dff7a', '#ff4d9d', '#ffffff', '#ff9a3c'];

// SERVER: öffentliche Adresse, mit der sich die Browser verbinden. Leer = die Adresse, unter der die Seite geöffnet wurde.
function serverUrl(raw) {
  raw = (raw || '').trim();
  if (!raw) return '';
  if (!/^[a-z]+:\/\//i.test(raw)) raw = 'https://' + raw;
  let u; try { u = new URL(raw.replace(/^ws/i, 'http')); } catch (e) { u = null; }
  if (!u || !/^https?:$/.test(u.protocol)) { console.error('SERVER is not a valid address, example: SERVER=http://localhost:8080'); process.exit(1); }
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

const cleanName = n => String(n || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 16);
const num = (v, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0; };

// ---------- Bestenliste: Textdatei, eine Zeile pro Name: Punkte<Tab>Name<Tab>Welt<Tab>Datum ----------
const KEEP = 100;
let scores = [], fileOk = true;
function loadScores() {
  try {
    scores = fs.readFileSync(HIGHSCORE_FILE, 'utf8').split(/\r?\n/).map(l => l.split('\t'))
      .map(([s, n, w, d]) => ({ score: Math.round(num(s, 0, 1e6)), name: cleanName(n), world: w === 'sky' ? 'sky' : 'hell', date: /^\d{4}-\d\d-\d\d$/.test(d) ? d : '' }))
      .filter(e => e.score > 0 && e.name).sort((a, b) => b.score - a.score).slice(0, KEEP);
  } catch (e) { if (e.code !== 'ENOENT') fail(e); }
  try { fs.mkdirSync(path.dirname(HIGHSCORE_FILE), { recursive: true }); fs.appendFileSync(HIGHSCORE_FILE, ''); } catch (e) { fail(e); }
}
function fail(e) { if (fileOk) console.error('High score file is not writable, scores last until restart only: ' + e.message); fileOk = false; }
function saveScores() {
  const text = scores.map(e => [e.score, e.name, e.world, e.date].join('\t') + '\n').join(''), tmp = HIGHSCORE_FILE + '.tmp';
  try { fs.writeFileSync(tmp, text); fs.renameSync(tmp, HIGHSCORE_FILE); fileOk = true; }
  catch (e) { try { fs.writeFileSync(HIGHSCORE_FILE, text); fileOk = true; } catch (err) { fail(err); } } // z. B. einzeln eingehängte Datei
}
function record(p) {
  if (!p.score) return;
  const old = scores.find(e => e.name.toLowerCase() === p.name.toLowerCase());
  if (old && old.score >= p.score) return;
  const first = !scores.length || p.score > scores[0].score;
  scores = scores.filter(e => e !== old);
  scores.push({ score: p.score, name: p.name, world: race.world, date: new Date().toISOString().slice(0, 10) });
  scores.sort((a, b) => b.score - a.score); scores.length = Math.min(scores.length, KEEP);
  saveScores();
  if (first) broadcast({ t: 'record', name: p.name, s: p.score });
}
loadScores();

// ---------- Arena ----------
const players = new Map(); // id -> Spieler
let nextId = 1, phase = 'wait', until = 0, last = [], race = null;

const send = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
const broadcast = msg => { const s = JSON.stringify(msg); for (const p of players.values()) if (p.ws.readyState === 1) p.ws.send(s); };
const info = p => ({ id: p.id, name: p.name, color: p.color, ready: p.ready, racing: p.racing, alive: p.alive, score: p.score });
const anyReady = () => [...players.values()].some(p => p.ready);
function sendState() {
  const now = Date.now(), list = [...players.values()].map(info), top = scores.slice(0, 10);
  // left = null: kein Ende festgelegt (unbegrenztes Rennen oder niemand bereit)
  const left = until === Infinity || (phase === 'wait' && !anyReady()) ? null : Math.max(0, until - now);
  const r = phase === 'play' ? { seed: race.seed, world: race.world, time: now - race.go } : null;
  for (const p of players.values()) send(p.ws, { t: 'state', you: p.id, phase, left, race: r, players: list, last, top });
}
function startRace() {
  const go = Date.now() + COUNTDOWN_MS;
  phase = 'play'; until = RACE_MS ? go + RACE_MS : Infinity;
  race = { seed: crypto.randomInt(2 ** 32 - 1), world: crypto.randomInt(2) ? 'hell' : 'sky', go };
  // Wer nicht bereit ist (Tab inaktiv, nur Zuschauer, gerade im Menü), schaut zu
  for (const p of players.values()) Object.assign(p, { racing: p.ready, alive: p.ready, score: 0, diedAt: 0, pos: null, seen: go });
  sendState();
  broadcast({ t: 'start', seed: race.seed, world: race.world, delay: COUNTDOWN_MS });
}
function endRace() {
  const now = Date.now();
  for (const p of players.values()) if (p.alive) record(p);
  // Bei Gleichstand gewinnt, wer länger überlebt hat
  last = [...players.values()].filter(p => p.racing)
    .sort((a, b) => b.score - a.score || (b.diedAt || now) - (a.diedAt || now)).map(info);
  phase = 'wait'; until = now + PAUSE_MS;
  for (const p of players.values()) p.racing = p.alive = false;
  broadcast({ t: 'end', results: last });
  sendState();
}
// Mehr Punkte, als die Flugzeit hergibt, sind nicht möglich (höchstens Tempo 22, Mauerabstand 34, 5 Punkte je Mauer)
const plausible = s => Math.min(Math.round(num(s, 0, 1e6)), 5 * Math.max(0, Math.ceil(((Date.now() - race.go) / 1000 + 2) * 22 / 34)));
function kill(p) {
  p.alive = false; p.diedAt = Date.now(); p.pos = null;
  broadcast({ t: 'dead', id: p.id, s: p.score });
  record(p);
}
setInterval(() => {
  const now = Date.now(), all = [...players.values()];
  if (!all.length) { phase = 'wait'; last = []; return; }
  if (phase === 'wait') { if (!anyReady()) until = now + PAUSE_MS; else if (now >= until) startRace(); return; }
  for (const p of all) if (p.alive && now - p.seen > IDLE_MS) kill(p);
  if (now >= until || !all.some(p => p.alive)) { endRace(); return; }
  const pos = all.filter(p => p.alive && p.pos).map(p => [p.id, ...p.pos, p.score]);
  for (const p of all) p.pos = null; // nur neue Positionen weitergeben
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
      me = { id, ws, name: cleanName(m.name) || 'Bird ' + id, ready: m.ready !== false, color: COLORS.find(c => !used.includes(c)) || COLORS[id % COLORS.length], racing: false, alive: false, score: 0, diedAt: 0, seen: 0, pos: null };
      players.set(id, me); sendState();
    } else if (!me) return;
    else if (m.t === 'name') { me.name = cleanName(m.name) || 'Bird ' + me.id; sendState(); }
    else if (m.t === 'ready') {
      const v = !!m.v; if (v === me.ready) return;
      if (v && phase === 'wait' && !anyReady()) until = Date.now() + PAUSE_MS;
      me.ready = v; sendState();
    }
    else if (m.t === 'pos' && phase === 'play' && me.alive) {
      me.seen = Date.now(); me.score = plausible(m.s);
      me.pos = [num(m.x, -10, 10), num(m.y, -5, 20), num(m.d, 0, 1e7)];
    } else if (m.t === 'dead' && phase === 'play' && me.alive) { me.score = plausible(m.s); kill(me); }
  });
  ws.on('close', () => {
    clearInterval(refill);
    if (me) { players.delete(me.id); if (me.alive) record(me); broadcast({ t: 'left', id: me.id }); sendState(); }
  });
});
// Tote Verbindungen aufräumen
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); }
}, 15000);

server.listen(PORT, () => console.log('Sky Hopper 3D listening on port ' + PORT + ', players connect to ' + (SERVER || 'the address they opened') + ', high scores: ' + HIGHSCORE_FILE));
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { for (const p of players.values()) if (p.alive) record(p); process.exit(0); });
