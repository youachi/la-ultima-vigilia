// Aspecto y animación de los lobos de ceniza, los ahogados, los loseros y las cinco criaturas
// fuertes (diseños originales). Lo que hacen está en src/sim/enemies-dark.js.

import * as THREE from 'three';
import { EnemyView, lumpy, shade, mat, mesh, eye, teeth, BONE } from './enemy-parts.js';
import { RodapiedraView, CandelillaView } from './enemy-view-island.js';
import { ELITES } from '../sim/elites-data.js';

const ease = (dt, speed) => 1 - Math.exp(-dt * speed);
const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));

// Da color a las piezas que aún no lo tienen (sin él, saldrían negras)
function paint(root, low, high) {
  root.traverse((o) => {
    if (o.isMesh && o.material.vertexColors && !o.geometry.attributes.color) o.geometry = shade(o.geometry, low, high, 0.2);
  });
}

// ---------------- Lobo de ceniza: pellejo gris sobre los huesos y brasas por dentro ----------------
class LoboView extends EnemyView {
  constructor(scene, elite = false) {
    super(scene);
    const hide = this.flashy(mat({ vertexColors: true, roughness: 0.95 }));
    const bone = this.flashy(mat({ color: elite ? '#d8d0bd' : BONE, roughness: 0.6 }));
    this.ember = mat({ color: '#3a1206', emissive: '#ff6a1c', emissiveIntensity: 1.6, roughness: 0.6 });
    const [low, high] = elite ? ['#4a4848', '#a19d96'] : ['#242325', '#5d5a57'];
    this.body = new THREE.Group();
    this.body.position.y = 0.72;
    this.root.add(this.body);
    // pecho ancho, cintura hundida y cadera: tres bultos unidos
    const chest = mesh(shade(lumpy(new THREE.SphereGeometry(0.29, 18, 14).scale(0.85, 1.05, 1.15), 0.12, 9), low, high, 0.3), hide, 0, 0.02, -0.24);
    const waist = mesh(shade(lumpy(new THREE.CapsuleGeometry(0.16, 0.5, 6, 14).rotateX(Math.PI / 2), 0.1, 11), low, high, 0.3), hide, 0, 0.04, 0.12);
    const hip = mesh(shade(lumpy(new THREE.SphereGeometry(0.21, 16, 12).scale(0.85, 1, 1.1), 0.12, 9), low, high, 0.3), hide, 0, 0, 0.42);
    this.body.add(chest, waist, hip);
    // costillas al aire con las brasas detrás
    const glow = mesh(new THREE.SphereGeometry(0.2, 12, 10).scale(0.95, 0.75, 1.1), this.ember, 0, -0.03, -0.02);
    glow.castShadow = false;
    this.body.add(glow);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const rib = mesh(new THREE.TorusGeometry(0.2 - i * 0.012, 0.016, 5, 10, Math.PI * 0.85), bone, 0, 0, -0.1 + i * 0.09);
        rib.rotation.set(0, s > 0 ? 0 : Math.PI, -Math.PI * 0.42);
        this.body.add(rib);
      }
    }
    // espinazo erizado
    const spikes = elite ? 11 : 8;
    for (let i = 0; i < spikes; i++) {
      const t = i / (spikes - 1);
      const long = (elite ? 0.34 : 0.17) * (1 - Math.abs(t - 0.25) * 0.9) + 0.04;
      const sp = mesh(new THREE.ConeGeometry(0.032, long, 5), i % 2 ? hide : bone, Math.sin(i * 2.1) * 0.03, 0.24 - t * 0.05, -0.42 + t * 0.9);
      sp.rotation.x = 0.65;
      this.body.add(sp);
    }
    // cabeza alargada con la mandíbula abierta
    this.head = new THREE.Group();
    this.head.position.set(0, 0.2, -0.52);
    this.head.add(mesh(shade(lumpy(new THREE.SphereGeometry(0.17, 16, 12).scale(0.9, 0.9, 1.1), 0.1, 11), low, high, 0.3), hide));
    this.head.add(mesh(shade(lumpy(new THREE.CapsuleGeometry(0.075, 0.22, 5, 10).rotateX(Math.PI / 2), 0.08, 14), low, high, 0.3), hide, 0, -0.02, -0.22));
    this.jaw = new THREE.Group();
    this.jaw.position.set(0, -0.09, -0.06);
    this.jaw.add(mesh(new THREE.CapsuleGeometry(0.05, 0.22, 4, 8).rotateX(Math.PI / 2).scale(1.1, 0.6, 1), hide, 0, -0.02, -0.14));
    this.head.add(this.jaw);
    for (const s of [-1, 1]) {
      this.head.add(eye(0.035, s * 0.085, 0.06, -0.14, '#ff8a2c'));
      const ear = mesh(new THREE.ConeGeometry(0.055, 0.2, 5), hide, s * 0.1, 0.17, 0.05);
      ear.rotation.set(0.5, 0, -s * 0.35);
      this.head.add(ear);
      for (let i = 0; i < 4; i++) {
        const top = mesh(new THREE.ConeGeometry(0.013, i ? 0.05 : 0.085, 4), bone, s * 0.055, -0.1, -0.33 + i * 0.05);
        top.rotation.x = Math.PI;
        const down = mesh(new THREE.ConeGeometry(0.012, 0.045, 4), bone, s * 0.045, 0.02, -0.25 + i * 0.05);
        this.head.add(top);
        this.jaw.add(down);
      }
    }
    this.body.add(this.head);
    // patas: muslo, caña y garra
    this.legs = [];
    for (const [z, back] of [[-0.3, false], [0.42, true]]) {
      for (const s of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(s * 0.17, -0.06, z);
        const thigh = mesh(shade(lumpy(new THREE.CapsuleGeometry(0.075, 0.2, 4, 9), 0.08, 12), low, high, 0.3), hide, 0, -0.14, back ? 0.03 : 0);
        const knee = new THREE.Group();
        knee.position.set(0, -0.3, back ? 0.09 : 0.01);
        const shin = mesh(new THREE.CylinderGeometry(0.038, 0.026, 0.36, 7), hide, 0, -0.16, back ? -0.04 : 0);
        shin.rotation.x = back ? 0.3 : 0;
        const paw = mesh(new THREE.SphereGeometry(0.05, 8, 6).scale(1, 0.6, 1.5), hide, 0, -0.34, back ? -0.11 : -0.03);
        knee.add(shin, paw);
        for (const c of [-1, 0, 1]) {
          const claw = mesh(new THREE.ConeGeometry(0.01, 0.06, 4), bone, c * 0.028, -0.35, (back ? -0.11 : -0.03) - 0.09);
          claw.rotation.x = -Math.PI / 2 - 0.3;
          knee.add(claw);
        }
        leg.add(thigh, knee);
        leg.rotation.x = back ? -0.2 : 0;
        this.body.add(leg);
        this.legs.push({ leg, knee, back, s, base: leg.rotation.x });
      }
    }
    this.tail = new THREE.Group();
    this.tail.position.set(0, 0.06, 0.6);
    this.tail.add(mesh(new THREE.TubeGeometry(curve([[0, 0, 0], [0, -0.06, 0.18], [0, -0.2, 0.34], [0, -0.26, 0.5]]), 10, 0.035, 6), hide));
    this.body.add(this.tail);
    this.body.add(mesh(shade(lumpy(new THREE.CapsuleGeometry(0.15, 0.2, 6, 12).rotateX(Math.PI / 2 - 0.5), 0.1, 10), low, high, 0.3), hide, 0, 0.14, -0.42)); // cuello
    paint(this.root, low, high);
    this.phase = Math.random() * 6;
  }

  pose(dt, e) {
    const k = ease(dt, 14);
    const crouch = e.mode === 'aim' ? 1 : 0;
    const air = e.mode === 'charge' ? 1 : 0;
    const howl = e.mode === 'roar' ? 1 : 0;
    this.crouch = (this.crouch ?? 0) + (crouch - (this.crouch ?? 0)) * k;
    this.air = (this.air ?? 0) + (air - (this.air ?? 0)) * k;
    this.howl = (this.howl ?? 0) + (howl - (this.howl ?? 0)) * ease(dt, 6);
    const run = Math.min(1, e.speed / 5);
    this.phase += dt * (3 + e.speed * 2.1);
    this.body.position.y = 0.72 - this.crouch * 0.2 + Math.abs(Math.sin(this.phase)) * 0.06 * run - (e.mode === 'dazed' ? 0.08 : 0);
    this.body.position.x = crouch ? Math.sin(this.t * 48) * 0.012 : 0;
    const skid = this.skid = (this.skid ?? 0) + ((e.mode === 'dazed' ? 1 : 0) - (this.skid ?? 0)) * ease(dt, 8);
    this.body.position.z = this.crouch * 0.16; // coge impulso hacia atrás
    this.body.rotation.x = this.crouch * -0.16 + this.air * 0.22 + this.howl * 0.25 + Math.sin(this.phase + 0.6) * 0.13 * run * (1 - this.air) - skid * 0.22;
    this.body.rotation.z = skid * Math.sin(this.t * 9) * 0.09;
    for (const { leg, knee, back, s, base } of this.legs) {
      const swing = Math.sin(this.phase + (back ? 2.4 : 0) + (s > 0 ? 0.7 : 0));
      leg.rotation.x = base + swing * 0.75 * run * (1 - this.air) + this.air * (back ? 1 : -1.1) + this.crouch * (back ? -0.3 : 0.5);
      knee.rotation.x = Math.max(0, -swing) * 0.7 * run + this.crouch * (back ? 0.6 : -0.8);
    }
    this.head.rotation.x = Math.sin(this.t * 1.6) * 0.06 - this.crouch * 0.15 + this.howl * 0.75;
    this.head.rotation.y = e.mode === 'wander' ? Math.sin(this.t * 0.7) * 0.35 : 0;
    this.jaw.rotation.x = 0.12 + (crouch || air ? 0.4 : 0) + this.howl * 0.35 + Math.sin(this.t * 7) * 0.03;
    this.tail.rotation.set(-this.air * 0.6, Math.sin(this.t * 3) * 0.25, 0);
    this.ember.emissiveIntensity = 1.3 + Math.sin(this.t * 5) * 0.35 + (crouch + howl) * 2.4;
  }
}

// ---------------- Ahogado: marinero hinchado de agua, con el capote pegado y algas ----------------
class AhogadoView extends EnemyView {
  constructor(scene, elite = false) {
    super(scene);
    const skin = this.flashy(mat({ color: '#6d7b74', roughness: 0.28 }));
    const coat = this.flashy(mat({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide }));
    const weed = this.flashy(mat({ color: '#28331f', roughness: 0.4, side: THREE.DoubleSide }));
    const shell = this.flashy(mat({ color: '#8f8a7c', roughness: 0.9 }));
    const [low, high] = elite ? ['#15181c', '#39404a'] : ['#1a1f1e', '#3a4641'];
    this.body = new THREE.Group();
    this.root.add(this.body);
    // piernas
    this.legs = [-1, 1].map((s) => {
      const leg = new THREE.Group();
      leg.position.set(s * 0.14, 0.78, 0);
      leg.add(mesh(shade(lumpy(new THREE.CapsuleGeometry(0.1, 0.5, 5, 10), 0.08, 9), low, high, 0.2), coat, 0, -0.32, 0));
      leg.add(mesh(new THREE.SphereGeometry(0.11, 10, 8).scale(0.9, 0.55, 1.5), coat, 0, -0.7, -0.05));
      this.body.add(leg);
      return { leg, s };
    });
    // tronco encorvado con el capote hecho jirones
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.8, 0);
    const flaps = new THREE.CylinderGeometry(0.24, elite ? 0.46 : 0.4, elite ? 0.95 : 0.8, 16, 4, true, 0.35, Math.PI * 2 - 0.7);
    const p = flaps.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.35) p.setY(i, p.getY(i) + (Math.sin(p.getX(i) * 31 + p.getZ(i) * 17) * 0.5 + 0.5) * 0.24); // bajo roto
    flaps.computeVertexNormals();
    flaps.rotateY(Math.PI);
    this.torso.add(mesh(shade(flaps, low, high, 0.3), coat, 0, elite ? -0.02 : 0.06, 0));
    this.torso.add(mesh(shade(lumpy(new THREE.SphereGeometry(0.29, 18, 14).scale(1, 1.25, 0.8), 0.1, 7), low, high, 0.25), coat, 0, 0.42, 0.03));
    this.body.add(this.torso);
    for (let i = 0; i < 9; i++) { // lapas pegadas al hombro
      const b = mesh(new THREE.ConeGeometry(0.03 + (i % 3) * 0.01, 0.05, 6), shell, 0.2 + Math.cos(i * 2.3) * 0.08, 0.55 + Math.sin(i * 1.7) * 0.13, -0.05 + Math.sin(i * 2.9) * 0.14);
      b.rotation.z = -0.9;
      this.torso.add(b);
    }
    // cabeza caída, sin rasgos salvo los ojos y la boca abierta
    this.head = new THREE.Group();
    this.head.position.set(0, 0.8, -0.13);
    this.head.add(mesh(lumpy(new THREE.SphereGeometry(0.165, 18, 14).scale(0.9, 1.15, 1), 0.07, 9), skin));
    const mouth = mesh(new THREE.SphereGeometry(0.06, 10, 8).scale(0.8, 1.4, 0.5), mat({ color: '#07090a', roughness: 1 }), 0, -0.1, -0.14);
    this.head.add(mouth, eye(0.034, -0.062, 0.03, -0.135, '#9fd0dc'), eye(0.034, 0.062, 0.03, -0.135, '#9fd0dc'));
    for (let i = 0; i < 11; i++) { // algas por pelo
      const a = (i / 11) * Math.PI * 1.5 + Math.PI * 0.25 - Math.PI / 2;
      const long = 0.26 + ((i * 7) % 5) * 0.05;
      const strip = mesh(new THREE.PlaneGeometry(0.055, long, 1, 4).translate(0, -long / 2, 0), weed, Math.cos(a) * 0.14, 0.11, Math.sin(a) * 0.14);
      strip.rotation.set(0, -a + Math.PI / 2, 0);
      strip.rotateX(-0.12);
      this.head.add(strip);
    }
    if (elite) { // lo que queda de un sombrero de capitán
      const brim = mesh(shade(lumpy(new THREE.CylinderGeometry(0.3, 0.33, 0.035, 20), 0.06, 8), low, high, 0.2), coat, 0, 0.16, 0);
      brim.rotation.set(0.14, 0, 0.1);
      this.head.add(brim, mesh(shade(new THREE.CylinderGeometry(0.15, 0.185, 0.17, 16), low, high, 0.2), coat, 0, 0.25, 0.01));
    }
    this.torso.add(this.head);
    // brazos largos; el derecho es el que golpea
    this.arms = [-1, 1].map((s) => {
      const arm = new THREE.Group();
      arm.position.set(s * 0.29, 0.62, 0);
      arm.add(mesh(shade(lumpy(new THREE.CapsuleGeometry(0.075, 0.32, 5, 9), 0.08, 10), low, high, 0.2), coat, 0, -0.2, 0));
      const fore = new THREE.Group();
      fore.position.set(0, -0.42, 0);
      fore.add(mesh(new THREE.CapsuleGeometry(0.055, 0.36, 5, 9), skin, 0, -0.18, 0));
      for (let i = -1; i <= 1; i++) {
        const finger = mesh(new THREE.ConeGeometry(0.02, 0.2, 5), skin, i * 0.04, -0.46, -0.02);
        finger.rotation.set(Math.PI + 0.35, 0, i * 0.2);
        fore.add(finger);
      }
      arm.add(fore);
      this.torso.add(arm);
      return { arm, fore, s };
    });
    this.heavyStep = elite;
    if (elite) { // un trozo del timón, agarrado
      const iron = mat({ color: '#4b3a2a', roughness: 0.8 });
      const wheel = new THREE.Group();
      wheel.position.set(0, -0.5, -0.05);
      wheel.add(mesh(new THREE.TorusGeometry(0.4, 0.04, 7, 20, Math.PI * 1.3), iron));
      for (let i = 0; i < 5; i++) {
        const spoke = mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.62, 6).translate(0, 0.28, 0), iron);
        spoke.rotation.z = i * 0.82 - Math.PI / 2;
        wheel.add(spoke);
      }
      wheel.rotation.y = Math.PI / 2;
      this.wheel = wheel;
      this.arms[1].fore.add(wheel);
    }
    paint(this.root, low, high);
    this.phase = Math.random() * 6;
  }

  pose(dt, e) {
    const k = ease(dt, 10);
    const go = (key, want, speed = k) => { this[key] = (this[key] ?? 0) + (want - (this[key] ?? 0)) * speed; return this[key]; };
    const down = go('down', e.mode === 'fallen' ? 1 : 0, ease(dt, e.mode === 'fallen' ? 9 : 3));
    const back = go('back', e.mode === 'windup' ? Math.min(1, e.modeT / 0.5) : 0);
    const hit = go('hit', e.mode === 'pinch' && e.modeT < 0.3 ? 1 : 0, ease(dt, 26));
    this.phase += dt * (1.4 + e.speed * 2.6);
    const step = Math.min(1, e.speed / 1.8);
    if (this.heavyStep) this.stomp(step, 0.3);
    if (this.was !== 'pinch' && e.mode === 'pinch') this.fx('drops', 0.3, 0.9, -0.7, 0.25);
    this.was = e.mode;
    const guard = this.wheel ? go('guard', e.mode === 'chase' ? 1 : 0) : 0; // el capitán, con el timón por delante
    // tumbado boca abajo cuando ha caído; si va a levantarse, tiembla
    const shake = e.mode === 'fallen' && e.modeT > 2.8 ? Math.sin(this.t * 38) * 0.03 : 0;
    this.body.rotation.set(-down * 1.45, 0, Math.sin(this.phase) * 0.07 * step + shake);
    this.body.position.set(0, down * 0.16, down * 0.7);
    this.torso.rotation.x = -0.3 - hit * 0.45 + back * 0.4;
    this.torso.rotation.y = back * -0.55 + hit * 0.6;
    this.head.rotation.set(0.25 + Math.sin(this.t * 0.9) * 0.08, Math.sin(this.t * 0.6) * 0.15, 0.22 + Math.sin(this.t * 0.7) * 0.1);
    for (const { leg, s } of this.legs) leg.rotation.x = Math.sin(this.phase + (s > 0 ? Math.PI : 0)) * 0.5 * step;
    for (const { arm, fore, s } of this.arms) {
      const lead = s > 0 ? 1 : 0.35;
      arm.rotation.x = 0.55 + Math.sin(this.phase + (s > 0 ? 0 : Math.PI)) * 0.16 - back * 1.7 * lead + hit * 1.1 * lead + down * 1.6;
      arm.rotation.z = s * (0.12 + back * 0.3 * lead);
      fore.rotation.x = 0.35 + back * 0.6 * lead - hit * 0.3;
      if (guard && s > 0) {
        arm.rotation.x += guard * 0.35;
        arm.rotation.z -= guard * 0.5;
        fore.rotation.x += guard * 0.5;
        this.wheel.rotation.y = (Math.PI / 2) * (1 - guard); // de cara
        this.wheel.rotation.x = -guard * 1.4;
      }
    }
  }
}

// ---------------- Losero: espalda doblada bajo su propia lápida ----------------
class LoseroView extends EnemyView {
  constructor(scene, elite = false) {
    super(scene);
    const skin = this.flashy(mat({ vertexColors: true, roughness: 0.9 }));
    const slabMat = this.flashy(mat({ vertexColors: true, roughness: 0.95 }));
    const cut = mat({ color: '#17161a', roughness: 1 });
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.body.add(mesh(shade(lumpy(new THREE.SphereGeometry(0.42, 20, 16).scale(1.1, 1, 0.9), 0.12, 6), '#26241f', '#5a564c', 0.3), skin, 0, 0.82, 0.1));
    this.legs = [-1, 1].map((s) => {
      const leg = new THREE.Group();
      leg.position.set(s * 0.22, 0.55, 0.08);
      leg.add(mesh(shade(lumpy(new THREE.CapsuleGeometry(0.14, 0.24, 5, 10), 0.12, 7), '#26241f', '#4a463d', 0.3), skin, 0, -0.24, 0));
      leg.add(mesh(shade(lumpy(new THREE.BoxGeometry(0.28, 0.16, 0.4, 3, 2, 3), 0.1, 7), '#2f2c27', '#4a463d', 0.3), skin, 0, -0.47, -0.06));
      this.body.add(leg);
      return { leg, s };
    });
    this.head = new THREE.Group();
    this.head.position.set(0, 1.22, -0.18);
    this.head.add(mesh(shade(lumpy(new THREE.SphereGeometry(0.2, 16, 12).scale(1.1, 0.85, 1), 0.12, 8), '#35322b', '#6a655a', 0.3), skin));
    this.head.add(eye(0.045, -0.085, 0.02, -0.16, '#ffb35c'), eye(0.045, 0.085, 0.02, -0.16, '#ffb35c'));
    const jaw = teeth(6, 0.09, 0.08, mat({ color: BONE, roughness: 0.7 }), 0.1, Math.PI - 0.1);
    jaw.position.set(0, -0.12, -0.18);
    this.head.add(jaw);
    this.body.add(this.head);
    // brazos: salen hacia delante, a sujetar la losa
    this.arms = [-1, 1].map((s) => {
      const arm = new THREE.Group();
      arm.position.set(s * 0.42, 1, 0);
      arm.add(mesh(shade(lumpy(new THREE.CapsuleGeometry(0.12, 0.5, 5, 10).translate(0, -0.3, 0), 0.1, 8), '#2f2c27', '#5a564c', 0.3), skin));
      arm.add(mesh(shade(lumpy(new THREE.IcosahedronGeometry(0.16, 2), 0.14, 8), '#35322b', '#5a564c', 0.3), skin, 0, -0.66, 0));
      this.body.add(arm);
      return { arm, s };
    });
    // la losa: una lápida rota por arriba, con surcos donde hubo un nombre
    this.slab = new THREE.Group();
    const w = 1.15;
    const h = 1.45;
    const slab = new THREE.BoxGeometry(w, h, 0.2, 10, 12, 2);
    const q = slab.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i);
      const y = q.getY(i);
      if (y > h / 2 - 0.01) q.setY(i, y - Math.abs(x) * 0.28 - (x > 0.28 ? 0.16 : 0) + Math.sin(x * 23) * 0.025);
      q.setZ(i, q.getZ(i) + Math.sin(x * 9 + y * 5) * 0.012);
    }
    slab.computeVertexNormals();
    this.slab.add(mesh(shade(slab, '#4d4b46', '#8a867b', 0.22), slabMat));
    for (let i = 0; i < 5; i++) this.slab.add(mesh(new THREE.BoxGeometry(i === 0 ? 0.5 : 0.76 - (i % 2) * 0.14, 0.035, 0.02), cut, i === 0 ? 0 : -0.04, 0.32 - i * 0.16, -0.105));
    if (elite) {
      const iron = mat({ color: '#3b3634', metalness: 0.5, roughness: 0.6 });
      for (const y of [-0.45, 0.4]) this.slab.add(mesh(new THREE.BoxGeometry(w + 0.06, 0.09, 0.26), iron, 0, y, 0));
      for (const x of [-0.42, -0.14, 0.14, 0.42]) {
        const spike = mesh(new THREE.ConeGeometry(0.05, 0.2, 6), iron, x, -0.45, -0.2);
        spike.rotation.x = -Math.PI / 2;
        this.slab.add(spike);
      }
    }
    this.body.add(this.slab);
    this.heavyStep = elite;
    this.phase = Math.random() * 6;
  }

  pose(dt, e) {
    const go = (key, want, speed) => { this[key] = (this[key] ?? 0) + (want - (this[key] ?? 0)) * ease(dt, speed); return this[key]; };
    const up = go('up', e.mode === 'windup' ? Math.min(1, e.modeT / 0.45) : 0, e.mode === 'slam' ? 34 : 9);
    const planted = go('planted', e.mode === 'slam' || e.mode === 'dazed' ? 1 : 0, e.mode === 'slam' ? 34 : 7);
    this.phase += dt * (1 + e.speed * 2.4);
    const step = Math.min(1, e.speed / 2);
    this.stomp(step, this.heavyStep ? 0.6 : 0.2);
    this.body.position.y = Math.abs(Math.sin(this.phase)) * 0.05 * step;
    this.body.rotation.z = Math.sin(this.phase) * 0.06 * step;
    this.body.rotation.x = up * 0.18 - planted * 0.28 + (e.mode === 'dazed' ? Math.sin(this.t * 13) * 0.03 : 0);
    for (const { leg, s } of this.legs) leg.rotation.x = Math.sin(this.phase + (s > 0 ? Math.PI : 0)) * 0.45 * step;
    // la losa: delante; en alto; o clavada en el suelo, inclinada
    this.slab.position.set(0, 0.85 + up * 0.95 - planted * 0.52, -0.56 + up * 0.3 - planted * 0.62);
    this.slab.rotation.x = up * 0.5 - planted * 1.02;
    for (const { arm, s } of this.arms) {
      arm.rotation.x = 1.15 + up * 1.7 - planted * 0.25;
      arm.rotation.z = -s * 0.12;
    }
    this.head.rotation.set(-0.1 + planted * 0.2, Math.sin(this.t * 0.8) * 0.12 * (1 - up), 0);
  }
}

// ---------------- Las criaturas fuertes ----------------
const big = (View, type) => class extends View {
  constructor(scene) {
    super(scene, true);
    this.root.scale.setScalar(ELITES[type].scale);
    this.dress?.();
  }
};

class YunqueView extends big(RodapiedraView, 'yunque') {
  // le han crecido raíces y clavos de roca
  dress() {
    const root = mat({ color: '#2b231c', roughness: 1 });
    const spike = mat({ color: '#3c3a38', roughness: 0.9 });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const y = 0.15 + ((i * 5) % 7) * 0.055;
      const r = Math.sqrt(Math.max(0, 0.36 - y * y));
      const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).normalize();
      const s = mesh(new THREE.ConeGeometry(0.09, 0.32, 6), i % 3 ? spike : root, d.x * 0.68, d.y * 0.68, d.z * 0.68);
      s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
      this.ball.add(s);
    }
    for (let i = 0; i < 4; i++) {
      const a = i * 1.6;
      const pts = Array.from({ length: 5 }, (_, k) => { const b = a + k * 0.35; const v = 0.35 - k * 0.2; const r = 0.67 * Math.cos(v); return [Math.cos(b) * r, Math.sin(v) * 0.67, Math.sin(b) * r]; });
      this.ball.add(mesh(new THREE.TubeGeometry(curve(pts), 14, 0.03, 5), root));
    }
  }
}

export const DARK_VIEWS = {
  lobo: LoboView, ahogado: AhogadoView, losero: LoseroView,
  loba: big(LoboView, 'loba'), capitan: big(AhogadoView, 'capitan'), enlosador: big(LoseroView, 'enlosador'),
  yunque: YunqueView, luzverde: big(CandelillaView, 'luzverde'),
};
