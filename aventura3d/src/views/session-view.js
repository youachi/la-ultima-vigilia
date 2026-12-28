// Mantiene en pantalla lo mismo que hay en la partida: crea un dibujo cuando aparece algo,
// lo mueve y lo quita cuando desaparece. Cada cosa se reconoce por su "id".
//
// La partida avanza en pasos de 1/60 s y el monitor dibuja a su propio ritmo (60, 144 Hz...).
// Para que no se vea a saltitos, se dibuja un punto intermedio entre los dos últimos pasos:
// remember() guarda dónde estaba todo antes de cada paso, y "alpha" (0..1) dice cuánto falta.

import { PlayerView } from './player-view.js';
import { NpcView } from './npc-view.js';
import { createEnemyView } from './enemy-view.js';
import { PickupView, ShotView } from './thing-views.js';
import { Dying } from './deaths.js';
import { isBoss } from '../sim/elites-data.js';

const HIDE_DISTANCE = 110; // más lejos, los enemigos ni se dibujan (medirían unos pocos píxeles)
export const CALM = new Set(['sleep', 'wander', 'idle']); // así están los enemigos que no han visto a nadie
const DANGER = 15;         // un enemigo alerta a esta distancia: se saca la espada
const MAKING = 3;          // ms por imagen para crear criaturas y vecinos (siempre cabe uno): varios de golpe la paran
const SLEEP_DISTANCE = 70; // más lejos, no se animan

export class SessionView {
  // onNew(objeto): para preparar lo recién creado (la bruma, por ejemplo)
  constructor(scene, npcDefs, onNew = () => {}) {
    this.scene = scene;
    this.onNew = onNew;
    this.players = new Map();
    this.enemies = new Map();
    this.shots = new Map();
    this.pickups = new Map();
    this.npcs = npcDefs.map((def) => (def.town ? null : new NpcView(scene, def))); // los de los caseríos, al acercarse
    this.dying = [];          // los que acaban de morir: su dibujo aún está cayendo (deaths.js)
    this.gone = new Set();    // y sus id: en línea la partida los sigue mandando un instante
    this.onFx = null;         // quién hace el polvo y las chispas que piden los enemigos (game.js)
    this.eye = null;          // desde dónde se mira, si no es desde el jugador
    this.bare = false;        // sin monedas ni corazones a la vista: en una escena distraen
    this.puppet = null;       // una criatura que actúa en una escena: { type, mode, modeT } (film.js)
    this.spent = 0;           // ms gastados en esta imagen en crear
    this.before = new Map(); // id de cosa -> posición en el paso anterior
    this.point = { x: 0, y: 0, z: 0 };
  }

  // Partida nueva: los enemigos y objetos de la anterior ya no valen
  reset() {
    for (const map of [this.enemies, this.shots, this.pickups]) {
      for (const v of map.values()) v.remove();
      map.clear();
    }
    for (const d of this.dying) d.remove();
    this.dying = [];
    this.gone.clear();
    this.before.clear();
  }

  remember(s) {
    const { before } = this;
    const keep = (prefix, id, o) => {
      const k = prefix + id;
      const b = before.get(k);
      if (b) { b.x = o.x; b.y = o.y; b.z = o.z; } else before.set(k, { x: o.x, y: o.y, z: o.z });
    };
    for (const [id, p] of s.players) keep('p', id, p.pos);
    for (const e of s.enemies) keep('e', e.id, e.pos);
    for (const t of s.shots) keep('s', t.id, t.pos);
    if (before.size > 600) before.clear(); // ids de cosas que ya no existen
  }

  // Posición intermedia. Un salto grande (viaje, reaparición) no se suaviza.
  between(key, pos, alpha) {
    const b = this.before.get(key);
    const o = this.point;
    if (!b || Math.abs(b.x - pos.x) + Math.abs(b.z - pos.z) > 3) { o.x = pos.x; o.y = pos.y; o.z = pos.z; return o; }
    o.x = b.x + (pos.x - b.x) * alpha;
    o.y = b.y + (pos.y - b.y) * alpha;
    o.z = b.z + (pos.z - b.z) * alpha;
    return o;
  }

  makeEnemy(e) {
    const v = Object.assign(createEnemyView(e.type, this.scene), { onFx: this.onFx });
    this.enemies.set(e.id, v);
    return v.root;
  }

  makeShot(s) { return new ShotView(this.scene, s); }

  // Ha muerto: deja de seguir a la partida y cae por su cuenta. how: ver deaths.js
  die(id, type, how) {
    this.gone.add(id);
    const v = this.enemies.get(id);
    if (!v) return null;
    this.enemies.delete(id);
    if (!v.root.visible || !v.ready) { v.remove(); return null; }
    const d = new Dying(v, type, v.last, how);
    this.dying.push(d);
    return d;
  }

  sync(map, list, create) {
    const alive = new Set();
    for (const o of list) {
      alive.add(o.id);
      if (!map.has(o.id)) {
        const v = create(o);
        map.set(o.id, v);
        this.onNew(v.root ?? v.mesh);
      }
    }
    for (const [id, v] of map) if (!alive.has(id)) { v.remove(); map.delete(id); }
  }

  // Crea los que faltan y se verían, primero los más cercanos, hasta gastar el tiempo de esta imagen; el resto, en las
  // siguientes. missing: [[distancia, crear], ...]. Lo que está a distancia 0 no espera
  make(missing) {
    for (const [d, create] of missing.sort((a, b) => a[0] - b[0])) {
      if (d > 0 && this.spent >= MAKING) return;
      const start = performance.now();
      this.onNew(create());
      this.spent += performance.now() - start;
    }
  }

  update(dt, s, alpha = 1) {
    this.spent = 0;
    const me = this.eye ?? s.me.pos; // en una escena de cámara se mira desde otro sitio
    // jugadores (si alguien cambia de aspecto en la sala de espera, se rehace)
    for (const [id, v] of this.players) {
      const p = s.players.get(id);
      if (p && v.look !== (p.look ?? 0)) { v.remove(); this.players.delete(id); }
    }
    this.sync(this.players, s.players.values(), (p) => new PlayerView(this.scene, p, { own: p.id === s.me.id }));
    for (const [id, p] of s.players) {
      const v = this.players.get(id);
      v.own = p.id === s.me.id;
      const at = this.between('p' + id, p.pos, alpha);
      v.update(dt, p, { x: at.x - p.pos.x + (v.own ? s.offset.x : 0), y: at.y - p.pos.y + (v.own ? s.offset.y : 0), z: at.z - p.pos.z + (v.own ? s.offset.z : 0) },
        s.enemies.some((e) => !CALM.has(e.mode) && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < DANGER));
    }

    this.dying = this.dying.filter((d) => { const on = d.update(dt); if (!on) d.remove(); return on; });
    const missing = [];
    const alive = new Set();
    for (const e of s.enemies) {
      alive.add(e.id);
      if (this.enemies.has(e.id) || this.gone.has(e.id)) continue;
      const d = Math.hypot(e.pos.x - me.x, e.pos.z - me.z);
      if (d < HIDE_DISTANCE) missing.push([this.puppet?.type === e.type || isBoss(e.type) ? 0 : d, () => this.makeEnemy(e)]);
    }
    for (const [id, v] of this.enemies) if (!alive.has(id)) { v.remove(); this.enemies.delete(id); }
    this.make(missing);
    for (const e of s.enemies) {
      const v = this.enemies.get(e.id);
      if (!v) continue; // aún no se le ha visto
      const d = Math.hypot(e.pos.x - me.x, e.pos.z - me.z);
      v.root.visible = d < HIDE_DISTANCE;
      if (d < SLEEP_DISTANCE) {
        const t = this.turn(v, dt, d);
        v.last = e;
        if (t) v.update(t, this.puppet?.type === e.type ? { ...e, pos: e.pos, ...this.puppet } : e);
        const at = this.between('e' + e.id, e.pos, alpha);
        v.root.position.set(at.x, at.y, at.z);
      } else v.root.position.set(e.pos.x, e.pos.y, e.pos.z);
    }

    this.sync(this.shots, s.shots, (t) => this.makeShot(t));
    for (const t of s.shots) {
      const v = this.shots.get(t.id);
      v.update(dt, t);
      const at = this.between('s' + t.id, t.pos, alpha);
      v.mesh.position.set(at.x, at.y, at.z);
    }

    this.sync(this.pickups, s.pickups, (i) => new PickupView(this.scene, i));
    for (const i of s.pickups) {
      const v = this.pickups.get(i.id);
      if (i.kind === 'light' && this.dying.some((d) => d.home)) { v.mesh.visible = false; continue; } // aún va por el aire
      if (Math.hypot(i.pos.x - me.x, i.pos.z - me.z) < HIDE_DISTANCE) v.update(dt, i);
      else v.mesh.visible = false;
      if (this.bare) v.mesh.visible = false;
    }
    this.updateNpcs(dt, s);
  }

  updateNpcs(dt, s) {
    const me = this.eye ?? s.me.pos;
    const missing = [];
    s.npcs.forEach((n, i) => {
      const d = this.npcs[i] ? Infinity : Math.hypot(n.pos.x - me.x, n.pos.z - me.z);
      if (d < HIDE_DISTANCE) missing.push([d, () => (this.npcs[i] = new NpcView(this.scene, n.def)).model.root]);
    });
    this.make(missing);
    s.npcs.forEach((n, i) => {
      const d = Math.hypot(n.pos.x - me.x, n.pos.z - me.z);
      const near = d < HIDE_DISTANCE;
      if (!this.npcs[i]) return; // aún no se le ha visto
      this.npcs[i].model.root.visible = near;
      const t = near && this.turn(this.npcs[i], dt, d);
      if (t) this.npcs[i].update(t, n);
    });
  }

  // De lejos no hace falta mover los huesos en cada imagen. Devuelve el tiempo que toca avanzar, o 0
  turn(v, dt, d) {
    v.owed = (v.owed ?? 0) + dt;
    if (v.owed < (d < 22 ? 0 : d < 50 ? 1 / 45 : 1 / 20)) return 0;
    const t = v.owed;
    v.owed = 0;
    return t;
  }
}
