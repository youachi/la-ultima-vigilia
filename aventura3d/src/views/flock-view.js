// Las cabras de los Arce en 3D (sim/flock.js): la que está fuera, las que ya viven en la aldea y los
// cuervos que giran sobre la que está cercada. En la aldea son decorado: cada ordenador mueve las suyas
// alrededor de su sitio, de noche o si llueve se echan, y no pasan por el servidor.

import * as THREE from 'three';
import { Batch } from '../batch.js';
import { skipWhenHidden } from './asleep.js';
import { GOATS, FLOCK_VIEW } from '../sim/flock.js';
import { RAM } from '../sim/ram.js';
import { terrainHeight } from '../sim/terrain.js';

const CROWS = 11;
const FAR = 160;          // las cabras, más lejos no se dibujan
const CAW_HEARD = 220;    // metros a los que se oye a los cuervos...
const BLEAT_HEARD = 70;   // ...y a la cabra
const ROAM = 1.1;         // lo que se mueve en la aldea
const LEG = 0.42;
const LOOKS = {
  zarza: { coat: '#5b4030', dark: '#1f1814', horn: 0.3, size: 0.95 },
  pizca: { coat: '#c4b8a0', dark: '#7d6a52', horn: 0.12, size: 0.74 },
  abuela: { coat: '#8b8a86', dark: '#4c4b4a', horn: 0.42, size: 1.08, old: true },
};

// El tronco: un perfil que gira alrededor del lomo, más oscuro por arriba y claro en la barriga
function trunkGeometry(coat, dark, old) {
  const profile = [[-0.37, 0], [-0.34, 0.11], [-0.26, 0.18], [-0.12, 0.21], [0.06, 0.235], [0.22, 0.215], [0.35, 0.175], [0.42, 0.1], [0.445, 0]];
  const curve = new THREE.CatmullRomCurve3(profile.map(([z, r]) => new THREE.Vector3(r, z, 0))).getPoints(26);
  const g = new THREE.LatheGeometry(curve.map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 22).rotateX(Math.PI / 2);
  const p = g.attributes.position;
  const tint = new Float32Array(p.count * 3);
  const [c, d, light] = [new THREE.Color(coat), new THREE.Color(dark), new THREE.Color(coat).lerp(new THREE.Color('#d8d0c0'), 0.3)];
  const mix = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 0.86;
    let y = p.getY(i);
    if (old && y < 0) y *= 1.45; // lana larga que cuelga
    const back = Math.max(0, Math.min(1, (y - 0.13) / 0.05)) * Math.max(0, 1 - (Math.abs(x) / 0.13) ** 2);
    mix.copy(c).lerp(light, Math.max(0, Math.min(1, -y / 0.2))).lerp(d, back);
    mix.multiplyScalar(0.93 + 0.07 * Math.sin(p.getZ(i) * 61 + x * 47)); // mechones
    tint.set([mix.r, mix.g, mix.b], i * 3);
    p.setXY(i, x, y + 0.17);
  }
  g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  g.computeVertexNormals();
  return g;
}

function goatModel(paint, look) {
  const { coat, dark, horn, old } = look;
  const root = skipWhenHidden(new THREE.Group());
  const b = new Batch(paint);
  // el rabo, tieso; el tronco va aparte, de una pieza
  b.add(new THREE.ConeGeometry(0.05, 0.17, 6), dark, 0, 0.36, 0.5, [0.55, 0, 0]);
  const body = b.build();
  const trunk = new THREE.Mesh(trunkGeometry(coat, dark, old), paint);
  trunk.castShadow = trunk.receiveShadow = true;
  body.add(trunk);
  root.add(body);
  // el cuello se dobla por la base para pastar, y la cabeza gira aparte
  const neck = new Batch(paint).ball(0.15, coat, 0, 0, 0, [0.86, 1, 1]).cyl(0.08, 0.15, 0.4, coat, 0, 0.14, -0.1, [-0.6, 0, 0], 12).build();
  neck.position.set(0, 0.24, -0.25);
  body.add(neck);
  const h = new Batch(paint);
  h.ball(0.1, coat, 0, 0.04, -0.02, [0.85, 1, 1.1]).cyl(0.045, 0.082, 0.21, coat, 0, -0.03, -0.15, [-1.2, 0, 0], 8).ball(0.048, dark, 0, -0.068, -0.245, [0.95, 0.8, 0.8]);
  for (const s of [-1, 1]) {
    h.ball(0.055, dark, s * 0.13, 0.04, 0.02, [1.5, 0.42, 0.7]).ball(0.018, '#c99a3a', s * 0.078, 0.055, -0.07).ball(0.01, '#0d0b0a', s * 0.09, 0.055, -0.078);
    // cuernos hacia atrás, en dos tramos. A la Abuela le falta la punta de uno
    const n = horn;
    h.cyl(0.02, 0.03, n * 0.6, '#4a4238', s * 0.05, 0.13 + n * 0.2, 0.04 + n * 0.12, [0.5, 0, -s * 0.14], 6);
    if (!(old && s > 0)) h.cyl(0.006, 0.02, n * 0.65, '#3b342c', s * (0.055 + n * 0.1), 0.13 + n * 0.56, 0.04 + n * 0.5, [1.15, 0, -s * 0.18], 6);
  }
  if (horn > 0.2) h.add(new THREE.ConeGeometry(0.03, old ? 0.2 : 0.12, 5), old ? '#b9b5ab' : dark, 0, -0.15 - (old ? 0.03 : 0), -0.17, [Math.PI, 0, 0]); // barba
  const head = h.build();
  head.position.set(0, 0.31, -0.25);
  neck.add(head);
  const legs = [[-1, -0.2], [1, -0.2], [-1, 0.32], [1, 0.32]].map(([s, z]) => {
    const l = new Batch(paint);
    l.ball(0.095, coat, 0, 0.03, 0, [0.72, 1.55, z > 0 ? 1.15 : 0.95]).cyl(0.058, 0.03, LEG * 0.95, coat, 0, -LEG * 0.42, 0, null, 7).cyl(0.034, 0.04, 0.07, '#17130f', 0, -LEG + 0.035, 0, null, 7);
    const leg = l.build();
    leg.position.set(s * 0.12, LEG, z);
    root.add(leg);
    return leg;
  });
  root.scale.setScalar(look.size);
  root.visible = false;
  let t = Math.random() * 9;
  let down = 0;  // 0..1: echada
  let graze = 0; // 0..1: con la cabeza en el suelo
  let horns = 0; // 0..1: con la cabeza baja, para embestir
  return {
    root, head,
    // speed: m/s · lie: se echa · eat: pasta · shake: tiembla · ram: baja los cuernos · paw: escarba · look: hacia dónde vuelve la cabeza (radianes)
    pose(dt, { speed = 0, lie = false, eat = false, shake = false, ram = false, paw = false, look = 0 }) {
      t += dt * (speed > 0.05 ? 3 + speed * 2.1 : 1);
      const ease = 1 - Math.exp(-dt * 5);
      down += ((lie ? 1 : 0) - down) * ease;
      graze += ((eat ? 1 : 0) - graze) * ease;
      horns += ((ram ? 1 : 0) - horns) * (1 - Math.exp(-dt * 9));
      const swing = Math.min(0.75, speed * 0.17);
      const run = speed > 4.5; // al galope, las patas van por parejas
      legs.forEach((l, i) => {
        l.rotation.x = Math.sin(t * 2 + (run ? (i < 2 ? 0 : Math.PI * 0.8) : i === 0 || i === 3 ? 0 : Math.PI)) * swing + down * (i < 2 ? 1.35 : -1.35);
        l.position.y = LEG * (1 - down * 0.72);
      });
      if (paw) legs[0].rotation.x = 0.35 + Math.sin(t * 13) * 0.6;
      body.position.y = LEG * (1 - down * 0.72) + (speed > 0.05 ? Math.abs(Math.sin(t * 2)) * (run ? 0.09 : 0.025) : 0);
      body.position.x = shake ? Math.sin(t * 60) * 0.008 : 0;
      body.rotation.x = (run ? Math.sin(t * 2) * 0.09 : 0) - graze * 0.2 - horns * 0.12;
      neck.rotation.x = -graze * 1.6 - horns * 0.75;
      head.rotation.set(Math.sin(t * 2.3) * 0.04 * (1 + graze * 2) - horns * 0.55, look * (1 - graze) * (1 - horns), 0);
    },
  };
}

// Un cuervo: silueta negra, con las puntas de las alas abiertas. Aletea al cambiar la escala en Y, como las gaviotas
function crowGeometry() {
  const wing = (s) => [
    [0, 0, -0.14], [s * 0.4, 0.14, -0.12], [0, 0, 0.16],
    [s * 0.4, 0.14, -0.12], [s * 0.38, 0.13, 0.17], [0, 0, 0.16],
    [s * 0.4, 0.14, -0.12], [s * 0.8, 0.2, -0.02], [s * 0.38, 0.13, 0.17],
    [s * 0.42, 0.14, 0.04], [s * 0.76, 0.18, 0.14], [s * 0.38, 0.13, 0.17],
  ];
  const body = [[0, 0.02, -0.36], [0.08, 0, 0], [-0.08, 0, 0], [0.08, 0, 0], [0.12, 0, 0.42], [-0.08, 0, 0], [-0.08, 0, 0], [0.12, 0, 0.42], [-0.12, 0, 0.42]];
  const pos = [...wing(1), ...wing(-1), ...body].flat();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

const turnTo = (o, angle, k) => { const d = angle - o.rotation.y; o.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * k; };

export function createFlockView(scene) {
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const goats = GOATS.map((g) => ({ g, m: null, home: false, to: null, wait: 2, eat: false }));
  // cada cabra se crea la primera vez que hace falta
  const model = (o) => {
    if (!o.m) { o.m = goatModel(paint, LOOKS[o.g.id]); scene.add(o.m.root); }
    return o.m;
  };
  model(goats[0]).root.visible = false; // menos la primera: con ella se prepara la gráfica (warmUp, en main.js)

  const crows = new THREE.InstancedMesh(crowGeometry(), new THREE.MeshBasicMaterial({ color: '#08090b', side: THREE.DoubleSide }), CROWS);
  crows.frustumCulled = false;
  crows.visible = false;
  scene.add(crows);
  const birds = Array.from({ length: CROWS }, (_, i) => ({
    phase: (i / CROWS) * Math.PI * 2 + (i % 3) * 0.4, r: 7 + (i % 4) * 2.6, up: 13 + ((i * 5) % CROWS) * 1.7, rate: 0.42 + (i % 5) * 0.05, beat: 7 + (i % 4),
  }));
  const sky = { x: 0, y: 0, z: 0 };
  let gather = 0;  // 0..1: los cuervos están; al irse se abren y suben
  let cawT = 3;
  let bleatT = 2;
  const o = new THREE.Object3D();
  o.rotation.order = 'YXZ';
  const sounds = { caw: 0, bleat: 0, pitch: 1 };

  // La que está fuera. Devuelve a qué distancia se la oye
  function wild(dt, now, f, eye) {
    const it = goats[f.i];
    const { m: made } = it;
    const { root } = model(it);
    const d = Math.hypot(f.pos.x - eye.x, f.pos.z - eye.z);
    root.visible = d < FAR;
    if (!made || !it.live || Math.hypot(root.position.x - f.pos.x, root.position.z - f.pos.z) > 8) {
      root.position.copy(f.pos);
      root.rotation.y = f.facing;
    } else root.position.lerp(f.pos, 1 - Math.exp(-dt * 14)); // en línea llega a 20 por segundo
    it.live = true;
    const toEye = Math.atan2(-(eye.x - f.pos.x), -(eye.z - f.pos.z));
    const still = f.mode !== 'sigue';
    turnTo(root, f.mode === 'espera' && d < 25 ? toEye : f.facing, 1 - Math.exp(-dt * (still ? 2.5 : 9)));
    const look = still ? Math.sin(now / 0.7) * 0.55 : 0;
    it.m.pose(dt, { speed: f.speed, shake: f.mode === 'cercada' || f.mode === 'asustada', look });
    return d;
  }

  // La Abuela, cuando planta cara en el asalto (sim/ram.js)
  function guard(dt, now, s, it, eye) {
    const { root } = model(it);
    const { pos, facing, mode, speed } = s.ram;
    const d = Math.hypot(pos.x - eye.x, pos.z - eye.z);
    root.visible = d < FAR;
    if (!it.home || Math.hypot(root.position.x - pos.x, root.position.z - pos.z) > 8) root.position.copy(pos);
    else root.position.lerp(pos, 1 - Math.exp(-dt * 14));
    Object.assign(it, { home: true, live: false, eat: false, wait: 1, to: { ...it.g.home } }); // al acabar, sigue desde donde esté
    turnTo(root, facing, 1 - Math.exp(-dt * 12));
    const paw = mode === 'escarba';
    it.m.pose(dt, { speed, ram: paw || mode === 'embiste', paw, look: mode === 'guarda' ? Math.sin(now / 0.9) * 0.4 : 0 });
    return d;
  }

  // Las que ya viven en la aldea
  function tame(dt, it, eye, lie, afraid) {
    const { root } = model(it);
    const p = root.position;
    const { home } = it.g;
    if (!it.home) { // recién llegada: va andando desde donde estaba; si no, ya está allí
      it.home = true;
      if (!it.live || Math.hypot(p.x - home.x, p.z - home.z) > 30) p.set(home.x, 0, home.z);
      else it.to = { ...home };
      it.live = false;
    }
    const d = Math.hypot(eye.x - p.x, eye.z - p.z);
    root.visible = d < FAR;
    if (!root.visible) return d;
    let speed = 0;
    if (!it.to && !lie && !afraid && (it.wait -= dt) <= 0) {
      if (!it.eat && Math.random() < 0.6) { it.eat = true; it.wait = 4 + Math.random() * 7; } else {
        const a = Math.random() * 6.28;
        it.eat = false;
        it.to = { x: home.x + Math.cos(a) * ROAM * Math.random(), z: home.z + Math.sin(a) * ROAM * Math.random() };
      }
    }
    if (it.to) {
      const dx = it.to.x - p.x;
      const dz = it.to.z - p.z;
      const left = Math.hypot(dx, dz);
      if (left < 0.1) { it.to = null; it.wait = 1 + Math.random() * 3; } else {
        speed = left > ROAM * 2 ? 2.6 : 0.6;
        p.x += (dx / left) * Math.min(left, speed * dt);
        p.z += (dz / left) * Math.min(left, speed * dt);
        turnTo(root, Math.atan2(-dx, -dz), 1 - Math.exp(-dt * 5));
      }
    }
    p.y = terrainHeight(p.x, p.z);
    it.m.pose(dt, { speed, lie: lie && !it.to, shake: afraid && !it.to, eat: it.eat && !it.to && !lie && !afraid });
    return d;
  }

  return {
    // eye: desde dónde se mira. Devuelve los volúmenes de lo que suena ahora (0 = nada)
    update(dt, now, s, eye, night) {
      const f = s.flock;
      Object.assign(sounds, { caw: 0, bleat: 0 });
      let voice = null; // la cabra que más cerca está
      let best = BLEAT_HEARD;
      goats.forEach((it, i) => {
        let d = Infinity;
        const own = s.flags.has(it.g.flag);
        const alarm = !!s.ram?.out && s.ram.mode !== 'vuelve';
        if (own && s.ram?.out && i === RAM) d = guard(dt, now, s, it, eye);
        else if (own) d = tame(dt, it, eye, !alarm && (night > 0.6 || s.rain > 0.45), alarm);
        else {
          it.home = false; // otra partida
          if (f?.out && f.i === i) d = wild(dt, now, f, eye);
          else if (it.m) it.m.root.visible = false;
        }
        if (d < best && !(own && night > 0.6)) { best = d; voice = it; }
      });
      if ((bleatT -= dt) <= 0) {
        const calls = voice && !voice.home; // la que está fuera llama más
        bleatT = calls ? 3 + Math.random() * 4 : 12 + Math.random() * 22;
        if (voice) Object.assign(sounds, { bleat: 1 / (1 + (best / 14) ** 2), pitch: 1 / LOOKS[voice.g.id].size });
      }

      const circling = !!f && f.mode === 'cercada';
      if (circling) {
        if (gather <= 0 || Math.hypot(sky.x - f.pos.x, sky.z - f.pos.z) > 1) gather = 1;
        Object.assign(sky, f.pos);
      } else gather = Math.max(0, gather - dt / 7);
      const d = Math.hypot(sky.x - eye.x, sky.z - eye.z);
      crows.visible = gather > 0 && d < FLOCK_VIEW;
      if (!crows.visible) return sounds;
      const away = 1 - gather;
      const far = 1 + Math.min(1.1, d / 260); // de lejos, algo mayores: si no, no se verían
      birds.forEach((b, i) => {
        const a = b.phase + now * b.rate;
        const r = b.r * (1 + away * 5);
        o.position.set(sky.x + Math.cos(a) * r, sky.y + b.up + away * 26 + Math.sin(now * 0.5 + b.phase * 2) * 1.3, sky.z + Math.sin(a) * r);
        o.rotation.set(0, Math.atan2(Math.sin(a), -Math.cos(a)), -0.3);
        const glide = away === 0 && Math.sin(now * 0.5 + b.phase * 3) > -0.1;
        const size = 1.35 * far * Math.min(1, gather * 4);
        o.scale.set(size, size * (glide ? 0.8 : 1.5 * Math.sin(now * b.beat + b.phase)), size);
        o.updateMatrix();
        crows.setMatrixAt(i, o.matrix);
      });
      crows.instanceMatrix.needsUpdate = true;
      if ((cawT -= dt) <= 0) {
        cawT = 2.5 + Math.random() * 4;
        if (d < CAW_HEARD) sounds.caw = 1 / (1 + (d / 55) ** 2);
      }
      return sounds;
    },
  };
}
