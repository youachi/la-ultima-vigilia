// El sereno: algunas noches, un farol con campanilla recorre un camino cerca de la aldea. No hay que
// verlo de cerca para saber que está: la luz y la campanilla llegan lejos.
//
//   ronda    va y viene por el principio de su camino, haya alguien o no
//   guia     alguien se ha acercado: echa a andar delante, a su paso
//   espera   quien lo sigue se ha quedado atrás
//   posado   ha llegado: deja la vara clavada, con el farol, sobre algo que se perdió allí
//   fuera    es de día, ya no le queda nada que buscar o lo han alcanzado (vuelve a la noche siguiente)
//
// Si alguien lo alcanza, se apaga. Los enemigos no atacan a quien va a su luz sin sacar la espada.
// Lo encontrado son marcas ("sereno:" + id) y su farol se queda allí encendido para siempre.
// En línea lo lleva el servidor; el navegador recibe una copia para dibujarla.

import { terrainHeight } from './terrain.js';
import { WATER_LEVEL } from './config.js';

// Los caminos, en orden: cada noche, el primero que quede. path: [x, z]; en el primer tramo hace la
// ronda (que se vea bien desde la aldea) y en el último punto está lo perdido. id va en las partidas guardadas: no lo cambies.
export const ROUNDS = [
  {
    id: 'norte', path: [[-26, -54], [0, -54], [14, -52], [26, -51], [36, -56]], coins: 8,
    text: 'Una bota de niña, atada con un cordel. El barro lleva sesenta años seco. Al lado había 8 monedas.',
  },
  {
    id: 'lago', path: [[-20, 25.5], [-38, 2], [-52, 10], [-66, 20], [-80, 22]], coins: 8,
    text: 'Una caña partida y una cesta. Alguien esperó aquí a que levantara la niebla. En la cesta había 8 monedas.',
  },
  {
    id: 'faro', path: [[20, 34], [30, 48], [40, 62], [30, 80], [24, 100]], coins: 10,
    text: 'Un sobre mojado: «Para Halvard, en el faro. Que baje a cenar». Nadie llegó a entregarlo. Debajo había 10 monedas.',
  },
  {
    id: 'sur', path: [[0, 54], [0, 70], [20, 110], [40, 150], [56, 166], [70, 170]], heart: 'corazon:sereno',
    text: 'Un chuzo, una capa doblada y una campanilla. Salió a buscar a los que faltaban, y también faltaba él. Tu vida máxima aumenta.',
  },
].map((r) => {
  const at = [0]; // metros desde el principio hasta cada punto
  for (let i = 1; i < r.path.length; i++) at.push(at[i - 1] + Math.hypot(r.path[i][0] - r.path[i - 1][0], r.path[i][1] - r.path[i - 1][1]));
  const [x, z] = r.path.at(-1);
  return { ...r, at, end: { x, z }, length: at.at(-1), flag: `sereno:${r.id}` };
});

const FROM = 21;        // sale a esta hora...
const TO = 5;           // ...y se va a esta
const NOTICE = 14;      // se fija en quien se acerca a esta distancia
const FOLLOW = 17;      // si quien lo sigue se queda más atrás, espera
const SHY = 6;          // más cerca que esto, aprieta el paso...
const TOUCH = 1.9;      // ...y aquí lo han alcanzado
const LOST = 45;        // si no hay nadie a esta distancia...
const ASIDE = 2.8;      // metros que deja al rodear a quien se le pone delante
const PATIENCE = 20;    // ...durante estos segundos, vuelve a su ronda
const SHELTER = 12;     // a esta distancia de su luz los enemigos no atacan
const STROLL = 1.8;     // m/s en la ronda
const LEAD = 3.6;       // m/s guiando (Maren anda a 4,5 y corre a 7,5)
const FLEE = 7;
export const SERENO_VIEW = 260; // metros a los que se ve la luz
const MODES = ['ronda', 'guia', 'espera', 'posado'];

export const isLate = (hours) => hours >= FROM || hours < TO;
const nextRound = (flags) => ROUNDS.find((r) => !flags.has(r.flag));
const height = (x, z) => Math.max(WATER_LEVEL, terrainHeight(x, z));

export class SerenoState {
  constructor() {
    this.pos = { x: 0, y: 0, z: 0 };
    this.reset();
  }

  // Empieza otra noche (o el tiempo ha saltado)
  reset() {
    this.mode = 'fuera';
    this.round = null;
    this.gone = false;  // ya no sale más esta noche
    this.s = 0;         // metros recorridos de su camino
    this.dir = 1;
    this.side = 0;      // metros que se aparta del camino para rodear a quien tiene delante
    this.facing = 0;
    this.fear = 0;      // 0..1: cuánto tiembla la luz porque alguien está a punto de alcanzarlo
    this.alone = 0;
  }

  get out() { return this.mode !== 'fuera'; }
  // ¿Deja en paz a este jugador lo que haya por aquí?
  shelters(p) {
    return this.out && this.mode !== 'ronda' && p.attackT < 0 && Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) < SHELTER;
  }

  step(dt, sim) {
    if (!isLate(sim.hours)) { if (this.out || this.gone) this.reset(); return; }
    if (this.gone) return;
    if (!this.out) {
      this.round = nextRound(sim.flags);
      if (!this.round) return;
      this.mode = 'ronda';
      this.place();
    }
    if (this.mode === 'posado') return;

    let near = null;
    let d = Infinity;
    for (const p of sim.players.values()) {
      if (!p.active) continue;
      const q = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
      if (q < d) { d = q; near = p; }
    }
    if (this.mode === 'ronda') {
      if (d < NOTICE) {
        this.mode = 'guia';
        this.alone = 0;
        this.tell(sim, 've');
      } else {
        if (this.s >= this.round.at[1]) this.dir = -1;
        else if (this.s <= 0) this.dir = 1;
        this.walk(this.dir * STROLL * dt);
        return;
      }
    }
    if (d < TOUCH && near.speed > 1) { this.leave(); this.tell(sim, 'apaga'); return; }
    this.fear = Math.max(0, Math.min(1, (4.4 - d) / 2.2));
    this.alone = d > LOST ? this.alone + dt : 0;
    if (this.alone > PATIENCE) { this.mode = 'ronda'; this.dir = -1; this.side = this.fear = 0; return; }
    this.mode = d > FOLLOW ? 'espera' : 'guia';
    if (this.mode === 'espera') return;
    this.stepAside(dt, d < SHY + 1 ? near.pos : null);
    this.walk((LEAD + (FLEE - LEAD) * Math.max(0, Math.min(1, (SHY - d) / 3.5))) * dt);
    if (this.s < this.round.length) return;
    this.mode = 'posado';
    this.fear = 0;
    this.tell(sim, 'posa');
  }

  // Si tiene a alguien delante, lo rodea por el lado contrario al que ocupa
  stepAside(dt, who) {
    const { x, z, tx, tz } = this.along();
    const front = who ? (who.x - x) * tx + (who.z - z) * tz : -1;
    let want = 0;
    if (front > -1) {
      const off = (who.z - z) * tx - (who.x - x) * tz;
      want = off + (off > 0 ? -ASIDE : ASIDE);
    }
    const step = LEAD * dt;
    this.side += Math.max(-step, Math.min(step, want - this.side));
  }

  walk(metres) {
    const { x, z } = this.pos;
    this.s = Math.max(0, Math.min(this.round.length, this.s + metres));
    this.place();
    if (Math.hypot(this.pos.x - x, this.pos.z - z) > 1e-4) this.facing = Math.atan2(-(this.pos.x - x), -(this.pos.z - z));
  }

  // El punto del camino por el que va y hacia dónde sigue
  along() {
    const { path, at } = this.round;
    let i = 1;
    while (i < at.length - 1 && at[i] < this.s) i++;
    const t = (this.s - at[i - 1]) / (at[i] - at[i - 1]);
    const dx = path[i][0] - path[i - 1][0];
    const dz = path[i][1] - path[i - 1][1];
    const len = at[i] - at[i - 1];
    return { x: path[i - 1][0] + dx * t, z: path[i - 1][1] + dz * t, tx: dx / len, tz: dz / len };
  }

  place() {
    const { tx, tz, ...o } = this.along();
    const side = this.side * Math.min(1, (this.round.length - this.s) / 4); // el final, en su sitio exacto
    const x = o.x - tz * side;
    const z = o.z + tx * side;
    Object.assign(this.pos, { x, y: height(x, z), z });
  }

  leave() {
    this.mode = 'fuera';
    this.gone = true;
    this.fear = 0;
  }

  tell(sim, what) { sim.emit({ t: 'sereno', what, ...this.pos }); }

  // ---------------- Por la red ----------------

  encode() {
    const r = (v) => Math.round(v * 100) / 100;
    return [MODES.indexOf(this.mode), r(this.pos.x), r(this.pos.y), r(this.pos.z), r(this.facing), r(this.fear)];
  }
  // sin datos: no anda por aquí
  decode(a) {
    this.mode = a ? MODES[a[0]] : 'fuera';
    if (a) [, this.pos.x, this.pos.y, this.pos.z, this.facing, this.fear] = a;
  }
}

// ---------------- Pulsar E ----------------

export function serenoInteraction(p, s) {
  if (s.sereno?.mode !== 'posado') return null;
  const { x, y, z } = s.sereno.pos;
  return Math.hypot(p.pos.x - x, p.pos.z - z) < 2.2 && Math.abs(p.pos.y - y) < 1.5 ? { kind: 'lantern', label: 'Mirar qué alumbra el farol' } : null;
}

// Lo hace. Devuelve true si era cosa del sereno
export function doSereno(sim, p, it) {
  if (it.kind !== 'lantern') return false;
  const { round, pos } = sim.sereno;
  sim.sereno.leave();
  sim.setFlag(round.flag);
  if (round.coins) sim.addCoins(round.coins);
  if (round.heart) sim.setFlag(round.heart);
  sim.emit({ t: 'lantern', p: p.id, id: round.id, ...pos });
  return true;
}
