// Menú de trucos, para volar y revisar la isla. Se abre con F2 y se maneja con los números, así no hay
// que soltar el ratón. Solo en solitario. Al usar el primer truco se guarda la partida tal como está y
// deja de guardarse hasta volver al título: lo que se toque volando no la estropea.

import { PLACES } from './sim/places-data.js';
import { CAMPFIRES } from './sim/campfires.js';
import { WORLD } from './sim/world-data.js';
import { VOLCANO } from './sim/volcano.js';
import { WATER_LEVEL } from './sim/config.js';
import { terrainHeight } from './sim/terrain.js';
import { DUNGEON, inDungeon } from './sim/dungeon-data.js';
import * as ui from './ui.js';

const SPEEDS = [15, 40, 100]; // metros por segundo al volar; con la tecla de correr, el triple
const EDGE = 800;             // hasta dónde se puede volar desde el centro de la isla
const ABOVE = 30;             // a qué altura se llega al viajar volando
const STOPS = [
  { name: 'Aldea de Halmar', ...WORLD.start },
  ...WORLD.lighthouses.map((l) => ({ name: l.name ?? 'Faro', x: l.x, z: l.z + 12 })),
  ...CAMPFIRES.map((f) => ({ name: f.name, x: f.x, z: f.z + 3 })),
  { name: VOLCANO.name, x: VOLCANO.x, z: VOLCANO.z + VOLCANO.lavaR + 5 },
  ...PLACES.map((p) => ({ name: p.name, x: p.x, z: p.z + 4 })),
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Cheats {
  constructor(game) {
    this.game = game;
    this.open = false;
    this.stop = -1;
    this.pace = 1;
    this.reset();
  }

  reset() { this.fly = this.god = this.clear = this.falling = this.used = false; this.draw(); }

  // Una tecla del menú. Devuelve true si era suya
  key(code) {
    const { game } = this;
    if (code === 'F2') {
      if (game.session.online) ui.toast('Los trucos solo funcionan en solitario');
      else { this.open = !this.open; this.draw(); }
      return true;
    }
    const act = this.open && game.state === 'play' && !game.session.online && this.actions()[code.replace(/^Digit|^Numpad/, '')];
    if (!act) return false;
    if (!this.used) { game.trySave(true); this.used = true; }
    act();
    this.draw();
    return true;
  }

  actions() {
    const { sim } = this.game.session;
    return {
      1: () => { this.fly = !this.fly; this.falling = !this.fly; },
      2: () => { this.pace = (this.pace + 1) % SPEEDS.length; },
      3: () => { this.god = !this.god; },
      4: () => { this.clear = !this.clear; },
      5: () => { sim.hours = (Math.floor(sim.hours / 3) * 3 + 3) % 24; },
      6: () => this.travel(-1),
      7: () => this.travel(1),
    };
  }

  travel(step) {
    const { game } = this;
    this.stop = this.stop < 0 && step < 0 ? STOPS.length - 1 : (this.stop + step + STOPS.length) % STOPS.length;
    const s = STOPS[this.stop];
    const p = game.player;
    p.respawn(s.x, s.z);
    if (this.fly) p.pos.y += ABOVE;
    game.cameraRig.smooth = null;
    game.lockId = null;
    ui.showBanner(s.name);
  }

  // Antes del paso de la partida: con trucos nada hiere, y al volar las teclas no mueven a Maren
  before(cmd) {
    const { sim } = this.game.session;
    if (!sim || !this.used) return cmd;
    if (this.falling && this.game.player.onGround) this.falling = false;
    if (this.fly || this.god || this.falling) sim.hurtPlayer = () => false;
    else delete sim.hurtPlayer;
    if (!this.fly) return cmd;
    this.from = { ...this.game.player.pos };
    return { ...cmd, mx: 0, mz: 0, b: 0 };
  }

  // Después del paso: se vuela hacia donde se mira, atravesando lo que haya
  after(dt) {
    if (!this.fly || !this.from) return;
    const { input, player: p, session } = this.game;
    const v = SPEEDS[this.pace] * (input.isDown('sprint') ? 3 : 1) * dt;
    const m = input.move();
    const [sin, cos] = [Math.sin(input.yaw), Math.cos(input.yaw)];
    const flat = m.z * Math.cos(input.pitch);
    const up = (input.isDown('jump') ? 1 : 0) - (input.isDown('roll') ? 1 : 0) - m.z * Math.sin(input.pitch);
    const f = this.from;
    const under = inDungeon(f.x);
    let x = f.x + (cos * m.x + sin * flat) * v;
    let z = f.z + (-sin * m.x + cos * flat) * v;
    if (under) x = Math.max(x, DUNGEON.minX + 1);
    else { x = clamp(x, -EDGE, Math.min(EDGE, DUNGEON.minX - 1)); z = clamp(z, -EDGE, EDGE); }
    const floor = under ? DUNGEON.floor : Math.max(terrainHeight(x, z), WATER_LEVEL) + 0.1;
    // si la partida acaba de llevarla a otra parte (una puerta, una escalera), manda la partida
    if (session.me !== p || Math.hypot(p.pos.x - f.x, p.pos.z - f.z) > 20) return;
    Object.assign(p.pos, { x, y: clamp(f.y + up * v, floor, 400), z });
    Object.assign(p.body, { vy: 0, onGround: false, swimming: false });
    p.stamina = p.staminaMax;
    p.speed = 0;
    if (m.x || m.z) p.facing = Math.atan2(-(cos * m.x + sin * m.z), sin * m.x - cos * m.z);
  }

  draw() {
    if (typeof document === 'undefined' || !document.body?.append) return;
    if (!this.panel) {
      if (!this.open) return;
      this.panel = document.createElement('div');
      this.panel.id = 'cheats';
      document.body.append(this.panel);
    }
    this.panel.hidden = !this.open;
    if (!this.open) return;
    const on = (v) => (v ? 'SÍ' : 'no');
    const { sim } = this.game.session;
    this.panel.textContent = [
      'TRUCOS (F2 para cerrar)',
      `1  Volar y atravesar paredes: ${on(this.fly)}`,
      `2  Velocidad de vuelo: ${SPEEDS[this.pace]} m/s`,
      `3  Invencible: ${on(this.god)}`,
      `4  Quitar la niebla: ${on(this.clear)}`,
      `5  Adelantar la hora: ${sim ? `${Math.floor(sim.hours)}:00` : ''}`,
      `6 / 7  Ir al sitio anterior / siguiente${this.stop < 0 ? '' : `: ${STOPS[this.stop].name} (${this.stop + 1} de ${STOPS.length})`}`,
      '',
      'Al volar: saltar sube, voltereta baja, correr acelera.',
      this.used ? 'La partida no se guarda hasta que vuelvas al título.' : 'Al usar un truco, la partida deja de guardarse.',
    ].join('\n');
  }
}
