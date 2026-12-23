// Las pistas. Cada objetivo dice primero algo que hay que interpretar ("text"). Si pasa un rato de
// juego sin avanzar, aparece también la explicación clara ("help") y la marca señala el sitio exacto.
// Las frases están en sim/quests-data.js y sim/challenges-data.js.

export const HELP_AFTER = 240;           // segundos de juego sin avanzar en la historia
export const CHALLENGE_HELP_AFTER = 100; // segundos dentro de la zona de un reto sin superarlo

export class Hints {
  constructor() { this.reset(); }

  reset() {
    this.step = null;
    this.stepT = 0;
    this.challenge = null;
    this.challengeT = 0;
  }

  // Solo cuenta el tiempo jugando: no con el mapa, la pausa ni una conversación
  update(dt, step, challengeId) {
    if (step !== this.step) { this.step = step; this.stepT = 0; }
    this.stepT += dt;
    if (challengeId) {
      if (challengeId !== this.challenge) { this.challenge = challengeId; this.challengeT = 0; }
      this.challengeT += dt;
    }
  }

  get helping() { return !!this.step?.help && this.stepT > HELP_AFTER; }
  get challengeHelping() { return this.challengeT > CHALLENGE_HELP_AFTER; }

  // Dónde poner la marca: por la zona, o en el punto exacto cuando ya hace falta ayuda
  get goal() { return this.step ? (this.helping && this.step.spot) || this.step.at : null; }
}
