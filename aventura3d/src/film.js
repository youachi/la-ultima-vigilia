// El "director" de las escenas de cámara: va pasando planos (SHOTS) y dice dónde está la cámara, qué
// hora es, cuánta niebla hay y qué texto toca. Lo usan la apertura (intro.js) y el fondo del menú
// principal (title-film.js). Un plano es así (solo seconds, hours, cam y look son obligatorios):
//
//   seconds   lo que dura                     hours, fog   [al empezar, al acabar]
//   cam       puntos por los que pasa la cámara (hace una curva suave por todos)
//   look      puntos a los que mira           fov          [al empezar, al acabar], en grados
//   fade      [segundos de aclarar desde negro, segundos de fundir a negro]
//   dim       penumbra: negro que queda por encima todo el plano (0..1)
//   lamp      función del tiempo: fuerza del faro (0 = apagado)
//   clear     cielo despejado (0..1)          boat         { x, z, turn, drift, roll, lamp } barco (roll: cuánto cabecea; lamp: función, su farol)
//   low       lo más cerca del suelo que puede ir la cámara (0,35 m)
//   walk      { from, to, seconds } por dónde anda Maren     sway: cuánto tiembla la cámara
//   cast      [{ id, x, z, facing, talks }] vecinos que salen en el plano, colocados a mano
//   floor     altura del suelo si el plano es bajo tierra (entonces se ve la cripta y no la isla)
//   puppet    función del tiempo: lo que hace la criatura del plano ({ type, mode, modeT })
//   cues      [{ t, text | sfx | title | bars }] lo que pasa en cada momento
//
// Un punto es [x, altura sobre el suelo o el agua, z], { maren: [x, altura, z] } si va con ella, o
// 'play' (donde estará la cámara al jugar).

import * as THREE from 'three';
import { terrainHeight } from './sim/terrain.js';
import { WATER_LEVEL } from './sim/config.js';

const ground = (x, z) => Math.max(terrainHeight(x, z), WATER_LEVEL);
const smooth = (t) => t * t * (3 - 2 * t);
const clamp = (t) => Math.min(1, Math.max(0, t));
const mix = ([a, b = a], k) => a + (b - a) * k;

export class Film {
  constructor(shots, { loop = false } = {}) {
    this.shots = shots;
    this.loop = loop;
    this.at = new THREE.Vector3();    // a dónde mira ahora la cámara
    this.play = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
    this.maren = { x: 0, y: 0, z: 0, facing: 0, speed: 0 };
    this.points = Array.from({ length: 8 }, () => new THREE.Vector3());
    this.curve = new THREE.CatmullRomCurve3([], false, 'centripetal');
    this.restart();
  }

  restart() { this.t = 0; this.time = 0; this.shot = 0; this.text = ''; this.enter(); }

  enter() { this.left = [...(this.current.cues ?? [])]; this.walk(0); }

  get current() { return this.shots[this.shot]; }
  get last() { return !this.loop && this.shot === this.shots.length - 1; }
  get part() { return clamp(this.t / this.current.seconds); }
  get hours() { return mix(this.current.hours, this.part); }
  get fog() { return mix(this.current.fog ?? [1], this.part); }
  get floor() { return this.current.floor; }
  get puppet() { return this.current.puppet?.(this.t) ?? null; }
  get cast() { return this.current.cast ?? null; }
  get stage() { const s = this.current; return { lamp: s.lamp?.(this.t) ?? 0, clear: s.clear ?? 0, boat: s.boat ?? null, t: this.t }; }

  // Negro que tapa la imagen: 1 = todo negro
  get veil() {
    const [open = 0, close = 0] = this.current.fade ?? [];
    const { t } = this;
    return Math.max(this.current.dim ?? 0, open ? 1 - smooth(clamp(t / open)) : 0, close ? smooth(clamp((t - this.current.seconds + close) / close)) : 0);
  }

  // Devuelve lo que ha pasado en este paso: avisos (cues), { cut } al cambiar de plano y { end }
  update(dt) {
    const out = [];
    this.t += dt;
    this.time += dt;
    while (this.left.length && this.left[0].t <= this.t) {
      const c = this.left.shift();
      if (c.text !== undefined) this.text = c.text;
      out.push(c);
    }
    this.walk(dt);
    if (this.t < this.current.seconds) return out;
    if (this.last) { out.push({ end: true }); return out; }
    this.shot = (this.shot + 1) % this.shots.length;
    this.t = 0;
    this.enter();
    out.push({ cut: true });
    return out;
  }

  // Maren anda en línea recta y, si "stop" lo dice, frena al llegar
  walk(dt) {
    const w = this.current.walk;
    const m = this.maren;
    if (!w) return;
    const k = clamp(this.t / w.seconds);
    const q = w.stop ? 1 - (1 - k) ** 1.6 : k;
    const x = w.from[0] + (w.to[0] - w.from[0]) * q;
    const z = w.from[1] + (w.to[1] - w.from[1]) * q;
    m.speed = dt > 0 ? Math.hypot(x - m.x, z - m.z) / dt : 0;
    m.x = x;
    m.z = z;
    m.facing = Math.atan2(-(w.to[0] - w.from[0]), -(w.to[1] - w.from[1]));
  }

  // Punto de la curva que pasa por "list"
  along(list, k, own, out) {
    list.forEach((p, i) => {
      const v = this.points[i];
      if (p === 'play') v.copy(own);
      else if (Array.isArray(p)) v.set(p[0], (this.floor ?? ground(p[0], p[2])) + p[1], p[2]);
      else v.set(this.maren.x + p.maren[0], this.maren.y + p.maren[1], this.maren.z + p.maren[2]);
    });
    if (list.length === 1) return out.copy(this.points[0]);
    this.curve.points = this.points.slice(0, list.length);
    return this.curve.getPoint(k, out);
  }

  // camera ya está colocada como en el juego, y look es a dónde mira entonces
  place(camera, look, playFov) {
    const s = this.current;
    const part = this.part;
    const k = part * 0.45 + smooth(part) * 0.55; // arranca y frena suave, pero sin quedarse quieta
    const own = this.play;
    own.pos.copy(camera.position);
    own.look.copy(look);
    this.along(s.look, k, own.look, this.at);
    this.along(s.cam, k, own.pos, camera.position);
    camera.position.y = Math.max(camera.position.y, (this.floor ?? ground(camera.position.x, camera.position.z)) + (s.low ?? 0.35));
    camera.lookAt(this.at);
    // pulso de quien lleva la cámara: muy poco, y nada al enlazar con el juego
    const sway = (s.sway ?? 1) * 0.0028 * (this.last ? 1 - smooth(part) : 1);
    camera.rotateX((Math.sin(this.time * 0.83) + Math.sin(this.time * 1.9 + 1) * 0.4) * sway);
    camera.rotateY((Math.sin(this.time * 0.61 + 2) + Math.sin(this.time * 1.7) * 0.4) * sway);
    camera.fov = s.fov ? mix(s.fov.map((f) => f ?? playFov), smooth(part)) : playFov;
    camera.updateProjectionMatrix();
  }
}
