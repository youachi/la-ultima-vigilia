// El servidor completo: la web del juego y las partidas en línea, en el mismo puerto.
//   /        -> la web (carpeta dist)
//   /salud   -> estado del servidor (para el hosting)
//   /ws      -> conexión WebSocket del juego

import { createServer } from 'node:http';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { SIM_DT } from '../src/sim/config.js';
import { Physics } from '../src/sim/physics.js';
import { generateTrees, generateRocks, buildSolids } from '../src/sim/world-gen.js';
import { cleanSave } from '../src/sim/save-data.js';
import { PROTOCOL, CODE_CHARS, CODE_LENGTH } from '../src/net/protocol.js';
import { config as defaults } from './config.js';
import { createStatic } from './static.js';
import { Room } from './room.js';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');

export async function startServer(options = {}) {
  const config = { ...defaults, dist: DIST, log: console.log, ...options };
  const secret = config.saveSecret || randomBytes(32).toString('hex');
  if (!config.saveSecret) config.log('Aviso: sin SAVE_SECRET, las partidas de grupo guardadas no valdrán tras reiniciar el servidor.');
  const sign = (data) => createHmac('sha256', secret).update(data).digest('hex');
  const validSave = (save) => {
    if (typeof save?.data !== 'string' || typeof save.sig !== 'string') return null;
    const a = Buffer.from(sign(save.data));
    const b = Buffer.from(save.sig);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    try { return cleanSave(JSON.parse(save.data)); } catch { return null; }
  };

  // La isla se genera una vez y la comparten todas las salas
  const phys = new Physics(buildSolids(generateTrees(), generateRocks()));
  /** @type {Map<string, Room>} */
  const rooms = new Map();
  const perIp = new Map();   // conexiones abiertas por IP
  const joins = new Map();   // intentos de entrar por IP en el último minuto

  const newCode = () => {
    let code;
    do code = Array.from({ length: CODE_LENGTH }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
    while (rooms.has(code));
    return code;
  };

  const serveStatic = createStatic(config.dist);
  const http = createServer((req, res) => {
    if (req.url === '/salud') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true, salas: rooms.size, conexiones: wss.clients.size }));
      return;
    }
    serveStatic(req, res);
  });
  http.requestTimeout = 30000;

  const ipOf = (req) => (config.trustProxy && (req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for']?.split(',')[0].trim())) || req.socket.remoteAddress || '?';

  // Solo se aceptan conexiones desde la propia web (o las de ALLOWED_ORIGINS)
  const originOk = (req) => {
    const { origin } = req.headers;
    if (!origin) return true; // programas que no son un navegador (pruebas)
    try {
      return new URL(origin).host === req.headers.host || config.allowedOrigins.includes(origin);
    } catch {
      return false;
    }
  };

  const wss = new WebSocketServer({ noServer: true, maxPayload: config.maxMessageBytes, perMessageDeflate: false });
  http.on('upgrade', (req, socket, head) => {
    const refuse = (status) => { socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`); socket.destroy(); };
    socket.on('error', () => socket.destroy());
    if (req.url.split('?')[0] !== '/ws') return refuse('404 Not Found');
    if (!originOk(req)) return refuse('403 Forbidden');
    const ip = ipOf(req);
    if (wss.clients.size >= config.maxConnections || (perIp.get(ip) ?? 0) >= config.maxConnectionsPerIp) return refuse('503 Service Unavailable');
    wss.handleUpgrade(req, socket, head, (ws) => onConnection(ws, ip));
    return undefined;
  });

  function onConnection(ws, ip) {
    perIp.set(ip, (perIp.get(ip) ?? 0) + 1);
    let room = null;
    let member = null;
    let tokens = config.messagesPerSecond * 2; // "cubo" de mensajes: se rellena cada segundo
    let refill = Date.now();
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });

    const link = {
      send(msg) { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg)); },
      close(code, reason) { ws.close(code, reason); },
      get buffered() { return ws.bufferedAmount; },
    };
    const fail = (error, code = '') => link.send({ k: 'error', error, code });

    ws.on('message', (raw, binary) => {
      const now = Date.now();
      tokens = Math.min(config.messagesPerSecond * 2, tokens + ((now - refill) / 1000) * config.messagesPerSecond);
      refill = now;
      if (--tokens < 0) return ws.close(4008, 'demasiados mensajes');
      if (binary) return ws.close(4000, 'formato');
      let msg;
      try { msg = JSON.parse(raw); } catch { return ws.close(4000, 'formato'); }
      if (!msg || typeof msg !== 'object' || typeof msg.k !== 'string') return undefined;

      if (msg.k === 'ping') return link.send({ k: 'pong', t: Number(msg.t) || 0 });
      if (msg.k === 'leave') {
        if (member) room.leave(member);
        room = member = null;
        return link.send({ k: 'left' });
      }
      if (member) return member.link === link ? room.handle(member, msg) : undefined;
      if (!['create', 'join', 'resume'].includes(msg.k)) return undefined;

      // ---- todavía no está en ninguna sala ----
      const recent = (joins.get(ip) ?? []).filter((t) => now - t < 60000);
      if (recent.length >= config.joinsPerMinute) return fail('Demasiados intentos. Espera un minuto.', 'limite');
      joins.set(ip, [...recent, now]);
      if (msg.v !== PROTOCOL) return fail('Hay una versión nueva del juego: recarga la página.', 'version');

      if (msg.k === 'create') {
        if (rooms.size >= config.maxRooms) return fail('El servidor está lleno. Prueba dentro de un rato.', 'lleno');
        const save = msg.save ? validSave(msg.save) : null;
        if (msg.save && !save) return fail('Esa partida guardada no es válida en este servidor.', 'partida');
        room = new Room(newCode(), phys, { save, sign, onEmpty: (r) => { rooms.delete(r.code); config.log(`[${r.code}] cerrada (${rooms.size} salas)`); } });
        rooms.set(room.code, room);
        member = room.join(link, msg);
        config.log(`[${room.code}] creada (${rooms.size} salas)`);
        return undefined;
      }
      const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
      const target = rooms.get(code);
      if (msg.k === 'resume') {
        const m = target?.resume(link, msg.token);
        if (!m) return fail('Esa partida ya se ha cerrado. Lo conseguido está guardado: en «Partida en línea» podéis seguirla.', 'caducada');
        room = target;
        member = m;
        return undefined;
      }
      if (!target) return fail('No hay ninguna partida con ese código.', 'codigo');
      if (target.isFull) return fail('Esa partida ya está completa (4 jugadores).', 'llena');
      room = target;
      member = room.join(link, msg);
      return undefined;
    });

    ws.on('close', () => {
      const n = (perIp.get(ip) ?? 1) - 1;
      if (n > 0) perIp.set(ip, n); else perIp.delete(ip);
      if (member) room.disconnected(member, link);
      room = member = null;
    });
    ws.on('error', () => {}); // el "close" que viene después se encarga
  }

  // Conexiones muertas (cable desenchufado...): si no contestan en 10 s, fuera
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
    const now = Date.now();
    for (const [ip, list] of joins) if (list.every((t) => now - t > 60000)) joins.delete(ip);
  }, 10000);

  // Bucle con acumulador: medimos el tiempo real y damos los pasos de 1/60 s que quepan. Se duerme
  // hasta que toca el siguiente paso (o 50 ms si no hay salas), para gastar poca CPU
  let last = performance.now();
  let acc = 0;
  let loop = null;
  const run = () => {
    const now = performance.now();
    acc = Math.min(acc + (now - last) / 1000, 0.25);
    last = now;
    while (acc >= SIM_DT) {
      acc -= SIM_DT;
      for (const r of [...rooms.values()]) {
        try {
          r.tick();
        } catch (e) {
          // un fallo en una sala no debe tumbar las demás
          config.log(`[${r.code}] error: ${e.stack}`);
          r.broadcast({ k: 'error', error: 'La partida ha fallado y se ha cerrado.', code: 'fallo' });
          for (const m of [...r.members.values()]) try { r.leave(m); } catch { /* ya estaba rota */ }
          rooms.delete(r.code);
        }
      }
    }
    loop = setTimeout(run, rooms.size ? Math.max(1, (SIM_DT - acc) * 1000) : 50);
  };
  run();

  await new Promise((resolve, reject) => {
    http.once('error', reject);
    http.listen(config.port, config.host, resolve);
  });
  const { port } = http.address();
  config.log(`Halmar en marcha: http://${config.host === '0.0.0.0' ? 'localhost' : config.host}:${port}`);

  return {
    port, rooms, http, url: `http://127.0.0.1:${port}/`,
    async close() {
      clearTimeout(loop);
      clearInterval(heartbeat);
      for (const r of rooms.values()) r.sendSave(true); // que nadie pierda el progreso al apagar
      for (const ws of wss.clients) ws.close(1012, 'reinicio');
      setTimeout(() => { for (const ws of wss.clients) ws.terminate(); }, 500).unref();
      await new Promise((resolve) => { http.close(resolve); http.closeAllConnections?.(); });
    },
  };
}
