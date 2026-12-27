// La escena de apertura: solo en partidas nuevas, termina sola, se puede saltar y enlaza con el juego.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeGame, startedGame } from './helpers/harness.mjs';
import { SHOTS } from '../src/intro.js';
import { TITLE_SHOTS } from '../src/title-film.js';
import { Film } from '../src/film.js';
import { WORLD } from '../src/sim/world-data.js';
import { terrainHeight } from '../src/sim/terrain.js';

const total = SHOTS.reduce((n, s) => n + s.seconds, 0);
const lines = SHOTS.flatMap((s) => s.cues.map((c) => c.text)).filter(Boolean);

test('una partida nueva empieza con la apertura y acaba jugando', () => {
  const g = startedGame({ intro: true });
  assert.equal(g.game.state, 'intro');
  const hours = g.sim.hours;
  const seen = new Set();
  let walked = 0;
  g.run(total + 1, () => {
    if (g.game.state === 'intro' && g.game.intro.text) seen.add(g.game.intro.text);
    walked = Math.max(walked, g.game.player.speed);
    return g.game.state === 'play';
  });
  assert.equal(g.game.state, 'play');
  assert.deepEqual([...seen], lines);
  assert.ok(walked > 1 && walked < 3, `Maren va andando (${walked.toFixed(1)} m/s)`);
  assert.ok(Math.abs(g.sim.hours - hours) < 0.05, 'el tiempo de la partida no corre');
  const p = g.game.player;
  assert.equal(p.hp, p.maxHp);
  assert.ok(Math.hypot(p.pos.x - WORLD.start.x, p.pos.z - WORLD.start.z) < 0.1, 'empieza donde siempre');
  g.run(0.3);
  assert.ok(p.speed < 0.1, 'y quieta');
});

test('la cámara enlaza con la del juego sin dar un salto', () => {
  const g = startedGame({ intro: true });
  const at = new THREE.Vector3();
  let before = null;
  g.run(total + 1, () => {
    g.game.draw(1 / 60);
    if (g.game.state === 'play') return true;
    before = g.game.camera.position.clone();
  });
  g.game.draw(1 / 60);
  assert.ok(at.copy(g.game.camera.position).distanceTo(before) < 0.15, `salta ${at.distanceTo(before).toFixed(2)} m`);
});

test('la apertura se salta con una tecla en cualquier plano, y continuar una partida no la repite', () => {
  for (const when of [0.6, 12, 22, total - 3]) {
    const g = startedGame({ intro: true });
    g.run(when);
    assert.equal(g.game.state, 'intro');
    g.press('jump');
    assert.equal(g.game.state, 'play');
    assert.ok(Math.hypot(g.game.player.pos.x - WORLD.start.x, g.game.player.pos.z - WORLD.start.z) < 0.1);
    g.run(1); // se guarda sola
  }
  const again = makeGame({ keepSave: true, intro: true });
  again.game.readSave();
  assert.ok(again.game.savedSave);
  again.game.continueGame();
  assert.equal(again.game.state, 'play');
});

test('en ninguna escena la cámara se mete bajo tierra ni dentro de una pared', () => {
  const { phys } = makeGame().game.world;
  for (const [shots, loop] of [[SHOTS, false], [TITLE_SHOTS, true]]) {
    const film = new Film(shots, { loop });
    const camera = new THREE.PerspectiveCamera();
    const seconds = shots.reduce((n, s) => n + s.seconds, 0);
    for (let t = 0; t < seconds - 0.1; t += 0.1) {
      film.update(0.1);
      film.maren.y = phys.standAt(film.maren.x, film.maren.z);
      camera.position.set(0, 7, 40);
      film.place(camera, new THREE.Vector3(0, 6, 34), 55);
      const c = camera.position;
      assert.ok(Number.isFinite(c.x + c.y + c.z));
      assert.ok(c.y > terrainHeight(c.x, c.z) + 0.3, `plano ${film.shot}: bajo tierra`);
      const q = { x: c.x, y: c.y - 0.1, z: c.z };
      phys.pushOut(q, 0.15, 0.2);
      assert.ok(Math.hypot(q.x - c.x, q.z - c.z) < 0.02, `plano ${film.shot}, segundo ${film.t.toFixed(1)}: dentro de algo en (${c.x.toFixed(1)}, ${c.z.toFixed(1)})`);
    }
  }
});
