// ¿Qué puede hacer un jugador al pulsar E donde está? Lo pregunta el juego para mostrar el aviso
// ("E: Abrir el cofre") y la simulación para hacerlo de verdad, así siempre coinciden.
//
// "s" es la partida: { players, npcs, flags, ... }. Devuelve { kind, id, label, ... } o null.

import { WORLD } from './world-data.js';
import { DUNGEON as D, inDungeon } from './dungeon-data.js';
import { challengeInteraction } from './challenges.js';
import { placeInteraction } from './places.js';
import { SHOP } from './shop-data.js';
import { NOTES } from './notes-data.js';

export const TALK_DISTANCE = 2.4;
export const REVIVE_DISTANCE = 2;

const near = (p, o, r) => Math.hypot(p.pos.x - o.x, p.pos.z - o.z) < r;

export function interactionFor(p, s) {
  if (!p.active) return null;

  // Primero, ayudar a un compañero caído (hay que MANTENER la tecla)
  for (const q of s.players.values()) {
    if (q !== p && q.id !== p.id && q.down > 0 && near(p, q.pos, REVIVE_DISTANCE) && Math.abs(q.pos.y - p.pos.y) < 2) {
      return { kind: 'revive', id: q.id, label: `Mantén pulsado para reanimar a ${q.name}` };
    }
  }

  if (!inDungeon(p.pos.x)) {
    let best = null;
    let bestD = TALK_DISTANCE;
    for (const n of s.npcs) {
      const d = Math.hypot(n.pos.x - p.pos.x, n.pos.z - p.pos.z);
      if (d < bestD && Math.abs(n.pos.y - p.pos.y) < 1.5) { best = n; bestD = d; }
    }
    if (best) return { kind: 'talk', id: best.id, label: `Hablar con ${best.name}` };
    if (near(p, SHOP, SHOP.radius)) return { kind: 'shop', label: 'Ver lo que vende Bram' };
    if (near(p, D.entrance, 1.9)) return { kind: 'enter', label: 'Bajar a la cripta' };
    if (s.flags.has('luz') && !s.flags.has('faro') && near(p, WORLD.lighthouse, WORLD.lighthouse.r + 2.2)) {
      return { kind: 'light', label: 'Encender el faro' };
    }
    return challengeInteraction(p, s) ?? placeInteraction(p, s);
  }

  if (near(p, D.exit, 1.9)) return { kind: 'exit', label: 'Subir a las ruinas' };
  for (const c of D.chests) {
    if (s.flags.has(`cofre:${c.id}`) || (c.need && !s.flags.has(c.need))) continue;
    if (near(p, c, 1.7)) return { kind: 'chest', id: c.id, label: 'Abrir el cofre' };
  }
  for (const d of D.doors) {
    if (!d.key || s.flags.has(d.flag) || !near(p, d, 2.4)) continue;
    return { kind: 'door', id: d.id, label: s.flags.has(d.key) ? `Abrir ${d.label}` : 'Está cerrada con llave', locked: !s.flags.has(d.key) };
  }
  if (!s.flags.has(D.platesFlag) && near(p, D.lever, 1.8)) return { kind: 'lever', label: 'Tirar de la palanca (los bloques vuelven a su sitio)' };
  if (s.flags.has(D.boss.flag) && s.flags.has('luz') && near(p, D.boss, 2.5)) return { kind: 'exit', label: 'Salir de la cripta' };
  for (const n of NOTES) if ((!n.need || s.flags.has(n.need)) && near(p, n, 1.7)) return { kind: 'note', id: n.id, label: 'Leer' };
  return null;
}
