// La escena de apertura: solo en partidas nuevas, termina sola y se puede saltar.

import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, startedGame, text } from './helpers/harness.mjs';
import { SHOTS } from '../src/intro.js';

test('una partida nueva empieza con la apertura y acaba jugando', () => {
  const g = startedGame({ intro: true });
  assert.equal(g.game.state, 'intro');
  const hours = g.sim.hours;
  const seen = new Set();
  const total = SHOTS.reduce((n, s) => n + s.seconds, 0);
  g.run(total + 1, () => { if (g.game.state === 'intro') seen.add(text('intro-text')); return g.game.state === 'play'; });
  assert.equal(g.game.state, 'play');
  assert.deepEqual([...seen], SHOTS.map((s) => s.text));
  assert.ok(Math.abs(g.sim.hours - hours) < 0.05, 'el tiempo de la partida no corre');
  assert.equal(g.game.player.hp, g.game.player.maxHp);
});

test('la apertura se salta con una tecla, y continuar una partida no la repite', () => {
  const g = startedGame({ intro: true });
  g.run(0.6);
  g.press('jump');
  assert.equal(g.game.state, 'play');
  g.run(1); // se guarda sola
  const again = makeGame({ keepSave: true, intro: true });
  again.game.readSave();
  assert.ok(again.game.savedSave);
  again.game.continueGame();
  assert.equal(again.game.state, 'play');
});
