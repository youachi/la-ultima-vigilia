// Que nunca se pierda una partida: varias de grupo a la vez, dos pestañas, navegador que no deja
// guardar y la clave del servidor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { makeGame } from './helpers/harness.mjs';
import { loadGroupSaves, writeGroupSave } from '../src/save.js';
import { bindKey, keysFor, changeSettings } from '../src/settings.js';
import { localSecret } from '../server/secret.js';

let clock = 1000;
const group = (id, flags, coins = 0) => ({
  data: JSON.stringify({ version: 2, group: id, flags, coins, savedAt: clock++ }), sig: 'firma',
});
const list = () => loadGroupSaves().map((g) => `${g.info.group ?? '-'}:${g.info.flags.length}`);

test('una partida de grupo nueva no borra la avanzada', () => {
  localStorage.clear();
  const old = group('aaaaaaaa', ['arco', 'bombas', 'jefe-vencido'], 27);
  assert.equal(writeGroupSave(old), true);
  assert.equal(writeGroupSave(group('bbbbbbbb', ['visto:Aldea'])), null, 'sin nada conseguido no se guarda');
  assert.equal(writeGroupSave(group('bbbbbbbb', ['cripta'], 1)), true);
  assert.deepEqual(list(), ['bbbbbbbb:1', 'aaaaaaaa:3']);
  // la misma, más avanzada, sí sustituye a la anterior
  writeGroupSave(group('aaaaaaaa', ['arco', 'bombas', 'jefe-vencido', 'luz'], 5));
  assert.deepEqual(list(), ['aaaaaaaa:4', 'bbbbbbbb:1']);
});

test('una copia atrasada de la misma partida no sustituye a la avanzada', () => {
  localStorage.clear();
  writeGroupSave(group('aaaaaaaa', ['cripta', 'llave', 'arco']));
  writeGroupSave(group('aaaaaaaa', ['cripta', 'limpio:nido']));
  assert.deepEqual(list(), ['aaaaaaaa:2', 'aaaaaaaa:3']);
});

test('con muchas partidas se va la menos avanzada, y la del formato antiguo se conserva', () => {
  localStorage.clear();
  const { group: _, ...before } = JSON.parse(group('x', ['a', 'b', 'c', 'd', 'e']).data);
  localStorage.setItem('tavi-nimbra-grupo', JSON.stringify({ data: JSON.stringify(before), sig: 's' }));
  assert.deepEqual(list(), ['-:5']);
  for (let i = 0; i < 8; i++) writeGroupSave(group(`partida${i}0`, Array.from({ length: (i % 4) + 1 }, (_n, k) => `f${i}${k}`)));
  assert.equal(list().length, 6);
  assert.ok(list().includes('-:5'), list().join());
  assert.ok(list()[0].startsWith('partida70'), 'la que se está jugando está');
});

test('una pestaña olvidada no machaca lo conseguido en otra', () => {
  const g = makeGame();
  g.press('start');
  g.run(1);
  g.sim.setFlag('arco');
  g.run(1);
  const mine = localStorage.getItem('tavi-nimbra-partida');
  assert.ok(mine.includes('arco'));
  // otra pestaña empieza a jugar y guarda más cosas
  localStorage.setItem('tavi-nimbra-pestana', '"otra"');
  const better = mine.replace('"arco"', '"arco","bombas"');
  localStorage.setItem('tavi-nimbra-partida', better);
  g.game.saveBeforeClosing();
  assert.equal(localStorage.getItem('tavi-nimbra-partida'), better);
  g.game.storageChanged();
  assert.equal(g.game.state, 'title', 'esta deja de jugar');
  // y al continuar aquí, se lee lo último
  g.press('start');
  assert.ok(g.game.session.flags.has('bombas'));
});

test('si el navegador no deja guardar se avisa y se puede seguir jugando', () => {
  const g = makeGame();
  const { setItem } = localStorage;
  localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  try {
    g.press('start');
    g.run(1);
    assert.match(document.getElementById('toast').textContent, /No se puede guardar/);
    assert.equal(g.game.state, 'play');
  } finally {
    localStorage.setItem = setItem;
  }
});

test('las teclas de atajos del navegador no se pueden usar', () => {
  assert.equal(bindKey('sprint', 'ControlLeft'), false);
  assert.equal(bindKey('sprint', 'KeyZ'), true);
  assert.deepEqual(keysFor('sprint'), ['KeyZ']);
  changeSettings({ keys: { sprint: 'ControlLeft' } }); // guardada por una versión anterior
  assert.equal(keysFor('sprint')[0], 'ShiftLeft');
});

test('la clave del servidor es la misma al arrancarlo otra vez', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'nimbra-'));
  const file = path.join(dir, 'clave');
  const one = localSecret(file);
  assert.equal(one.length, 64);
  assert.equal(localSecret(file), one);
  rmSync(dir, { recursive: true });
  assert.equal(localSecret(path.join(dir, 'no', 'existe')), '');
});
