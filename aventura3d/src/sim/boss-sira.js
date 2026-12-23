// La Celadora: Sira, la farera de Poniente. Se encerró con el ascua para que nadie más ardiera por
// ella, y así sigue. El agua la protege de todo: solo se la puede herir mientras la luz de la lente
// del centro la alcanza y le recuerda quién era.
//
//   Fase 1: se acerca despacio y golpea el agua. La onda se salta.
//   Fase 2: desaparece, sale en otro lado, lanza niebla en abanico y llama a un ahogado.
//   Fase 3: todo a la vez, y golpea dos veces seguidas.

import { Enemy, registerEnemy } from './enemies.js';
import { DUNGEON } from './dungeon-data.js';
import { PONIENTE } from './poniente-data.js';

const F = DUNGEON.floor;
const WAVE = 5.5;         // alcance de la onda
const WAVE_TIME = 0.4;    // lo que tarda en abrirse: golpea a cada uno cuando le llega, como el anillo que se ve
const WARN = 0.95;        // segundos que avisa antes de la onda
const WARN_AGAIN = 0.75;  // y antes de la segunda seguida (con retraso de red, menos sería injusto)
const REVEALED = 3.6;     // segundos que queda indefensa

export class Sira extends Enemy {
  constructor(phys, x, z) {
    super(phys, x, z, { hp: 24, damage: 2, radius: 0.8, height: 2.6 });
    this.room = DUNGEON.rooms.find((r) => r.id === PONIENTE.boss.room);
    this.reset();
  }

  reset() {
    this.phase = 1;
    this.hp = this.maxHp;
    this.emptyT = 0;
    this.shotT = 1.5;
    this.summonT = 5;
    this.again = false;
    this.veil = 0;       // justo después de recuperarse, la luz no vuelve a cegarla
    this.setMode('sleep');
    Object.assign(this.pos, { x: this.home.x, y: F, z: this.home.z });
  }

  get armored() { return this.mode !== 'sleep' && this.mode !== 'blink'; }

  inRoom(p) {
    const r = this.room;
    return p.pos.x > r.x0 && p.pos.x < r.x1 && p.pos.z > r.z0 && p.pos.z < r.z1;
  }

  hurt(amount) {
    if (this.dead || this.mode !== 'dazed' || this.flash > 0) return false;
    // la vida no baja de golpe más allá del final de la fase: hay que pasar por las tres
    const floorHp = (this.maxHp * (3 - this.phase)) / 3;
    this.hp = Math.max(floorHp, this.hp - amount);
    this.flash = 0.3;
    if (this.hp <= floorHp) {
      if (this.phase === 3) this.dead = true;
      else { this.phase++; this.setMode('roar'); }
    }
    return true;
  }

  update(dt, sim) {
    this.tick(dt);
    const inside = [...sim.players.values()].filter((p) => p.active && this.inRoom(p));
    if (inside.length === 0) { // si no queda nadie, se recupera y vuelve a dormir
      this.emptyT += dt;
      if (this.emptyT > 5 && this.mode !== 'sleep') this.reset();
      if (this.mode === 'sleep' || this.emptyT > 1) return;
    } else this.emptyT = 0;
    if (this.veil > 0) this.veil -= dt;

    let target = null;
    let dist = Infinity;
    for (const p of inside) {
      const d = this.distanceTo(p.pos);
      if (d < dist) { dist = d; target = p; }
    }
    // la luz la alcanza: deja lo que esté haciendo
    if (['hover', 'windup', 'slam', 'aim'].includes(this.mode) && this.veil <= 0 && sim.dungeon.tide.shines(this.pos, this.radius)) {
      this.setMode('dazed');
      sim.emit({ t: 'revealed', x: this.pos.x, y: F + 1.6, z: this.pos.z });
    }
    let speed = 0;
    switch (this.mode) {
      case 'sleep':
        if (target && dist < 15) {
          this.scaleHp(sim.difficulty(0.6));
          this.hp = this.maxHp;
          this.setMode('roar');
        }
        break;
      case 'roar':
        if (this.modeT < dt * 1.5) sim.emit({ t: 'roar', boss: 'sira', phase: this.phase, x: this.pos.x, y: F + 2, z: this.pos.z });
        if (target) this.turnTowards(this.angleTo(target.pos), dt, 5);
        if (this.modeT > 1.6) { this.setMode('hover'); this.veil = 1; }
        break;
      case 'hover': // flota hacia quien tenga más cerca
        if (!target) break;
        this.turnTowards(this.angleTo(target.pos), dt, 3);
        speed = dist > 2 ? 1.9 + this.phase * 0.4 : 0;
        this.shotT -= dt;
        if (this.modeT > 0.7 && dist < 3.6) this.setMode('windup');
        else if (this.phase > 1 && this.shotT <= 0 && dist > 4.5) { this.shotT = 4; this.setMode('aim'); } else if (this.phase > 1 && this.modeT > 7) this.setMode('blink');
        break;
      case 'windup': // el agua sube con ella: ¡salta!
        if (this.modeT > (this.again ? WARN_AGAIN : WARN)) {
          this.setMode('slam');
          sim.emit({ t: 'slam', x: this.pos.x, y: F, z: this.pos.z, r: WAVE });
          this.passed = new Set(); // a quién ha alcanzado ya
        }
        break;
      case 'slam':
        for (const p of inside) {
          const d = this.distanceTo(p.pos);
          if (this.passed.has(p.id) || d > WAVE || d > (this.modeT / WAVE_TIME) * WAVE) continue;
          this.passed.add(p.id);
          if (p.pos.y < F + 0.45) sim.hurtPlayer(p, this.damage, this.pos.x, this.pos.z);
        }
        if (this.modeT < WAVE_TIME + 0.05) break;
        this.again = this.phase === 3 && !this.again;
        this.setMode(this.again ? 'windup' : this.phase > 1 ? 'blink' : 'hover');
        break;
      case 'aim': // junta niebla entre las manos
        if (target) this.turnTowards(this.angleTo(target.pos), dt, 7);
        if (this.modeT > 0.8) {
          const from = { x: this.pos.x, y: F + 1.5, z: this.pos.z };
          if (target) for (const spread of this.phase === 3 ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.25, 0, 0.25]) sim.shootMist(from, target.pos, 8, 1, spread);
          this.setMode('hover');
        }
        break;
      case 'blink': // bajo el agua: sale al otro lado de la sala
        if (this.modeT < dt * 1.5) sim.emit({ t: 'bubbles', x: this.pos.x, y: F, z: this.pos.z });
        if (this.modeT > 0.9) {
          const a = Math.random() * Math.PI * 2;
          Object.assign(this.pos, { x: PONIENTE.lens.x + Math.sin(a) * 9, z: PONIENTE.lens.z + Math.cos(a) * 8.5 });
          this.phys.pushOut(this.pos, this.radius, 2);
          sim.emit({ t: 'bubbles', x: this.pos.x, y: F, z: this.pos.z });
          this.setMode('hover');
        }
        break;
      case 'dazed': // la luz le devuelve el rostro: ¡ahora!
        if (this.modeT > REVEALED) { this.veil = 2; this.setMode(this.phase > 1 ? 'blink' : 'hover'); }
        break;
    }
    if (this.phase > 1 && this.mode === 'hover') {
      this.summonT -= dt;
      if (this.summonT <= 0) {
        this.summonT = 18;
        sim.summon('ahogado', this.pos.x, this.pos.z, inside.length, this.room.id);
      }
    }
    this.kbX = this.kbZ = 0;
    this.body.onGround = true;
    this.pos.y = F;
    this.move(-Math.sin(this.facing) * speed, -Math.cos(this.facing) * speed, dt);
    this.pos.y = F;
  }
}

registerEnemy('sira', Sira);
