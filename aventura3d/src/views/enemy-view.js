// Aspecto y animación de los enemigos (diseños originales). Las decisiones están en
// src/sim/enemies.js y src/sim/boss.js; aquí solo se dibuja lo que dicen: posición, modo y golpe.

import * as THREE from 'three';
import { EnemyView, lumpy, shade, mat, mesh, eye, teeth, BONE } from './enemy-parts.js';
import { ISLAND_VIEWS } from './enemy-view-island.js';
import { DARK_VIEWS } from './enemy-view-dark.js';
import { SiraView } from './enemy-view-sira.js';

// ---------------- Babosa de niebla: gelatina turbia con huesos de lo que se ha tragado ----------------
class SlimeView extends EnemyView {
  constructor(scene) {
    super(scene);
    const jelly = this.flashy(mat({ color: '#59666a', roughness: 0.12, transparent: true, opacity: 0.74, emissive: '#0c1214' }));
    // borde luminoso, como la gelatina a contraluz
    jelly.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.5);
        totalEmissiveRadiance += vec3(0.12, 0.17, 0.18) * rim;
        diffuseColor.a = mix(diffuseColor.a, 1.0, rim * 0.7);`);
    };
    jelly.customProgramCacheKey = () => 'slime-jelly';
    this.blob = new THREE.Group();
    // cuerpo en forma de gota, más ancho abajo
    const profile = [[0, 0], [0.42, 0.01], [0.54, 0.1], [0.55, 0.24], [0.46, 0.44], [0.32, 0.6], [0.16, 0.72], [0, 0.76]].map(([x, y]) => new THREE.Vector2(x, y));
    const body = mesh(lumpy(new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(22), 26), 0.06, 5), jelly);
    const core = this.flashy(mat({ color: BONE, emissive: '#2a241a', emissiveIntensity: 0.8 }));
    this.core = mesh(lumpy(new THREE.IcosahedronGeometry(0.17, 2), 0.25, 9), core, 0, 0.3, 0.06);
    this.core.castShadow = false;
    this.blob.add(this.core, body, eye(0.07, -0.15, 0.46, -0.36, '#d8e4e0'), eye(0.07, 0.15, 0.46, -0.36, '#d8e4e0'));
    // costillas clavadas en el lomo
    for (const [x, y, z, lean] of [[-0.2, 0.62, 0.12, 0.5], [0.05, 0.74, 0.16, 0.1], [0.24, 0.56, 0.18, -0.55], [-0.05, 0.5, 0.4, 0]]) {
      const rib = mesh(new THREE.ConeGeometry(0.032, 0.34, 6), core, x, y, z);
      rib.rotation.set(0.5, 0, lean);
      this.blob.add(rib);
    }
    // boca: una raja negra con dientes desiguales
    const maw = mesh(new THREE.SphereGeometry(0.17, 14, 8), mat({ color: '#07080a', roughness: 1 }), 0, 0.23, -0.47);
    maw.scale.set(1.1, 0.5, 0.45);
    const fangs = teeth(7, 0.15, 0.13, core, 0.1, Math.PI - 0.1); // solo los de arriba: si no, parece que sonríe
    fangs.scale.set(1.05, 0.5, 1);
    fangs.position.set(0, 0.22, -0.54);
    this.blob.add(maw, fangs);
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

// ---------------- Cangrejo acorazado ----------------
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
    const limb = this.flashy(mat({ color: '#33231f', roughness: 0.6 }));
    const claw = this.flashy(mat({ color: '#4d2420', roughness: 0.45 }));
    const body = new THREE.Group();
    this.body = body;
    // caparazón aplastado con púas en el borde
    const dome = lumpy(new THREE.SphereGeometry(0.55, 28, 16), 0.05, 9);
    dome.scale(1.15, 0.52, 0.86);
    body.add(mesh(shade(dome, '#4a352b', '#2f2523', 0.3), shell, 0, 0.42, 0));
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.05 + (0.9 * i) / 8);
      const spike = mesh(new THREE.ConeGeometry(0.05, i % 2 ? 0.2 : 0.32, 6), limb, Math.cos(a) * 0.62, 0.52, Math.sin(a) * 0.46);
      spike.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2);
      body.add(spike);
    }
    for (const s of [-1, 1]) {
      body.add(eye(0.065, s * 0.15, 0.5, -0.44)); // hundidos bajo el borde del caparazón
      const brow = mesh(new THREE.ConeGeometry(0.06, 0.3, 6), limb, s * 0.2, 0.62, -0.44);
      brow.rotation.set(-1.1, 0, -s * 0.5);
      const jaw = mesh(new THREE.ConeGeometry(0.035, 0.17, 5), limb, s * 0.06, 0.32, -0.5);
      jaw.rotation.set(Math.PI - 0.5, 0, s * 0.3);
      body.add(brow, jaw);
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

// ---------------- Escupebruma: flor podrida que escupe niebla ----------------
class SpitterView extends EnemyView {
  constructor(scene) {
    super(scene);
    const stem = this.flashy(mat({ color: '#33352a', roughness: 0.9 }));
    const petal = this.flashy(mat({ color: '#4a2530', roughness: 0.7, side: THREE.DoubleSide }));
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
    this.bulb = mesh(shade(lumpy(new THREE.SphereGeometry(0.29, 20, 14), 0.07, 8), '#6b5450', '#2f1c24', 0.3), bulb);
    this.head.add(this.bulb);
    const mouth = mesh(new THREE.TorusGeometry(0.12, 0.05, 10, 18), petal, 0, 0, -0.27);
    const hole = mesh(new THREE.CircleGeometry(0.12, 16), mat({ color: '#120a18', roughness: 1 }), 0, 0, -0.285);
    hole.rotation.y = Math.PI;
    this.head.add(mouth, hole, teeth(11, 0.125, 0.12, mat({ color: BONE, roughness: 0.6 })).translateZ(-0.31), eye(0.05, -0.13, 0.2, -0.2, '#b9c46a'), eye(0.05, 0.13, 0.2, -0.2, '#b9c46a'));
    this.petals = [];
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Group();
      g.rotation.z = (i / 7) * Math.PI * 2;
      const pet = mesh(new THREE.ConeGeometry(0.13, 0.46 + (i % 3) * 0.08, 7), petal, 0, 0.36, 0.02); // en punta y desiguales
      pet.scale.set(1, 1, 0.22);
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

// ---------------- El Extinto ----------------
// Un ser acorazado de piedra quemada con el ascua robada brillando en su interior.
class BossView extends EnemyView {
  constructor(scene) {
    super(scene);
    const armor = this.flashy(mat({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }));
    const skin = this.flashy(mat({ color: '#1d1a20', roughness: 0.8 }));
    const horn = mat({ color: '#8d8270', roughness: 0.7 });
    this.heartMat = mat({ color: '#ffd98a', emissive: '#ffb347', emissiveIntensity: 2.5, roughness: 0.3 });
    this.body = new THREE.Group();
    this.root.add(this.body);
    // vientre y ascua
    this.body.add(mesh(lumpy(new THREE.SphereGeometry(1, 28, 18), 0.05, 4).scale(1, 0.85, 1), skin, 0, 1.15, 0));
    this.heart = mesh(new THREE.IcosahedronGeometry(0.42, 1), this.heartMat, 0, 1.25, -0.72);
    this.heart.castShadow = false;
    this.body.add(this.heart);
    // placas del caparazón: se abren cuando está mareado
    this.plates = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const geo = shade(lumpy(new THREE.SphereGeometry(1.28, 14, 12, 0, (Math.PI * 2) / 6.2, 0.12, 1.75), 0.09, 5), '#35312f', '#4c4a44', 0.32);
      const pivot = new THREE.Group();
      pivot.position.set(0, 1.1, 0);
      pivot.rotation.y = a;
      const plate = mesh(geo, armor);
      const hinge = new THREE.Group();
      hinge.add(plate);
      for (let k = 0; k < 2; k++) {
        const spike = mesh(new THREE.ConeGeometry(0.11, 0.6, 7), horn);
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
      this.head.add(eye(0.13, s * 0.21, 0.1, -0.4, '#ffa030'));
      const c = new THREE.CatmullRomCurve3([[s * 0.3, 0.2, 0], [s * 0.62, 0.42, -0.1], [s * 0.7, 0.75, -0.35]].map((p) => new THREE.Vector3(...p)));
      this.head.add(mesh(new THREE.TubeGeometry(c, 10, 0.075, 8), horn));
    }
    const jaw = teeth(8, 0.27, 0.24, horn, 0.12, Math.PI - 0.12); // dientes de arriba, como una reja
    jaw.position.set(0, -0.3, -0.42);
    jaw.scale.y = 0.75;
    this.head.add(jaw);
    this.body.add(this.head);
    // brazos gruesos
    this.arms = [-1, 1].map((s) => {
      const arm = new THREE.Group();
      arm.position.set(s * 0.95, 1.2, -0.4);
      const up = mesh(new THREE.CapsuleGeometry(0.24, 0.6, 5, 12), skin, s * 0.18, -0.35, -0.1);
      const fist = mesh(shade(lumpy(new THREE.IcosahedronGeometry(0.42, 2), 0.12, 5), '#2f2c2b', '#4c4a44', 0.32), armor, s * 0.24, -0.9, -0.2);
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

export const VIEWS = { slime: SlimeView, crab: CrabView, spitter: SpitterView, boss: BossView, sira: SiraView, ...ISLAND_VIEWS, ...DARK_VIEWS };
export const ENEMY_TYPES = Object.keys(VIEWS);
export const createEnemyView = (type, scene) => new VIEWS[type](scene);
