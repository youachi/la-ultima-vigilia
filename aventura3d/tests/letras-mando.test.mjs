// Las letras en pantalla del mando: escribir el nombre y el código sin teclado
import test from 'node:test';
import assert from 'node:assert/strict';
import { PadKeys, LAYOUTS } from '../src/pad-keyboard.js';
import { CODE_CHARS, CODE_LENGTH, cleanName, parseCode } from '../src/net/protocol.js';

// Lleva la letra elegida hasta "char" y la escribe, como se haría con la cruceta
function put(keys, char) {
  const { rows } = keys.layout;
  const find = char.toLowerCase();
  const row = rows.findIndex((r) => r.toLowerCase().includes(find));
  assert.ok(row >= 0, `no está ${char}`);
  while (keys.row !== row) keys.move(0, 1);
  for (let i = 0; i < 20 && keys.key().toLowerCase() !== find; i++) keys.move(1, 0);
  return keys.type();
}

test('el nombre sale con mayúscula al empezar cada palabra', () => {
  const k = new PadKeys(LAYOUTS.name);
  for (const c of 'begoña') put(k, c);
  assert.equal(k.space(), true);
  assert.equal(k.space(), false, 'dos espacios seguidos no');
  for (const c of 'ruíz') put(k, c);
  assert.equal(k.value, 'Begoña Ruíz');
  k.erase();
  k.flip();
  put(k, 'z');
  put(k, 'a');
  assert.equal(k.value, 'Begoña RuíZa', 'cambiar a mayúsculas vale para una letra');
});

test('el nombre no pasa de 16 letras', () => {
  const k = new PadKeys(LAYOUTS.name);
  for (let i = 0; i < 16; i++) assert.equal(k.type('a'), true);
  assert.equal(k.type('a'), false);
  assert.equal(k.value.length, 16);
});

test('todas las letras que se ofrecen valen en un nombre', () => {
  for (const c of LAYOUTS.name.rows.join('')) assert.equal(cleanName(`a${c}a`), `a${c}a`);
});

test('se puede escribir cualquier código, y sobre uno entero se empieza otro', () => {
  assert.equal(LAYOUTS.code.rows.join(''), CODE_CHARS);
  const k = new PadKeys(LAYOUTS.code);
  const code = CODE_CHARS.slice(-CODE_LENGTH);
  for (const c of code) put(k, c);
  assert.equal(k.full, true);
  assert.equal(parseCode(k.value), code);
  assert.equal(k.space(), false);
  put(k, CODE_CHARS[0]);
  assert.equal(k.value, CODE_CHARS[0]);
});

test('la letra elegida da la vuelta y nunca se sale, tampoco en una fila corta', () => {
  for (const layout of Object.values(LAYOUTS)) {
    const k = new PadKeys(layout);
    for (const [x, y] of [[-1, 0], [0, -1], [0, 1], [1, 0], [0, 1], [-1, 0], [0, -1]]) for (let i = 0; i < 12; i++) { k.move(x, y); assert.ok(k.key()); }
  }
});
