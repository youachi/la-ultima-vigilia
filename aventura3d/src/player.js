// Tavi: movimiento relativo a la cámara, correr con resistencia, saltar, nadar, espadazos,
// daño con retroceso, invulnerabilidad parpadeante y daño por caída.

import { PLAYER as P, WATER_LEVEL } from './sim/config.js';
import { moveBody } from './sim/physics.js';
import { terrainHeight } from './sim/terrain.js';
import { createTavi } from './character.js';

const shortestAngle = (from, to) => {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

export class Player {
  constructor(scene, phys, sfx) {
    this.phys = phys;
    this.sfx = sfx;
    this.model = createTavi();
    scene.add(this.model.root);
    this.maxHp = P.maxHp;
  }

  respawn(x, z) {
    const y = this.phys.groundAt(x, z, 1000);
    this.body = { pos: { x, y, z }, vy: 0, radius: P.radius, height: P.height, onGround: true, swimming: false };
    this.facing = 0;           // hacia dónde mira (radianes; 0 = -Z)
    this.hp = this.maxHp;
    this.stamina = P.staminaMax;
    this.tired = false;        // sin resistencia: hasta recuperarla entera no se puede correr
    this.regenWait = 0;
    this.attackT = -1;         // tiempo transcurrido del espadazo (-1 = no ataca)
    this.hitThisSwing = new Set();
    this.invuln = 0;
    this.kbX = 0;
    this.kbZ = 0;
    this.speed = 0;
    this.dead = false;
    this.lastSafe = { x, z };  // último sitio seguro en tierra (para volver si te ahogas)
    this.safeTimer = 0;
    this.model.root.visible = true;
    this.model.root.rotation.set(0, 0, 0);
    this.syncModel(0);
  }

  get pos() { return this.body.pos; }
  get swimming() { return this.body.swimming; }
  get attacking() { return this.attackT >= 0; }

  // Progreso del espadazo (0..1) o -1
  get attackProgress() {
    return this.attackT < 0 ? -1 : Math.min(1, this.attackT / P.attackTime);
  }

  // La espada golpea en la parte central del movimiento
  get swordActive() {
    const p = this.attackProgress;
    return p >= 0.3 && p <= 0.6;
  }

  // dirección hacia donde mira, como vector (x, z)
  get forward() {
    return { x: -Math.sin(this.facing), z: -Math.cos(this.facing) };
  }

  update(dt, input, cameraYaw) {
    const b = this.body;
    if (this.invuln > 0) this.invuln -= dt;

    // ---- Entrada: dirección relativa a la cámara ----
    let ix = 0;
    let iz = 0;
    if (input.isDown('forward')) iz -= 1;
    if (input.isDown('back')) iz += 1;
    if (input.isDown('left')) ix -= 1;
    if (input.isDown('right')) ix += 1;
    let mx = 0;
    let mz = 0;
    if (ix || iz) {
      const len = Math.hypot(ix, iz);
      ix /= len;
      iz /= len;
      const sin = Math.sin(cameraYaw);
      const cos = Math.cos(cameraYaw);
      mx = ix * cos + iz * sin;
      mz = -ix * sin + iz * cos;
    }
    const moving = mx !== 0 || mz !== 0;

    // ---- Espadazo ----
    if (this.attackT >= 0) {
      this.attackT += dt;
      if (this.attackT >= P.attackTime) this.attackT = -1;
    } else if (input.wasPressed('attack') && !b.swimming) {
      this.attackT = 0;
      this.hitThisSwing.clear();
      if (moving) this.facing = Math.atan2(-mx, -mz); // ataca hacia donde empuja el jugador
      this.sfx.sword();
    }

    // ---- Velocidad y resistencia ----
    const wantsRun = input.isDown('sprint') && moving && !this.tired && b.onGround;
    let speed = P.walkSpeed;
    if (b.swimming) speed = P.swimSpeed;
    else if (this.tired) speed = P.tiredSpeed;
    else if (wantsRun) speed = P.runSpeed;
    if (this.attacking) speed *= 0.25;

    if (b.swimming && moving) this.useStamina(P.swimCost * dt);
    else if (wantsRun) this.useStamina(P.sprintCost * dt);
    else if (!b.swimming) {
      if (this.regenWait > 0) this.regenWait -= dt;
      else this.stamina = Math.min(P.staminaMax, this.stamina + P.staminaRegen * dt);
      if (this.tired && this.stamina >= P.staminaMax) this.tired = false;
    }

    // ---- Salto ----
    if (input.wasPressed('jump') && b.onGround && !this.attacking) {
      b.vy = P.jumpSpeed;
      b.onGround = false;
      this.sfx.jump();
    }

    // ---- Girar hacia donde se mueve ----
    if (moving && !this.attacking) {
      const target = Math.atan2(-mx, -mz);
      this.facing += shortestAngle(this.facing, target) * (1 - Math.exp(-dt * 14));
    }

    // ---- Mover (con el retroceso de los golpes) ----
    const decay = Math.exp(-dt * 8);
    this.kbX *= decay;
    this.kbZ *= decay;
    const vx = mx * speed + this.kbX;
    const vz = mz * speed + this.kbZ;
    const wasSwimming = b.swimming;
    const landedVy = moveBody(this.phys, b, vx * dt, vz * dt, dt, { canSwim: true });
    this.speed = Math.hypot(mx * speed, mz * speed);

    if (b.swimming && !wasSwimming) this.sfx.splash();

    // ---- Daño por caída ----
    if (landedVy < -P.fallDamageSpeed) {
      const dmg = landedVy < -P.fallDamageSpeed - 8 ? 4 : 2;
      this.hurt(dmg, b.pos.x, b.pos.z, { fall: true });
    }

    // ---- Agua: sin resistencia te hundes y vuelves a la orilla perdiendo un corazón ----
    if (b.swimming && this.stamina <= 0) {
      this.sfx.splash();
      this.respawnAtSafe();
      this.hurt(2, b.pos.x, b.pos.z, { silentKnockback: true, ignoreInvuln: true });
    }

    // Guardamos el último punto seguro en tierra firme
    this.safeTimer -= dt;
    if (b.onGround && this.safeTimer <= 0 && terrainHeight(b.pos.x, b.pos.z) > WATER_LEVEL + 0.4) {
      this.lastSafe = { x: b.pos.x, z: b.pos.z };
      this.safeTimer = 0.5;
    }

    this.syncModel(dt);
  }

  useStamina(amount) {
    this.stamina = Math.max(0, this.stamina - amount);
    this.regenWait = P.regenDelay;
    if (this.stamina === 0 && !this.tired) {
      this.tired = true;
      this.sfx.tired();
    }
  }

  respawnAtSafe() {
    const { x, z } = this.lastSafe;
    const b = this.body;
    b.pos.x = x;
    b.pos.z = z;
    b.pos.y = this.phys.groundAt(x, z, 1000);
    b.vy = 0;
    b.onGround = true;
    b.swimming = false;
    this.stamina = P.staminaMax;
    this.tired = false;
  }

  // Recibir daño (en medios corazones) desde el punto (fromX, fromZ)
  hurt(amount, fromX, fromZ, { fall = false, silentKnockback = false, ignoreInvuln = false } = {}) {
    if (this.dead || (this.invuln > 0 && !ignoreInvuln)) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invuln = P.invulnTime;
    this.attackT = -1;
    if (!fall && !silentKnockback) {
      let dx = this.pos.x - fromX;
      let dz = this.pos.z - fromZ;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      this.kbX = dx * 9;
      this.kbZ = dz * 9;
      if (this.body.onGround) {
        this.body.vy = 3.5;
        this.body.onGround = false;
      }
    }
    this.sfx.hurt();
    if (this.hp <= 0) this.dead = true;
    return true;
  }

  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  syncModel(dt) {
    const root = this.model.root;
    root.position.set(this.pos.x, this.pos.y, this.pos.z);
    root.rotation.y = this.facing;
    // parpadeo mientras es invulnerable
    root.visible = !(this.invuln > 0 && !this.dead && Math.floor(this.invuln * 16) % 2 === 0);
    this.model.setTint(this.invuln > P.invulnTime - 0.15 ? '#7a1020' : '#000000');
    if (dt > 0) {
      this.model.animate(dt, {
        speed: this.speed,
        onGround: this.body.onGround,
        swimming: this.body.swimming,
        vy: this.body.vy,
        attack: this.attackProgress,
        hurt: this.invuln > P.invulnTime - 0.4, // justo después de un golpe: se encoge
      });
    }
  }

  // Animación de caer derrotada (la llama el juego mientras está en estado "dying")
  animateDeath(t, dt) {
    const root = this.model.root;
    root.visible = true;
    this.model.setTint('#000000');
    if (this.model.realistic) {
      // personaje con esqueleto: su propia animación de caer
      this.model.animate(dt, { dead: true, speed: 0, onGround: true, attack: -1 });
      return;
    }
    root.rotation.set(0, this.facing, 0);
    root.rotateX(Math.min(1, t / 0.6) * (Math.PI / 2) * 0.95); // figura sencilla: cae hacia atrás
  }
}
