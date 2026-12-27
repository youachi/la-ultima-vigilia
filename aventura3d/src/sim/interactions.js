// ¿Qué puede hacer un jugador al pulsar E donde está? Lo pregunta el juego para mostrar el aviso
// ("E: Abrir el cofre") y la simulación para hacerlo de verdad, así siempre coinciden.
//
// "s" es la partida: { players, npcs, flags, hours, coins, candles, memory... }. Devuelve { kind, id, label, ... } o null.

import { WORLD } from './world-data.js';
import { DUNGEON as D, inDungeon, cryptAt } from './dungeon-data.js';
import { challengeInteraction } from './challenges.js';
import { placeInteraction } from './places.js';
import { campInteraction } from './campfires.js';
import { SHOP } from './shop-data.js';
import { WALL_CHART } from './village-data.js';
import { CHART } from './quests-data.js';
import { NOTES } from './notes-data.js';
import { ponienteInteraction } from './poniente.js';
import { serenoInteraction } from './sereno.js';
import { shipInteraction } from './ship.js';
import { vigilInteraction } from './vigil.js';
import { petInteraction } from './wildlife.js';
import { flockInteraction } from './flock.js';
import { memoryInteraction, recalling } from './memory.js';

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
    if (s.flags.has(CHART) && near(p, WALL_CHART.look, WALL_CHART.reach)) return { kind: 'chart', label: 'Mirar la carta de Halmar' };
    for (const c of D.crypts) {
      if (!near(p, c.entrance, c.needs ? 2.7 : 1.9)) continue;
      if (c.needs && !s.flags.has(c.needs)) return { kind: 'flooded', label: 'Mirar el pozo' };
      return { kind: 'enter', id: c.id, label: c.down };
    }
    for (const L of WORLD.lighthouses) {
      if (s.flags.has(L.ember) && !s.flags.has(L.flag) && near(p, L, L.r + 2.2)) return { kind: 'light', id: L.flag, label: 'Encender el faro' };
    }
    return vigilInteraction(p, s) ?? serenoInteraction(p, s) ?? shipInteraction(p, s) ?? flockInteraction(p, s) ?? challengeInteraction(p, s) ?? placeInteraction(p, s) ?? campInteraction(p, s) ?? petInteraction(p, s);
  }

  const crypt = cryptAt(p.pos.z);
  if (near(p, crypt.exit, 1.9)) return { kind: 'exit', label: crypt.up };
  for (const c of D.chests) {
    if (s.flags.has(`cofre:${c.id}`) || (c.need && !s.flags.has(c.need))) continue;
    if (near(p, c, 1.7)) return { kind: 'chest', id: c.id, label: 'Abrir el cofre' };
  }
  for (const d of D.doors) {
    if (!d.key || s.flags.has(d.flag) || !near(p, d, 2.4)) continue;
    return { kind: 'door', id: d.id, label: s.flags.has(d.key) ? `Abrir ${d.label}` : 'Está cerrada con llave', locked: !s.flags.has(d.key) };
  }
  if (!s.flags.has(D.platesFlag) && near(p, D.lever, 1.8)) return { kind: 'lever', label: 'Tirar de la palanca (los bloques vuelven a su sitio)' };
  if (s.flags.has(crypt.ember) && !recalling(s, crypt) && near(p, crypt.boss, 2.5)) return { kind: 'exit', label: 'Salir de aquí' };
  for (const n of NOTES) if ((!n.need || s.flags.has(n.need)) && near(p, n, 1.7)) return { kind: 'note', id: n.id, label: 'Leer' };
  return memoryInteraction(p, s) ?? ponienteInteraction(p, s);
}
