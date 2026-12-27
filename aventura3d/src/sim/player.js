// El jugador, sin dibujo: movimiento, resistencia, salto, voltereta, espadazos y uso de objetos.
//
// stepPlayer() es una función "pura": con el mismo estado y las mismas órdenes da siempre el
// mismo resultado. Por eso la ejecutan a la vez el servidor (que manda) y el navegador (que se
// adelanta para que no se note el retraso de la red: "predicción").
//
// Una orden (cmd) es lo que el jugador pulsa en un paso de 1/60 s:
//   { mx, mz: dirección en el mundo (longitud 0..1), aim: hacia dónde mira la cámara,
//     pitch: inclinación, b: botones (ver BTN) }

import { PLAYER as P, WATER_LEVEL } from './config.js';
import { moveBody } from './physics.js';
import { terrainHeight } from './terrain.js';
import { inDungeon } from './dungeon-data.js';
import { inLava } from './volcano.js';
import { maxStamina } from './shop-data.js';

export const BTN = {
  sprint: 1, jump: 2, attack: 4, interact: 8, hold: 16, use: 32, roll: 64, lock: 128,
};

export const ITEMS = ['arco', 'bombas']; // objetos que se eligen con Q (en este orden)

export const NO_CMD = Object.freeze({ mx: 0, mz: 0, aim: 0, pitch: 0, b: 0 });

export const shortestAngle = (from, to) => {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

export class PlayerState {
  constructor(phys, id = 1, { name = 'Maren', look = 0 } = {}) {
    this.phys = phys;
    this.id = id;
    this.name = name;
    this.look = look;
    this.maxHp = P.maxHp;
    this.arrows = P.maxArrows;
    this.bombs = P.maxBombs;
    this.staminaMax = P.staminaMax; // sube con el correaje que vende Bram
    this.item = -1;        // índice en ITEMS (-1 = ninguno todavía)
    this.away = false;     // desconectado, esperando a que vuelva
    this.respawn(0, 0);
  }

  respawn(x, z) {
    this.body = { pos: { x, y: this.phys.standAt(x, z), z }, vy: 0, radius: P.radius, height: P.height, onGround: true, swimming: false };
    this.facing = 0;           // hacia dónde mira (radianes; 0 = -Z)
    this.hp = this.maxHp;
    this.stamina = this.staminaMax;
    this.tired = false;        // sin resistencia: hasta recuperarla entera no se puede correr
    this.regenWait = 0;
    this.attackT = -1;         // tiempo transcurrido del espadazo (-1 = no ataca)
    this.combo = 0;            // 0, 1, 2: los espadazos seguidos se encadenan
    this.comboT = 0;           // margen para encadenar el siguiente
    this.queued = false;       // ya ha pedido el siguiente espadazo
    this.swing = 0;            // número de espadazo (para golpear a cada enemigo una sola vez)
    this.hitThisSwing = new Set();
    this.rollT = -1;           // tiempo de voltereta (-1 = no)
    this.perfect = false;      // esta voltereta ya ha sido perfecta
    this.counter = 0;          // segundos que quedan para contraatacar (ver config.js)
    this.rollX = 0;
    this.rollZ = 0;
    this.airJumped = false;    // ya ha dado el segundo salto (Pluma del viento)
    this.useT = 0;             // pausa tras usar un objeto
    this.invuln = 0;
    this.kbX = 0;
    this.kbZ = 0;
    this.speed = 0;
    this.dead = false;         // derrotado del todo
    this.down = 0;             // caído esperando ayuda: segundos que quedan
    this.revive = 0;           // progreso de la reanimación (0..1)
    this.talkingTo = null;     // id del habitante con quien habla
    this.lastSafe = { x, z };  // último sitio seguro en tierra (para volver si te ahogas)
    this.safeTimer = 0;
  }

  get pos() { return this.body.pos; }
  get swimming() { return this.body.swimming; }
  get onGround() { return this.body.onGround; }
  get vy() { return this.body.vy; }
  get attacking() { return this.attackT >= 0; }
  get rolling() { return this.rollT >= 0; }
  // ¿Puede recibir órdenes?
  get active() { return !this.dead && this.down <= 0 && !this.away && !this.talkingTo; }
  // ¿Los enemigos lo ven?
  get targetable() { return this.active && !this.swimming; }

  // Progreso del espadazo (0..1) o -1
  get attackProgress() { return this.attackT < 0 ? -1 : Math.min(1, this.attackT / P.attackTime); }

  // La espada golpea en la parte central del movimiento
  get swordActive() {
    const p = this.attackProgress;
    return p >= 0.3 && p <= 0.6;
  }

  // Durante casi toda la voltereta no te pueden golpear
  get dodging() { return this.rollT >= 0 && this.rollT < P.rollSafe; }

  // dirección hacia donde mira, como vector (x, z)
  get forward() { return { x: -Math.sin(this.facing), z: -Math.cos(this.facing) }; }

  useStamina(amount, emit) {
    this.stamina = Math.max(0, this.stamina - amount);
    this.regenWait = P.regenDelay;
    if (this.stamina === 0 && !this.tired) {
      this.tired = true;
      emit('tired');
    }
  }

  respawnAtSafe() {
    const { x, z } = this.lastSafe;
    const b = this.body;
    Object.assign(b.pos, { x, y: this.phys.standAt(x, z), z });
    b.vy = 0;
    b.onGround = true;
    b.swimming = false;
    this.stamina = this.staminaMax;
    this.tired = false;
  }

  heal(amount) { this.hp = Math.min(this.maxHp, this.hp + amount); }
}

// Avanza un paso. emit(nombre) avisa de sonidos y acciones ('sword', 'jump', 'use'...).
// hasItem(nombre) dice si el grupo tiene ese objeto. Devuelve { landedVy, drowned }.
export function stepPlayer(p, cmd, dt, emit, hasItem) {
  const b = p.body;
  const btn = p.active ? cmd.b : 0;
  const mx = p.active ? cmd.mx : 0;
  const mz = p.active ? cmd.mz : 0;
  const moving = mx * mx + mz * mz > 0.01;
  const lock = (btn & BTN.lock) !== 0;
  p.staminaMax = maxStamina(hasItem);
  if (p.invuln > 0) p.invuln -= dt;
  if (p.useT > 0) p.useT -= dt;

  // ---- Espadazos: hasta tres encadenados ----
  const startSwing = (combo) => {
    p.attackT = 0;
    p.combo = combo;
    p.queued = false;
    p.swing++;
    p.hitThisSwing.clear();
    if (lock) p.facing = cmd.aim;
    else if (moving) p.facing = Math.atan2(-mx, -mz); // ataca hacia donde empuja el jugador
    emit('sword');
  };
  if (p.attackT >= 0) {
    p.attackT += dt;
    if ((btn & BTN.attack) && p.attackT > P.attackTime * 0.35) p.queued = true;
    if (p.queued && p.combo < 2 && p.attackT >= P.attackTime * 0.72) startSwing(p.combo + 1);
    else if (p.attackT >= P.attackTime) {
      p.attackT = -1;
      p.comboT = P.comboWindow;
    }
  } else {
    if (p.comboT > 0) p.comboT -= dt;
    if ((btn & BTN.attack) && !b.swimming && !p.rolling && p.useT <= 0) startSwing(p.comboT > 0 && p.combo < 2 ? p.combo + 1 : 0);
  }

  // ---- Voltereta: esquiva rápida que gasta resistencia ----
  if (p.rollT >= 0) {
    p.rollT += dt;
    if (p.rollT >= P.rollTime) p.rollT = -1;
  } else if ((btn & BTN.roll) && b.onGround && !b.swimming && !p.tired && p.attackT < P.attackTime * 0.3) {
    p.rollT = 0;
    p.perfect = false;
    p.attackT = -1;
    const f = p.forward;
    const len = Math.hypot(mx, mz) || 1;
    p.rollX = moving ? mx / len : f.x;
    p.rollZ = moving ? mz / len : f.z;
    p.facing = Math.atan2(-p.rollX, -p.rollZ);
    p.useStamina(P.rollCost, emit);
    emit('roll');
  }

  // ---- Usar el objeto elegido ----
  if ((btn & BTN.use) && p.useT <= 0 && !b.swimming && !p.rolling && !p.attacking && p.item >= 0 && hasItem(ITEMS[p.item])) {
    const bow = ITEMS[p.item] === 'arco';
    if ((bow ? p.arrows : p.bombs) > 0) {
      p.useT = P.useTime;
      p.facing = cmd.aim;
      emit(bow ? 'bow' : 'bomb');
    } else {
      p.useT = P.useTime;
      emit('empty');
    }
  }

  // ---- Velocidad y resistencia ----
  const wantsRun = (btn & BTN.sprint) !== 0 && moving && !p.tired && b.onGround;
  let speed = P.walkSpeed;
  if (b.swimming) speed = hasItem('escama') ? P.fastSwimSpeed : P.swimSpeed;
  else if (p.tired) speed = P.tiredSpeed;
  else if (wantsRun) speed = P.runSpeed;
  if (p.attacking) speed *= 0.25;
  else if (p.useT > 0) speed *= 0.4;

  const wetCost = hasItem('escama') ? 0.5 : 1;
  if (b.swimming && moving) p.useStamina(P.swimCost * wetCost * dt, emit);
  else if (wantsRun && !p.rolling) p.useStamina(P.sprintCost * dt, emit);
  else if (!b.swimming) {
    if (p.regenWait > 0) p.regenWait -= dt;
    else p.stamina = Math.min(p.staminaMax, p.stamina + P.staminaRegen * dt);
    if (p.tired && p.stamina >= p.staminaMax) p.tired = false;
  }

  // ---- Salto ----
  if (b.onGround || b.swimming) p.airJumped = false;
  if ((btn & BTN.jump) && !p.attacking && !p.rolling) {
    if (b.onGround || (b.swimming && !p.tired && p.stamina > P.waterJumpCost * wetCost)) {
      // desde el agua también: sirve para subirse a un nenúfar o a una orilla alta
      if (b.swimming) p.useStamina(P.waterJumpCost * wetCost, emit);
      b.vy = P.jumpSpeed;
      b.onGround = false;
      b.swimming = false;
      emit('jump');
    } else if (!b.onGround && !b.swimming && !p.airJumped && hasItem('pluma')) {
      p.airJumped = true;
      b.vy = P.airJumpSpeed;
      emit('flap');
    }
  }

  // ---- Girar: hacia el objetivo fijado o hacia donde se mueve ----
  if (!p.attacking && !p.rolling && p.useT <= 0) {
    const target = lock ? cmd.aim : moving ? Math.atan2(-mx, -mz) : null;
    if (target !== null) p.facing += shortestAngle(p.facing, target) * (1 - Math.exp(-dt * 14));
  }

  // ---- Mover (con el retroceso de los golpes) ----
  const decay = Math.exp(-dt * 8);
  p.kbX *= decay;
  p.kbZ *= decay;
  let vx = mx * speed;
  let vz = mz * speed;
  if (p.rolling) {
    // empieza rápido y frena
    const v = P.rollSpeed * (1 - 0.55 * (p.rollT / P.rollTime));
    vx = p.rollX * v;
    vz = p.rollZ * v;
  }
  const wasSwimming = b.swimming;
  const landedVy = moveBody(p.phys, b, (vx + p.kbX) * dt, (vz + p.kbZ) * dt, dt, { canSwim: true });
  p.speed = Math.hypot(vx, vz);
  if (b.swimming && !wasSwimming) emit('splash');
  if (b.swimming) { p.rollT = -1; p.attackT = -1; }

  // ---- Último punto seguro en tierra firme ----
  p.safeTimer -= dt;
  if (b.onGround && p.safeTimer <= 0 && (inDungeon(b.pos.x) || terrainHeight(b.pos.x, b.pos.z) > WATER_LEVEL + 0.4) && !inLava(b.pos)) {
    p.lastSafe = { x: b.pos.x, z: b.pos.z };
    p.safeTimer = 0.5;
  }
  return { landedVy, drowned: b.swimming && p.stamina <= 0, burned: inLava(b.pos) };
}
