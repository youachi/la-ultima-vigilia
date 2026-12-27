// Arnés de pruebas: monta el juego completo (reglas, física, enemigos, diálogos y guardado)
// sin dibujar nada, y permite "jugar" pulsando acciones durante unos segundos.

import { installFakeDom } from './fake-dom.mjs';

export const dom = installFakeDom();

const THREE = await import('three');
const { generateTrees, generateRocks, buildSolids } = await import('../../src/sim/world-gen.js');
const { Physics } = await import('../../src/sim/physics.js');
const { Game } = await import('../../src/game.js');

export const DT = 1 / 60;
export const text = (id) => document.getElementById(id).textContent;

// Mundo sólido compartido (tarda ~1 s en generarse)
let solids = null;
export function makePhysics() {
  solids ??= buildSolids(generateTrees(), generateRocks());
  return new Physics(solids);
}

export const silentSfx = new Proxy({}, { get: () => () => {} });

// Mando de mentira con la misma forma que input.js
export class FakeInput {
  constructor() {
    this.yaw = 0;
    this.pitch = -0.28;
    this.zoom = 6;
    this.down = new Set();
    this.pressed = new Set();
    this.released = new Set();
  }
  isDown(a) { return this.down.has(a); }
  wasPressed(a) { return this.pressed.has(a); }
  wasReleased(a) { return this.released.has(a); }
  move() {
    const x = (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0);
    const z = (this.isDown('back') ? 1 : 0) - (this.isDown('forward') ? 1 : 0);
    const len = Math.hypot(x, z) || 1;
    return { x: x / len, z: z / len };
  }
  endStep() { this.pressed.clear(); this.released.clear(); }
}

// intro: true para que la partida nueva empiece con la apertura (las demás pruebas van directas a jugar)
export function makeGame({ keepSave = false, intro = false } = {}) {
  if (!keepSave) localStorage.clear();
  const input = new FakeInput();
  const world = { phys: makePhysics(), follow() {}, setInside() {}, setHours() {}, setLighthouse() {} };
  const game = new Game({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), world, input, sfx: silentSfx });
  game.skipIntro = !intro;

  let frames = 0;
  const api = {
    game,
    input,
    get sim() { return game.session.sim; },
    // un paso de juego; de vez en cuando también se "dibuja", para probar que las vistas no fallan
    step() {
      game.update(DT);
      if (frames++ % 20 === 0) game.draw(DT * 20);
    },
    // avanza n segundos; "each" se llama en cada paso y puede devolver true para parar
    run(seconds, each) {
      const steps = Math.round(seconds / DT);
      for (let i = 0; i < steps; i++) {
        if (each?.(i) === true) return true;
        api.step();
      }
      return false;
    },
    press(action) {
      input.pressed.add(action);
      api.step();
    },
    hold(...actions) { input.down = new Set(actions); },
    release() { input.down.clear(); },
    // coloca a Maren en un punto, quieta y sin invulnerabilidad
    place(x, z) { game.player.respawn(x, z); },
    // al lado de un vecino, por donde haya suelo libre (Lena pasea junto al pozo, y encima del pozo no vale)
    placeBeside(n, d = 1.4) {
      const { phys } = game.session;
      for (let i = 0; i < 12; i++) {
        const p = { x: n.pos.x + Math.sin(i * 0.524) * d, z: n.pos.z + Math.cos(i * 0.524) * d };
        p.y = phys.standAt(p.x, p.z);
        const free = { ...p };
        phys.pushOut(free, 0.35, 1.8);
        if (Math.abs(p.y - n.pos.y) < 0.5 && Math.hypot(free.x - p.x, free.z - p.z) < 0.05) { api.place(p.x, p.z); return; }
      }
      throw new Error(`no hay sitio junto a ${n.name}`);
    },
    lookAt(x, z) {
      const p = game.player.pos;
      input.yaw = Math.atan2(-(x - p.x), -(z - p.z));
    },
    // camina hasta (x, z). Devuelve la distancia final
    walkTo(x, z, { seconds = 60, near = 1, sprint = false, jump = false } = {}) {
      api.hold('forward', ...(sprint ? ['sprint'] : []));
      api.run(seconds, (i) => {
        api.lookAt(x, z);
        if (jump && i % 40 === 0) input.pressed.add('jump');
        const p = game.player.pos;
        return Math.hypot(p.x - x, p.z - z) < near || game.state !== 'play';
      });
      api.release();
      const p = game.player.pos;
      return Math.hypot(p.x - x, p.z - z);
    },
    // quita los enemigos de la isla (los de la cripta no molestan)
    clearEnemies() {
      const { sim } = api;
      for (const s of sim.spawns) if (!s.room) s.enemy = null;
      sim.enemies = sim.enemies.filter((e) => e.pos.x > 1500);
    },
    addEnemy(type, x, z) { return api.sim.addEnemy(type, x, z); },
  };
  return api;
}

// Partida nueva ya empezada
export function startedGame(options) {
  const g = makeGame(options);
  g.press('start');
  return g;
}
