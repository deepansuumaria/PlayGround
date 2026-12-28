const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');

const ROOT = path.join(__dirname, '../client');
const PORT = Number(process.env.PORT || 3000);
const TICK_RATE = 20;
const ROOM_LIMIT = 2;
const WEAPONS = {
  rifle: { damage: 22, rate: 180, mag: 30, reload: 1500, range: 74, spread: 0.045 },
  smg: { damage: 14, rate: 95, mag: 36, reload: 1350, range: 48, spread: 0.075 },
  shotgun: { damage: 12, rate: 680, mag: 8, reload: 1650, range: 23, spread: 0.18, pellets: 8 },
  sniper: { damage: 82, rate: 1050, mag: 5, reload: 1850, range: 100, spread: 0.009 },
  pistol: { damage: 25, rate: 300, mag: 14, reload: 1100, range: 42, spread: 0.035 }
};
const rooms = new Map();
const queue = [];
const validMaps = new Set(['industrial', 'city', 'desert']);
const validModes = new Set(['first10', 'timed']);

function send(peer, data) {
  if (peer?.readyState === WebSocket.OPEN) peer.send(JSON.stringify(data));
}
function roomCode() { return crypto.randomBytes(3).toString('hex').toUpperCase(); }
function cleanName(value) { return String(value || 'Ranger').replace(/[^\p{L}\p{N}_ -]/gu, '').trim().slice(0, 16) || 'Ranger'; }
function createRoom(host, options = {}) {
  let code = roomCode(); while (rooms.has(code)) code = roomCode();
  const room = { code, mode: validModes.has(options.mode) ? options.mode : 'first10', map: validMaps.has(options.map) ? options.map : 'industrial', players: [], startedAt: 0, ended: false, lastBroadcast: 0 };
  rooms.set(code, room); joinRoom(host, room); return room;
}
function playerState(peer, seat) {
  const weapons = {}; for (const [id, stats] of Object.entries(WEAPONS)) weapons[id] = { ammo: stats.mag, reserve: stats.mag * 4, reloading: false, lastShot: 0 };
  return { peer, id: crypto.randomUUID(), name: peer.name, seat, x: seat ? 7 : -7, z: 0, vx: 0, vz: 0, y: 0, vy: 0, yaw: seat ? -Math.PI / 2 : Math.PI / 2, pitch: 0, health: 100, kills: 0, deaths: 0, alive: true, weapons, selected: 'rifle', respawnAt: 0, lastInput: {}, lastJump: 0 };
}
function joinRoom(peer, room) {
  if (room.players.length >= ROOM_LIMIT) return send(peer, { type: 'error', message: 'That arena is full.' });
  if (peer.room) leaveRoom(peer, false);
  const player = playerState(peer, room.players.length); peer.room = room; peer.player = player; room.players.push(player);
  send(peer, { type: 'joined', code: room.code, mode: room.mode, map: room.map, self: player.id, seat: player.seat, players: room.players.map(publicPlayer), weapons: WEAPONS });
  if (room.players.length === 2) {
    room.startedAt = Date.now(); room.ended = false;
    for (const p of room.players) send(p.peer, { type: 'match-start', duration: room.mode === 'timed' ? 300 : 0, target: room.mode === 'first10' ? 10 : 0 });
  } else send(peer, { type: 'waiting' });
}
function publicPlayer(p) { return { id: p.id, name: p.name, seat: p.seat, x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, health: p.health, kills: p.kills, deaths: p.deaths, alive: p.alive, selected: p.selected }; }
function leaveRoom(peer, notify = true) {
  const room = peer.room; if (!room) return;
  room.players = room.players.filter(p => p.peer !== peer); peer.room = null; peer.player = null;
  if (room.players.length) {
    const survivor = room.players[0]; send(survivor.peer, { type: 'opponent-left' });
    if (notify) broadcast(room, { type: 'room-update', players: room.players.map(publicPlayer) });
  } else rooms.delete(room.code);
}
function broadcast(room, data, except) { for (const p of room.players) if (p.peer !== except) send(p.peer, data); }
function angleDiff(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
function shoot(room, shooter, now) {
  const stats = WEAPONS[shooter.selected], ammo = shooter.weapons[shooter.selected];
  if (!stats || !shooter.alive || !room.startedAt || room.ended || ammo.reloading || now - ammo.lastShot < stats.rate) return;
  if (ammo.ammo <= 0) { send(shooter.peer, { type: 'dry' }); return; }
  ammo.lastShot = now; ammo.ammo--;
  const target = room.players.find(p => p !== shooter && p.alive);
  let hit = false;
  if (target) {
    const dx = target.x - shooter.x, dz = target.z - shooter.z;
    const dist = Math.hypot(dx, dz), aimYaw = Math.atan2(dx, dz);
    const yawError = Math.abs(angleDiff(aimYaw, shooter.yaw));
    const targetAngle = Math.atan2(1.05 - (shooter.y + 1.48), dist);
    const pitchError = Math.abs(shooter.pitch - targetAngle);
    const radius = stats.spread + 0.095 + (target.vx || target.vz ? 0.025 : 0);
    if (dist < stats.range && yawError < radius && pitchError < radius * 1.4 && clearShot(room.map, shooter, target)) {
      hit = true; target.health = Math.max(0, target.health - stats.damage * (stats.pellets || 1));
      send(target.peer, { type: 'damage', amount: Math.min(100, stats.damage * (stats.pellets || 1)), from: shooter.name, health: target.health });
      if (target.health === 0) {
        target.deaths++; shooter.kills++; target.alive = false; target.respawnAt = now + 2500;
        broadcast(room, { type: 'elimination', killer: shooter.id, victim: target.id, killerName: shooter.name, victimName: target.name, kills: shooter.kills });
        const winner = room.mode === 'first10' && shooter.kills >= 10;
        if (winner) finishMatch(room, shooter.id);
      }
    }
  }
  broadcast(room, { type: 'shot', id: shooter.id, x: shooter.x, y: shooter.y + 1.35, z: shooter.z, yaw: shooter.yaw, pitch: shooter.pitch, weapon: shooter.selected, hit }, shooter.peer);
  send(shooter.peer, { type: 'ammo', weapon: shooter.selected, ammo: ammo.ammo, reserve: ammo.reserve });
}
function clearShot(map, a, b) {
  const obstacles = map === 'city' ? [[0, 0, 2.4, 2.4], [-4, 1, 1.7, 2.4], [4, -1, 1.7, 2.4]] : map === 'desert' ? [[0, 0, 1.8, 2.2], [-3.6, 2.5, 1.8, 2.2], [3.6, -2.5, 1.8, 2.2]] : [[0, 0, 2.2, 2], [-3, 2.5, 1.6, 2], [3, -2.5, 1.6, 2]];
  for (const [x, z, w, d] of obstacles) if (segmentRect(a.x, a.z, b.x, b.z, x - w / 2, z - d / 2, x + w / 2, z + d / 2)) return false;
  return true;
}
function segmentRect(x1, z1, x2, z2, minX, minZ, maxX, maxZ) {
  let t0 = 0, t1 = 1, dx = x2 - x1, dz = z2 - z1;
  for (const [p, q] of [[-dx, x1 - minX], [dx, maxX - x1], [-dz, z1 - minZ], [dz, maxZ - z1]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  } return t0 < t1 && t1 > 0.08 && t0 < 0.92;
}
function finishMatch(room, winnerId) {
  if (room.ended) return; room.ended = true;
  broadcast(room, { type: 'match-end', winner: winnerId, scoreboard: room.players.map(publicPlayer) });
}
function applyInput(room, player, input, now) {
  if (!input || typeof input !== 'object') return;
  const yaw = Number(input.yaw), pitch = Number(input.pitch);
  if (Number.isFinite(yaw)) player.yaw = yaw;
  if (Number.isFinite(pitch)) player.pitch = Math.max(-1.15, Math.min(0.55, pitch));
  player.selected = Object.hasOwn(WEAPONS, input.weapon) ? input.weapon : player.selected;
  player.lastInput = input;
  if (input.reload) {
    const stats = WEAPONS[player.selected], w = player.weapons[player.selected];
    if (!w.reloading && w.ammo < stats.mag && w.reserve > 0) { w.reloading = true; const amount = Math.min(stats.mag - w.ammo, w.reserve); setTimeout(() => { if (!player.peer.room) return; w.ammo += amount; w.reserve -= amount; w.reloading = false; send(player.peer, { type: 'ammo', weapon: player.selected, ammo: w.ammo, reserve: w.reserve }); }, stats.reload); }
  }
  if (input.fire) shoot(room, player, now);
}
function tick() {
  const now = Date.now(), dt = 1 / TICK_RATE;
  for (const room of rooms.values()) {
    if (room.players.length !== 2 || room.ended) continue;
    for (const p of room.players) {
      const input = p.lastInput || {};
      if (!p.alive && now >= p.respawnAt) { p.alive = true; p.health = 100; p.x = p.seat ? 7 : -7; p.z = (Math.random() - .5) * 2; p.vy = 0; send(p.peer, { type: 'respawn', health: 100 }); }
      if (p.alive) {
        const forward = Math.max(-1, Math.min(1, Number(input.forward) || 0)), side = Math.max(-1, Math.min(1, Number(input.side) || 0));
        const len = Math.hypot(forward, side) || 1, speed = input.sprint ? 8.6 : 5.2;
        const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
        p.vx = ((side * cos) + (forward * sin)) / len * speed;
        p.vz = ((side * -sin) + (forward * cos)) / len * speed;
        p.x += p.vx * dt; p.z += p.vz * dt;
        p.x = Math.max(-14, Math.min(14, p.x)); p.z = Math.max(-10, Math.min(10, p.z));
        if (input.jump && p.y <= 0.001 && now - p.lastJump > 250) { p.vy = 6.6; p.lastJump = now; }
        p.vy -= 17 * dt; p.y = Math.max(0, p.y + p.vy * dt); if (p.y === 0) p.vy = 0;
        if (input.fire) shoot(room, p, now);
      }
    }
    if (room.mode === 'timed' && room.startedAt && now - room.startedAt >= 300000) finishMatch(room, room.players.slice().sort((a, b) => b.kills - a.kills)[0].id);
    if (now - room.lastBroadcast > 45) {
      room.lastBroadcast = now; broadcast(room, { type: 'state', time: now, players: room.players.map(publicPlayer), remaining: room.mode === 'timed' ? Math.max(0, 300 - Math.floor((now - room.startedAt) / 1000)) : 0 });
    }
  }
}
setInterval(tick, 1000 / TICK_RATE);

const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  let file;
  if (pathname === '/vendor/three.module.js') {
    // package.json and build subpaths are export-blocked in newer three.js
    // releases. Resolve the exported package root, then derive build/three.module.js.
    const entry = require.resolve('three');
    file = path.join(path.dirname(entry), 'three.module.js');
  } else file = path.join(ROOT, pathname === '/' ? 'index.html' : pathname);
  if (!file.startsWith(ROOT) && !file.includes(`${path.sep}node_modules${path.sep}three${path.sep}`)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, body) => { if (err) { res.writeHead(404); return res.end('Not found'); } res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(body); });
});
const wss = new WebSocketServer({ server, maxPayload: 4096 });
wss.on('connection', (ws) => {
  const peer = { ws, name: 'Ranger', room: null, player: null, get readyState() { return ws.readyState; } };
  ws.on('message', raw => {
    let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (!msg || typeof msg.type !== 'string') return;
    if (msg.type === 'hello') { peer.name = cleanName(msg.name); return; }
    if (msg.type === 'create') { if (peer.room) leaveRoom(peer); const room = createRoom(peer, msg); return; }
    if (msg.type === 'join') { const room = rooms.get(String(msg.code || '').toUpperCase().slice(0, 8)); if (!room) return send(peer, { type: 'error', message: 'Room code not found.' }); return joinRoom(peer, room); }
    if (msg.type === 'quick') {
      const waiting = queue.findIndex(other => other !== peer && !other.room && other.ws.readyState === WebSocket.OPEN);
      if (waiting >= 0) { const other = queue.splice(waiting, 1)[0]; const room = createRoom(other, msg); joinRoom(peer, room); }
      else { if (!queue.includes(peer)) queue.push(peer); send(peer, { type: 'queue', message: 'Searching for an opponent…' }); }
      return;
    }
    if (msg.type === 'cancel-queue') { const i = queue.indexOf(peer); if (i >= 0) queue.splice(i, 1); return; }
    if (msg.type === 'leave') { leaveRoom(peer); return; }
    if (msg.type === 'input' && peer.room && peer.player) applyInput(peer.room, peer.player, msg, Date.now());
  });
  ws.on('close', () => { const i = queue.indexOf(peer); if (i >= 0) queue.splice(i, 1); leaveRoom(peer); });
  ws.on('error', () => {});
});
server.listen(PORT, '0.0.0.0', () => console.log(`DUEL ARENA online at http://localhost:${PORT}`));
