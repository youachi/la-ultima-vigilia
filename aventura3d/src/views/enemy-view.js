// Aspecto y animación de los enemigos (diseños originales). Las decisiones están en
// src/sim/enemies.js y src/sim/boss.js; aquí solo se dibuja lo que dicen: posición, modo y golpe.

import * as THREE from 'three';

// ---------------- Herramientas de modelado ----------------

const hash = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
// Abolla una geometría para que no parezca una esfera perfecta
function lumpy(geo, amount, freq = 3) {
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
function shade(geo, low, high, speckle = 0.12) {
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
const mat = (opts) => new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: false, ...opts });
const mesh = (geo, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};
function eye(r, x, y, z, iris = '#ffcd75') {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(r, 14, 10), mat({ color: iris, roughness: 0.15, emissive: iris, emissiveIntensity: 0.25 })));
  const pupil = mesh(new THREE.SphereGeometry(r * 0.62, 10, 8), mat({ color: '#0d0e16', roughness: 0.1 }), 0, 0, -r * 0.52);
  pupil.scale.set(0.55, 1, 0.8);
  g.add(pupil);
  g.position.set(x, y, z);
  return g;
}

class EnemyView {
  constructor(scene) {
    this.root = new THREE.Group();
    this.flashing = []; // materiales que destellan al recibir un golpe
    this.t = Math.random() * 10;
    this.flash = 0;
    scene.add(this.root);
  }

  update(dt, e) {
    this.t += dt;
    this.root.position.set(e.pos.x, e.pos.y, e.pos.z);
    this.root.rotation.y = e.facing;
    this.pose(dt, e);
    this.flash = e.flash > 0 ? e.flash : Math.max(0, this.flash - dt);
    for (const f of this.flashing) f.m.emissive.copy(f.base).lerp(WHITE, this.flash > 0.12 ? 0.75 : 0);
  }

  // registra un material para el destello blanco
  flashy(m) {
    this.flashing.push({ m, base: m.emissive.clone() });
    return m;
  }

  remove() {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose?.();
    });
  }
}
const WHITE = new THREE.Color('#ffffff');

// ---------------- Babosa de niebla: gelatina con un remolino de bruma dentro ----------------
class SlimeView extends EnemyView {
  constructor(scene) {
    super(scene);
    const jelly = this.flashy(mat({ color: '#6fcbd6', roughness: 0.08, transparent: true, opacity: 0.72, emissive: '#0a2a33' }));
    // borde luminoso, como la gelatina a contraluz
    jelly.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.5);
        totalEmissiveRadiance += vec3(0.12, 0.34, 0.38) * rim;
        diffuseColor.a = mix(diffuseColor.a, 1.0, rim * 0.7);`);
    };
    jelly.customProgramCacheKey = () => 'slime-jelly';
    this.blob = new THREE.Group();
    // cuerpo en forma de gota, más ancho abajo
    const profile = [[0, 0], [0.42, 0.01], [0.54, 0.1], [0.55, 0.24], [0.46, 0.44], [0.32, 0.6], [0.16, 0.72], [0, 0.76]].map(([x, y]) => new THREE.Vector2(x, y));
    const body = mesh(lumpy(new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(22), 26), 0.06, 5), jelly);
    const core = this.flashy(mat({ color: '#2f4f9a', emissive: '#16305f', emissiveIntensity: 0.8 }));
    this.core = mesh(lumpy(new THREE.IcosahedronGeometry(0.17, 2), 0.25, 9), core, 0, 0.3, 0.06);
    this.core.castShadow = false;
    this.blob.add(this.core, body, eye(0.075, -0.17, 0.42, -0.38, '#f4f4f4'), eye(0.075, 0.17, 0.42, -0.38, '#f4f4f4'));
    // antenitas
    for (const s of [-1, 1]) {
      const stalk = mesh(new THREE.CapsuleGeometry(0.022, 0.16, 3, 6), jelly, s * 0.1, 0.8, 0);
      stalk.rotation.z = -s * 0.4;
      this.blob.add(stalk, mesh(new THREE.SphereGeometry(0.04, 8, 6), core, s * 0.145, 0.9, 0));
    }
    this.root.add(this.blob);
  }

  pose(dt, e) {
    const v = e.vy ?? e.body.vy;
    const ground = e.onGround ?? e.body.onGround;
    const target = ground ? 1 + Math.sin(this.t * 6) * 0.05 : 1 + Math.max(-0.22, Math.min(0.3, v * 0.06));
    this.stretch = (this.stretch ?? 1) + (target - (this.stretch ?? 1)) * (1 - Math.exp(-dt * 16));
    const w = 1 / Math.sqrt(this.stretch);
    this.blob.scale.set(w, this.stretch, w);
    this.core.rotation.set(this.t * 0.8, this.t * 1.3, 0);
  }
}

// ---------------- Cangrejo pinzarroja ----------------
// Pinza curva: dos medias lunas que se abren
function clawShape(sign) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.16 * sign, 0.1, 0.1 * sign, 0.4);
  s.quadraticCurveTo(0.05 * sign, 0.3, 0.015 * sign, 0.14);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2 }).translate(0, 0, -0.05).rotateX(-Math.PI / 2);
}
class CrabView extends EnemyView {
  constructor(scene) {
    super(scene);
    const shell = this.flashy(mat({ vertexColors: true, roughness: 0.42 }));
    const limb = this.flashy(mat({ color: '#9c3a2c', roughness: 0.5 }));
    const claw = this.flashy(mat({ color: '#c8452f', roughness: 0.36 }));
    const body = new THREE.Group();
    this.body = body;
    // caparazón aplastado con púas en el borde
    const dome = lumpy(new THREE.SphereGeometry(0.55, 28, 16), 0.05, 9);
    dome.scale(1.15, 0.52, 0.86);
    body.add(mesh(shade(dome, '#e0a070', '#a5321f', 0.16), shell, 0, 0.42, 0));
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.05 + (0.9 * i) / 8);
      const spike = mesh(new THREE.ConeGeometry(0.045, 0.14, 6), limb, Math.cos(a) * 0.62, 0.5, Math.sin(a) * 0.46);
      spike.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2);
      body.add(spike);
    }
    for (const s of [-1, 1]) {
      const stalk = mesh(new THREE.CapsuleGeometry(0.028, 0.16, 3, 8), limb, s * 0.16, 0.66, -0.32);
      stalk.rotation.x = -0.25;
      body.add(stalk, eye(0.07, s * 0.16, 0.8, -0.36));
    }
    this.root.add(body);
    this.claws = [-1, 1].map((side) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.46, 0.42, -0.26);
      const upper = mesh(new THREE.CapsuleGeometry(0.075, 0.24, 4, 10), limb, side * 0.08, 0, -0.14);
      upper.rotation.x = Math.PI / 2;
      const hand = new THREE.Group();
      hand.position.set(side * 0.1, 0.02, -0.34);
      hand.scale.setScalar(side < 0 ? 1.25 : 1); // una pinza más grande que la otra
      const a = mesh(clawShape(1), claw);
      const b = mesh(clawShape(-1), claw);
      hand.add(a, b, mesh(new THREE.SphereGeometry(0.1, 12, 8), claw));
      arm.add(upper, hand);
      body.add(arm);
      return { arm, a, b, side };
    });
    this.legs = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const leg = new THREE.Group();
        leg.position.set(side * 0.42, 0.36, -0.08 + i * 0.2);
        const up = mesh(new THREE.CapsuleGeometry(0.042, 0.26, 3, 8), limb, side * 0.13, 0.05, 0);
        up.rotation.z = side * -1.15;
        const low = mesh(new THREE.ConeGeometry(0.045, 0.42, 7), limb, side * 0.33, -0.14, 0);
        low.rotation.z = Math.PI + side * 0.35;
        leg.add(up, low);
        leg.rotation.y = side * (0.35 - i * 0.35);
        this.root.add(leg);
        this.legs.push({ leg, side, i, base: leg.rotation.y });
      }
    }
    this.phase = 0;
  }

  pose(dt, e) {
    const moving = e.speed > 0.2;
    this.phase += dt * (moving ? 7 + e.speed * 2.2 : 0);
    for (const { leg, side, i, base } of this.legs) {
      const s = Math.sin(this.phase + i * 2.1 + (side > 0 ? Math.PI : 0));
      leg.rotation.y = base + (moving ? s * 0.32 : 0);
      leg.rotation.z = moving ? Math.max(0, s) * 0.3 * side : 0;
    }
    this.body.position.y = moving ? Math.abs(Math.sin(this.phase)) * 0.03 : Math.sin(this.t * 2) * 0.015;
    const raise = e.mode === 'windup' ? Math.min(1, e.modeT / 0.2) : 0;
    const snap = e.mode === 'pinch' && e.modeT < 0.2;
    this.body.rotation.x = raise * 0.22 - (snap ? 0.18 : 0);
    for (const { arm, a, b, side } of this.claws) {
      arm.rotation.x += (raise * 1.0 - (snap ? 0.35 : 0) - arm.rotation.x) * (1 - Math.exp(-dt * 22));
      arm.rotation.y = -side * (snap ? 0.5 : 0.12);
      const open = e.mode === 'windup' ? 0.55 : snap ? 0 : 0.12 + Math.abs(Math.sin(this.t * 2.4 + side)) * 0.12;
      a.rotation.y = -open;
      b.rotation.y = open;
    }
  }
}

// ---------------- Escupebruma: flor carnosa que escupe niebla ----------------
class SpitterView extends EnemyView {
  constructor(scene) {
    super(scene);
    const stem = this.flashy(mat({ color: '#4d6b3c', roughness: 0.8 }));
    const petal = this.flashy(mat({ color: '#7a4f93', roughness: 0.55, side: THREE.DoubleSide }));
    const bulb = this.flashy(mat({ vertexColors: true, roughness: 0.5 }));
    const curve = new THREE.CatmullRomCurve3([[0, 0, 0.05], [0.06, 0.25, 0.12], [0, 0.5, 0.08], [0, 0.72, -0.02]].map((p) => new THREE.Vector3(...p)));
    this.root.add(mesh(new THREE.TubeGeometry(curve, 14, 0.075, 8), stem));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leaf = mesh(lumpy(new THREE.SphereGeometry(0.3, 10, 6), 0.1, 6), stem, Math.cos(a) * 0.3, 0.06, Math.sin(a) * 0.3);
      leaf.scale.set(1, 0.16, 0.45);
      leaf.rotation.set(0, -a, 0.25);
      this.root.add(leaf);
    }
    this.head = new THREE.Group();
    this.head.position.set(0, 0.86, -0.04);
    this.bulb = mesh(shade(lumpy(new THREE.SphereGeometry(0.29, 20, 14), 0.07, 8), '#c9b6d6', '#6a3f86', 0.14), bulb);
    this.head.add(this.bulb);
    const mouth = mesh(new THREE.TorusGeometry(0.12, 0.05, 10, 18), petal, 0, 0, -0.27);
    const hole = mesh(new THREE.CircleGeometry(0.12, 16), mat({ color: '#120a18', roughness: 1 }), 0, 0, -0.285);
    hole.rotation.y = Math.PI;
    this.head.add(mouth, hole, eye(0.055, -0.15, 0.17, -0.2, '#e8f08a'), eye(0.055, 0.15, 0.17, -0.2, '#e8f08a'));
    this.petals = [];
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Group();
      g.rotation.z = (i / 7) * Math.PI * 2;
      const pet = mesh(new THREE.SphereGeometry(0.2, 10, 8), petal, 0, 0.3, 0.02);
      pet.scale.set(0.6, 1, 0.14);
      const tilt = new THREE.Group();
      tilt.add(pet);
      g.add(tilt);
      this.head.add(g);
      this.petals.push(tilt);
    }
    this.root.add(this.head);
  }

  pose(dt, e) {
    const swell = e.mode === 'windup' ? Math.min(1, e.modeT / 0.45) : 0;
    this.swell = (this.swell ?? 0) + (swell - (this.swell ?? 0)) * (1 - Math.exp(-dt * 14));
    this.bulb.scale.setScalar(1 + this.swell * 0.35);
    this.head.rotation.z = Math.sin(this.t * 1.4) * 0.08;
    this.head.position.z = -0.04 + this.swell * 0.12;
    for (const p of this.petals) p.rotation.x = 0.25 + this.swell * 0.75 + Math.sin(this.t * 1.7) * 0.05;
  }
}

// ---------------- El Tragaluz ----------------
// Un ser acorazado de piedra y musgo con el corazón de luz robado brillando en su interior.
class BossView extends EnemyView {
  constructor(scene) {
    super(scene);
    const armor = this.flashy(mat({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }));
    const skin = this.flashy(mat({ color: '#3d3550', roughness: 0.6 }));
    const horn = mat({ color: '#d8cbb0', roughness: 0.5 });
    this.heartMat = mat({ color: '#ffd98a', emissive: '#ffb347', emissiveIntensity: 2.5, roughness: 0.3 });
    this.body = new THREE.Group();
    this.root.add(this.body);
    // vientre y corazón de luz
    this.body.add(mesh(lumpy(new THREE.SphereGeometry(1, 28, 18), 0.05, 4).scale(1, 0.85, 1), skin, 0, 1.15, 0));
    this.heart = mesh(new THREE.IcosahedronGeometry(0.42, 1), this.heartMat, 0, 1.25, -0.72);
    this.heart.castShadow = false;
    this.body.add(this.heart);
    // placas del caparazón: se abren cuando está mareado
    this.plates = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const geo = shade(lumpy(new THREE.SphereGeometry(1.28, 14, 12, 0, (Math.PI * 2) / 6.2, 0.12, 1.75), 0.06, 5), '#4d4a45', '#7f8a5c', 0.2);
      const pivot = new THREE.Group();
      pivot.position.set(0, 1.1, 0);
      pivot.rotation.y = a;
      const plate = mesh(geo, armor);
      const hinge = new THREE.Group();
      hinge.add(plate);
      for (let k = 0; k < 2; k++) {
        const spike = mesh(new THREE.ConeGeometry(0.11, 0.42, 7), horn);
        const ph = 0.45 + k * 0.55;
        const th = 0.5;
        spike.position.set(-Math.cos(th) * Math.sin(ph) * 1.36, Math.cos(ph) * 1.36, Math.sin(th) * Math.sin(ph) * 1.36);
        spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), spike.position.clone().normalize());
        hinge.add(spike);
      }
      pivot.add(hinge);
      this.body.add(pivot);
      this.plates.push(hinge);
    }
    // cabeza baja con cuernos y ojos
    this.head = new THREE.Group();
    this.head.position.set(0, 0.95, -1.15);
    this.head.add(mesh(lumpy(new THREE.SphereGeometry(0.48, 20, 14), 0.08, 6).scale(1.1, 0.8, 1), skin));
    for (const s of [-1, 1]) {
      this.head.add(eye(0.11, s * 0.24, 0.12, -0.38, '#ffb347'));
      const c = new THREE.CatmullRomCurve3([[s * 0.3, 0.2, 0], [s * 0.62, 0.42, -0.1], [s * 0.7, 0.75, -0.35]].map((p) => new THREE.Vector3(...p)));
      this.head.add(mesh(new THREE.TubeGeometry(c, 10, 0.075, 8), horn));
    }
    this.body.add(this.head);
    // brazos gruesos
    this.arms = [-1, 1].map((s) => {
      const arm = new THREE.Group();
      arm.position.set(s * 0.95, 1.2, -0.4);
      const up = mesh(new THREE.CapsuleGeometry(0.24, 0.6, 5, 12), skin, s * 0.18, -0.35, -0.1);
      const fist = mesh(shade(lumpy(new THREE.IcosahedronGeometry(0.42, 2), 0.12, 5), '#4d4a45', '#8a9464', 0.2), armor, s * 0.24, -0.9, -0.2);
      arm.add(up, fist);
      this.body.add(arm);
      return { arm, s };
    });
    this.open = 0;
  }

  pose(dt, e) {
    const k = 1 - Math.exp(-dt * 9);
    const dazed = e.mode === 'dazed';
    this.open += ((dazed ? 1 : e.mode === 'hover' ? 0.4 : e.mode === 'sleep' ? -0.05 : 0.08) - this.open) * k;
    this.plates.forEach((p, i) => { p.rotation.x = this.open * 0.55 + Math.sin(this.t * 2 + i) * 0.015; });
    const pulse = 0.5 + 0.5 * Math.sin(this.t * (dazed ? 9 : 2.5));
    this.heartMat.emissiveIntensity = e.mode === 'sleep' ? 0.6 : dazed ? 4 + pulse * 3 : 1.4 + pulse;
    this.heart.rotation.y = this.t;
    const raise = e.mode === 'windup' ? Math.min(1, e.modeT / 0.5) : e.mode === 'roar' ? 0.7 : 0;
    const slam = e.mode === 'slam' ? 1 : 0;
    this.raise = (this.raise ?? 0) + (raise - slam * 0.5 - (this.raise ?? 0)) * (1 - Math.exp(-dt * (slam ? 40 : 10)));
    const moving = e.speed > 0.5;
    for (const { arm, s } of this.arms) {
      arm.rotation.x = -this.raise * 2.3 + (moving ? Math.sin(this.t * 7 + s) * 0.35 : 0) + (dazed ? 0.3 : 0);
      arm.rotation.z = s * (0.1 + (e.mode === 'hover' ? 0.8 + Math.sin(this.t * 5) * 0.3 : 0));
    }
    this.body.rotation.x = dazed ? Math.sin(this.t * 5) * 0.08 : this.raise * 0.25;
    this.body.rotation.z = dazed ? Math.sin(this.t * 3.7) * 0.12 : 0;
    this.body.position.x = e.mode === 'aim' ? Math.sin(this.t * 60) * 0.05 : 0;
    this.body.position.y = e.mode === 'sleep' ? -0.25 + Math.sin(this.t * 1.2) * 0.03 : moving ? Math.abs(Math.sin(this.t * 7)) * 0.08 : 0;
    this.head.rotation.x = e.mode === 'roar' ? -0.5 + Math.sin(this.t * 30) * 0.05 : dazed ? 0.4 : 0;
  }
}

const VIEWS = { slime: SlimeView, crab: CrabView, spitter: SpitterView, boss: BossView };
export const ENEMY_TYPES = Object.keys(VIEWS);
export const createEnemyView = (type, scene) => new VIEWS[type](scene);
