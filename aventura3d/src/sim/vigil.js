// Las velas de los diecinueve. Bram vende un candelero para la plaza (shop-data.js) y, de noche, cada vela cuesta una
// moneda. Con las diecinueve ardiendo, los vecinos salen de casa y las velan un rato con quien las ha encendido
// (sus frases, en gossip-data.js: VIGILS). Al final hay una más, en el suelo, que no ha encendido nadie.
//
//   lit    cuántas arden: de 0 a 19, y 20 cuando la vela ya ha terminado. Se apagan al amanecer. Va en la partida guardada
//   row    la charla en marcha, o null si no hay nadie velando
//
// Velar cura a quien esté allí, y la primera vez da un corazón ("corazon:vigilia").
// En línea lo lleva el servidor; el navegador solo recibe "lit".

import { VIGILS, EARSHOT, lineSeconds } from './gossip-data.js';
import { terrainHeight } from './terrain.js';

export const STAND = { x: -7.5, z: 29.7, w: 0.5, d: 1.7, h: 1.5, flag: 'aldea:candelero' }; // mira al este, hacia el pozo
export const CANDLES = 19;
export const EXTRA = CANDLES + 1;
export const CANDLE_PRICE = 1;
export const HEART = 'corazon:vigilia';
const DUSK = 18;
const DAWN = 7;
const REACH = 2.1;
const PAUSE = 2.5; // silencio desde que están todos hasta la primera frase

export const isDark = (hours) => hours >= DUSK || hours < DAWN;

// Dónde se pone cada vecino: en arco delante del candelero, dejando el centro a quien juega. [metros, grados, por dónde va]
const PLACES = { odon: [3, -82], mirta: [2.9, -46], brisa: [2.5, 30], ilen: [3.1, 54], nilo: [3, 86, [[-3, 33.5]]],
  vega: [4.4, -30], marcial: [4.5, 20], baltasar: [4.4, 72],
  matilde: [5.6, -18], teodoro: [5.8, 7], leandro: [5.6, 38], adela: [5.8, 57] }; // y detrás, los que llegaron después
export const WATCH = Object.fromEntries(Object.entries(PLACES).map(([id, [r, deg, via = []]]) => {
  const a = (deg * Math.PI) / 180;
  const [dx, dz] = [Math.cos(a) * r, Math.sin(a) * r];
  return [id, { at: [STAND.x + dx, STAND.z + dz], via, face: Math.atan2(dx, dz) }];
}));

const y = terrainHeight(STAND.x, STAND.z);
const SOLID = [{ kind: 'box', minX: STAND.x - STAND.w / 2, maxX: STAND.x + STAND.w / 2, minZ: STAND.z - STAND.d / 2, maxZ: STAND.z + STAND.d / 2, y0: y - 0.5, y1: y + STAND.h }];
// Con qué se choca una vez comprado
export function placeStand(phys, has) { phys.stand = has(STAND.flag) ? SOLID : null; }

export function vigilInteraction(p, s) {
  if (!s.flags.has(STAND.flag) || s.candles >= CANDLES || Math.hypot(p.pos.x - STAND.x, p.pos.z - STAND.z) > REACH || Math.abs(p.pos.y - y) > 1.5) return null;
  if (!isDark(s.hours)) return { kind: 'candle', no: true, label: 'Las velas se encienden al caer la noche' };
  if (s.coins < CANDLE_PRICE) return { kind: 'candle', no: true, label: 'Cada vela cuesta una moneda' };
  return { kind: 'candle', label: `Encender una vela: 1 moneda · ${s.candles} de ${CANDLES}` };
}

// Lo hace. Devuelve true si era cosa del candelero
export function doVigil(sim, p, it) {
  if (it.kind !== 'candle') return false;
  if (it.no) return true;
  sim.coins -= CANDLE_PRICE;
  sim.vigil.lit++;
  sim.progress++;
  sim.emit({ t: 'candle', p: p.id, n: sim.vigil.lit, x: STAND.x, y: y + 1.2, z: STAND.z });
  return true;
}

export class VigilState {
  constructor(lit = 0) {
    this.lit = lit;
    this.row = null;
    this.told = null; // la última que se oyó: que no toque dos veces seguidas
  }

  step(dt, sim) {
    if (this.lit > 0 && !isDark(sim.hours)) this.snuff(sim);
    if (this.lit !== CANDLES) return;
    if (!this.row) this.call(sim);
    this.talk(dt, sim);
  }

  // Salen todos de casa
  call(sim) {
    const again = VIGILS.slice(1).filter((v) => v !== this.told);
    this.row = sim.has(HEART) ? again[Math.floor(Math.random() * again.length)] : VIGILS[0];
    this.line = -1;
    this.t = PAUSE;
    for (const n of sim.npcs) n.vigil = WATCH[n.id] ?? null;
  }

  talk(dt, sim) {
    const npcs = sim.npcs.filter((n) => WATCH[n.id]);
    if (sim.raid.on) return; // cada uno a su casa: seguirán cuando se vaya lo que ha bajado
    const here = npcs.every((n) => n.spot === n.vigil && !n.route.length);
    for (const n of npcs) n.chatting = here; // miran a las velas, no a quien se acerca
    if (!here || !sim.playerNear(STAND.x, STAND.z, EARSHOT) || npcs.some((n) => n.talking)) return; // esperan
    this.t -= dt;
    if (this.t > 0) return;
    for (const n of npcs) n.speaking = false;
    const next = ++this.line;
    const { lines, id } = this.row;
    if (next >= lines.length) { this.finish(sim); return; }
    const [who, text] = lines[next];
    const n = npcs.find((q) => q.id === who);
    n.speaking = true;
    this.t = lineSeconds(text) + 0.6;
    sim.emit({ t: 'gossip', chat: id, line: next, x: n.pos.x, y: n.pos.y, z: n.pos.z });
  }

  finish(sim) {
    this.told = this.row;
    this.lit = EXTRA;
    const first = sim.setFlag(HEART);
    for (const p of sim.players.values()) if (p.active && Math.hypot(p.pos.x - STAND.x, p.pos.z - STAND.z) < EARSHOT) p.hp = p.maxHp;
    sim.progress++;
    this.home(sim);
    sim.emit({ t: 'vigil', first, x: STAND.x, y, z: STAND.z });
  }

  home(sim) {
    this.row = null;
    for (const n of sim.npcs) { n.vigil = null; n.chatting = n.speaking = false; }
  }

  snuff(sim) {
    this.lit = 0;
    sim.progress++;
    if (this.row) this.home(sim);
  }
}
