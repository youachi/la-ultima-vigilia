// Partículas sencillas: nube de humo al derrotar un enemigo, chispas al golpear o recoger,
// y salpicaduras en el agua. Son cubitos que salen disparados, caen y se encogen.

import * as THREE from 'three';

const geo = new THREE.BoxGeometry(1, 1, 1);
const materials = new Map();
function materialFor(color) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshBasicMaterial({ color }));
  return materials.get(color);
}

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.parts = [];
  }

  spawn(x, y, z, { count, colors, speed, size, life, gravity = 6, up = 2 }) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, materialFor(colors[i % colors.length]));
      mesh.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.5 + Math.random() * 0.5);
      this.parts.push({
        mesh,
        vx: Math.cos(a) * s,
        vy: up + Math.random() * up,
        vz: Math.sin(a) * s,
        life: life * (0.7 + Math.random() * 0.5),
        maxLife: life,
        size: size * (0.6 + Math.random() * 0.6),
        gravity,
      });
      this.scene.add(mesh);
    }
  }

  puff(x, y, z) {
    this.spawn(x, y + 0.4, z, { count: 16, colors: ['#f4f4f4', '#94b0c2', '#d6dde3'], speed: 3, size: 0.22, life: 0.6, gravity: -1, up: 1 });
  }

  sparkle(x, y, z, color = '#ffcd75') {
    this.spawn(x, y, z, { count: 8, colors: [color, '#ffffff'], speed: 3.5, size: 0.08, life: 0.4, gravity: 8, up: 3 });
  }

  splash(x, y, z) {
    this.spawn(x, y, z, { count: 14, colors: ['#a6e3ff', '#ffffff'], speed: 2.5, size: 0.1, life: 0.6, gravity: 12, up: 4 });
  }

  update(dt) {
    for (const p of this.parts) {
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.life -= dt;
      p.mesh.scale.setScalar(p.size * Math.max(0, p.life / p.maxLife));
      p.mesh.rotation.x += dt * 5;
    }
    const alive = [];
    for (const p of this.parts) {
      if (p.life > 0) alive.push(p);
      else p.mesh.removeFromParent();
    }
    this.parts = alive;
  }

  clear() {
    for (const p of this.parts) p.mesh.removeFromParent();
    this.parts = [];
  }
}
