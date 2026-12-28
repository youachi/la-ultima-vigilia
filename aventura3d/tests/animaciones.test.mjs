// Las escenas de los jefes y las caídas de los enemigos: que existan, que acaben y que no estorben al juego.
import test from 'node:test';
import assert from 'node:assert/strict';
import { startedGame } from './helpers/harness.mjs';
import { SHOTS } from '../src/intro.js';
import { BOSS_SCENES } from '../src/boss-scenes.js';
import { DEATHS } from '../src/views/deaths.js';
import { ENEMY_TYPES } from '../src/views/enemy-view.js';
import { CREATURE_FX } from '../src/creature-fx.js';
import { DUNGEON as D } from '../src/sim/dungeon-data.js';
import { ENTRANCE } from '../src/sim/enemies.js';

// En la sala del jefe, delante de él y a punto de despertarlo
const facing = (crypt) => {
  const g = startedGame();
  g.clearEnemies();
  g.place(crypt.boss.x, crypt.boss.z + 7);
  g.run(0.05);
  const boss = () => g.sim.enemies.find((e) => e.type === crypt.boss.type);
  return { g, boss };
};

test('cada enemigo tiene su forma de caer, y todas acaban', () => {
  for (const type of ENEMY_TYPES) assert.ok(DEATHS[type]?.seconds > 0, `${type} no sabe caer`);
  for (const type of ENEMY_TYPES) {
    const g = startedGame();
    g.clearEnemies();
    g.place(26, 82);
    const e = g.sim.addEnemy(type, 26, 76);
    g.game.draw(1 / 60);
    assert.ok(g.game.view.enemies.has(e.id), `${type} no se ve`);
    assert.ok(g.game.view.die(e.id, type, { ground: e.pos.y, away: 0.5 }), `${type} no cae`);
    g.sim.enemies = [];
    const missing = [];
    const onFx = g.game.view.onFx;
    g.game.view.onFx = (what, ...rest) => { if (!CREATURE_FX[what]) missing.push(what); onFx?.(what, ...rest); };
    for (let t = 0; t < DEATHS[type].seconds + 0.2; t += 1 / 30) g.game.draw(1 / 30);
    assert.deepEqual(missing, [], `${type} pide efectos que no existen`);
    assert.equal([...g.game.view.dying].length, 0, `${type} no termina de caer`);
  }
});

for (const crypt of D.crypts) {
  const type = crypt.boss.type;
  test(`${type}: despierta con su escena, nadie puede herir a Maren mientras mira y luego se pelea`, () => {
    const { g, boss } = facing(crypt);
    assert.ok(boss(), 'hay jefe');
    assert.ok(g.run(3, () => g.game.sceneCamera.on), 'empieza la escena');
    assert.ok(boss().roarTime === ENTRANCE, 'la primera vez se levanta despacio');
    const { hp } = g.game.player;
    g.run(BOSS_SCENES[type].wake.seconds + 0.2);
    assert.equal(g.game.sceneCamera.on, false, 'la escena acaba sola');
    assert.equal(g.game.player.hp, hp);
    assert.ok(boss().mode !== 'sleep');
  });

  test(`${type}: la escena se salta con una tecla y en línea no quita el control`, () => {
    const { g } = facing(crypt);
    g.run(3, () => g.game.sceneCamera.on);
    g.run(0.7);
    assert.ok(g.game.watching);
    g.press('jump');
    assert.equal(g.game.sceneCamera.on, false);
    const other = facing(crypt);
    other.g.run(3, () => other.g.game.sceneCamera.on);
    Object.defineProperty(other.g.game.session, 'online', { value: true });
    assert.equal(other.g.game.watching, false);
  });
}

test('un jefe que ya se conoce ruge más corto', () => {
  const { g, boss } = facing(D.crypts[0]);
  g.run(3, () => g.game.sceneCamera.on);
  const b = boss();
  b.long = false;
  assert.ok(b.roarTime < ENTRANCE);
});

test('los vecinos que salen en la apertura vuelven a su sitio, también si se salta', () => {
  const g = startedGame({ intro: true });
  const cast = SHOTS.find((s) => s.cast);
  const start = SHOTS.slice(0, SHOTS.indexOf(cast)).reduce((n, s) => n + s.seconds, 0);
  const n = g.game.npcs.find((q) => q.id === cast.cast[0].id);
  const home = { ...n.pos };
  g.run(start + 1);
  g.game.draw(1 / 60);
  assert.ok(Math.hypot(n.pos.x - cast.cast[0].x, n.pos.z - cast.cast[0].z) < 0.01, 'está junto al fuego');
  g.press('jump');
  g.game.draw(1 / 60);
  assert.equal(g.game.state, 'play');
  assert.ok(Math.hypot(n.pos.x - home.x, n.pos.z - home.z) < 0.5, 'y vuelve a lo suyo');
});

test('el cartel de una criatura fuerte espera a que caiga, y no se cuela en otra partida', () => {
  const g = startedGame();
  g.clearEnemies();
  g.game.onEvent({ t: 'elitedead', id: 'loba', x: 0, y: 0, z: 0 });
  assert.ok(g.game.cardSoon);
  g.run(2);
  assert.equal(g.game.cardSoon, null, 'ya ha salido');
  g.game.onEvent({ t: 'elitedead', id: 'loba', x: 0, y: 0, z: 0 });
  g.game.newGame();
  assert.equal(g.game.cardSoon, null);
});
