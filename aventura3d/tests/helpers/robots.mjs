// Jugadores automáticos para probar el modo en línea sin navegador: usan el mismo código de red
// que el juego (Connection + NetSession) contra un servidor de verdad.
//
// BadSocket imita una red mala. El WebSocket de verdad va sobre TCP: si se pierde un paquete no
// desaparece, sino que hay que reenviarlo y TODO lo que viene detrás espera. Eso es lo que se
// imita con loss (probabilidad) y rto (espera del reenvío). Además, con drop: true, se tiran de
// verdad las órdenes y las fotos de la partida, que es todavía peor que la realidad.

import { WebSocket } from 'ws';
import { startServer } from '../../server/server.js';
import { Connection } from '../../src/net/connection.js';
import { NetSession } from '../../src/net/net-session.js';
import { Physics } from '../../src/sim/physics.js';
import { generateTrees, generateRocks, buildSolids } from '../../src/sim/world-gen.js';
import { SIM_DT } from '../../src/sim/config.js';
import { NO_CMD } from '../../src/sim/player.js';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let shared = null;
export const physics = () => (shared ??= new Physics(buildSolids(generateTrees(), generateRocks())));

export async function testServer(options = {}) {
  return startServer({ port: 0, host: '127.0.0.1', log: () => {}, saveSecret: 'clave-de-prueba', joinsPerMinute: 1000, maxConnectionsPerIp: 50, ...options });
}

export function badSocket({ latency = 0, loss = 0, rto = 220, drop = false } = {}) {
  return class BadSocket {
    constructor(url) {
      this.real = new WebSocket(url);
      this.free = { up: 0, down: 0 };
      this.line = { up: [], down: [] }; // cola de entrega: siempre en orden, como TCP
      this.real.on('open', () => setTimeout(() => this.onopen?.(), latency));
      this.real.on('message', (data) => this.pass('down', String(data), (d) => this.onmessage?.({ data: d })));
      this.real.on('close', (code) => setTimeout(() => this.onclose?.({ code }), latency / 2));
      this.real.on('error', () => this.onerror?.());
    }
    get readyState() { return this.real.readyState; }
    pass(way, data, deliver) {
      const lost = Math.random() < loss;
      if (lost && drop && /^\{"k":"(s|in)"/.test(data)) return;
      const now = performance.now();
      // entrega en orden: nadie adelanta al paquete que se está reenviando
      const at = Math.max(this.free[way], now + latency / 2 + (lost ? rto : 0));
      this.free[way] = at;
      this.line[way].push(() => deliver(data));
      setTimeout(() => this.line[way].shift()(), at - now); // le toca al primero de la cola
    }
    send(data) { this.pass('up', data, (d) => { if (this.real.readyState === 1) this.real.send(d); }); }
    // como un WebSocket real: antes de cerrar entrega lo que ya se había enviado
    close() { this.pass('up', '', () => this.real.close()); }
    terminate() { this.real.terminate(); }
  };
}

export class Robot {
  constructor(server, { name = 'Robot', look = 0, network = {} } = {}) {
    this.profile = { name, look };
    this.log = [];
    this.events = [];
    this.save = null;
    // server.ws: dirección de un servidor de fuera (el publicado); si no, el de la prueba
    this.connection = new Connection(server.ws ?? `ws://127.0.0.1:${server.port}/ws`, {
      WebSocketClass: badSocket(network),
      onMessage: (m) => {
        if (m.k === 'save') this.save = { data: m.data, sig: m.sig };
        this.session.receive(m);
      },
      onState: (s, reason) => this.log.push(reason ? `${s}: ${reason}` : s),
    });
    this.session = new NetSession(physics(), this.connection);
    this.think = () => NO_CMD;
    let last = performance.now();
    let acc = 0;
    this.timer = setInterval(() => {
      const now = performance.now();
      acc = Math.min(acc + (now - last) / 1000, 0.25);
      last = now;
      while (acc >= SIM_DT) {
        acc -= SIM_DT;
        this.session.update(SIM_DT, this.session.me ? this.think(this.session, this) : NO_CMD);
        this.events.push(...this.session.takeEvents());
      }
    }, 5);
  }
  get me() { return this.session.me; }
  create(save) { this.connection.create(this.profile, save); return this.settled(); }
  join(code) { this.connection.join(code, this.profile); return this.settled(); }
  // espera a estar dentro (true) o a que digan que no (false)
  async settled() {
    await this.until(() => this.connection.state !== 'conectando');
    return this.connection.state === 'dentro';
  }
  get code() { return this.connection.seat?.code; }
  async until(cond, ms = 8000) {
    const end = performance.now() + ms;
    while (!cond()) {
      if (performance.now() > end) return false;
      await sleep(10);
    }
    return true;
  }
  stop() {
    clearInterval(this.timer);
    this.connection.finish();
  }
}

// Si una prueba falla a medias, sus robots siguen encendidos y el proceso no terminaría nunca.
// Los archivos de pruebas llaman a esto después de cada una.
const running = new Set();
export function stopRobots() {
  for (const r of running) r.stop();
  running.clear();
}

// Sala con n robots ya empezada
export async function party(server, n, options = {}) {
  const robots = [];
  for (let i = 0; i < n; i++) robots.push(new Robot(server, { name: `R${i + 1}`, look: i, ...options }));
  for (const r of robots) running.add(r);
  await robots[0].create(options.save);
  for (const r of robots.slice(1)) await r.join(robots[0].code);
  robots[0].session.start();
  for (const r of robots) await r.until(() => r.session.buffer.length > 3);
  return { robots, room: server.rooms.get(robots[0].code), stop: () => robots.forEach((r) => r.stop()) };
}
