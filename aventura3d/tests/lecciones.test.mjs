// Cada golpe dice quién lo ha dado, y el juego enseña a evitarlo: un aviso la primera vez y en la derrota.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, text } from './helpers/harness.mjs';
import { ENEMY_TYPES } from '../src/sim/enemies.js';
import { LESSONS } from '../src/lessons.js';

const TIP = (type) => LESSONS[type].tip.split('{roll}')[0];
// Los golpes que recibe Maren, según la partida
const listen = (g) => {
  const whys = [];
  const emit = g.sim.emit.bind(g.sim);
  g.sim.emit = (e) => { if (e.t === 'hurt') whys.push(e.why); emit(e); };
  return whys;
};

test('todo lo que puede herir tiene su lección, y cabe en el aviso', () => {
  for (const why of [...ENEMY_TYPES(), 'caida', 'agua', 'polvora']) {
    assert.ok(LESSONS[why]?.by && LESSONS[why].tip, why);
    assert.ok(LESSONS[why].tip.length <= 150, why);
  }
});

test('el cangrejo: el aviso sale la primera vez y no se repite', () => {
  const g = startedGame();
  g.clearEnemies();
  const whys = listen(g);
  g.place(0, 50);
  g.game.player.maxHp = g.game.player.hp = 20;
  g.addEnemy('crab', 1.5, 50);
  document.getElementById('toast').textContent = '';
  g.run(20, () => whys.length > 0);
  g.run(0.1);
  assert.equal(whys[0], 'crab');
  assert.ok(text('toast').startsWith(TIP('crab')), text('toast'));
  assert.match(text('toast'), /voltereta \(C\)/);
  document.getElementById('toast').textContent = '';
  g.run(20, () => whys.length > 1);
  g.run(0.1);
  assert.equal(whys[1], 'crab');
  assert.equal(text('toast'), '');
});

test('la niebla dice quién la ha escupido, aunque llegue más tarde', () => {
  const g = startedGame();
  g.clearEnemies();
  const whys = listen(g);
  g.place(0, 50);
  g.addEnemy('spitter', 7, 50);
  g.run(20, () => whys.length > 0);
  assert.equal(whys[0], 'spitter');
});

test('la derrota dice qué te ha vencido, no lo anterior', () => {
  const g = startedGame();
  g.clearEnemies();
  const p = g.game.player;
  g.sim.hurtPlayer(p, 1, 0, 0, { why: 'slime' });
  g.run(1.5);
  g.sim.hurtPlayer(p, 20, 0, 0, { why: 'caida', force: true });
  g.run(3);
  assert.equal(g.game.state, 'gameover');
  assert.ok(!document.getElementById('go-why').hidden);
  assert.equal(text('go-why'), `Te ha vencido la caída. ${LESSONS.caida.tip}`);
});
