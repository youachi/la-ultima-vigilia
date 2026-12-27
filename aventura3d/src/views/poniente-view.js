// Lo propio del pozo de Poniente en 3D: agua, válvulas, espejos, luz, cristal y lente; y la boca del
// pozo en la isla. Las salas, puertas y cofres los dibuja dungeon-view.js, como en la otra cripta.

import * as THREE from 'three';
import { PONIENTE as Q } from '../sim/poniente-data.js';
import { traceBeam } from '../sim/poniente.js';
import { DUNGEON, cryptAt } from '../sim/dungeon-data.js';
import { terrainHeight } from '../sim/terrain.js';

const F = DUNGEON.floor;
const BEAM_Y = F + 1.42;
const HIGH = 0.55;   // agua antes de cerrar las válvulas
const LOW = 0.05;    // y después: charcos

export function createPonienteView({ inside, outside, add, box, stone, dark, iron, brass, wood }) {
  // ---------------- Agua ----------------
  const waterMat = new THREE.MeshStandardMaterial({ color: '#12333a', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.8 });
  const waves = { value: 0 };
  waterMat.onBeforeCompile = (sh) => {
    sh.uniforms.uWaves = waves;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWaves;')
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = normalize(vec3(
        0.10 * cos(position.x * 1.7 + uWaves * 1.3) + 0.06 * cos(position.z * 3.1 - uWaves * 1.9), 1.0,
        0.10 * cos(position.z * 1.9 + uWaves * 1.1) + 0.06 * sin(position.x * 2.7 + uWaves * 1.6)));`);
  };
  const water = Q.rooms.map((r) => {
    const w = r.x1 - r.x0;
    const d = r.z1 - r.z0;
    const m = add(new THREE.PlaneGeometry(w, d, w * 2, d * 2).rotateX(-Math.PI / 2).translate((r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2), waterMat, 0, F + HIGH, 0);
    m.castShadow = false;
    m.renderOrder = 1;
    return { m, always: r.id === 'celadora' };
  });

  // ---------------- Válvulas ----------------
  const salt = new THREE.MeshStandardMaterial({ color: '#dfe8e2', emissive: '#7fb8b0', emissiveIntensity: 0.55, roughness: 0.7 });
  const valves = Q.valves.map((v) => {
    const g = new THREE.Group();
    g.position.set(v.x, F, v.z);
    g.rotation.y = Math.atan2(2000 - v.x, 138 - v.z); // mira al centro de la sala
    add(new THREE.CylinderGeometry(0.2, 0.32, 1.5, 12), iron, 0, 0.75, -0.12, g);
    add(new THREE.CylinderGeometry(0.17, 0.17, 5, 12), iron, 0, 3.2, -0.3, g);
    const wheel = new THREE.Group();
    wheel.position.set(0, 1.25, 0.24);
    add(new THREE.TorusGeometry(0.42, 0.05, 8, 24), brass, 0, 0, 0, wheel);
    for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.03, 0.03, 0.84, 6), brass, 0, 0, 0, wheel).rotation.z = (i * Math.PI) / 3;
    g.add(wheel);
    // tantas olas grabadas como fuerza trae el agua
    const plate = add(box(0.95, 0.95, 0.08), dark, 0, 2.3, -0.05, g);
    for (let k = 0; k < v.waves; k++) {
      const pts = Array.from({ length: 13 }, (_, i) => new THREE.Vector3(-0.36 + i * 0.06, Math.sin((i / 12) * Math.PI * 4) * 0.05, 0));
      const wave = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.022, 5), salt, 0, (k - (v.waves - 1) / 2) * 0.2, 0.05, plate);
      wave.castShadow = false;
    }
    inside.add(g);
    return { v, wheel, turn: 0 };
  });

  // ---------------- Espejos, luz y cristal ----------------
  const glass = new THREE.MeshStandardMaterial({ color: '#dfeef0', metalness: 1, roughness: 0.06, emissive: '#6fa3a8', emissiveIntensity: 0.03 });
  const mirrors = Q.mirrors.map((m) => {
    add(new THREE.CylinderGeometry(0.34, 0.46, 0.55, 14), dark, m.x, F + 0.27, m.z);
    const g = new THREE.Group();
    g.position.set(m.x, F, m.z);
    add(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 8), brass, 0, 0.78, 0, g);
    add(box(1.15, 1.0, 0.05), glass, 0, 1.45, 0.03, g);
    add(box(1.15, 1.0, 0.05), glass, 0, 1.45, -0.03, g);
    for (const y of [0.93, 1.97]) add(box(1.25, 0.08, 0.16), brass, 0, y, 0, g);
    for (const x of [-0.6, 0.6]) add(box(0.08, 1.1, 0.16), brass, x, 1.45, 0, g);
    inside.add(g);
    return { g, turn: m.turn };
  });
  const lightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.35, 0.8), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const haloMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.75, 0.35), transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false });
  const rayGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const ray = () => {
    const g = new THREE.Group();
    for (const [mat, r] of [[lightMat, 0.05], [haloMat, 0.2]]) {
      const m = add(rayGeo, mat, 0, 0, 0, g);
      m.scale.set(r, r, 1);
      m.castShadow = m.receiveShadow = false;
    }
    inside.add(g);
    return g;
  };
  const rays = Array.from({ length: 9 }, ray);
  const drawRay = (g, a, b) => {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    g.visible = len > 0.05;
    g.position.set(a.x, BEAM_Y, a.z);
    g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    g.scale.set(1, 1, Math.max(0.01, len));
  };
  // farol de donde sale la luz
  const hot = new THREE.MeshStandardMaterial({ color: '#ffe3a0', emissive: '#ffb347', emissiveIntensity: 4 });
  add(new THREE.CylinderGeometry(0.3, 0.42, 1.05, 12), dark, Q.lamp.x, F + 0.52, Q.lamp.z);
  add(box(0.6, 0.7, 0.6), iron, Q.lamp.x - 0.1, F + 1.42, Q.lamp.z);
  add(new THREE.SphereGeometry(0.2, 14, 10), hot, Q.lamp.x + 0.2, F + 1.42, Q.lamp.z);
  add(new THREE.CylinderGeometry(0.28, 0.42, 1, 8), dark, Q.crystal.x, F + 0.5, Q.crystal.z);
  const crystalMat = new THREE.MeshStandardMaterial({ color: '#9fd0dc', emissive: '#ffc268', emissiveIntensity: 0.05, roughness: 0.08, transparent: true, opacity: 0.92 });
  const crystal = add(new THREE.OctahedronGeometry(0.36).scale(1, 1.5, 1), crystalMat, Q.crystal.x, F + 1.5, Q.crystal.z);

  // ---------------- Lente de la cámara ----------------
  const L = Q.lens;
  add(new THREE.CylinderGeometry(0.5, 0.72, 0.8, 16), dark, L.x, F + 0.4, L.z);
  const lens = new THREE.Group();
  lens.position.set(L.x, F + 1.42, L.z);
  add(new THREE.TorusGeometry(0.56, 0.07, 10, 32), brass, 0, 0, 0, lens);
  const lensMat = new THREE.MeshStandardMaterial({ color: '#cfe6ea', emissive: '#ffc268', emissiveIntensity: 0.3, roughness: 0.05, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.13 * i + 0.06, 0.07, 6, 28).scale(1, 1, 0.7), lensMat, 0, 0, 0, lens).castShadow = false;
  inside.add(lens);
  // el haz: ancho, como el de un faro
  const beam = add(new THREE.CylinderGeometry(1.25, 0.45, 18, 28, 1, true).rotateX(Math.PI / 2).translate(0, 0, 9), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 0 } },
    vertexShader: `varying float vAlong; varying vec3 vN; varying vec3 vV;
      void main() { vAlong = position.z / 18.0; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uOn; varying float vAlong; varying vec3 vN; varying vec3 vV;
      void main() {
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.3);
        gl_FragColor = vec4(vec3(1.0, 0.8, 0.46) * 1.3, edge * (1.0 - vAlong * 0.75) * 0.6 * uOn);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), 0, 0, 0, lens);
  beam.castShadow = beam.receiveShadow = false;

  // ---------------- La boca del pozo, en la isla ----------------
  const E = Q.entrance;
  const well = new THREE.Group();
  well.position.set(E.x, terrainHeight(E.x, E.z), E.z);
  const rim = [];
  for (let i = 0; i < 12; i++) { // brocal de sillares, con uno caído
    if (i === 7) continue;
    const a = (i / 12) * Math.PI * 2;
    const b = add(box(0.72, 0.95, 0.42), stone, Math.cos(a) * 1.35, 0.42 - (i % 3) * 0.03, Math.sin(a) * 1.35, well);
    b.rotation.y = -a + Math.PI / 2;
    rim.push(b);
  }
  const fallen = add(box(0.72, 0.5, 0.9), stone, -2.1, 0.12, -1.3, well);
  fallen.rotation.set(0.2, 0.6, 0.1);
  add(new THREE.CylinderGeometry(1.2, 1.2, 2.4, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#20242a', roughness: 1, side: THREE.BackSide }), 0, -0.75, 0, well);
  const wellWater = add(new THREE.CircleGeometry(1.2, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#0b1d24', roughness: 0.05, emissive: '#6fc3c0', emissiveIntensity: 0.12 }), 0, 0.62, 0, well);
  wellWater.castShadow = false;
  // horca y cadena rotas
  add(box(0.16, 2.6, 0.16), wood, 1.5, 1.2, 0, well);
  add(box(1.5, 0.14, 0.14), wood, 0.85, 2.45, 0, well);
  add(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 6), iron, 0.15, 1.8, 0, well);
  // escala de hierro por dentro
  for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 6), iron, 0, 0.5 - i * 0.35, -1.1, well).rotation.z = Math.PI / 2;
  outside.add(well);

  // ---------------- Reflejos ----------------
  // Los espejos y el agua reflejan la galería: una sola foto en redondo desde su centro, hecha
  // durante la carga (main.js). Aquí abajo, el reflejo del cielo los dejaba como pantallas apagadas.
  const takeReflection = (renderer, scene) => {
    const target = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }); // 256, como el del cielo: así valen los mismos programas
    const eye = new THREE.CubeCamera(0.1, 60, target);
    eye.position.set(2020, BEAM_Y, 138);
    const hidden = [...scene.children.filter((o) => o !== inside && !o.isLight), ...mirrors.map((m) => m.g), ...rays, ...water.map((w) => w.m)].filter((o) => o.visible);
    for (const o of hidden) o.visible = false;
    scene.add(eye);
    eye.update(renderer, scene);
    scene.remove(eye);
    for (const o of hidden) o.visible = true;
    glass.envMap = waterMat.envMap = target.texture;
    glass.envMapIntensity = 4;
    waterMat.envMapIntensity = 1.3;
  };

  // ---------------- Cada fotograma ----------------
  let shape = '';
  let on = 0;
  return {
    takeReflection,
    fires: [{ x: Q.crystal.x, y: F + 2, z: Q.crystal.z }],
    updateOutside(dt, time, s) {
      // con Halmar encendido el agua del pozo baja y se ve la luz del fondo
      const target = s.flags.has('faro') ? -1.5 : 0.62;
      wellWater.position.y += (target - wellWater.position.y) * (1 - Math.exp(-dt * 0.8));
      wellWater.material.emissiveIntensity = s.flags.has(Q.ember) ? 0 : (s.flags.has('faro') ? 0.7 : 0.14) * (1 + Math.sin(time * 1.3) * 0.25);
    },
    update(dt, time, s, p) {
      const here = cryptAt(p.z) === Q;
      for (const r of rays) r.visible = false;
      for (const w of water) w.m.visible = here;
      if (!here) return;
      const { tide } = s.dungeon;
      waves.value = time;
      const level = s.flags.has(Q.valvesFlag) ? LOW : HIGH - tide.closed * 0.06;
      for (const w of water) w.m.position.y += (F + (w.always ? 0.12 : level) - w.m.position.y) * (1 - Math.exp(-dt * 0.9));
      for (const v of valves) {
        const want = tide.isClosed(v.v) ? Math.PI * 2 : 0;
        v.turn += (want - v.turn) * (1 - Math.exp(-dt * 3.5));
        v.wheel.rotation.z = v.turn;
      }
      const room = Q.rooms.find((r) => r.id === 'galeria');
      if (p.x > room.x0 - 3) {
        mirrors.forEach((m, i) => {
          while (m.turn > tide.mirrors[i] + 0.01) m.turn -= 4; // siempre gira hacia el mismo lado
          m.turn += (tide.mirrors[i] - m.turn) * (1 - Math.exp(-dt * 9));
          m.g.rotation.y = (-m.turn * Math.PI) / 4;
        });
        const key = tide.mirrors.join();
        if (key !== shape) { shape = key; this.path = traceBeam(tide.mirrors); }
        for (let i = 0; i + 1 < this.path.points.length; i++) drawRay(rays[i], this.path.points[i], this.path.points[i + 1]);
      }
      const lit = this.path?.hit || s.flags.has(Q.mirrorsFlag);
      crystalMat.emissiveIntensity += ((lit ? 3 + Math.sin(time * 3) * 0.5 : 0.05) - crystalMat.emissiveIntensity) * (1 - Math.exp(-dt * 5));
      crystal.rotation.y = time * 0.5;
      // lente
      const shining = tide.lens.t > 0;
      on += ((shining ? 1 : 0) - on) * (1 - Math.exp(-dt * (shining ? 22 : 7)));
      if (shining) lens.rotation.y = tide.lens.angle;
      else lens.rotation.y += dt * 0.25;
      beam.visible = on > 0.02;
      beam.material.uniforms.uOn.value = on * (0.9 + Math.sin(time * 31) * 0.1);
      lensMat.emissiveIntensity = 0.3 + Math.sin(time * 2) * 0.12 + on * 5;
    },
    get beamOn() { return on; },
  };
}
