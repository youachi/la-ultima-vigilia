// Un robot que supera los retos de la isla usando SOLO órdenes de jugador (andar, saltar, espada,
// voltereta y E), con los enemigos sueltos. Sirve con LocalSession y con NetSession.
//
//   const bot = new RetosBot(session, 'templo');
//   session.update(1/60, bot.think());

import { BTN, NO_CMD } from '../../src/sim/player.js';
import { challenge, chestFlag, solvedFlag, lampFlag, baseY } from '../../src/sim/challenges-data.js';
import { interactionFor } from '../../src/sim/interactions.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class RetosBot {
  constructor(session, id) {
    this.s = session;
    this.c = challenge(id);
    this.t = 0;
    this.heard = [];
    this.lastLit = -1;
  }

  get done() { return this.s.flags.has(chestFlag(this.c)); }

  think() {
    const { me } = this.s;
    this.t++;
    this.b = 0;
    this.aim = me.facing;
    this.mv = null;
    if (!me.active || this.done) return NO_CMD;
    if (this.s.flags.has(solvedFlag(this.c)) && this.c.id !== 'lago') { if (!this.defend()) this.open(); } else this[this.c.id]();
    const m = this.mv ?? { x: 0, z: 0 };
    return { mx: m.x, mz: m.z, aim: this.aim, pitch: 0, b: this.b };
  }

  // ---------------- Movimientos sencillos ----------------

  goTo(p, { run = false, stop = 0.15 } = {}) {
    const { me } = this.s;
    const d = flat(p, me.pos);
    if (d < stop) return d;
    this.mv = { x: (p.x - me.pos.x) / d, z: (p.z - me.pos.z) / d };
    if (run && !me.tired && me.stamina > 15) this.b |= BTN.sprint;
    // ¿atascado? un salto
    if (this.t % 30 === 0) {
      if (this.was && flat(this.was, me.pos) < 0.3 && d > 0.6) this.b |= BTN.jump;
      this.was = { ...me.pos };
    }
    return d;
  }

  strike(p) {
    const { me } = this.s;
    this.aim = Math.atan2(-(p.x - me.pos.x), -(p.z - me.pos.z));
    this.b |= BTN.lock;
    if (this.t % 8 === 0) this.b |= BTN.attack;
  }

  press() { if (this.t % 20 === 0) this.b |= BTN.interact; }

  open() {
    const { chest } = this.c;
    const it = interactionFor(this.s.me, this.s);
    if (it?.kind === 'prize') this.press();
    else this.goTo({ x: chest.x + 0.2, z: chest.z - 1.2 });
  }

  // Pelea como una persona prudente: aparta el cuerpo del que carga y golpea al que puede
  defend(range = 7) {
    const { me, enemies } = this.s;
    let e = null;
    for (const q of enemies) {
      if (q.mode === 'sleep' || Math.abs(q.pos.y - me.pos.y) > 5) continue;
      const d = flat(q.pos, me.pos);
      if (d < range && (!e || d < flat(e.pos, me.pos))) e = q;
    }
    if (!e) return false;
    const d = flat(e.pos, me.pos);
    const dx = (e.pos.x - me.pos.x) / (d || 1);
    const dz = (e.pos.z - me.pos.z) / (d || 1);
    if ((e.type === 'rodapiedra' || e.type === 'vilano') && e.mode !== 'dazed') {
      this.mv = { x: -dz, z: dx }; // de lado
      if (e.mode === 'charge' && d < 4 && this.t % 6 === 0) this.b |= BTN.roll;
      return true;
    }
    if (e.type === 'crab' && e.mode === 'windup' && d < 2.6) {
      this.mv = { x: -dx, z: -dz };
      if (this.t % 6 === 0) this.b |= BTN.roll;
      return true;
    }
    if (d > 1.7) this.goTo(e.pos, { run: d > 4 });
    if (d < 2.6) this.strike(e.pos);
    return true;
  }

  // ---------------- Templo: una vuelta corriendo ----------------
  templo() {
    const { me, challenges: st } = this.s;
    const { bells, area } = this.c;
    // antes de la primera campana, a por los vilanos y a recuperar el aliento
    if (st.bells.every((t) => t === 0) && (this.defend(12) || (me.stamina < 95 && flat(me.pos, bells[0]) < 4))) return;
    const lit = st.bells.map((t) => t > 0);
    let i = lit.findIndex((on, k) => !on && lit[(k + 3) % 4]); // la siguiente a una encendida
    if (i < 0) i = 0;
    const b = bells[i];
    const towards = { x: b.x + (area.x - b.x) * 0.12, z: b.z + (area.z - b.z) * 0.12 };
    // rodear la plataforma por la esquina que haya en medio
    const from = Math.atan2(me.pos.x - area.x, me.pos.z - area.z);
    const to = Math.atan2(b.x - area.x, b.z - area.z);
    const turn = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    const p = Math.abs(turn) > 0.95 ? { x: area.x + Math.sin(from + Math.sign(turn) * 0.8) * 8.6, z: area.z + Math.cos(from + Math.sign(turn) * 0.8) * 8.6 } : towards;
    this.goTo(p, { run: true });
    if (flat(b, me.pos) < 2.7) this.strike(b);
  }

  // ---------------- Torre: de losa en losa ----------------
  torre() {
    const { me } = this.s;
    const { slabs, area } = this.c;
    const top = baseY(this.c.chest);
    if (me.pos.y > top - 0.3 && flat(me.pos, area) < 3.8) { this.open(); return; }
    // ¿en qué losa estoy? (-1 = en el suelo)
    let on = -1;
    slabs.forEach((s, i) => { if (flat(me.pos, s) < s.r + 0.1 && Math.abs(me.pos.y - baseY(s)) < 0.12) on = i; });
    if (me.onGround) this.last = on;
    if (me.onGround && on < 0) {
      if (this.defend()) return;
      // hasta delante de la primera losa, por fuera de la espiral
      const a = Math.atan2(me.pos.x - area.x, me.pos.z - area.z);
      const goal = Math.atan2(slabs[0].x - area.x, slabs[0].z - area.z);
      const turn = Math.atan2(Math.sin(goal - a), Math.cos(goal - a));
      if (Math.abs(turn) > 0.25) { const n = a + Math.sign(turn) * 0.35; this.goTo({ x: area.x + Math.sin(n) * 6.6, z: area.z + Math.cos(n) * 6.6 }); return; }
      const d = this.goTo(slabs[0]);
      if (d < 1.9) this.b |= BTN.jump;
      return;
    }
    const next = this.last + 1 < slabs.length ? slabs[this.last + 1] : area;
    const d = this.goTo(next);
    const here = slabs[this.last] ?? next;
    if (me.onGround && flat(me.pos, here) > 0.45 && d < 2.4 + (next.r === undefined || next === area ? 2.5 : 0)) this.b |= BTN.jump;
  }

  // ---------------- Círculo: escuchar y repetir ----------------
  circulo() {
    const { me, challenges: st } = this.s;
    const { altar, stones } = this.c;
    if (st.phase === 'escucha') {
      if (st.lit !== this.lastLit && st.lit >= 0) this.heard.push(st.lit);
      this.lastLit = st.lit;
      return;
    }
    if (st.phase === 'calla') {
      this.heard = [];
      this.lastLit = -1;
      if (this.defend(12)) return;
      if (interactionFor(me, this.s)?.kind === 'altar') this.press(); else this.goTo(altar);
      return;
    }
    if (st.phase === 'pausa') { this.heard = []; this.lastLit = -1; return; }
    const i = this.heard[st.at];
    if (i === undefined) return;
    const s = stones[i];
    const d = flat(s, altar);
    const p = { x: s.x + ((altar.x - s.x) / d) * 1.9, z: s.z + ((altar.z - s.z) / d) * 1.9 };
    // rodear el altar y el cofre
    const far = flat(p, me.pos);
    if (far > 0.5) {
      const mid = { x: (me.pos.x + p.x) / 2, z: (me.pos.z + p.z) / 2 };
      const block = [altar, this.c.chest].find((o) => flat(mid, o) < 2 && far > 4);
      if (block) {
        const nx = -(p.z - me.pos.z) / far;
        const nz = (p.x - me.pos.x) / far;
        this.goTo({ x: mid.x + nx * 3.4, z: mid.z + nz * 3.4 });
      } else this.goTo(p);
      return;
    }
    // un solo golpe y esperar a que cuente
    this.aim = Math.atan2(-(s.x - me.pos.x), -(s.z - me.pos.z));
    this.b |= BTN.lock;
    if (this.hitAt !== `${st.round}.${st.at}` || this.t - this.hitT > 90) {
      this.hitAt = `${st.round}.${st.at}`;
      this.hitT = this.t;
      this.b |= BTN.attack;
    }
  }

  // ---------------- Lago: de nenúfar en nenúfar ----------------
  lago() {
    const { me, flags } = this.s;
    const { pads, islet, lamps } = this.c;
    // islote = punto 9
    const spots = [...pads, islet];
    const links = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 9], [9, 5], [5, 6], [9, 7], [7, 8]];
    const lamp = lamps.findIndex((_, i) => !flags.has(lampFlag(i)));
    const goal = lamp >= 0 ? lamps[lamp].pad : 9;
    let on = -1;
    spots.forEach((s, i) => { if (flat(me.pos, s) < s.r + 0.1 && me.pos.y > 0) on = i; });
    if (me.swimming) {
      // al agua: hasta el nenúfar más cercano, y arriba de un salto
      let near = 0;
      spots.forEach((s, i) => { if (flat(me.pos, s) - s.r < flat(me.pos, spots[near]) - spots[near].r) near = i; });
      this.goTo(spots[near]);
      if (flat(me.pos, spots[near]) < spots[near].r + 0.8 && this.t % 12 === 0) this.b |= BTN.jump;
      return;
    }
    if (on < 0) {
      if (!me.onGround && this.to !== undefined) { this.goTo(spots[this.to], { stop: 0.3 }); return; } // en el aire
      this.to = 0;
      const d = this.goTo(pads[0]);
      if (d < 3.4) this.b |= BTN.jump;
      return;
    }
    if (on === goal) {
      if (goal === 9) {
        const it = interactionFor(me, this.s);
        if (it?.kind === 'prize') this.press(); else this.goTo({ x: this.c.chest.x, z: this.c.chest.z - 1.1 });
        return;
      }
      if (interactionFor(me, this.s)?.kind === 'lamp') this.press(); else this.goTo(lamps[lamp], { stop: 1 });
      return;
    }
    // siguiente paso hacia el destino (búsqueda en anchura)
    const prev = new Map([[goal, goal]]);
    const queue = [goal];
    while (queue.length) {
      const n = queue.shift();
      for (const [a, b] of links) for (const [x, y] of [[a, b], [b, a]]) if (x === n && !prev.has(y)) { prev.set(y, n); queue.push(y); }
    }
    this.to = prev.get(on);
    const next = spots[this.to];
    // rodear el cofre del islote
    if (on === 9 && flat(me.pos, this.c.chest) < 1.1 && me.onGround) { this.goTo({ x: me.pos.x + (me.pos.x - this.c.chest.x), z: me.pos.z + (me.pos.z - this.c.chest.z) }); if (this.mv) this.mv = { x: this.mv.x * 0.5 - this.mv.z, z: this.mv.z * 0.5 + this.mv.x }; return; }
    this.goTo(next);
    if (me.onGround && flat(me.pos, spots[on]) > spots[on].r - 0.35 && flat(me.pos, next) < next.r + 2.75) this.b |= BTN.jump;
  }
}
