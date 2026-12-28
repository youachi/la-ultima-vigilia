// Cómo cae cada enemigo. La partida lo quita en cuanto muere; el dibujo se queda un momento más para
// caer de verdad, apagarse y deshacerse en ceniza. Aquí no se decide nada: solo se ve.
//
// DEATHS[tipo] = { seconds, fall(d, t, dt) } y d tiene: v (el dibujo), e (un enemigo de mentira para
// llamar a v.pose), char(k) y crumble(k) (0..1), y s (muelles).

import * as THREE from 'three';
import { Springs, between, bump, clamp, smooth } from './motion.js';

const ASH = new THREE.Color('#15120f');
const EMBER = new THREE.Color('#ff5a14');
const GRAVITY = 18;

export class Dying {
  // ground: altura del suelo; away: hacia dónde lo manda el golpe (radianes); home: adónde vuelve su luz
  constructor(view, type, last, { ground, away = null, home = null }) {
    Object.assign(this, { v: view, type, home, ground, t: 0, vy: 1.5, s: new Springs(), side: Math.random() < 0.5 ? -1 : 1, once: new Set() });
    this.away = away;
    this.kind = DEATHS[type] ?? DEATHS.lobo;
    this.speed = away === null || this.kind.stays ? 0 : 5;
    const { x, y, z } = view.root.position;
    this.e = { type, pos: { x, y, z }, facing: last?.facing ?? view.root.rotation.y, phase: last?.phase ?? 1, mode: 'dead', modeT: 0, speed: 0, vy: 0, onGround: true, flash: 0 };
    view.mantle?.remove();
    view.mantle = null;
    // los colores de partida, para ir quemándolos
    this.paint = view.flashing.map(({ m, base }) => ({ m, color: m.color.clone(), glow: base }));
    this.lights = new Map();
    const skin = new Set(view.flashing.map((f) => f.m));
    view.root.traverse((o) => { if (o.material?.emissive && !skin.has(o.material)) this.lights.set(o.material, o.material.emissiveIntensity); });
  }

  // Una sola vez al pasar por el segundo "at"
  at(at, what) {
    if (this.t < at || this.once.has(at)) return;
    this.once.add(at);
    what();
  }

  // devuelve false cuando ya no queda nada que ver
  update(dt) {
    this.t += dt;
    const { v, e, t } = this;
    if (t >= this.kind.seconds) return false;
    v.t += dt;
    if (this.speed > 0.05) {
      e.pos.x += Math.sin(this.away) * this.speed * dt;
      e.pos.z += Math.cos(this.away) * this.speed * dt;
      this.speed *= Math.exp(-dt * 5);
    }
    if (!this.kind.floats) {
      this.vy -= GRAVITY * dt;
      e.pos.y = Math.max(this.ground, e.pos.y + this.vy * dt);
      if (e.pos.y <= this.ground) this.vy = 0;
    }
    e.modeT = t;
    v.root.position.set(e.pos.x, e.pos.y, e.pos.z);
    v.root.rotation.set(0, e.facing, 0);
    v.root.scale.setScalar(v.size ?? 1);
    this.kind.fall(this, t, dt);
    return true;
  }

  // se apaga: las luces se mueren y la piel se quema hasta quedar en ceniza, con un último rescoldo
  char(k, lights = k) {
    for (const { m, color, glow } of this.paint) {
      m.color.copy(color).lerp(ASH, smooth(k) * 0.92);
      m.emissive.copy(glow).lerp(EMBER, bump(k, 0.35, 1) * 0.06);
    }
    for (const [m, power] of this.lights) m.emissiveIntensity = power * (1 - clamp(lights));
  }

  crumble(k) {
    const q = smooth(k);
    const { root } = this.v;
    root.scale.set(root.scale.x * (1 + q * 0.12), root.scale.y * Math.max(0.02, 1 - q), root.scale.z * (1 + q * 0.12));
    root.position.y -= q * 0.06;
  }

  remove() { this.v.remove(); }
}

// Lo que comparten casi todos: tras caer, arder y deshacerse entre los segundos a y b
function burn(d, t, a, b) {
  d.char(clamp((t - a * 0.5) / (b - a * 0.5)), clamp(t / a));
  d.crumble(clamp((t - a) / (b - a)));
  if (t > a * 0.8 && t < b && Math.random() < 0.55) d.v.fx('ash', (Math.random() - 0.5) * 0.8, 0.25, (Math.random() - 0.5) * 0.8);
}

// Se desploma de costado, con rebote
const topple = (seconds, height, slow = 1) => ({
  seconds,
  fall(d, t, dt) {
    const { v, e, s, side } = d;
    v.pose(dt, e);
    const k = s.to('z', Math.min(1, t / (0.16 * slow)), dt, 13 / slow, 0.5);
    v.root.rotation.z = side * 1.5 * k;
    v.root.position.y += height * clamp(k) * (v.size ?? 1);
    v.legs?.forEach(({ leg, knee }, i) => { // las patas dan un último tirón
      const twitch = Math.exp(-t * 2.5) * Math.sin(t * 24 + i * 2);
      leg.rotation.x += twitch * 0.45 + 0.35 * k;
      if (knee) knee.rotation.x += 0.5 * k;
    });
    if (v.head) v.head.rotation.x -= 0.35 * k;
    d.at(0.2 * slow, () => v.fx('fall', 0, 0, 0, slow > 1 ? 1 : 0.3));
    burn(d, t, seconds * 0.55, seconds);
  },
});

// Cae de bruces
const forward = (seconds, mode, lean, slow = 1) => ({
  seconds,
  fall(d, t, dt) {
    d.e.mode = mode;
    d.e.modeT = Math.min(t, 0.2);
    d.v.pose(dt, d.e);
    const k = d.s.to('x', clamp((t - 0.12) / 0.2), dt, 11 / slow, 0.55);
    d.v.root.rotation.x = -lean * k;
    d.at(0.34 * slow, () => d.v.fx('fall', 0, 0, -0.8, slow > 1 ? 1 : 0.4));
    burn(d, t, seconds * 0.55, seconds);
  },
});

// La luz de una criatura se apaga y su jaula cae
const snuff = (seconds) => ({
  seconds,
  floats: true,
  fall(d, t, dt) {
    const { v, e } = d;
    v.pose(dt, e);
    const k = between(t, 0, 0.5);
    const drop = Math.min(1, (t / 0.55) ** 2);
    v.glow.emissiveIntensity = Math.max(0, (1 - k) * (3 + Math.sin(t * 60) * 2));
    v.heart.scale.multiplyScalar(Math.max(0.02, 1 - k));
    v.skirt.scale.multiplyScalar(Math.max(0.02, 1 - k * 0.98));
    v.body.position.y = 0.45 - drop * 0.24 + bump(t, 0.55, 0.8) * 0.08;
    v.root.position.y += (d.ground - e.pos.y) * drop;
    v.body.rotation.z = drop * 0.9 * d.side;
    d.at(0.05, () => v.fx('soul', 0, 0.5, 0));
    d.at(0.55, () => v.fx('fall', 0, 0, 0, 0.2));
    d.crumble(clamp((t - seconds * 0.6) / (seconds * 0.4)));
  },
});

const roll = (seconds) => ({ // panza arriba, patalea y se parte
  seconds,
  fall(d, t, dt) {
    d.e.mode = 'dazed';
    d.v.pose(dt, d.e);
    d.v.legs.forEach(({ leg }, i) => { leg.rotation.x *= Math.exp(-t * 2.2) * (1 + (i % 2) * 0.3); });
    d.at(seconds * 0.6, () => d.v.fx('rubble', 0, 0.5, 0));
    burn(d, t, seconds * 0.6, seconds * 0.9);
  },
});

export const DEATHS = {
  lobo: topple(1.5, 0.2),
  loba: topple(2.6, 0.2, 1.7),
  ahogado: forward(1.7, 'fallen', 0),
  capitan: forward(2.7, 'fallen', 0, 1.6),
  losero: forward(1.8, 'slam', 0.55),
  enlosador: forward(2.8, 'slam', 0.55, 1.6),
  rodapiedra: roll(1.5),
  yunque: roll(2.6),
  candelilla: snuff(1.2),
  luzverde: snuff(2),
  slime: { // se desparrama
    seconds: 1.1,
    fall(d, t, dt) {
      const { v, s } = d;
      v.pose(dt, d.e);
      const k = s.to('flat', t > 0.06 ? 1 : -0.35, dt, 15, 0.45);
      v.blob.scale.set(1 + k * 0.75, Math.max(0.05, 1 - k * 0.92), 1 + k * 0.75);
      d.at(0.14, () => v.fx('drops', 0, 0.2, 0, 0.5));
      d.char(t * 0.4, t * 3);
      d.crumble(clamp((t - 0.6) / 0.5));
      v.root.scale.multiplyScalar(1 - 0.5 * between(t, 0.7, 1.1));
    },
  },
  crab: { // salta por los aires y cae del revés
    seconds: 1.6,
    fall(d, t, dt) {
      const { v } = d;
      v.pose(dt, d.e);
      const k = between(t, 0, 0.32);
      v.root.rotation.z = Math.PI * k * d.side;
      v.root.position.y += 0.7 * k + bump(t, 0, 0.36) * 0.7;
      v.legs.forEach(({ leg, side }, i) => { leg.rotation.z = side * (-0.5 * k + Math.sin(t * 21 + i * 1.9) * 0.45 * Math.exp(-t * 1.9)); });
      d.at(0.34, () => v.fx('fall', 0, 0, 0, 0.35));
      burn(d, t, 1, 1.6);
    },
  },
  spitter: { // se marchita
    seconds: 1.5,
    stays: true,
    fall(d, t, dt) {
      const { v, s } = d;
      v.pose(dt, d.e);
      const k = s.to('wilt', between(t, 0, 0.45), dt, 9, 0.45);
      v.head.rotation.x = -1.5 * k;
      v.head.position.set(0, 0.86 - 0.62 * clamp(k, 0, 1.05), -0.04 - 0.34 * k);
      for (const p of v.petals) p.rotation.x = 0.25 + 1.1 * k;
      d.at(0.12, () => v.fx('mist', 0, 0.8, -0.3));
      burn(d, t, 0.8, 1.5);
    },
  },
  vilano: { // la semilla cae y las plumas se van con el viento
    seconds: 1.5,
    fall(d, t, dt) {
      const { v } = d;
      v.pose(dt, d.e);
      v.body.position.y = 0.42 - 0.3 * between(t, 0, 0.3);
      v.body.rotation.set(0, 0, d.side * 1.2 * between(t, 0.1, 0.45));
      v.crown.rotation.y = t * 9;
      v.crown.scale.setScalar(Math.max(0.01, 1 - between(t, 0.1, 0.6)));
      d.at(0.1, () => v.fx('fluff', 0, 1.1, 0));
      burn(d, t, 0.8, 1.5);
    },
  },
  carpa: { // panza arriba, y al fondo
    seconds: 1.8,
    floats: true,
    fall(d, t, dt) {
      const { v } = d;
      v.pose(dt, d.e);
      v.root.rotation.z = Math.PI * 0.95 * between(t, 0, 0.5) * d.side;
      v.root.position.y += bump(t, 0, 0.5) * 0.3 + 0.35 * between(t, 0, 0.4) - 1.3 * between(t, 0.8, 1.8);
      v.tail.rotation.y *= Math.exp(-t * 3);
      d.char(t * 0.3, t * 2);
      d.at(0.1, () => v.fx('drops', 0, 0.3, 0, 0.5));
    },
  },

  // El Extinto: el ascua se le sale. Se le sueltan las placas una a una, cae de rodillas y de bruces, y
  // la luz que robó vuelve al centro de la cámara
  boss: {
    seconds: 4.4,
    stays: true,
    fall(d, t, dt) {
      const { v, e, s } = d;
      if (!d.shards) { d.shards = []; v.lowY = d.ground; v.mode = 'dead'; }
      e.mode = v.mode = 'dead';
      v.pose(dt, e);
      const knees = between(t, 0.35, 1.2);
      const fall = Math.min(1, Math.max(0, (t - 1.95) / 0.42) ** 2);
      const down = s.to('down', knees * 0.55 + fall * 0.35, dt, 12, 0.45);
      const throe = Math.exp(-Math.max(0, t - 1.6) * 5) * (0.35 + knees);
      const lean = t < 0.3 ? 0.5 * between(t, 0, 0.18) : 0.5 - 0.75 * between(t, 0.3, 1.1) + bump(t, 1.35, 1.95) * 0.45;
      v.body.position.set(Math.sin(t * 57) * 0.05 * throe, 0.3 - down * 0.75, 0);
      v.body.rotation.set(lean - fall * 1.05, Math.sin(t * 7) * 0.12 * throe, Math.sin(t * 11) * 0.09 * throe);
      const clutch = between(t, 0.3, 0.8) * (1 - between(t, 1.3, 1.7)); // se agarra el pecho
      const reach = bump(t, 1.3, 2.3);
      for (const { arm, s: side } of v.arms) {
        arm.rotation.x = 0.4 + clutch * 0.75 + reach * 1.9 + fall * 0.6;
        arm.rotation.z = side * (0.7 - clutch * 1.15 + reach * 0.5 + fall * 0.5);
      }
      v.head.rotation.set(0.5 * between(t, 0, 0.2) - knees * 0.7 + reach * 1.1, Math.sin(t * 9) * 0.2 * throe, 0);
      v.jaw.rotation.x = -0.6 * (1 - fall);
      for (const { leg } of v.legs) leg.scale.y = 1 - 0.45 * knees;
      // el ascua, cada vez más deprisa y más fuerte
      const beat = 0.5 + 0.5 * Math.sin(t * t * 13 + t * 9);
      const escape = between(t, 2.45, 3.5);
      v.heartMat.emissiveIntensity = 5 + beat * 5;
      v.crackMat.emissiveIntensity = (3 + beat * 4) * (1 - between(t, 2.3, 3.2));
      if (t < 2.3 && Math.random() < 0.5) v.fx('ember', (Math.random() - 0.5) * 1.6, 1 + Math.random(), -0.6);
      d.at(0.02, () => v.fx('flash', 0, 1.6, -0.6));
      // las placas saltan una detrás de otra
      v.plates.forEach((p, i) => d.at(0.62 + i * 0.19, () => {
        v.root.updateMatrixWorld(true);
        const a = (i / 7) * Math.PI * 2 + 2.4;
        v.root.attach(p);
        d.shards.push({ p, vx: Math.sin(a) * 3.2, vz: Math.cos(a) * 3.2, vy: 4.6 + (i % 3), sx: 3 + (i % 3) * 2, sz: (i % 2 ? 1 : -1) * 4, y: p.position.y });
        v.fx('shard', Math.sin(a) * 1.1, 1.6, Math.cos(a) * 1.1);
      }));
      for (const q of d.shards) {
        if (q.done) continue;
        q.vy -= GRAVITY * dt;
        q.p.position.x += q.vx * dt;
        q.p.position.z += q.vz * dt;
        q.p.position.y += q.vy * dt;
        q.p.rotation.x += q.sx * dt;
        q.p.rotation.z += q.sz * dt;
        if (q.p.position.y < -0.35 && q.vy < 0) { q.vy *= -0.3; q.vx *= 0.4; q.vz *= 0.4; q.sx *= 0.3; q.sz *= 0.3; q.done = q.vy < 0.8; }
      }
      d.at(2.36, () => v.fx('fall', 0, 0, -1, 1.6));
      // y la luz sale de él y vuelve a su sitio
      if (escape > 0) {
        if (!d.from) { v.root.updateMatrixWorld(true); v.root.attach(v.heart); d.from = v.heart.position.clone(); d.to = d.home ? v.root.worldToLocal(new THREE.Vector3(d.home.x, d.home.y, d.home.z)) : d.from.clone().setY(2.2); }
        v.heart.position.lerpVectors(d.from, d.to, escape);
        v.heart.position.y += Math.sin(escape * Math.PI) * 1.4;
        v.heart.scale.setScalar(d.home ? 1 - escape * 0.45 : Math.max(0.01, 1 - escape));
        if (Math.random() < 0.6) v.fx('spark', v.heart.position.x, v.heart.position.y, v.heart.position.z);
      }
      const ash = clamp((t - 2.5) / 1.7);
      for (const { m, color, glow } of d.paint) { m.color.copy(color).lerp(ASH, ash * 0.9); m.emissive.copy(glow); }
      const gone = smooth((t - 3.1) / 1.25); // lo demás se hunde y se deshace (menos el ascua, que va suelta)
      for (const o of [v.body, ...v.legs.map((l) => l.leg), ...v.plates]) { o.scale.setScalar(Math.max(0.001, 1 - gone)); }
      if (t > 2.6 && t < 4.1 && Math.random() < 0.8) v.fx('ash', (Math.random() - 0.5) * 2.4, 0.4, (Math.random() - 0.5) * 2.4);
    },
  },

  // La Celadora: no la mata nadie, termina su guardia. El agua cae, suelta el ascua y se va hacia arriba
  sira: {
    seconds: 5,
    stays: true,
    floats: true,
    fall(d, t, dt) {
      const { v, e } = d;
      e.mode = 'farewell';
      v.pose(dt, e);
      const rise = between(t, 0.7, 4);
      const calm = between(t, 0.3, 1.4);
      v.body.position.y += rise * 1.5;
      v.body.rotation.set(0.1 * calm, Math.sin(t * 0.8) * 0.12, 0);
      v.head.rotation.set(0.42 * calm, 0, Math.sin(t * 0.9) * 0.05);
      for (const { arm, fore, s } of v.arms) { // suelta lo que guardaba
        arm.rotation.x = 0.55 + calm * 0.55;
        arm.rotation.z = s * (0.05 + calm * 0.95);
        fore.rotation.set(0.95 - calm * 0.75, 0, -s * 0.42 * (1 - calm));
      }
      // el velo estalla en gotas
      const burst = between(t, 0, 0.45);
      v.veil.visible = burst < 1;
      v.veil.scale.setScalar(1 + burst * 0.7);
      v.veilMat.opacity = 0.35 * (1 - burst);
      d.at(0.15, () => v.fx('drops', 0, 1.4, 0, 1.4));
      // el ascua vuelve al centro
      const go = between(t, 1.2, 3);
      if (go > 0) {
        if (!d.from) { v.root.updateMatrixWorld(true); v.root.attach(v.ember); d.from = v.ember.position.clone(); d.to = d.home ? v.root.worldToLocal(new THREE.Vector3(d.home.x, d.home.y, d.home.z)) : d.from.clone().setY(2.6); }
        v.ember.position.lerpVectors(d.from, d.to, go);
        v.ember.position.y += Math.sin(go * Math.PI) * 1.1;
        if (!d.home) v.ember.scale.setScalar(Math.max(0.01, 1 - go));
        if (Math.random() < 0.6) v.fx('spark', v.ember.position.x, v.ember.position.y, v.ember.position.z);
      }
      v.emberMat.emissiveIntensity = 5;
      // y ella se vuelve luz: se aclara, se estira y se apaga como una vela
      const light = between(t, 1.4, 3.6);
      for (const { m, color, glow } of d.paint) { m.color.copy(color).lerp(PALE, light * 0.7); m.emissive.copy(glow).lerp(PALE, light * 0.4); }
      const thin = between(t, 3, 4.7);
      v.body.scale.set(Math.max(0.01, 1 - thin), 1 + thin * 0.9, Math.max(0.01, 1 - thin));
      if (t > 1.2 && t < 4.7 && Math.random() < 0.35 + thin * 0.3) v.fx('soul', (Math.random() - 0.5) * 0.9, 0.8 + Math.random() * 1.6 + rise * 1.4, (Math.random() - 0.5) * 0.9);
    },
  },
};
const PALE = new THREE.Color('#cfeee6');
