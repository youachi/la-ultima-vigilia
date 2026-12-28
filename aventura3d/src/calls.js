// Los avisos del grupo (reglas en sim/call.js): a qué se está apuntando al avisar, y las señales que han dado los demás.
// Cada persona tiene una como mucho: la nueva quita la anterior.

import { CALL_RANGE } from './sim/call.js';
import { sizeOf } from './sim/elites-data.js';
import { LESSONS } from './lessons.js';
import { LOOKS } from './looks.js';

const SECONDS = { foe: 8, here: 8, chest: 8, help: 10, coming: 4, hey: 3 };
const ON_MAKER = new Set(['help', 'coming', 'hey']); // salen sobre quien avisa, no en otro sitio
const FAR = 400;      // más lejos es que se ha cambiado de sitio (se ha bajado a una cripta)
const AIM = 0.09;     // cuánto se puede desviar la mira de un enemigo o un compañero (radianes)
const AIM_CALL = 0.13; // y de la señal de otro, para contestarle

const lower = (s) => s[0].toLowerCase() + s.slice(1);

export class Calls {
  constructor(game) {
    this.game = game;
    this.live = new Map(); // id de quien avisa -> su aviso
  }

  // Ha llegado un aviso. Devuelve lo que dice
  add(e) {
    const { session, time } = this.game;
    const to = session.players.get(e.id)?.name;
    const text = {
      foe: `¡Cuidado, ${lower(LESSONS[e.foe]?.by ?? 'algo')}!`, here: '¡Aquí!', chest: '¡Un cofre!', help: '¡Ayuda!',
      coming: `¡Voy${to ? `, ${to}` : ''}!`, hey: `¡Eh${to ? `, ${to}` : ''}!`,
    }[e.what];
    this.live.set(e.p, { ...e, text, until: time + SECONDS[e.what], seen: false });
    return text;
  }

  // Dónde está ahora, o null si ya no hay nada que enseñar
  where(c) {
    const { session, player } = this.game;
    const maker = session.players.get(c.p);
    if (!maker || maker.dead || (c.what === 'help' && !(maker.down > 0))) return null;
    let at = c;
    let up = 1.2;
    if (ON_MAKER.has(c.what)) { at = maker.pos; up = maker.down > 0 ? 1.5 : 2.7; }
    else if (c.what === 'foe') {
      const e = session.enemies.find((q) => q.id === c.id);
      if (e) { c.seen = true; Object.assign(c, e.pos); }
      else if (c.seen) return null; // ha caído, o se ha perdido de vista
      up = 0.9 + 1.3 * sizeOf(c.foe);
    }
    return Math.hypot(at.x - player.pos.x, at.z - player.pos.z) < FAR ? { x: at.x, y: at.y + up, z: at.z } : null;
  }

  // Las señales que hay que dibujar
  list() {
    const { session, time, player } = this.game;
    const out = [];
    for (const [id, c] of this.live) {
      const at = time < c.until ? this.where(c) : null;
      if (!at) { this.live.delete(id); continue; }
      if (id === player.id && c.what === 'help') continue; // ya se lo dice el panel de quien ha caído
      const who = session.players.get(id);
      out.push({ ...at, id, what: c.what, color: LOOKS[who.look ?? 0].color, text: id === player.id ? c.text : `${who.name}: ${c.text}` });
    }
    return out;
  }

  // A qué se apunta: la señal de otro (es contestarle), el enemigo fijado, lo que haya cerca de la mira o el suelo
  aim() {
    const { game } = this;
    const { session, camera, player } = game;
    const { yaw, pitch } = game.input;
    const look = { x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
    const eye = camera.position;
    const off = (at) => {
      const d = { x: at.x - eye.x, y: at.y - eye.y, z: at.z - eye.z };
      const len = Math.hypot(d.x, d.y, d.z) || 1;
      return { len, d: { x: d.x / len, y: d.y / len, z: d.z / len }, angle: Math.acos(Math.max(-1, Math.min(1, (d.x * look.x + d.y * look.y + d.z * look.z) / len))) };
    };
    const closest = (list, limit) => list.reduce((a, b) => (b.angle < limit(b) && (!a || b.angle < a.angle) ? b : a), null);

    const theirs = this.list().filter((c) => c.id !== player.id && !['coming', 'hey'].includes(c.what));
    const asked = closest(theirs.map((c) => ({ aim: { to: c.id }, ...off(c) })), () => AIM_CALL);
    if (asked) return asked.aim;
    if (typeof game.lockId === 'number') return { foe: game.lockId };

    const things = [
      ...session.enemies.map((e) => ({ aim: { foe: e.id }, size: 0.6 * sizeOf(e.type), at: { x: e.pos.x, y: e.pos.y + 0.5 * sizeOf(e.type), z: e.pos.z } })),
      ...[...session.players.values()].filter((p) => p.id !== player.id && !p.away).map((p) => ({ aim: { mate: p.id }, size: 0.6, at: { x: p.pos.x, y: p.pos.y + (p.down > 0 ? 0.3 : 1), z: p.pos.z } })),
    ].filter(({ at }) => Math.hypot(at.x - player.pos.x, at.z - player.pos.z) < CALL_RANGE - 5).map((t) => ({ ...t, ...off(t.at) }));
    // lo que tapa un muro no se ve: no cuenta
    const seen = things.filter((t) => t.angle < AIM + t.size / t.len && session.phys.raycast(eye, t.d, t.len, 0) > t.len - 1);
    const thing = closest(seen, () => Infinity);
    if (thing) return thing.aim;
    const q = game.crosshairPoint(CALL_RANGE - 5);
    return { at: [q.x, q.y, q.z].map((v) => Math.round(v * 10) / 10) };
  }
}
