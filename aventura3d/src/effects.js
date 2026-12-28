// Partículas y ondas: humo al derrotar un enemigo, chispas al golpear o recoger, salpicaduras,
// polvo, explosiones y anillos que se abren.
//
// Las partículas son copias ("instancias") de una bolita en una sola malla por tipo: se dibujan
// todas de una vez, así que cientos de ellas apenas cuestan.

import * as THREE from 'three';
import { settings } from './settings.js';

const MAX = 400;
const GLOW = 2.2;       // lo que brillan las chispas...
const CALM_GLOW = 0.8;  // ...y con los destellos suaves

class Pool {
  constructor(scene, geometry, material) {
    this.mesh = new THREE.InstancedMesh(geometry, material, MAX);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color('#ffffff')); // reserva los colores desde el principio
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.parts = [];
    scene.add(this.mesh);
  }
}

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const V = new THREE.Vector3();
const S = new THREE.Vector3();
const COLORS = new Map();
const color = (c) => {
  if (!COLORS.has(c)) COLORS.set(c, new THREE.Color(c));
  return COLORS.get(c);
};

// Chispa: un punto de luz redondo y suave que siempre mira a la cámara
function glowMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { power: { value: GLOW } },
    vertexShader: `varying vec2 vUv; varying vec3 vColor;
      void main() {
        vUv = uv - 0.5;
        vColor = instanceColor;
        float size = length(instanceMatrix[0].xyz);
        vec4 c = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
        c.xy += position.xy * size * 2.6;
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: `uniform float power; varying vec2 vUv; varying vec3 vColor;
      void main() {
        float d = length(vUv) * 2.0;
        float a = exp(-d * d * 9.0) * 1.6 + exp(-d * d * 2.5) * 0.35 - 0.03;
        if (a <= 0.0) discard;
        gl_FragColor = vec4(vColor * a * power, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export class Effects {
  constructor(scene) {
    this.scene = scene;
    // "smoke" recibe luz (humo, polvo, agua, piedras); "glow" brilla por sí mismo (chispas, fuego)
    this.pools = {
      smoke: new Pool(scene, new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, opacity: 0.75 })),
      glow: new Pool(scene, new THREE.PlaneGeometry(1, 1), glowMaterial()),
    };
    this.rings = Array.from({ length: 6 }, () => {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      );
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, t: 0, life: 0, radius: 1, opacity: 0.8 };
    });
  }

  spawn(x, y, z, { pool = 'glow', count, colors, speed, size, life, gravity = 6, up = 2, spread = 0, drag = 0 }) {
    const { parts } = this.pools[pool];
    for (let i = 0; i < count && parts.length < MAX; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      const l = life * (0.7 + Math.random() * 0.5);
      parts.push({
        x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread, z: z + (Math.random() - 0.5) * spread,
        vx: Math.cos(a) * s, vy: up * (0.4 + Math.random() * 1.2), vz: Math.sin(a) * s,
        life: l, maxLife: l, size: size * (0.6 + Math.random() * 0.7), gravity, drag, color: color(colors[i % colors.length]), spin: Math.random() * 6,
      });
    }
  }

  ring(x, y, z, radius, c = '#ffffff', life = 0.45, opacity = 0.8) {
    const r = this.rings.find((q) => q.t >= q.life) ?? this.rings[0];
    Object.assign(r, { t: 0, life, radius, opacity: settings.calm ? opacity * 0.4 : opacity, steady: false });
    r.mesh.position.set(x, y + 0.08, z);
    r.mesh.material.color.set(c);
    return r;
  }

  // Onda que golpea al llegar: crece a ritmo constante, igual que en la simulación (Enemy.spreadWave)
  // Los destellos suaves no la apagan: hay que verla para saltarla
  wave(x, y, z, radius, c, life) { Object.assign(this.ring(x, y, z, radius, c, life), { steady: true, opacity: 0.8 }); }

  puff(x, y, z) {
    this.spawn(x, y + 0.4, z, { pool: 'smoke', count: 16, colors: ['#f4f4f4', '#94b0c2', '#d6dde3'], speed: 3, size: 0.45, life: 0.7, gravity: -1, up: 1, drag: 3 });
    this.sparkle(x, y + 0.5, z, '#a6e3ff');
  }

  // jirones de niebla arrancados de un golpe
  mist(x, y, z, count = 8) {
    this.spawn(x, y, z, { pool: 'smoke', count, colors: ['#dfe6ea', '#a9b6bf', '#c8d2d8'], speed: 2.6, size: 0.4, life: 0.8, gravity: -0.6, up: 0.6, drag: 3 });
  }

  sparkle(x, y, z, c = '#ffcd75', count = 9) {
    this.spawn(x, y, z, { count, colors: [c, '#ffffff'], speed: 3.8, size: 0.11, life: 0.4, gravity: 8, up: 2.5 });
  }

  // golpe: chispas rápidas y un destello
  // away: hacia dónde va el golpe (radianes); saltan chispas alargadas en esa dirección
  hit(x, y, z, heavy = false, away = null) {
    this.spawn(x, y, z, { count: heavy ? 18 : 10, colors: ['#ffffff', '#ffe3a0', '#ff9a4a'], speed: heavy ? 7 : 5, size: heavy ? 0.15 : 0.1, life: 0.28, gravity: 5, up: 2 });
    if (away !== null) {
      const { parts } = this.pools.glow;
      for (let i = 0; i < (heavy ? 14 : 7) && parts.length < MAX; i++) {
        const a = away + (Math.random() - 0.5) * 1.3;
        const s = (heavy ? 11 : 8) * (0.5 + Math.random() * 0.7);
        parts.push({ x, y, z, vx: Math.sin(a) * s, vy: (Math.random() - 0.25) * s * 0.6, vz: Math.cos(a) * s, life: 0.22, maxLife: 0.22, size: 0.09, gravity: 9, drag: 5, color: color(i % 2 ? '#ffe3a0' : '#ff9a4a'), spin: 0 });
      }
    }
    if (heavy) this.ring(x, y - 0.1, z, 1.6, '#ffe3a0', 0.25);
  }

  splash(x, y, z) {
    this.spawn(x, y, z, { pool: 'smoke', count: 14, colors: ['#dff4ff', '#ffffff'], speed: 2.5, size: 0.14, life: 0.6, gravity: 12, up: 4 });
    this.ring(x, y, z, 1.6, '#e8f8ff', 0.7, 0.45);
  }

  dust(x, y, z, count = 4) {
    this.spawn(x, y + 0.1, z, { pool: 'smoke', count, colors: ['#b8a98a', '#cbbfa2'], speed: 1.2, size: 0.22, life: 0.5, gravity: -0.5, up: 0.6, drag: 3 });
  }

  boom(x, y, z) {
    this.spawn(x, y, z, { count: 36, colors: ['#fff2c0', '#ffb347', '#ff6a2c'], speed: 9, size: 0.4, life: 0.4, gravity: 2, up: 5, drag: 4 });
    this.spawn(x, y + 0.3, z, { pool: 'smoke', count: 26, colors: ['#4a4650', '#77717c', '#2d2a33'], speed: 4, size: 1.1, life: 1.1, gravity: -1.5, up: 1.8, drag: 3, spread: 1 });
    this.ring(x, y, z, 3.4, '#ffd98a', 0.35);
  }

  rubble(x, y, z) {
    this.spawn(x, y, z, { pool: 'smoke', count: 30, colors: ['#8d8a86', '#5f5c60', '#b9b3a8'], speed: 5, size: 0.4, life: 1, gravity: 16, up: 4, spread: 2 });
  }

  update(dt) {
    this.pools.glow.mesh.material.uniforms.power.value = settings.calm ? CALM_GLOW : GLOW;
    for (const pool of Object.values(this.pools)) {
      const { mesh } = pool;
      let n = 0;
      let changed = false;
      for (const p of pool.parts) {
        p.life -= dt;
        if (p.life <= 0) { changed = true; continue; }
        p.vy -= p.gravity * dt;
        if (p.drag) {
          const k = Math.exp(-p.drag * dt);
          p.vx *= k; p.vy *= k; p.vz *= k;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.spin += dt * 5;
        const t = p.life / p.maxLife;
        S.setScalar(p.size * Math.min(1, t * 2.2));
        Q.setFromEuler(E.set(p.spin, p.spin * 0.7, 0));
        mesh.setMatrixAt(n, M.compose(V.set(p.x, p.y, p.z), Q, S));
        mesh.setColorAt(n, p.color);
        n++;
      }
      if (changed) pool.parts = pool.parts.filter((p) => p.life > 0);
      mesh.count = n;
      mesh.visible = n > 0;
      if (n) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    }
    for (const r of this.rings) {
      r.t += dt;
      r.mesh.visible = r.t < r.life;
      if (!r.mesh.visible) continue;
      const k = r.t / r.life;
      r.mesh.scale.setScalar(r.radius * (r.steady ? Math.max(0.01, k) : 0.15 + 0.85 * (1 - (1 - k) ** 2)));
      r.mesh.material.opacity = (1 - (r.steady ? k ** 4 : k)) * r.opacity; // la que golpea se ve hasta el final
    }
  }

  clear() {
    for (const p of Object.values(this.pools)) { p.parts = []; p.mesh.count = 0; }
    for (const r of this.rings) r.t = r.life;
  }
}
