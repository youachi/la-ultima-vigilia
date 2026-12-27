// El robot de «horas.mjs», que juega dentro del navegador: primero la historia entera, como un jugador, y después vive en
// la isla (de hoguera en hoguera, a los lugares con enemigos, y de vez en cuando a la aldea, a hablar y a mirar el mapa).
// Además apunta cada fotograma lento con lo que estaba haciendo el juego.

import { Bot } from './bot.mjs';
import { MAIN_QUEST } from '../../src/sim/quests-data.js';
import { PLACES } from '../../src/sim/places-data.js';
import { CAMPFIRES, fireFlag, travelBlock } from '../../src/sim/campfires.js';
import { GOODS } from '../../src/sim/shop-data.js';

const SLOW = 50; // ms
const MAIN = MAIN_QUEST.steps;

class Resident extends Bot {
  constructor(game) {
    super(game.session);
    this.game = game;
    this.trips = 0;
    this.carried = 0;
    this.until = 0;
    this.wait = 0;
  }

  // Lo llama el juego en cada paso, en vez de leer las teclas
  quest(step) { if (!this.living) super.quest(step); }

  think() {
    const { s, game } = this;
    const over = MAIN.every(({ done }) => (done.flag ? s.flags.has(done.flag) : s.talked.has(done.talked)));
    if (over && !this.living) this.live();
    const cmd = super.think();
    if (!this.living || !s.me.active || cmd.mx || cmd.mz || cmd.b) return cmd;
    this.next(game);
    return this.move();
  }

  live() {
    const { sim } = this.s;
    this.living = true;
    this.lived = performance.now();
    for (const f of CAMPFIRES) sim.setFlag(fireFlag(f.id));
    for (const g of GOODS) sim.setFlag(g.flag);
  }

  next(game) {
    const { s } = this;
    const { me } = s;
    const near = (o) => Math.hypot(o.x - me.pos.x, o.z - me.pos.z);
    if (this.goal && this.t < this.until && near(this.goal) > 3) { this.run = true; this.go = this.goal; return; }
    if (this.friend && this.t < this.until) { this.use('talk', this.villager(this.friend)); return; }
    if (travelBlock(me, s)) {
      if (++this.wait < 40 * 60) return;
      this.carried++; // no sabe salir del agua ni rodear un muro
      s.sim.moveTo(me, 0, 38, 0);
    }
    this.wait = 0;
    this.goal = null;
    this.friend = null;
    this.trips++;
    if (this.trips % 4 === 0) {
      game.setState('map');
      game.journey('aldea');
      this.friend = s.npcs[(this.trips / 4) % s.npcs.length].id;
      this.until = this.t + 40 * 60;
      return;
    }
    game.setState('map');
    game.journey(CAMPFIRES[this.trips % CAMPFIRES.length].id);
    this.goal = PLACES.filter((q) => near(q) > 15).sort((a, b) => near(a) - near(b))[this.trips % 3];
    this.until = this.t + 100 * 60;
  }
}

export function start(speed = 1) {
  const { __game: game, __world: world, __postfx: postfx, __renderer: renderer } = window;
  const bot = new Resident(game);
  const { input } = game;
  const log = { slow: [], gaps: [], cpus: [], falls: 0 };

  game.command = () => {
    const cmd = bot.think();
    // la cámara gira detrás de él, como la llevaría una persona
    let turn = (cmd.aim - input.yaw) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    input.yaw += turn * 0.06;
    return cmd;
  };

  // cuánto tarda cada parte del fotograma
  let parts = {};
  let events = [];
  const time = (o, method, name) => {
    const fn = o[method];
    o[method] = function timed(...a) {
      const t = performance.now();
      try { return fn.apply(this, a); } finally { parts[name] = (parts[name] ?? 0) + performance.now() - t; }
    };
  };
  time(game, 'update', 'pasos');
  time(game, 'draw', 'vista');
  time(game, 'trySave', 'guardar');
  time(world, 'update', 'mundo');
  time(world.atmosphere, 'patchScene', 'bruma');
  time(postfx, 'render', 'dibujo');
  const { onEvent } = game;
  game.onEvent = function noted(e) { events.push(e.t); return onEvent.call(this, e); };
  let state = '';
  let stateT = 0;
  let last = performance.now();
  let before = {};
  let skip = 2;
  let owed = 0;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (fn) => raf((now) => {
    const t = performance.now();
    parts = {};
    events = [];
    // pasos de más, repartidos según el tiempo que ha pasado de verdad
    owed += Math.min(t - last, 100) * 0.06 * (speed - 1);
    for (; owed >= 1; owed--) game.update(1 / 60);
    fn(now);
    const cpu = performance.now() - t;
    const gap = t - last;
    last = t;
    const info = { programas: renderer.info.programs.length, geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures, MB: Math.round(performance.memory.usedJSHeapSize / 1e6) };
    if (skip > 0) { skip--; return; }
    log.gaps.push(gap);
    log.cpus.push(cpu);
    const { pos } = game.player;
    // el hueco es del fotograma anterior: se apunta con lo que hizo él
    if (gap > SLOW || cpu > SLOW) {
      log.slow.push({ s: Math.round(t / 1000), hueco: Math.round(gap), cpu: Math.round(cpu), antes: before.cpu,
        partes: Object.fromEntries(Object.entries(parts).filter(([, v]) => v > 3).map(([k, v]) => [k, Math.round(v)])),
        partesAntes: before.parts, estado: `${before.state}>${game.state}`, sucesos: [...(before.events ?? []), ...events], x: Math.round(pos.x), z: Math.round(pos.z), hora: +game.session.hours.toFixed(1), antesInfo: before.info, info });
    }
    before = { cpu: Math.round(cpu), info, state: game.state, events, parts: Object.fromEntries(Object.entries(parts).filter(([, v]) => v > 3).map(([k, v]) => [k, Math.round(v)])) };

    // lo que no es jugar: leer, levantarse tras caer y cerrar la escena final
    if (game.state !== state) { state = game.state; stateT = t; }
    const waited = t - stateT;
    if (state === 'dialog' && waited > 700) { input.pressed.add('start'); stateT = t; }
    if (state === 'ending' && waited > 8000) input.pressed.add('start');
    if (state === 'gameover' && waited > 2000) { log.falls++; input.pressed.add('start'); stateT = t; }
    if (state === 'pause' && waited > 2000) input.pressed.add('start');
  });

  window.__robot = {
    // el tirón de limpiar la memoria es de la prueba, no del juego: se empieza a contar después
    resume() { log.gaps = []; log.cpus = []; log.slow = []; last = performance.now(); skip = 2; },
    // lo medido desde la última vez
    take() {
      const stat = (a) => {
        const v = [...a].sort((p, q) => p - q);
        const at = (q) => +(v[Math.min(v.length - 1, Math.floor(v.length * q))] ?? 0).toFixed(1);
        return { p50: at(0.5), p95: at(0.95), p99: at(0.99), peor: at(1) };
      };
      const { sim } = game.session;
      const step = MAIN.findIndex(({ done }) => (done.flag ? !sim.flags.has(done.flag) : !sim.talked.has(done.talked)));
      const r = { estado: game.state, historia: bot.living ? 'hecha' : `${step}/${MAIN.length}`, viajes: bot.trips, llevado: bot.carried, caidas: log.falls,
        bajas: Object.values(sim.kills).reduce((a, b) => a + b, 0), fotogramas: log.gaps.length, hueco: stat(log.gaps), cpu: stat(log.cpus), lentos: log.slow,
        geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures, programas: renderer.info.programs.length, enemigos: sim.enemies.length };
      log.gaps = [];
      log.cpus = [];
      log.slow = [];
      return r;
    },
  };
}
