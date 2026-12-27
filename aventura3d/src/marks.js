// Las marcas que pone cada jugador en el mapa: un sitio suelto (pinchando en él) o un encargo que quiere
// seguir. Solo orientan: la partida no las usa. En línea las ve todo el grupo, así que sirven para quedar.
// Dónde están: session.marks (id de jugador -> { x, z }). La propia se recuerda en el navegador (save.js)
// para encontrarla al volver otro día.

import { SIDE_QUESTS, sideState, sideSpots, sideProgress } from './sim/quests-data.js';
import { loadMark, writeMark } from './save.js';

const ARRIVED = 6;   // a esta distancia (m) de un sitio marcado, la marca se quita sola
const MOVED = 12;    // lo que tiene que andar un vecino para volver a avisar al grupo de dónde está

const EDGE = 700;    // más allá no hay isla (m): el mismo límite que pone el servidor

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Marks {
  constructor(game) {
    this.game = game;
    this.quest = null;  // el encargo que se sigue
    this.target = null; // y adónde lleva ahora: { x, z } o { npc }
    this.key = null;    // de qué partida es, para recordarla (null: la isla que se ve detrás del título)
  }

  // Al entrar en una partida: lo que se tenía señalado la última vez, si aún vale
  restore(key) {
    this.key = key;
    const old = loadMark(key);
    if (SIDE_QUESTS.some((q) => q.id === old?.quest)) this.follow(old.quest);
    else if ([old?.x, old?.z].every((v) => Number.isFinite(v) && Math.abs(v) <= EDGE)) this.put(old);
  }

  remember() {
    if (this.key) writeMark(this.key, this.quest ? { quest: this.quest.id } : this.mine);
  }

  get mine() { return this.game.session.marks.get(this.game.player.id) ?? null; }

  // Dónde está la marca propia, con el vecino en su sitio de ahora mismo
  get spot() { return this.quest ? this.whereIs(this.target) : this.mine; }

  whereIs(t) {
    if (!t) return null;
    return t.npc ? this.game.npcs.find((n) => n.id === t.npc).pos : t;
  }

  // Marcar un sitio, o quitar la marca (null)
  put(at) {
    this.quest = this.target = null;
    this.game.session.setMark(at && { x: Math.round(at.x), z: Math.round(at.z) });
    this.remember();
  }

  // Seguir un encargo, o dejar de seguirlo si ya era ese
  follow(id) {
    if (this.quest?.id === id) { this.put(null); return; }
    this.put(null);
    this.quest = SIDE_QUESTS.find((q) => q.id === id) ?? null;
    this.update();
    this.remember();
  }

  // Unas cuantas veces por segundo
  update() {
    const { session, player } = this.game;
    if (!player) return;
    if (!this.quest) {
      if (this.mine && this.game.state === 'play' && dist(this.mine, player.pos) < ARRIVED) this.put(null);
      return;
    }
    if (!['activo', 'listo'].includes(sideState(this.quest, session))) { this.put(null); return; }
    // de lo que falta, lo más cercano; y no se cambia hasta que esté hecho, para que la marca no baile
    const spots = sideSpots(this.quest, session);
    const same = (a, b) => !!b && a.npc === b.npc && a.x === b.x && a.z === b.z;
    this.target = spots.find((s) => same(s, this.target))
      ?? spots.reduce((a, b) => (dist(this.whereIs(b), player.pos) < dist(this.whereIs(a), player.pos) ? b : a));
    const at = this.whereIs(this.target);
    if (!this.mine || dist(this.mine, at) > MOVED) session.setMark({ x: Math.round(at.x), z: Math.round(at.z) });
  }

  // Lo que se lee bajo el objetivo
  get text() {
    if (!this.quest) return '';
    const { session } = this.game;
    const what = sideState(this.quest, session) === 'listo' ? 'cumplido, ve a contarlo' : sideProgress(this.quest, session);
    return `${this.quest.name}${what && ` · ${what}`}`;
  }
}
