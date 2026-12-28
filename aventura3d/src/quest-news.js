// Avisa cuando el grupo recibe un encargo y cuando ya se puede cobrar: sin esto, solo lo sabe quien abre el mapa.
// Lo que ya se tenía al entrar en la partida no se cuenta.

import { ALL_QUESTS, sideState } from './sim/quests-data.js';
import { NPCS } from './sim/npcs-data.js';

export class QuestNews {
  constructor() { this.reset(); }
  reset() { this.known = null; }

  // Los avisos que tocan ahora (casi siempre, ninguno). key: la tecla o el botón del mapa
  read(session, key) {
    const now = ALL_QUESTS.map((q) => sideState(q, session));
    const before = this.known;
    this.known = now;
    if (!before) return [];
    const turned = (state) => ALL_QUESTS.filter((q, i) => now[i] === state && before[i] !== state);
    const fresh = turned('activo').map((q) => `«${q.name}»`);
    return [
      ...(fresh.length ? [fresh.length > 2 ? `${fresh.length} encargos nuevos. Están en el mapa (${key}).` : `${fresh.length > 1 ? 'Encargos nuevos' : 'Encargo nuevo'}: ${fresh.join(' y ')}. Está${fresh.length > 1 ? 'n' : ''} en el mapa (${key}).`] : []),
      ...turned('listo').map((q) => `«${q.name}», cumplido. Vuelve a hablar con ${NPCS.find((n) => n.id === q.giver).name}.`),
    ];
  }
}
