// Enemigos 3D (diseños originales):
//  - Babosa de niebla: deambula dando saltitos cerca de su sitio. Tocarla quita medio corazón.
//  - Cangrejo pinzarroja: si te acercas te persigue, levanta las pinzas y pellizca (1 corazón).
// Todos tienen vida, retroceden al recibir un golpe y destellan en blanco.

import * as THREE from 'three';
import { moveBody } from './sim/physics.js';

const HIT_FLASH = 0.3;

function part(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

class Enemy {
  constructor(scene, phys, x, z, { hp, damage, radius, height }) {
    this.phys = phys;
    this.home = { x, z };
    this.body = {
      pos: { x, y: phys.groundAt(x, z, 1000), z },
      vy: 0, radius, height, onGround: true, swimming: false,
    };
    this.hp = hp;
    this.damage = damage;
    this.facing = Math.random() * Math.PI * 2;
    this.flash = 0;
    this.kbX = 0;
    this.kbZ = 0;
    this.dead = false;
    this.time = Math.random() * 10;
    this.materials = []; // para el destello
    this.root = new THREE.Group();
    scene.add(this.root);
  }

  get pos() { return this.body.pos; }
  get radius() { return this.body.radius; }

  distanceTo(p) {
    return Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
  }

  // Golpe de espada desde (fromX, fromZ). Devuelve true si ha contado.
  hurt(amount, fromX, fromZ) {
    if (this.flash > 0 || this.dead) return false;
    this.hp -= amount;
    this.flash = HIT_FLASH;
    const dx = this.pos.x - fromX;
    const dz = this.pos.z - fromZ;
    const len = Math.hypot(dx, dz) || 1;
    this.kbX = (dx / len) * 10;
    this.kbZ = (dz / len) * 10;
    if (this.body.onGround) {
      this.body.vy = 3;
      this.body.onGround = false;
    }
    if (this.hp <= 0) this.dead = true;
    return true;
  }

  // Mueve con física; los enemigos no se meten en el agua
  move(vx, vz, dt) {
    const decay = Math.exp(-dt * 7);
    this.kbX *= decay;
    this.kbZ *= decay;
    const before = { x: this.pos.x, z: this.pos.z };
    moveBody(this.phys, this.body, (vx + this.kbX) * dt, (vz + this.kbZ) * dt, dt, { avoidWater: true });
    const moved = Math.hypot(this.pos.x - before.x, this.pos.z - before.z);
    return moved < Math.hypot(vx, vz) * dt * 0.3; // true = atascado
  }

  turnTowards(angle, dt, speed = 8) {
    let d = (angle - this.facing) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    this.facing += d * (1 - Math.exp(-dt * speed));
  }

  updateVisual() {
    this.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.root.rotation.y = this.facing;
    const on = this.flash > 0 && Math.floor(this.flash * 30) % 2 === 0;
    for (const m of this.materials) m.emissive.set(on ? '#ffffff' : '#000000');
    if (this.flash > 0) this.flash -= 1 / 60;
  }

  remove() {
    this.root.removeFromParent();
    this.root.traverse((o) => o.geometry?.dispose());
    for (const m of this.materials) m.dispose();
  }
}

// ---------------- Babosa de niebla ----------------
class Slime extends Enemy {
  constructor(scene, phys, x, z) {
    super(scene, phys, x, z, { hp: 2, damage: 1, radius: 0.45, height: 0.8 });
    const jelly = new THREE.MeshStandardMaterial({
      color: '#73eff7', roughness: 0.15, transparent: true, opacity: 0.82, emissive: '#000000',
    });
    const core = new THREE.MeshStandardMaterial({ color: '#3b5dc9', roughness: 0.4, emissive: '#000000' });
    const eye = new THREE.MeshStandardMaterial({ color: '#1a1c2c', roughness: 0.2 });
    this.materials.push(jelly, core);
    this.blob = new THREE.Group();
    const shell = part(new THREE.SphereGeometry(0.5, 20, 14), jelly, 0, 0.4, 0);
    shell.scale.set(1, 0.8, 1);
    this.blob.add(shell, part(new THREE.SphereGeometry(0.2, 12, 10), core, 0, 0.35, 0.05));
    for (const ex of [-0.16, 0.16]) this.blob.add(part(new THREE.SphereGeometry(0.06, 10, 8), eye, ex, 0.5, -0.4));
    this.root.add(this.blob);
    this.hopT = Math.random();
    this.dir = { x: 0, z: 0 };
  }

  update(dt, player) {
    this.time += dt;
    this.hopT -= dt;
    let vx = 0;
    let vz = 0;
    if (this.body.onGround && this.hopT <= 0) {
      // nuevo saltito: dirección al azar, sin alejarse mucho de casa
      this.hopT = 0.7 + Math.random() * 0.9;
      const toHome = Math.hypot(this.home.x - this.pos.x, this.home.z - this.pos.z);
      let a = Math.random() * Math.PI * 2;
      if (toHome > 7) a = Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z);
      this.dir = Math.random() < 0.25 ? { x: 0, z: 0 } : { x: Math.sin(a), z: Math.cos(a) };
      if (this.dir.x || this.dir.z) {
        this.body.vy = 4;
        this.body.onGround = false;
      }
    }
    if (!this.body.onGround) {
      vx = this.dir.x * 2.4;
      vz = this.dir.z * 2.4;
      if (vx || vz) this.turnTowards(Math.atan2(-vx, -vz), dt);
    }
    if (this.move(vx, vz, dt)) this.hopT = 0;

    // estirar en el aire, aplastarse al tocar el suelo
    const v = this.body.vy;
    const stretch = this.body.onGround ? 1 + Math.sin(this.time * 6) * 0.04 : 1 + Math.max(-0.2, Math.min(0.25, v * 0.05));
    this.blob.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
    this.updateVisual();
    return null; // no hace ataques especiales: daña al tocar
  }

  touches(player) {
    return this.distanceTo(player.pos) < this.radius + 0.35 && Math.abs(player.pos.y - this.pos.y) < 1.2;
  }
}

// ---------------- Cangrejo pinzarroja ----------------
class Crab extends Enemy {
  constructor(scene, phys, x, z) {
    super(scene, phys, x, z, { hp: 4, damage: 2, radius: 0.6, height: 0.7 });
    const shellMat = new THREE.MeshStandardMaterial({ color: '#c0453a', roughness: 0.55, emissive: '#000000' });
    const bellyMat = new THREE.MeshStandardMaterial({ color: '#ef7d57', roughness: 0.6, emissive: '#000000' });
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#1a1c2c', roughness: 0.2 });
    this.materials.push(shellMat, bellyMat);

    const shell = part(new THREE.SphereGeometry(0.5, 18, 12), shellMat, 0, 0.42, 0);
    shell.scale.set(1.1, 0.5, 0.85);
    const belly = part(new THREE.SphereGeometry(0.45, 16, 10), bellyMat, 0, 0.36, 0);
    belly.scale.set(1.05, 0.35, 0.8);
    this.root.add(shell, belly);
    // ojos con pedúnculo
    for (const ex of [-0.15, 0.15]) {
      this.root.add(part(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 6), shellMat, ex, 0.62, -0.3));
      this.root.add(part(new THREE.SphereGeometry(0.06, 10, 8), eyeMat, ex, 0.74, -0.3));
    }
    // pinzas: cada una en un grupo que gira (para levantarlas y pellizcar)
    this.claws = [-1, 1].map((side) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.42, 0.42, -0.3);
      const upper = part(new THREE.CapsuleGeometry(0.07, 0.25, 4, 8), shellMat, 0, 0, -0.15);
      upper.rotation.x = Math.PI / 2;
      const pincer = new THREE.Group();
      pincer.position.set(0, 0, -0.38);
      const jawA = part(new THREE.BoxGeometry(0.16, 0.08, 0.28), shellMat, 0, 0.05, -0.1);
      const jawB = part(new THREE.BoxGeometry(0.14, 0.06, 0.24), bellyMat, 0, -0.05, -0.08);
      pincer.add(jawA, jawB);
      arm.add(upper, pincer);
      this.root.add(arm);
      return { arm, jawA, jawB };
    });
    // 6 patas
    this.legs = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const leg = new THREE.Group();
        leg.position.set(side * 0.45, 0.35, -0.1 + i * 0.22);
        const seg = part(new THREE.CapsuleGeometry(0.035, 0.36, 4, 6), shellMat, side * 0.16, -0.12, 0);
        seg.rotation.z = side * 1.0;
        leg.add(seg);
        this.root.add(leg);
        this.legs.push({ leg, side, i });
      }
    }
    this.mode = 'wander';
    this.modeT = 0;
    this.wanderDir = null; // ángulo hacia el que pasea (null = quieto)
    this.wanderT = 0;
    this.cooldown = 0;
  }

  update(dt, player) {
    this.time += dt;
    this.modeT += dt;
    if (this.cooldown > 0) this.cooldown -= dt;
    const dist = this.distanceTo(player.pos);
    const toPlayer = Math.atan2(-(player.pos.x - this.pos.x), -(player.pos.z - this.pos.z));
    const fromHome = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z);
    let speed = 0;
    let dirAngle = this.facing;
    let attack = null;

    const playerOk = !player.dead && !player.swimming;
    switch (this.mode) {
      case 'wander':
        if (playerOk && dist < 12 && fromHome < 20) { this.mode = 'chase'; this.modeT = 0; break; }
        this.wanderT -= dt;
        if (this.wanderT <= 0) {
          this.wanderT = 1 + Math.random() * 2;
          const a = fromHome > 6 ? Math.atan2(-(this.home.x - this.pos.x), -(this.home.z - this.pos.z)) : Math.random() * Math.PI * 2;
          this.wanderDir = Math.random() < 0.3 ? null : a;
        }
        if (this.wanderDir !== null) { speed = 1.4; dirAngle = this.wanderDir; }
        break;
      case 'chase':
        if (!playerOk || dist > 18 || fromHome > 24) { this.mode = 'wander'; break; }
        speed = 4.2;
        dirAngle = toPlayer;
        if (dist < 1.7 && this.cooldown <= 0) { this.mode = 'windup'; this.modeT = 0; }
        break;
      case 'windup': // levanta las pinzas: ¡es el momento de esquivar o atacar!
        this.turnTowards(toPlayer, dt, 10);
        if (this.modeT > 0.45) { this.mode = 'pinch'; this.modeT = 0; }
        break;
      case 'pinch':
        if (this.modeT < 0.05) {
          // ¿Tavi sigue delante y cerca? -> pellizco
          const fx = -Math.sin(this.facing);
          const fz = -Math.cos(this.facing);
          const dx = player.pos.x - this.pos.x;
          const dz = player.pos.z - this.pos.z;
          const ahead = (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1);
          if (dist < 2.1 && ahead > 0.4 && Math.abs(player.pos.y - this.pos.y) < 1.3) attack = { damage: this.damage };
          this.modeT = 0.05;
        }
        if (this.modeT > 0.35) { this.mode = 'chase'; this.cooldown = 1.1; }
        break;
    }

    if (speed > 0) this.turnTowards(dirAngle, dt);
    const vx = -Math.sin(this.facing) * speed;
    const vz = -Math.cos(this.facing) * speed;
    if (this.move(vx, vz, dt) && this.mode === 'wander') this.wanderT = 0;

    // Animación: patas que se mueven al andar y pinzas según el modo
    const walk = speed > 0 ? Math.sin(this.time * 16) : 0;
    for (const { leg, side, i } of this.legs) leg.rotation.x = walk * 0.5 * (i % 2 ? 1 : -1) * side;
    const raise = this.mode === 'windup' ? Math.min(1, this.modeT / 0.2) : 0;
    const snap = this.mode === 'pinch' && this.modeT < 0.2;
    for (const c of this.claws) {
      c.arm.rotation.x = raise * 0.9 - (snap ? 0.4 : 0);
      const open = this.mode === 'windup' ? 0.4 : Math.abs(Math.sin(this.time * 3)) * 0.15;
      c.jawA.rotation.x = -open;
      c.jawB.rotation.x = open;
    }
    this.updateVisual();
    return attack;
  }

  touches() {
    return false; // el cangrejo solo hace daño con el pellizco
  }
}

const TYPES = { slime: Slime, crab: Crab };

export function createEnemy(type, scene, phys, x, z) {
  const Type = TYPES[type];
  if (!Type) throw new Error(`Tipo de enemigo desconocido: ${type}`);
  return new Type(scene, phys, x, z);
}
