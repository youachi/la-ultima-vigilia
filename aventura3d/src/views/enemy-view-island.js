// Aspecto y animación de los enemigos de los retos (diseños originales). Lo que hacen está en
// src/sim/enemies-island.js.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EnemyView, lumpy, shade, mat, mesh, eye, teeth, BONE } from './enemy-parts.js';

const ease = (dt, speed) => 1 - Math.exp(-dt * speed);
const UP = new THREE.Vector3(0, 1, 0);

// ---------------- Vilano: semilla seca con garras y un paraguas de plumas grises ----------------
class VilanoView extends EnemyView {
  constructor(scene) {
    super(scene);
    const husk = this.flashy(mat({ vertexColors: true, roughness: 0.7 }));
    const fluff = this.flashy(mat({ color: '#8f8d86', roughness: 1, side: THREE.DoubleSide, emissive: '#15151a' }));
    this.body = new THREE.Group();
    this.body.position.y = 0.42;
    this.root.add(this.body);
    // semilla: una gota con la punta hacia abajo
    const drop = [[0, -0.42], [0.06, -0.3], [0.17, -0.1], [0.24, 0.08], [0.2, 0.24], [0.08, 0.33], [0, 0.34]].map(([x, y]) => new THREE.Vector2(x, y));
    this.body.add(mesh(shade(new THREE.LatheGeometry(new THREE.SplineCurve(drop).getPoints(18), 18), '#1f1814', '#4a3b2e', 0.35), husk));
    this.body.add(eye(0.065, -0.09, 0.12, -0.19, '#ff7a30'), eye(0.065, 0.09, 0.12, -0.19, '#ff7a30'));
    // garras que cuelgan alrededor de la punta
    const claw = mat({ color: '#15110f', roughness: 0.5 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const c = mesh(new THREE.ConeGeometry(0.03, 0.34, 5), claw, Math.cos(a) * 0.17, -0.26, Math.sin(a) * 0.17);
      c.rotation.set(Math.PI + Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35);
      this.body.add(c);
    }
    this.body.add(mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.4, 6), husk, 0, 0.5, 0));
    // paraguas: varillas con un penacho en la punta, todo en una sola malla
    const parts = [];
    const q = new THREE.Quaternion();
    for (let ring = 0; ring < 2; ring++) {
      const n = ring ? 9 : 14;
      for (let i = 0; i < n; i++) {
        const a = ((i + ring * 0.5) / n) * Math.PI * 2;
        const tilt = ring ? 0.55 : 1.05;
        const dir = new THREE.Vector3(Math.sin(a) * Math.sin(tilt), Math.cos(tilt), Math.cos(a) * Math.sin(tilt));
        q.setFromUnitVectors(UP, dir);
        parts.push(new THREE.CylinderGeometry(0.006, 0.008, 0.6, 4).translate(0, 0.3, 0).applyQuaternion(q));
        for (let k = 0; k < 6; k++) {
          const b = (k / 6) * Math.PI * 2;
          parts.push(new THREE.PlaneGeometry(0.022, 0.2).translate(0, 0.1, 0).rotateX(0.95).rotateY(b).translate(0, 0.56, 0).applyQuaternion(q));
        }
      }
    }
    this.crown = mesh(mergeGeometries(parts), fluff, 0, 0.66, 0);
    this.body.add(this.crown);
  }

  pose(dt, e) {
    const dive = e.mode === 'charge';
    const stuck = e.mode === 'dazed';
    // al caer, las plumas se cierran hacia atrás como un dardo
    const shut = dive ? 0.45 : e.mode === 'aim' ? 0.75 : stuck ? 0.85 : 1;
    this.open = (this.open ?? 1) + (shut - (this.open ?? 1)) * ease(dt, 12);
    this.crown.scale.set(this.open, 1.25 - this.open * 0.25, this.open);
    this.crown.rotation.y = this.t * (dive ? 14 : 0.6);
    const lean = dive ? -0.9 : stuck ? 0.35 : 0;
    this.body.rotation.x += (lean - this.body.rotation.x) * ease(dt, 10);
    this.body.rotation.z = stuck ? Math.sin(this.t * 14) * 0.1 : Math.sin(this.t * 1.7) * 0.14;
    this.body.position.x = e.mode === 'aim' ? Math.sin(this.t * 55) * 0.04 : 0;
    this.body.position.y = 0.42 + (stuck ? -0.12 : Math.sin(this.t * 2.3) * 0.08);
  }
}

// ---------------- Rodapiedra: un bicho acorazado que se hace pasar por una roca ----------------
export class RodapiedraView extends EnemyView {
  constructor(scene) {
    super(scene);
    const rock = this.flashy(mat({ vertexColors: true, roughness: 0.95 }));
    const soft = this.flashy(mat({ color: '#4b3a36', roughness: 0.75 }));
    const limb = this.flashy(mat({ color: '#2e2826', roughness: 0.8 }));
    this.ball = new THREE.Group();
    this.ball.position.y = 0.55;
    this.root.add(this.ball);
    // caparazón: roca con musgo por encima y tres crestas
    const shell = lumpy(new THREE.SphereGeometry(0.62, 30, 22), 0.16, 5);
    this.ball.add(mesh(shade(shell, '#56534f', '#6a6b5c', 0.26), rock));
    for (const [x, r] of [[-0.3, 0.52], [0, 0.6], [0.3, 0.52]]) {
      const ridge = mesh(shade(lumpy(new THREE.TorusGeometry(r, 0.07, 7, 26, Math.PI * 1.25), 0.1, 7), '#3a3836', '#55564a', 0.26), rock, x, 0, 0);
      ridge.rotation.set(-0.4, Math.PI / 2, 0);
      this.ball.add(ridge);
    }
    // barriga blanda, cara y patas: solo se ven cuando se desenrolla
    this.inside = new THREE.Group();
    this.ball.add(this.inside);
    this.inside.add(mesh(new THREE.SphereGeometry(0.46, 18, 12).scale(1, 0.55, 1), soft, 0, -0.34, -0.05));
    const head = mesh(lumpy(new THREE.SphereGeometry(0.21, 16, 12), 0.08, 7), soft, 0, -0.12, -0.6);
    this.inside.add(head, eye(0.05, -0.09, -0.07, -0.78), eye(0.05, 0.09, -0.07, -0.78));
    const bite = teeth(6, 0.1, 0.1, mat({ color: BONE, roughness: 0.6 }), 0.1, Math.PI - 0.1);
    bite.position.set(0, -0.26, -0.77);
    this.inside.add(bite);
    this.legs = [];
    for (const s of [-1, 1]) {
      for (const z of [-0.28, 0.05, 0.36]) {
        const leg = new THREE.Group();
        leg.position.set(s * 0.36, -0.38, z);
        leg.add(mesh(new THREE.CapsuleGeometry(0.055, 0.2, 3, 8), limb, s * 0.08, -0.08, 0));
        this.inside.add(leg);
        this.legs.push({ leg, s });
      }
    }
    this.spin = 0;
    this.out = 0;
  }

  pose(dt, e) {
    const out = e.mode === 'dazed' || e.mode === 'idle' || (e.mode === 'windup' && e.modeT < 0.45) ? 1 : 0;
    this.out += (out - this.out) * ease(dt, 12);
    this.inside.scale.setScalar(Math.max(0.01, this.out));
    this.inside.visible = this.out > 0.03;
    if (e.mode === 'charge') this.spin -= dt * 16;
    else {
      // panza arriba si está mareada; si no, derecha
      const want = e.mode === 'dazed' ? Math.PI : 0;
      const near = want + Math.round((this.spin - want) / (Math.PI * 2)) * Math.PI * 2;
      this.spin += (near - this.spin) * ease(dt, 9);
    }
    this.ball.rotation.x = this.spin;
    this.ball.rotation.z = e.mode === 'dazed' ? Math.sin(this.t * 6) * 0.16 : 0;
    this.ball.position.x = e.mode === 'windup' && e.modeT > 0.35 ? Math.sin(this.t * 50) * 0.04 : 0;
    this.ball.position.y = 0.52 + (e.mode === 'charge' ? Math.abs(Math.sin(this.t * 11)) * 0.07 : 0) + this.out * 0.06;
    const kick = e.mode === 'dazed' ? 13 : e.speed > 0.3 ? 9 : 0;
    this.legs.forEach(({ leg, s }, i) => { leg.rotation.x = kick ? Math.sin(this.t * kick + i * 1.9) * 0.6 : 0; leg.rotation.z = s * 0.25; });
  }
}

// ---------------- Candelilla: fuego fatuo encerrado en una jaula de costillas ----------------
export class CandelillaView extends EnemyView {
  constructor(scene) {
    super(scene);
    this.glow = mat({ color: '#cfe0d2', emissive: '#6fae8c', emissiveIntensity: 3, roughness: 0.4 });
    this.veil = this.flashy(mat({ color: '#5f8f7c', emissive: '#1c4034', emissiveIntensity: 1, transparent: true, opacity: 0.42, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false }));
    const cane = this.flashy(mat({ color: '#8d8370', roughness: 0.8 }));
    this.body = new THREE.Group();
    this.body.position.y = 0.45;
    this.root.add(this.body);
    const flame = [[0, -0.2], [0.13, -0.12], [0.17, 0.02], [0.12, 0.2], [0.05, 0.36], [0, 0.48]].map(([x, y]) => new THREE.Vector2(x, y));
    const profile = new THREE.SplineCurve(flame).getPoints(16);
    this.heart = mesh(new THREE.LatheGeometry(profile, 14), this.glow);
    this.heart.castShadow = false;
    this.skirt = mesh(new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(p.x * 1.9, p.y * 1.45)), 16), this.veil);
    this.skirt.castShadow = false;
    this.body.add(this.heart, this.skirt);
    // jaula de cañas: seis costillas que salen de abajo y un aro que las ata
    const cage = [];
    for (let i = 0; i < 6; i++) cage.push(new THREE.TorusGeometry(0.4, 0.016, 5, 18, Math.PI * 0.68).rotateZ(-Math.PI / 2).rotateY((i / 6) * Math.PI * 2));
    for (const y of [-0.34, 0.2]) cage.push(new THREE.TorusGeometry(Math.sqrt(0.16 - y * y), 0.02, 5, 24).rotateX(Math.PI / 2).translate(0, y, 0));
    this.cage = mesh(mergeGeometries(cage), cane);
    this.body.add(this.cage);
    for (const s of [-1, 1]) {
      const e = mesh(new THREE.SphereGeometry(0.045, 8, 6), mat({ color: '#050a08', roughness: 1 }), s * 0.075, 0.05, -0.15);
      e.scale.set(1, 1.5, 0.6);
      e.rotation.z = s * 0.5;
      this.body.add(e);
    }
    const cry = mesh(new THREE.SphereGeometry(0.05, 8, 6), mat({ color: '#050a08', roughness: 1 }), 0, -0.09, -0.16); // boca abierta, como un grito
    cry.scale.set(0.8, 1.6, 0.5);
    this.body.add(cry);
  }

  pose(dt, e) {
    const swell = e.mode === 'windup' ? Math.min(1, e.modeT / 0.6) : 0;
    const dim = e.mode === 'dazed' ? 0.25 : 1;
    this.power = (this.power ?? 1) + (dim + swell * 1.6 - (this.power ?? 1)) * ease(dt, 9);
    this.glow.emissiveIntensity = 2.6 * this.power + Math.sin(this.t * 17) * 0.2;
    const size = e.mode === 'blink' ? Math.max(0.01, 1 - e.modeT / 0.12) : 1;
    this.shown = (this.shown ?? 1) + (size - (this.shown ?? 1)) * ease(dt, e.mode === 'blink' ? 40 : 10);
    this.body.scale.setScalar(Math.max(0.01, this.shown));
    this.body.visible = this.shown > 0.05;
    const w = 1 + Math.sin(this.t * 11) * 0.07 + swell * 0.35;
    this.heart.scale.set(w, 1 + Math.sin(this.t * 13 + 1) * 0.1 + swell * 0.3, w);
    this.skirt.scale.set(1 + swell * 0.2, 1 + Math.sin(this.t * 7) * 0.06, 1 + swell * 0.2);
    this.cage.rotation.y = this.t * (0.8 + swell * 7);
    this.body.rotation.z = Math.sin(this.t * 1.9) * 0.12;
  }
}

// ---------------- Carpa: pez pálido de lo hondo, con la boca llena de dientes ----------------
class CarpaView extends EnemyView {
  constructor(scene) {
    super(scene);
    const skin = this.flashy(mat({ vertexColors: true, roughness: 0.28, metalness: 0.15 }));
    const fin = this.flashy(mat({ color: '#4a4640', roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.88 }));
    this.body = new THREE.Group();
    this.body.position.y = 0.3;
    this.root.add(this.body);
    // cuerpo alargado: nariz hacia -Z
    const side = [[0, -0.62], [0.12, -0.56], [0.23, -0.36], [0.27, -0.1], [0.22, 0.2], [0.12, 0.45], [0.05, 0.62], [0, 0.64]].map(([x, y]) => new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(new THREE.SplineCurve(side).getPoints(26), 20).rotateX(Math.PI / 2).scale(0.72, 1.08, 1);
    shade(geo, '#a39d8f', '#2f3236', 0.25);
    // manchas de herrumbre en el lomo, cada pez las suyas
    const c = geo.attributes.color;
    const p = geo.attributes.position;
    const seed = Math.random() * 9;
    for (let i = 0; i < c.count; i++) if (Math.sin(p.getZ(i) * 9 + seed) * Math.cos(p.getX(i) * 11 + seed) > 0.35) c.setXYZ(i, 0.2, 0.13, 0.11);
    this.body.add(mesh(geo, skin));
    const shape = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return new THREE.ShapeGeometry(s); };
    // (las aletas se dibujan de perfil: x = hacia la cola)
    const profile = (pts) => shape(pts).rotateY(-Math.PI / 2);
    this.body.add(mesh(profile([[-0.22, 0.24], [0, 0.44], [0.3, 0.36], [0.26, 0.16]]), fin));
    this.tail = new THREE.Group();
    this.tail.position.z = 0.58;
    this.tail.add(mesh(profile([[0, 0.05], [0.36, 0.32], [0.24, 0], [0.36, -0.3], [0, -0.05]]), fin));
    this.body.add(this.tail);
    this.fins = [-1, 1].map((s) => {
      const f = mesh(shape([[0, 0], [s * 0.3, 0.06], [s * 0.26, -0.16], [0, -0.12]]).rotateX(-Math.PI / 2), fin, s * 0.15, -0.1, -0.2);
      this.body.add(f);
      return { f, s };
    });
    const maw = mesh(new THREE.SphereGeometry(0.13, 12, 8), mat({ color: '#0a0607', roughness: 1 }), 0, -0.02, -0.55);
    maw.scale.set(0.85, 1, 0.6);
    const fangs = teeth(10, 0.115, 0.11, mat({ color: BONE, roughness: 0.5 }));
    fangs.position.set(0, -0.02, -0.62);
    this.body.add(maw, fangs);
    for (const s of [-1, 1]) {
      const e = eye(0.05, s * 0.13, 0.09, -0.43, '#dfe6d0');
      e.rotation.y = -s * 1.1;
      this.body.add(e);
      const barb = mesh(new THREE.CapsuleGeometry(0.012, 0.16, 2, 5), fin, s * 0.08, -0.1, -0.6);
      barb.rotation.z = s * 0.7;
      this.body.add(barb);
    }
  }

  pose(dt, e) {
    const flying = e.mode === 'charge';
    const vy = e.vy ?? e.body.vy;
    // en el aire sigue la curva del salto
    const tilt = flying ? Math.atan2(vy, Math.max(1, e.speed)) : 0;
    this.body.rotation.x += (tilt - this.body.rotation.x) * ease(dt, flying ? 18 : 6);
    const beat = flying ? 24 : 5 + e.speed * 2.5;
    this.phase = (this.phase ?? 0) + dt * beat;
    this.tail.rotation.y = Math.sin(this.phase) * (flying ? 0.7 : 0.45);
    this.body.rotation.y = Math.sin(this.phase - 0.9) * 0.12;
    this.body.rotation.z = flying ? Math.sin(this.t * 9) * 0.25 : 0;
    for (const { f, s } of this.fins) f.rotation.z = s * (flying ? 0.5 : Math.sin(this.t * 3) * 0.25);
  }
}

export const ISLAND_VIEWS = { vilano: VilanoView, rodapiedra: RodapiedraView, candelilla: CandelillaView, carpa: CarpaView };
