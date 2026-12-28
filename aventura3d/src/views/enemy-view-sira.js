// La Celadora: una farera ahogada, alta y erguida, con el capote y el pelo flotando como si siguiera
// bajo el agua. Lleva el ascua entre las manos, contra el pecho. Diseño original.

import * as THREE from 'three';
import { EnemyView, lumpy, shade, mat, mesh, eye } from './enemy-parts.js';
import { Springs, between, clamp } from './motion.js';

const LONG = { scream: 1.55, end: 2.85 };  // al despertar: cuándo grita y cuándo acaba
const SHORT = { scream: 0.35, end: 1.3 };  // y en los cambios de fase

export class SiraView extends EnemyView {
  constructor(scene) {
    super(scene);
    const robe = this.flashy(mat({ vertexColors: true, roughness: 0.4, side: THREE.DoubleSide }));
    const skin = this.flashy(mat({ color: '#8fa6a3', roughness: 0.3 }));
    const hair = this.flashy(mat({ color: '#1a2a2b', roughness: 0.65, side: THREE.DoubleSide }));
    const trim = this.flashy(mat({ color: '#8c7a4e', roughness: 0.5, metalness: 0.4 }));
    this.body = new THREE.Group();
    this.root.add(this.body);
    // capote largo que se deshace en jirones
    const pts = [[0.2, 2.02], [0.33, 1.9], [0.3, 1.55], [0.27, 1.3], [0.4, 0.9], [0.62, 0.4], [0.85, 0.02]].map(([x, y]) => new THREE.Vector2(x, y));
    const cloth = new THREE.LatheGeometry(pts, 44);
    const p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const fold = 1 + Math.sin(a * 9) * 0.07 * Math.max(0, 1.5 - y) + Math.sin(a * 5 + 1) * 0.05;
      p.setX(i, p.getX(i) * fold);
      p.setZ(i, p.getZ(i) * fold);
      if (y < 0.1) p.setY(i, y + (Math.sin(a * 13) * 0.5 + 0.5) * 0.4 + (Math.sin(a * 29) * 0.5 + 0.5) * 0.15);
    }
    cloth.computeVertexNormals();
    this.cloth = mesh(shade(cloth, '#0f1c20', '#3d5557', 0.18), robe);
    this.rest = Float32Array.from(p.array);
    this.body.add(this.cloth);
    // capa corta sobre los hombros, con broche
    this.body.add(mesh(shade(lumpy(new THREE.SphereGeometry(0.44, 24, 12, 0, Math.PI * 2, 0, 1.45).scale(1.05, 0.75, 0.85), 0.06, 7), '#22383b', '#4f6a6a', 0.2), robe, 0, 1.68, 0));
    this.body.add(mesh(new THREE.TorusGeometry(0.075, 0.02, 6, 16), trim, 0, 1.86, -0.31));
    // cabeza
    this.head = new THREE.Group();
    this.head.position.set(0, 2.2, -0.05);
    this.head.add(mesh(lumpy(new THREE.SphereGeometry(0.175, 22, 18).scale(0.88, 1.18, 0.95), 0.03, 8), skin));
    this.head.add(mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.24, 10), skin, 0, -0.24, 0.02));
    this.head.add(mesh(new THREE.ConeGeometry(0.028, 0.08, 6).rotateX(-1.2), skin, 0, -0.01, -0.17));
    this.eyes = [-1, 1].map((s) => { const e = eye(0.032, s * 0.065, 0.035, -0.145, '#bfeee6'); this.head.add(e); return e; });
    this.head.add(mesh(new THREE.SphereGeometry(0.045, 8, 6).scale(1.1, 0.25, 0.4), mat({ color: '#1c2626', roughness: 0.6 }), 0, -0.1, -0.145));
    // melena: mechones que flotan
    this.locks = [];
    this.head.add(mesh(lumpy(new THREE.SphereGeometry(0.2, 20, 14, 0, Math.PI * 2, 0, 1.75).scale(0.95, 1.15, 1), 0.05, 9), hair, 0, 0.03, 0.035).rotateX(0.35));
    for (let i = 0; i < 13; i++) {
      const a = -0.35 + (i / 12) * (Math.PI + 0.7);
      const long = 0.85 + ((i * 5) % 4) * 0.13;
      const g = new THREE.Group();
      g.position.set(Math.cos(a) * 0.15, 0.08, Math.sin(a) * 0.14 + 0.03);
      const geo = new THREE.PlaneGeometry(0.17, long, 1, 7).translate(0, -long / 2, 0);
      const q = geo.attributes.position;
      for (let k = 0; k < q.count; k++) { const t = -q.getY(k) / long; q.setX(k, q.getX(k) * (1 - t * 0.75)); q.setZ(k, Math.sin(t * 5 + i) * 0.07 * t); }
      geo.computeVertexNormals();
      g.add(mesh(geo, hair));
      g.rotation.order = 'YXZ'; // primero hacia dónde sale el mechón y luego cuánto se levanta
      g.rotation.y = -a + Math.PI / 2;
      this.head.add(g);
      this.locks.push(g);
    }
    this.body.add(this.head);
    // brazos: mangas anchas y manos alrededor del ascua
    this.arms = [-1, 1].map((s) => {
      const arm = new THREE.Group();
      arm.position.set(s * 0.33, 1.75, -0.02);
      arm.add(mesh(shade(new THREE.CylinderGeometry(0.1, 0.09, 0.45, 10).translate(0, -0.2, 0), '#22383b', '#4f6a6a', 0.2), robe));
      const fore = new THREE.Group();
      fore.position.y = -0.4;
      fore.add(mesh(shade(new THREE.CylinderGeometry(0.085, 0.2, 0.42, 12, 1, true).translate(0, -0.2, 0), '#16282b', '#3d5557', 0.2), robe));
      fore.add(mesh(new THREE.CapsuleGeometry(0.038, 0.28, 4, 8).translate(0, -0.34, 0), skin));
      for (let k = -1; k <= 1; k++) { const f = mesh(new THREE.CapsuleGeometry(0.012, 0.13, 3, 5), skin, k * 0.028, -0.58, 0); f.rotation.z = k * 0.12; fore.add(f); }
      arm.add(fore);
      this.body.add(arm);
      return { arm, fore, s };
    });
    this.emberMat = mat({ color: '#ffe3a0', emissive: '#ffb347', emissiveIntensity: 3, roughness: 0.3 });
    this.ember = mesh(new THREE.IcosahedronGeometry(0.15, 1), this.emberMat, 0, 1.48, -0.5);
    this.ember.castShadow = false;
    this.body.add(this.ember);
    // el agua que la envuelve y la protege; con la luz, se abre
    this.veilMat = new THREE.MeshPhysicalMaterial({ color: '#7fc0c4', roughness: 0.05, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, emissive: '#2c6a70', emissiveIntensity: 0.35 });
    // se ve por los bordes, como una burbuja, y de frente deja verla a ella
    this.veilMat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
        float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
        diffuseColor.a *= 0.25 + 3.2 * pow(1.0 - facing, 2.0) * smoothstep(0.0, 0.3, facing);
        #include <opaque_fragment>`);
    };
    this.veil = mesh(new THREE.SphereGeometry(1, 40, 28).scale(1, 1.5, 1), this.veilMat, 0, 1.35, 0);
    this.veil.castShadow = false;
    this.root.add(this.veil);
    this.veilRest = Float32Array.from(this.veil.geometry.attributes.position.array);
    this.heavyBody = true; // un espadazo casi no la mueve
    this.s = new Springs();
    this.entrance = false; // lo pone la partida cuando despierta de verdad (game.js)
    this.mode = '';
  }

  // Lo que pasa justo al cambiar de una cosa a otra
  changed(e) {
    const was = this.mode;
    this.mode = e.mode;
    this.roared = false;
    if (was === 'roar') this.entrance = false;
    if (was === 'aim' && e.mode === 'hover') this.s.kick('throw', 15); // suelta la niebla con todo el cuerpo
    if (e.mode === 'dazed') this.s.kick('open', 5);
    if (was === 'blink') this.fx('drops', 0, 0.6, 0, 0.8);
  }

  pose(dt, e) {
    const { t } = this;
    if (e.mode !== this.mode) this.changed(e);
    const { s } = this;
    const m = e.modeT;
    const at = this.entrance ? LONG : SHORT;
    const roar = e.mode === 'roar';
    const scream = roar && m >= at.scream && m < at.end;
    if (scream && !this.roared) { this.roared = true; this.fx('roar', 0, 2, -0.3, e.phase); this.fx('drops', 0, 1.3, 0, 1.2); }
    const rising = roar ? between(m, 0, at.scream) : 1;
    const wind = e.mode === 'windup';
    const drop = wind ? between(m, 0.74, 0.92) : 0; // en el último momento, se deja caer con todo
    // up: se alza · open: la luz la alcanza · cast: junta niebla · sunk: bajo el agua · hug: encogida sobre el ascua
    const open = s.to('open', e.mode === 'dazed' ? 1 : 0, dt, 9, 0.6);
    const up = s.to('up', wind ? between(m, 0, 0.5) * 1.05 - drop * 0.8 : scream ? 0.42 : e.mode === 'slam' ? -0.45 : 0, dt, e.mode === 'slam' ? 28 : 11, 0.5);
    const cast = s.to('cast', e.mode === 'aim' ? 1 : 0, dt, 10, 0.6);
    const throwing = s.to('throw', 0, dt, 9, 0.7);
    const sunk = s.to('sunk', e.mode === 'blink' ? 1 : 0, dt, 9, e.mode === 'blink' ? 1 : 0.5);
    const hug = s.to('hug', e.mode === 'sleep' ? 1 : roar ? 1 - rising : 0, dt, 7, 0.8);
    const lean = s.to('lean', e.mode === 'hover' && e.speed > 0.3 ? -0.2 : 0, dt, 5, 0.6); // se echa hacia quien persigue
    const spin = e.mode === 'blink' ? between(m, 0, 0.45) * 5 : 0; // se hunde girando, como en un remolino
    const quake = scream ? 0.03 : 0;
    const cry = s.to('cry', scream ? 1 : 0, dt, 12, 0.45); // brazos abiertos de par en par y la cara al techo
    this.body.position.set(Math.sin(t * 57) * quake, 0.16 + Math.sin(t * 1.3) * 0.07 + up * 0.55 - sunk * 2.9 - open * 0.3 - hug * 0.45, Math.cos(t * 49) * quake);
    this.body.rotation.set(-open * 0.3 + up * 0.16 + lean - cast * 0.12 - throwing * 0.5 - hug * 0.42, spin, Math.sin(t * 0.9) * 0.03 + (e.mode === 'dazed' ? Math.sin(t * 3) * 0.05 : 0));
    this.head.rotation.set(open * 0.55 + up * 0.3 - hug * 0.55 + cry * 0.45 + (scream ? Math.sin(t * 43) * 0.04 : 0) - throwing * 0.3, Math.sin(t * 0.5) * 0.1 * (1 - hug), Math.sin(t * 0.7) * 0.05 + open * Math.sin(t * 1.7) * 0.12);
    const wild = up * 1.05 + (scream ? 0.5 : 0) + (e.phase ?? 1) * 0.07 + sunk * 1.3; // el pelo, más revuelto en cada fase
    this.locks.forEach((l, i) => { l.rotation.x = -0.42 - Math.sin(t * (1.4 + wild) + i * 0.8) * (0.16 + (scream ? 0.12 : 0)) - wild * 0.85; l.rotation.z = Math.sin(t * 1.1 + i) * 0.12 - spin * 0.05; });
    // brazos: guardan el ascua; en alto para golpear; al frente al lanzar; abiertos cuando la luz la alcanza
    const lift = Math.max(0, up);
    const smash = Math.max(0, -up);
    for (const { arm, fore, s: side } of this.arms) {
      arm.rotation.x = 0.55 + lift * 2.1 + cast * 0.75 - open * 0.6 + throwing * 1.1 + smash * 0.7;
      arm.rotation.z = side * (0.05 + open * 0.9 + lift * 0.45 + cast * 0.3 - throwing * 0.2 + smash * 1.1 + cry * 0.85);
      fore.rotation.x = 0.95 - lift * 0.7 - cast * 0.6 - open * 0.6 - throwing * 0.9 - smash * 0.7 + hug * 0.45;
      fore.rotation.z = -side * 0.42 * (1 - clamp(open)) * (1 - clamp(lift)) * (1 - clamp(smash));
    }
    this.emberMat.emissiveIntensity = (2.6 + Math.sin(t * (e.mode === 'dazed' ? 9 : 2.4)) * 0.8 + open * 4 + cast * 2 + (scream ? 4 : 0)) * (1 - hug * 0.75);
    this.ember.position.set(0, 1.42 + lift * 0.75 * (1 - cry) - smash * 0.4, -0.5 - cast * 0.15 - throwing * 0.35);
    this.ember.rotation.y = t;
    // tela viva: ondas que bajan por el capote
    const p = this.cloth.geometry.attributes.position;
    const r = this.rest;
    for (let i = 0; i < p.count; i++) {
      const y = r[i * 3 + 1];
      const w = Math.max(0, 1.3 - y) * 0.055;
      const a = Math.atan2(r[i * 3 + 2], r[i * 3]);
      const k = 1 + Math.sin(a * 3 + y * 4 + t * 2.2) * w + Math.sin(a * 7 - t * 1.6) * w * 0.5;
      p.array[i * 3] = r[i * 3] * k;
      p.array[i * 3 + 2] = r[i * 3 + 2] * k;
    }
    p.needsUpdate = true;
    const q = this.veil.geometry.attributes.position;
    const v = this.veilRest;
    for (let i = 0; i < q.count; i++) {
      const k = 1 + Math.sin(v[i * 3 + 1] * 5 - t * 3.2 + v[i * 3] * 3) * 0.045;
      q.array[i * 3] = v[i * 3] * k;
      q.array[i * 3 + 2] = v[i * 3 + 2] * k;
    }
    q.needsUpdate = true;
    this.veil.visible = e.mode !== 'blink' && open < 0.9;
    this.veil.scale.set(1 + open * 0.5 + lift * 0.2 + smash * 0.5, 1 + open * 0.5 + lift * 0.3 - smash * 0.35, 1 + open * 0.5 + lift * 0.2 + smash * 0.5);
    this.veilMat.opacity = 0.22 * (1 - open) * (e.mode === 'sleep' ? 0.5 : 1);
  }
}
