// Conversaciones: muestra las frases de una en una con efecto "máquina de escribir".
// Al pulsar E (o Espacio/Enter/clic): si la frase aún se está escribiendo, se completa;
// si ya está completa, pasa a la siguiente; tras la última, la conversación termina.

const CHARS_PER_SECOND = 45;

export class Dialogue {
  constructor(sfx) {
    this.sfx = sfx;
    this.active = false;
  }

  start(speaker, lines) {
    this.active = true;
    this.speaker = speaker;
    this.lines = lines;
    this.index = 0;
    this.shown = 0; // caracteres visibles de la frase actual
    this.sfx.talkOpen();
  }

  get line() {
    return this.lines[this.index];
  }

  get text() {
    return this.line.slice(0, Math.floor(this.shown));
  }

  get lineDone() {
    return this.shown >= this.line.length;
  }

  update(dt) {
    if (!this.active || this.lineDone) return;
    const before = Math.floor(this.shown);
    this.shown = Math.min(this.line.length, this.shown + CHARS_PER_SECOND * dt);
    const now = Math.floor(this.shown);
    // un "bip" suave cada pocas letras (no en los espacios)
    if (now !== before && now % 3 === 0 && this.line[now - 1] !== ' ') this.sfx.talkBlip();
  }

  // Devuelve true si la conversación ha terminado
  advance() {
    if (!this.lineDone) {
      this.shown = this.line.length;
      return false;
    }
    this.index++;
    this.shown = 0;
    if (this.index >= this.lines.length) {
      this.active = false;
      return true;
    }
    this.sfx.talkNext();
    return false;
  }
}
