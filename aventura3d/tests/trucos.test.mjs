// El menú de trucos: volar, viajar, no morir, y que nada de eso estropee la partida guardada.

import test from 'node:test';
import assert from 'node:assert/strict';
import { startedGame } from './helpers/harness.mjs';

test('se vuela hacia arriba sin caer, y al dejarlo se cae sin hacerse daño', () => {
  const g = startedGame();
  const { cheats, player: p } = g.game;
  cheats.key('F2');
  cheats.key('Digit1');
  p.pos.y += 40;
  const y = p.pos.y;
  g.run(1);
  assert.ok(Math.abs(p.pos.y - y) < 0.01, 'se queda en el aire');
  cheats.key('Digit1');
  g.run(6);
  assert.ok(p.onGround && p.hp === p.maxHp);
});

test('se puede visitar todo el mapa y la partida no se guarda con trucos', () => {
  const g = startedGame();
  const { game } = g;
  g.run(1);
  game.cheats.key('F2');
  game.cheats.key('Digit1');
  const saved = JSON.stringify(game.readSave() ?? game.savedSave);
  const seen = new Set();
  for (let i = 0; i < 60; i++) {
    game.cheats.key('Digit7');
    g.run(0.1);
    assert.equal(game.state, 'play');
    assert.ok(Number.isFinite(game.player.pos.x + game.player.pos.y));
    seen.add(`${Math.round(game.player.pos.x)},${Math.round(game.player.pos.z)}`);
  }
  assert.ok(seen.size > 10, `${seen.size} sitios`);
  game.requestSave();
  g.run(1);
  game.readSave();
  assert.equal(JSON.stringify(game.savedSave), saved);
});

test('sin abrir el menú, los números no hacen nada', () => {
  const g = startedGame();
  assert.equal(g.game.cheats.key('Digit1'), false);
  assert.equal(g.game.cheats.fly, false);
});
