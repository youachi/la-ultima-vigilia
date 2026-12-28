// Piezas con las que se modelan todos los enemigos: mallas abolladas, colores, ojos y la clase
// EnemyView, que coloca el modelo y lo hace destellar al recibir un golpe.

import * as THREE from 'three';
import { compact } from './compact.js';
import { skipWhenHidden } from './asleep.js';
import { Mantle } from './mantle-view.js';
import { Springs } from './motion.js';

// ---------------- Herramientas de modelado ----------------

const hash = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
// Abolla una geometría para que no parezca una esfera perfecta
export function lumpy(geo, amount, freq = 3) {
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * freq + 1.3) * Math.cos(v.y * freq * 1.1 + 0.7) * Math.sin(v.z * freq * 0.9 + 2.1);
    v.multiplyScalar(1 + n * amount);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
// Pinta los vértices con una mezcla de dos colores según la altura y un moteado
export function shade(geo, low, high, speckle = 0.12) {
  const p = geo.attributes.position;
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const a = new THREE.Color(low);
  const b = new THREE.Color(high);
  const c = new THREE.Color();
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - min.y) / (max.y - min.y || 1);
    const s = 1 - speckle + 2 * speckle * hash(Math.round(p.getX(i) * 9), Math.round(p.getY(i) * 9), Math.round(p.getZ(i) * 9));
    c.copy(a).lerp(b, t).multiplyScalar(s);
    out.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return geo;
}
export const mat = (opts) => new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: false, ...opts });
export const mesh = (geo, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};
// Ojo: una cuenca negra y hundida con una rendija que arde dentro, inclinada hacia el centro
export function eye(r, x, y, z, glow = '#ff9a3c') {
  const g = new THREE.Group();
  const socket = mesh(new THREE.SphereGeometry(r, 14, 10), mat({ color: '#08080b', roughness: 0.9 }));
  socket.scale.set(1.15, 0.85, 0.7);
  const slit = mesh(new THREE.SphereGeometry(r * 0.6, 12, 8), mat({ color: '#1a0d06', emissive: glow, emissiveIntensity: 2.4 }), 0, -r * 0.05, -r * 0.5);
  slit.scale.set(1.15, 0.36, 0.6);
  slit.castShadow = false;
  g.add(socket, slit);
  g.rotation.z = Math.sign(x) * 0.42;
  g.position.set(x, y, z);
  return g;
}
// Dientes o espinas en corro: conos que apuntan hacia el centro de una boca (en el plano XY)
export function teeth(n, r, long, material, from = 0, to = Math.PI * 2) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * (i + 0.5)) / n;
    const t = mesh(new THREE.ConeGeometry(long * 0.24, long * (i % 2 ? 0.75 : 1), 5), material, Math.cos(a) * r, Math.sin(a) * r, 0);
    t.rotation.z = a + Math.PI / 2;
    t.castShadow = false;
    g.add(t);
  }
  return g;
}
export const BONE = '#b7ab92';

export class EnemyView {
  constructor(scene) {
    this.root = skipWhenHidden(new THREE.Group());
    this.root.rotation.order = 'YXZ'; // primero hacia dónde mira y luego cuánto se inclina
    this.onFx = null; // la partida pone aquí quién hace el polvo, las chispas y el ruido (session-view.js)
    this.tilt = null; // el tambaleo por el último golpe
    this.flashing = []; // materiales que destellan al recibir un golpe
    this.t = Math.random() * 10;
    this.struck = false;  // ¿estaba ya destellando en el fotograma anterior?
    this.hitT = 0;        // 1 al recibir el golpe y baja a 0: destello y encogimiento
    scene.add(this.root);
  }

  update(dt, e) {
    if (!this.ready) { this.ready = true; compact(this); } // la primera vez, con el modelo ya montado
    this.t += dt;
    this.root.position.set(e.pos.x, e.pos.y, e.pos.z);
    this.root.rotation.set(0, e.facing, 0);
    this.pose(dt, e);
    if (this.tilt) this.reel(dt);
    if (this.downT > 0) this.lieDown(dt);
    if (e.mantle && !this.mantle) this.mantle = new Mantle(this.root, e.type);
    if (this.mantle && !this.mantle.update(dt, e.mantle)) { this.mantle.remove(); this.mantle = null; }
    // un fogonazo cálido y muy corto, y el cuerpo que se aplasta y vuelve a su sitio
    const struck = e.flash > 0;
    if (struck && !this.struck) this.hitT = 1;
    this.struck = struck;
    this.size ??= this.root.scale.x;
    if (this.hitT <= 0 && !this.wasHit) return;
    this.hitT = Math.max(0, this.hitT - dt * 6);
    this.wasHit = this.hitT > 0;
    const glow = Math.max(0, this.hitT - 0.45) * 0.9;
    for (const f of this.flashing) f.m.emissive.copy(f.base).lerp(HOT, glow);
    const squash = Math.sin(this.hitT * Math.PI) * 0.16;
    this.root.scale.set(this.size * (1 + squash), this.size * (1 - squash), this.size * (1 + squash));
  }

  // Pide un efecto en un punto del cuerpo: x, y, z desde sus pies, mirando él hacia -z
  fx(what, x = 0, y = 0, z = 0, power = 1) {
    if (!this.onFx) return;
    const { position: p, rotation: { y: a }, scale } = this.root;
    const k = this.size ?? scale.x;
    this.onFx(what, p.x + (x * Math.cos(a) + z * Math.sin(a)) * k, p.y + y * k, p.z + (z * Math.cos(a) - x * Math.sin(a)) * k, power);
  }

  // Cada vez que this.phase pasa por medio ciclo, un pie toca el suelo
  stomp(step, power) {
    const n = Math.floor(this.phase / Math.PI);
    if (step > 0.4 && this.foot !== undefined && n !== this.foot) this.fx('step', n % 2 ? 0.2 : -0.2, 0, 0, power);
    this.foot = n;
  }

  // Un golpe lo echa hacia "away" (radianes) y se tambalea hasta recuperar el equilibrio
  knock(away, power = 1) {
    const a = away - this.root.rotation.y;
    this.tilt ??= new Springs();
    this.tilt.kick('x', Math.cos(a) * 5.5 * power);
    this.tilt.kick('z', -Math.sin(a) * 5.5 * power);
  }

  reel(dt) {
    const x = this.tilt.to('x', 0, dt, 13, 0.32);
    const z = this.tilt.to('z', 0, dt, 13, 0.32);
    this.root.rotation.x += x;
    this.root.rotation.z += z;
    if (Math.abs(x) + Math.abs(z) < 0.002 && Math.abs(this.tilt.get('x').v) + Math.abs(this.tilt.get('z').v) < 0.02) this.tilt = null;
  }

  // Lo han tumbado (Enemy.bowl): cae de lado, patalea y se levanta al final
  tumble(seconds) { this.downT = this.downFor = seconds; }

  lieDown(dt) {
    this.downT = Math.max(0, this.downT - dt);
    const gone = this.downFor - this.downT;
    const k = Math.min(1, gone / 0.22, this.downT / 0.3);
    this.root.rotation.z += k * (1.4 + Math.sin(gone * 17) * 0.07);
  }

  // registra un material para el destello blanco
  flashy(m) {
    this.flashing.push({ m, base: m.emissive.clone() });
    return m;
  }

  remove() {
    this.mantle?.remove();
    this.root.removeFromParent();
    this.root.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose?.();
    });
  }
}
const HOT = new THREE.Color('#ffcf9a'); // color del fogonazo al recibir un golpe
