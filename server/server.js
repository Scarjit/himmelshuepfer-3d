// Himmelshüpfer 3D – kleiner Server: liefert das Spiel aus und verwaltet Online-Räume per WebSocket.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = +process.env.PORT || 8080;
const STATIC_DIR = process.env.STATIC_DIR || path.join(__dirname, '..');
const MAX_PLAYERS = 8;
const MAX_ROOMS = 500;
const IDLE_MS = 10000; // wer in der Runde so lange nichts sendet, scheidet aus
const COLORS = ['#ff5a1f', '#5fd8ff', '#ffd23f', '#b07cff', '#5dff7a', '#ff4d9d', '#ffffff', '#ff9a3c'];

// Nur diese Dateien werden ausgeliefert
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/lib/three.min.js': ['lib/three.min.js', 'text/javascript; charset=utf-8'],
  '/lib/three-LICENSE': ['lib/three-LICENSE', 'text/plain; charset=utf-8']
};

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok'); return; }
  const entry = FILES[url];
  if (!entry || (req.method !== 'GET' && req.method !== 'HEAD')) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found'); return; }
  fs.readFile(path.join(STATIC_DIR, entry[0]), (err, data) => {
    if (err) { res.writeHead(500); res.end(); return; }
    res.writeHead(200, { 'Content-Type': entry[1], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});

// ---------- Räume ----------
const rooms = new Map();
let nextId = 1;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function newCode() {
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
    if (!rooms.has(c)) return c;
  }
}
const cleanName = n => String(n || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 16) || 'Spieler';
const num = (v, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0; };

function send(ws, msg) { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); }
function broadcast(room, msg, except) { for (const p of room.players.values()) if (p.ws !== except) send(p.ws, msg); }
function roomState(room) {
  const players = [...room.players.values()].map(p => ({ id: p.id, name: p.name, color: p.color, racing: p.racing }));
  for (const p of room.players.values())
    send(p.ws, { t: 'room', code: room.code, you: p.id, host: room.host, world: room.world, state: room.state, players });
}
function results(room) {
  // Bei Gleichstand gewinnt, wer länger überlebt hat
  return [...room.players.values()].filter(p => p.racing)
    .sort((a, b) => b.score - a.score || b.diedAt - a.diedAt)
    .map(p => ({ id: p.id, name: p.name, color: p.color, score: p.score }));
}
function checkEnd(room) {
  if (room.state !== 'play') return;
  if ([...room.players.values()].some(p => p.alive)) return;
  room.state = 'lobby';
  broadcast(room, { t: 'end', results: results(room) });
  for (const p of room.players.values()) p.racing = false;
  roomState(room);
}
function kill(room, p, score) {
  p.alive = false; p.diedAt = Date.now();
  if (score !== undefined) p.score = score;
  broadcast(room, { t: 'dead', id: p.id, s: p.score });
  checkEnd(room);
}
function leave(ws) {
  const room = ws.room; if (!room) return;
  room.players.delete(ws.pid); ws.room = null;
  if (!room.players.size) { rooms.delete(room.code); return; }
  if (room.host === ws.pid) room.host = room.players.keys().next().value;
  broadcast(room, { t: 'left', id: ws.pid });
  roomState(room);
  checkEnd(room);
}
function join(ws, room, name) {
  if (room.players.size >= MAX_PLAYERS) return send(ws, { t: 'error', msg: 'Der Raum ist voll.' });
  leave(ws);
  const used = new Set([...room.players.values()].map(p => p.color));
  const color = COLORS.find(c => !used.has(c)) || COLORS[0];
  room.players.set(ws.pid, { id: ws.pid, ws, name: cleanName(name), color, alive: false, racing: false, score: 0, diedAt: 0, seen: 0 });
  ws.room = room;
  if (!room.host || !room.players.has(room.host)) room.host = ws.pid;
  roomState(room);
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
wss.on('connection', ws => {
  ws.pid = nextId++;
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  let budget = 60;
  const refill = setInterval(() => { budget = 60; }, 1000);
  ws.on('error', () => {});
  ws.on('message', raw => {
    if (--budget < 0) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;
    const room = ws.room, me = room && room.players.get(ws.pid);
    switch (m.t) {
      case 'create': {
        if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'error', msg: 'Gerade sind zu viele Räume offen.' });
        const r = { code: newCode(), players: new Map(), host: 0, state: 'lobby', world: m.world === 'sky' ? 'sky' : 'hell', seed: 0 };
        rooms.set(r.code, r);
        join(ws, r, m.name);
        break;
      }
      case 'join': {
        const r = rooms.get(String(m.code || '').toUpperCase().trim());
        if (r && r === room) return;
        if (!r) return send(ws, { t: 'error', msg: 'Diesen Raum gibt es nicht.' });
        join(ws, r, m.name);
        break;
      }
      case 'leave': leave(ws); send(ws, { t: 'left-ok' }); break;
      case 'world':
        if (me && room.host === ws.pid && room.state === 'lobby') { room.world = m.world === 'sky' ? 'sky' : 'hell'; roomState(room); }
        break;
      case 'start':
        if (me && room.host === ws.pid && room.state === 'lobby') {
          room.state = 'play';
          room.seed = crypto.randomInt(2 ** 32 - 1);
          for (const p of room.players.values()) { p.alive = p.racing = true; p.score = 0; p.seen = Date.now() + 3000; }
          broadcast(room, { t: 'start', seed: room.seed, world: room.world, delay: 3000 });
          roomState(room);
        }
        break;
      case 'pos':
        if (me && room.state === 'play' && me.alive) {
          me.score = Math.round(num(m.s, 0, 1e6)); me.seen = Date.now();
          broadcast(room, { t: 'pos', id: ws.pid, x: num(m.x, -10, 10), y: num(m.y, -5, 20), d: num(m.d, 0, 1e7), s: me.score }, ws);
        }
        break;
      case 'dead':
        if (me && room.state === 'play' && me.alive) kill(room, me, Math.round(num(m.s, 0, 1e6)));
        break;
    }
  });
  ws.on('close', () => { clearInterval(refill); leave(ws); });
});

setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) if (room.state === 'play')
    for (const p of room.players.values()) if (p.alive && now - p.seen > IDLE_MS) kill(room, p);
}, 1000).unref();

// Tote Verbindungen aufräumen
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false; ws.ping();
  }
}, 15000).unref();

server.listen(PORT, () => console.log('Himmelshüpfer 3D läuft auf Port ' + PORT));
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { server.close(); process.exit(0); });
