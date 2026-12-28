// El Extinto: un ser acorazado de piedra quemada con el ascua robada brillando en su interior.
// Las decisiones están en src/sim/boss.js; aquí se dibuja lo que dicen. Cada postura es una lista de
// números (POSES) y unos muelles llevan el cuerpo de una a otra: por eso pesa y rebota.

import * as THREE from 'three';
import { EnemyView, lumpy, shade, mat, mesh, eye, teeth } from './enemy-parts.js';
import { Springs, between, bump, clamp } from './motion.js';

// down: cuánto se agacha · lean: echado atrás (+) o adelante (-) · arm: 0 colgando, 1.2 al frente, 3 en alto
// wide: brazos abiertos · open: placas abiertas · head: mira arriba (+) o abajo (-) · fast: rapidez del muelle
const POSES = {
  sleep: { down: 0.62, lean: -0.12, arm: 0.75, wide: 0.02, open: -0.05, head: -0.45, fast: 5 },
  chase: { down: 0.05, lean: -0.1, arm: 0.15, wide: 0.18, open: 0.06, head: 0, fast: 9 },
  hover: { down: 0, lean: 0.12, arm: 0.25, wide: 1.05, open: 0.45, head: -0.25, fast: 7 },
  aim: { down: 0.42, lean: -0.42, arm: -0.75, wide: 0.45, open: -0.06, head: 0.35, fast: 12 },
  charge: { down: 0.2, lean: -0.55, arm: -1.05, wide: 0.3, open: -0.06, head: 0.45, fast: 18 },
  slam: { down: 0.42, lean: -0.5, arm: 1.0, wide: 0.12, open: 0.12, head: -0.1, fast: 34 },
  dazed: { down: 0.5, lean: 0.24, arm: 0.35, wide: 0.6, open: 1, head: -0.15, fast: 9 },
  // el rugido va por partes: coge aire, se abre entero y se asienta
  inhale: { down: 0.45, lean: -0.3, arm: 0.95, wide: -0.12, open: -0.06, head: -0.5, fast: 11 },
  bellow: { down: -0.14, lean: 0.36, arm: 1.9, wide: 1.15, open: 0.85, head: 0.62, fast: 16 },
  settle: { down: 0.34, lean: -0.3, arm: 0.95, wide: 0.2, open: 0.05, head: 0.1, fast: 20 },
};
const LONG = { wake: 1.2, inhale: 1.55, bellow: 2.75 }; // hasta qué segundo dura cada parte al despertar
const SHORT = { wake: 0, inhale: 0.32, bellow: 1.25 };  // y en los cambios de fase
const CRACKS = [0, 0, 1.3, 3.2];                        // brillo de las grietas en cada fase

export class BossView extends EnemyView {
  constructor(scene) {
    super(scene);
    const armor = this.flashy(mat({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }));
    const skin = this.flashy(mat({ color: '#1d1a20', roughness: 0.8 }));
    const horn = mat({ color: '#8d8270', roughness: 0.7 });
    this.heartMat = mat({ color: '#ffd98a', emissive: '#ffb347', emissiveIntensity: 2.5, roughness: 0.3 });
    this.crackMat = mat({ color: '#1a0d08', emissive: '#ff6a1c', emissiveIntensity: 0, roughness: 0.6 });
    this.body = new THREE.Group();
    this.root.add(this.body);
    // vientre y ascua
    this.body.add(mesh(lumpy(new THREE.SphereGeometry(1, 28, 18), 0.05, 4).scale(1, 0.85, 1), skin, 0, 1.15, 0));
    this.heart = mesh(new THREE.IcosahedronGeometry(0.42, 1), this.heartMat, 0, 1.25, -0.72);
    this.heart.castShadow = false;
    this.body.add(this.heart);
    // grietas al rojo por el vientre: se encienden según va perdiendo
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + 0.2;
      const pts = Array.from({ length: 5 }, (_, k) => {
        const b = a + Math.sin(i * 3.1 + k * 1.9) * 0.14;
        const h = 0.75 - k * 0.34;
        const r = Math.sqrt(1 - Math.min(0.96, h * h)) * 1.0;
        return new THREE.Vector3(Math.cos(b) * r, 1.15 + h * 0.85, Math.sin(b) * r);
      });
      const crack = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.03, 4), this.crackMat);
      crack.castShadow = false;
      this.body.add(crack);
    }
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
    const fangs = teeth(8, 0.27, 0.24, horn, 0.12, Math.PI - 0.12); // dientes de arriba, como una reja
    fangs.position.set(0, -0.3, -0.42);
    fangs.scale.y = 0.75;
    this.head.add(fangs);
    this.jaw = new THREE.Group(); // la mandíbula, que se descuelga al rugir
    this.jaw.position.set(0, -0.2, -0.05);
    this.jaw.add(mesh(lumpy(new THREE.SphereGeometry(0.36, 16, 10).scale(1, 0.4, 1), 0.08, 6), skin, 0, -0.08, -0.16));
    const low = teeth(6, 0.22, 0.17, horn, Math.PI + 0.3, Math.PI * 2 - 0.3);
    low.position.set(0, 0.16, -0.42);
    low.scale.y = 0.6;
    this.jaw.add(low);
    const throat = mesh(new THREE.SphereGeometry(0.2, 12, 8), this.crackMat, 0, -0.16, -0.2); // la brasa al fondo de la garganta
    throat.castShadow = false;
    this.head.add(throat, this.jaw);
    this.body.add(this.head);
    // brazos gruesos
    this.arms = [-1, 1].map((s) => {
      const arm = new THREE.Group();
      arm.position.set(s * 0.95, 1.2, -0.4);
      arm.add(mesh(new THREE.CapsuleGeometry(0.24, 0.6, 5, 12), skin, s * 0.18, -0.35, -0.1));
      arm.add(mesh(shade(lumpy(new THREE.IcosahedronGeometry(0.42, 2), 0.12, 5), '#2f2c2b', '#4c4a44', 0.32), armor, s * 0.24, -0.9, -0.2));
      this.body.add(arm);
      return { arm, s };
    });
    // patas cortas de piedra: cargan con todo el peso
    this.legs = [-1, 1].map((s) => {
      const leg = new THREE.Group();
      leg.position.set(s * 0.52, 0.72, 0.12);
      leg.add(mesh(lumpy(new THREE.CapsuleGeometry(0.31, 0.55, 5, 12), 0.1, 6), skin, 0, -0.08, 0.02));
      const foot = new THREE.SphereGeometry(0.42, 14, 10).scale(0.95, 0.75, 1.2);
      const f = foot.attributes.position;
      for (let i = 0; i < f.count; i++) if (f.getY(i) < -0.12) f.setY(i, -0.12); // planta plana
      leg.add(mesh(shade(lumpy(foot, 0.1, 7), '#2f2c2b', '#4c4a44', 0.32), armor, 0, -0.58, -0.1));
      for (const c of [-0.24, 0, 0.24]) leg.add(mesh(new THREE.ConeGeometry(0.07, 0.26, 6).rotateX(-Math.PI / 2), horn, c, -0.62, -0.6 + Math.abs(c) * 0.25));
      this.root.add(leg);
      return { leg, s };
    });
    this.heavyBody = true; // un espadazo casi no lo mueve
    this.s = new Springs();
    this.walk = 0;
    this.entrance = false; // lo pone la partida cuando despierta de verdad (game.js)
    this.mode = '';
    this.low = 0;
  }

  // Postura que toca, según lo que hace y el tiempo que lleva
  stance(e) {
    if (e.mode === 'windup') {
      // sube los puños por delante hasta arriba, aguanta y en el último momento empieza a caer
      const k = between(e.modeT, 0, 0.45);
      const drop = between(e.modeT, 0.7, 0.82);
      return { down: 0.2 - k * 0.36 + drop * 0.2, lean: k * 0.42 - drop * 0.5, arm: 0.4 + k * 2.75 - drop * 0.9, wide: 0.12 + k * 0.1, open: 0.1 + k * 0.25, head: k * 0.35, fast: 13 };
    }
    if (e.mode !== 'roar') return POSES[e.mode] ?? POSES.chase;
    const at = this.entrance ? LONG : SHORT;
    if (e.modeT < at.wake) { // se remueve bajo su propio peso y empuja el suelo para levantarse
      const k = between(e.modeT, 0.25, at.wake);
      return { ...POSES.sleep, down: 0.62 - k * 0.42, arm: 0.75 + k * 0.25, head: -0.45 + k * 0.4, open: bump(e.modeT, 0.1, at.wake) * 0.35, fast: 8 };
    }
    return e.modeT < at.inhale ? POSES.inhale : e.modeT < at.bellow ? POSES.bellow : POSES.settle;
  }

  // Lo que pasa justo al cambiar de una cosa a otra
  changed(e) {
    const was = this.mode;
    this.mode = e.mode;
    this.roared = false;
    if (e.mode === 'slam') this.s.kick('down', 9);
    if (e.mode === 'dazed') { this.s.kick('lean', 5); this.fx('daze', 0, 2, 0); }
    if (was === 'roar') this.entrance = false;
    if (was === 'windup' && e.mode !== 'slam') this.s.kick('lean', -2);
  }

  pose(dt, e) {
    if (e.mode !== this.mode) this.changed(e);
    const { s, t } = this;
    const p = this.stance(e);
    const at = this.entrance ? LONG : SHORT;
    const bellow = e.mode === 'roar' && e.modeT >= at.inhale && e.modeT < at.bellow;
    if (bellow && !this.roared) { this.roared = true; this.fx('roar', 0, 1.6, -1, e.phase); }
    const down = s.to('down', p.down, dt, p.fast, 0.5);
    const lean = s.to('lean', p.lean, dt, p.fast, 0.55);
    const arm = s.to('arm', p.arm, dt, p.fast * 1.1, 0.6);
    const wide = s.to('wide', p.wide, dt, p.fast, 0.5);
    const open = s.to('open', p.open, dt, p.fast * 1.2, 0.35);
    const head = s.to('head', p.head, dt, p.fast, 0.5);
    const jaw = s.to('jaw', bellow ? 1 : e.mode === 'charge' ? 0.35 : e.mode === 'dazed' ? 0.3 : 0.05, dt, 14, 0.5);

    // pasos: el peso va de un pie a otro y cada pisada retumba
    const air = clamp((e.pos.y - this.floor(e)) / 1.2);
    const walking = (e.speed > 0.5 ? 1 : 0) * (1 - air);
    const step = s.to('step', walking, dt, 8, 1);
    const charge = e.mode === 'charge';
    const before = Math.floor(this.walk / Math.PI);
    this.walk += dt * walking * (charge ? 15 : 2.2 + e.speed * 1.3);
    if (Math.floor(this.walk / Math.PI) !== before) { this.fx('step', before % 2 ? 0.5 : -0.5, 0, 0, charge ? 1 : 0.55); s.kick('down', charge ? 1.6 : 1.1); }
    const sway = Math.sin(this.walk);
    if (e.mode === 'aim') { // escarba con una pata antes de embestir
      const paw = Math.floor(e.modeT / 0.25);
      if (paw !== this.paw) { this.paw = paw; this.fx('step', 0.5, 0, 0.5, 0.35); }
    }
    this.legs.forEach(({ leg, s: side }) => {
      const phase = this.walk + (side > 0 ? Math.PI : 0);
      const paw = e.mode === 'aim' && side > 0 ? Math.sin(e.modeT * 25) * 0.5 : 0;
      leg.rotation.x = Math.sin(phase) * 0.62 * step + paw + air * (0.35 + Math.sin(t * 2.3 + side) * 0.18);
      leg.position.y = 0.72 + Math.max(0, Math.cos(phase)) * 0.22 * step - down * 0.12;
      leg.position.z = 0.12 - Math.sin(phase) * 0.12 * step;
      leg.scale.y = clamp(1 - down * 0.45, 0.5, 1.15);
      leg.rotation.z = side * (0.06 + down * 0.25);
    });

    // caída desde el aire: se clava en el suelo
    if (this.wasAir && air < 0.05) { this.fx('land', 0, 0, 0); s.kick('down', 8); }
    this.wasAir = air > 0.4 || (this.wasAir && air >= 0.05);

    const shake = bellow ? 0.05 : e.mode === 'aim' ? 0.045 : this.entrance && e.mode === 'roar' && e.modeT < at.wake ? 0.025 : 0;
    const dazed = e.mode === 'dazed';
    const breath = Math.sin(t * (dazed ? 5.5 : 1.5));
    this.body.position.set(Math.sin(t * 61) * shake + sway * 0.1 * step, 0.3 - down * 0.62 + Math.abs(sway) * 0.1 * step + breath * 0.025, Math.cos(t * 53) * shake);
    this.body.rotation.x = lean + (dazed ? Math.sin(t * 2.6) * 0.09 : 0);
    this.body.rotation.y = sway * 0.12 * step;
    this.body.rotation.z = sway * -0.1 * step + (dazed ? Math.sin(t * 1.9) * 0.13 : 0) + (air > 0.3 ? Math.sin(t * 1.4) * 0.08 : 0);
    // en el aire, las placas baten como élitros
    const beat = air > 0.3 ? Math.sin(t * 19) * 0.2 : 0;
    this.plates.forEach((q, i) => { q.rotation.x = (open + beat) * 0.55 + breath * 0.012 + (bellow ? Math.sin(t * 47 + i * 2) * 0.05 : 0) + (this.entrance ? Math.sin(t * 9 + i * 1.7) * 0.05 : 0); });
    for (const { arm: a, s: side } of this.arms) {
      a.rotation.x = arm - sway * side * 0.5 * step + (dazed ? Math.sin(t * 2.6 + side) * 0.12 : 0) + (bellow ? Math.sin(t * 41 + side) * 0.05 : 0);
      a.rotation.z = side * (0.08 + wide + (air > 0.3 ? Math.sin(t * 4 + 0.5) * 0.2 : 0));
    }
    this.head.rotation.set(head + (bellow ? Math.sin(t * 37) * 0.05 : 0), dazed ? Math.sin(t * 2.1) * 0.35 : bellow ? Math.sin(t * 5) * 0.16 : 0, dazed ? Math.sin(t * 2.6 + 1) * 0.2 : 0);
    const slump = s.to('slump', dazed ? 1 : 0, dt, 7, 0.45); // la cabeza se le vence a un lado y deja el ascua a la vista
    this.head.position.set(slump * 0.62, 0.95 - slump * 0.34, -1.15 + slump * 0.12);
    this.head.rotation.z -= slump * 0.45;
    this.jaw.rotation.x = -jaw;

    // el ascua late; al despertar prende poco a poco
    const pulse = 0.5 + 0.5 * Math.sin(t * (dazed ? 9 : 2.5));
    const lit = this.entrance && e.mode === 'roar' ? 0.4 + between(e.modeT, 0, at.wake) * (1.6 + Math.sin(t * 23) * 0.6) : 1;
    const heat = e.mode === 'sleep' ? 0.4 + breath * 0.15 : bellow ? 6 : dazed ? 4 + pulse * 3 : (1.4 + pulse) * lit;
    this.heartMat.emissiveIntensity += (heat - this.heartMat.emissiveIntensity) * (1 - Math.exp(-dt * 12));
    this.heart.rotation.y = t;
    this.heart.scale.setScalar(1 + (dazed ? pulse * 0.14 : pulse * 0.04));
    this.crackMat.emissiveIntensity = (CRACKS[e.phase ?? 1] ?? 0) * (0.7 + 0.3 * Math.sin(t * 6.3) * Math.sin(t * 2.9)) + (bellow ? 2.5 : 0) + (this.entrance && e.mode === 'roar' ? between(e.modeT, 0.2, at.wake) * 3 : 0);
  }

  recoil() { this.s.kick('lean', 3.2); this.s.kick('head', -6); this.s.kick('open', 4); }

  // el suelo de la cámara es el punto más bajo en el que se le ha visto
  floor(e) { return (this.lowY = Math.min(this.lowY ?? Infinity, e.pos.y)); }
}
