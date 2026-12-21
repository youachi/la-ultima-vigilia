// Arnés de pruebas: monta el juego completo (reglas, física, enemigos, diálogos y guardado)
// sin dibujar nada, y permite "jugar" pulsando acciones durante unos segundos.

import { installFakeDom } from './fake-dom.mjs';

export const dom = installFakeDom();

const THREE = await import('three');
const { generateTrees, generateRocks, buildSolids } = await import('../../src/world-gen.js');
const { Physics } = await import('../../src/physics.js');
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
  }
  isDown(a) { return this.down.has(a); }
  wasPressed(a) { return this.pressed.has(a); }
  endStep() { this.pressed.clear(); }
}

export function makeGame({ keepSave = false } = {}) {
  if (!keepSave) localStorage.clear();
  const input = new FakeInput();
  const world = { phys: makePhysics(), cameraColliders: [], follow() {} };
  const game = new Game({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), world, input, sfx: silentSfx });

  const api = {
    game,
    input,
    // avanza n segundos; "each" se llama en cada paso y puede devolver true para parar
    run(seconds, each) {
      const steps = Math.round(seconds / DT);
      for (let i = 0; i < steps; i++) {
        if (each?.(i) === true) return true;
        game.update(DT);
      }
      return false;
    },
    press(action) {
      input.pressed.add(action);
      game.update(DT);
    },
    hold(...actions) { input.down = new Set(actions); },
    release() { input.down.clear(); },
    // coloca a Tavi en un punto, quieta y sin invulnerabilidad
    place(x, z) { game.player.respawn(x, z); },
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
    clearEnemies() {
      for (const e of game.enemies) e.remove();
      game.enemies = [];
    },
  };
  return api;
}

// Partida nueva ya empezada
export function startedGame(options) {
  const g = makeGame(options);
  g.press('start');
  return g;
}
