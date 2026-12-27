// Letras en pantalla para escribir con el mando (el nombre y el código de la partida en línea).
// PadKeys es lo que pasa al pulsar cada botón, sin pantalla; createPadKeyboard() lo dibuja sobre el
// cuadro de texto elegido y le pasa el mando.

import { CODE_CHARS, CODE_LENGTH } from './net/protocol.js';
import { actionName } from './pad.js';

const CODE_COLUMNS = 8;
const REPEAT_AFTER = 0.4; // segundos con el botón de borrar apretado
const REPEAT_EVERY = 0.09;

// code: solo las letras que puede tener un código, y al completarlo se acaba solo
export const LAYOUTS = {
  name: { title: 'Tu nombre', rows: ['1234567890', 'qwertyuiop', 'asdfghjklñ', 'zxcvbnm-._', 'áéíóúüçàèò'], max: 16, text: true },
  code: { title: 'Código de la partida', rows: CODE_CHARS.match(new RegExp(`.{1,${CODE_COLUMNS}}`, 'g')), max: CODE_LENGTH },
};

export class PadKeys {
  constructor(layout, value = '') {
    this.layout = layout;
    this.value = value;
    this.row = layout.text ? 1 : 0;
    this.col = 0;
    this.flipped = false; // mayúsculas al revés de lo que toca, solo para la letra siguiente
  }

  // Mayúscula al empezar cada palabra; en los códigos, siempre
  get upper() { return !this.layout.text || (/(^|\s)$/.test(this.value) !== this.flipped); }
  get full() { return this.value.length >= this.layout.max; }
  key(row = this.row, col = this.col) {
    const k = this.layout.rows[row][col];
    return this.upper ? k.toUpperCase() : k;
  }

  move(x, y) {
    const { rows } = this.layout;
    this.row = (this.row + y + rows.length) % rows.length;
    const { length } = rows[this.row];
    this.col = (Math.min(this.col, length - 1) + x + length) % length;
  }

  // Devuelve false si no cabe
  type(char = this.key()) {
    if (this.full) {
      if (this.layout.text) return false;
      this.value = ''; // un código entero no se amplía: se escribe otro
    }
    this.value += char;
    this.flipped = false;
    return true;
  }
  space() { return !!this.layout.text && this.value !== '' && !this.value.endsWith(' ') && this.type(' '); }
  erase() { this.value = this.value.slice(0, -1); this.flipped = false; }
  flip() { if (this.layout.text) this.flipped = !this.flipped; }
}

export function createPadKeyboard({ input, sfx }) {
  const $ = (id) => document.getElementById(id);
  let field = null; // el cuadro en el que se escribe
  let keys = null;
  let onDone = null;
  let erasing = 0;

  const draw = () => {
    $('pad-keys-title').textContent = keys.layout.title;
    $('pad-keys-text').textContent = keys.layout.text ? keys.value : keys.value.padEnd(keys.layout.max, '·');
    $('pad-keys-text').classList.toggle('typing', !!keys.layout.text);
    const grid = $('pad-keys-grid');
    grid.style.gridTemplateColumns = `repeat(${keys.layout.rows[0].length}, 1fr)`;
    grid.replaceChildren(...keys.layout.rows.flatMap((r, row) => [...r].map((_, col) => {
      const k = document.createElement('span');
      k.textContent = keys.key(row, col);
      k.classList.toggle('chosen', row === keys.row && col === keys.col);
      return k;
    })));
    const help = [['jump', 'escribir'], ['attack', 'borrar'], ...(keys.layout.text ? [['interact', 'espacio'], ['item', 'mayúsculas']] : []), ['roll', 'listo']];
    $('pad-keys-help').replaceChildren(...help.flatMap(([action, what], i) => {
      const k = document.createElement('kbd');
      k.textContent = actionName(action);
      return [i ? ' · ' : '', k, ` ${what}`];
    }));
  };
  // el cuadro avisa como si se hubiera escrito en él: así se guarda y se corrige igual
  const write = () => {
    field.value = keys.value;
    field.dispatchEvent(new Event('input'));
  };
  const close = () => {
    field = keys = null;
    $('pad-keys').hidden = true;
  };
  const finish = () => { const done = onDone; const complete = keys.full; close(); done?.(complete); };

  return {
    get open() { return field !== null; },
    close,
    show(el, layout, done) {
      field = el;
      keys = new PadKeys(LAYOUTS[layout], el.value);
      onDone = done;
      erasing = 0;
      $('pad-keys').hidden = false;
      draw();
    },
    // Un paso con el mando. x, y: hacia dónde se mueve la letra elegida
    step({ x, y }, dt) {
      if (field.value !== keys.value) { keys.value = field.value; draw(); } // alguien usa también el teclado
      if (x || y) { keys.move(x, y); draw(); }
      erasing = input.isDown('attack') ? erasing + dt : 0;
      const again = erasing > REPEAT_AFTER;
      if (again) erasing -= REPEAT_EVERY;
      if (input.wasPressed('padAccept')) {
        if (keys.type()) { sfx.select(); write(); } else sfx.locked();
        if (!keys.layout.text && keys.full) { finish(); return; }
      } else if (input.wasPressed('attack') || again) {
        keys.erase();
        write();
      } else if (input.wasPressed('interact')) {
        if (keys.space()) write();
      } else if (input.wasPressed('item')) keys.flip();
      else if (input.wasPressed('padBack') || input.wasPressed('menu')) { finish(); return; }
      else return;
      draw();
    },
  };
}
