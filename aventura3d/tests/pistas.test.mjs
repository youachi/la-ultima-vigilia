// Los objetivos dan una pista; la explicación clara solo sale si pasa un rato sin avanzar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, text } from './helpers/harness.mjs';
import { MAIN_QUEST, mainStep } from '../src/sim/quests-data.js';
import { CHALLENGES } from '../src/sim/challenges-data.js';
import { challengeStatus } from '../src/sim/challenges.js';
import { HELP_AFTER, CHALLENGE_HELP_AFTER } from '../src/hints.js';

test('todos los pasos tienen pista y ayuda, distintas; la pista no dice qué tecla ni qué hacer', () => {
  for (const st of [...MAIN_QUEST.steps, ...CHALLENGES.map((c) => ({ text: c.hint, help: c.help }))]) {
    assert.ok(st.text && st.help && st.text !== st.help, st.text);
    assert.ok(st.text.length <= 80, `demasiado larga: ${st.text}`);
    assert.ok(st.help.length <= 170, `demasiado larga: ${st.help}`);
    assert.doesNotMatch(st.text, /^(empuja|dispara|abre|coge|vence|enciende|vuela|baja|busca|gira|tira)\b|pulsa/i, st.text);
  }
});

test('la ayuda sale tras unos minutos sin avanzar, y se quita al avanzar', () => {
  const g = startedGame();
  g.clearEnemies();
  const help = document.getElementById('quest-help');
  g.run(2);
  assert.equal(text('quest-text'), MAIN_QUEST.steps[0].text);
  assert.ok(help.hidden);
  g.game.hints.stepT = HELP_AFTER - 1;
  g.run(0.5);
  assert.ok(help.hidden);
  g.run(1.5);
  assert.ok(!help.hidden);
  assert.equal(help.textContent, 'Acércate a Aldren y pulsa E para hablar');
  g.sim.talked.add('ilen');
  g.run(1);
  assert.ok(help.hidden);
  assert.equal(text('quest-text'), MAIN_QUEST.steps[1].text);
});

test('el tiempo de la ayuda no corre en pausa', () => {
  const g = startedGame();
  g.run(1);
  g.press('menu');
  assert.equal(g.game.state, 'pause');
  const t = g.game.hints.stepT;
  g.run(5);
  assert.equal(g.game.hints.stepT, t);
});

test('la marca señala la sala; con la ayuda, el punto exacto', () => {
  const g = startedGame();
  g.sim.talked.add('ilen');
  for (const f of ['cripta', 'limpio:nido', 'llave', 'abierta:cerradura', 'abierta:bloques', 'arco']) g.sim.setFlag(f);
  g.place(2020, -40);
  g.run(0.5);
  const step = mainStep(g.sim);
  assert.equal(step.done.flag, 'abierta:ojo');
  assert.deepEqual(g.game.hints.goal, step.at);
  g.game.hints.stepT = HELP_AFTER + 1;
  assert.equal(g.game.hints.goal, step.spot);
});

test('los retos: pista al llegar y explicación si llevas un rato allí', () => {
  const g = startedGame();
  g.clearEnemies();
  for (const c of CHALLENGES) {
    assert.equal(challengeStatus(c.area, g.sim).text, c.hint);
    assert.equal(challengeStatus(c.area, g.sim, true).text, c.help);
  }
  const c = CHALLENGES[1];
  g.place(c.area.x + 8, c.area.z);
  g.run(1);
  assert.equal(text('challenge-text'), c.hint);
  g.game.hints.challengeT = CHALLENGE_HELP_AFTER;
  g.run(1.5);
  assert.equal(text('challenge-text'), c.help);
});
