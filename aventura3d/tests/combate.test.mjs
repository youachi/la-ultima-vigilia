// Movimiento, combate, daño, agua, objetos y muerte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, DT } from './helpers/harness.mjs';
import { WORLD } from '../src/sim/world-data.js';
import { PLAYER as P } from '../src/sim/config.js';

const addEnemy = (g, type, x, z) => g.addEnemy(type, x, z);

test('andar y correr van a la velocidad configurada', () => {
  const g = startedGame();
  g.clearEnemies();
  for (const [keys, speed] of [[['forward'], P.walkSpeed], [['forward', 'sprint'], P.runSpeed]]) {
    g.place(20, 34);
    g.input.yaw = -Math.PI / 2; // hacia el este
    g.hold(...keys);
    const x0 = g.game.player.pos.x;
    g.run(1);
    const v = g.game.player.pos.x - x0;
    assert.ok(Math.abs(v - speed) < 0.4, `${keys}: ${v.toFixed(2)} m/s, esperado ${speed}`);
  }
});

test('correr gasta resistencia, cansa y se recupera', () => {
  const g = startedGame();
  g.clearEnemies();
  const p = g.game.player;
  g.hold('forward', 'sprint');
  g.run(6, (i) => { g.input.yaw = i / 60; return p.tired; });
  assert.ok(p.tired, 'debería cansarse');
  g.release();
  g.run(5);
  assert.equal(p.tired, false);
  assert.equal(p.stamina, P.staminaMax);
});

test('el salto sube alrededor de un metro', () => {
  const g = startedGame();
  g.clearEnemies();
  const y0 = g.game.player.pos.y;
  let top = 0;
  g.press('jump');
  g.run(1, () => { top = Math.max(top, g.game.player.pos.y - y0); });
  assert.ok(top > 0.9 && top < 1.3, `salto de ${top.toFixed(2)} m`);
});

test('dos espadazos derrotan a una babosa y cuatro a un cangrejo', () => {
  for (const [type, hits] of [['slime', 2], ['crab', 4]]) {
    const g = startedGame();
    g.clearEnemies();
    g.place(24, 34);
    const e = addEnemy(g, type, 24, 32.4);
    let count = 0;
    let hp = e.hp;
    g.run(20, (i) => {
      const p = g.game.player;
      p.hp = P.maxHp; // aquí solo medimos el daño que hace la espada
      p.facing = Math.atan2(-(e.pos.x - p.pos.x), -(e.pos.z - p.pos.z));
      if (i % 45 === 0) g.input.pressed.add('attack');
      if (e.hp < hp) { count++; hp = e.hp; }
      if (e.dead) return true;
      e.pos.x = p.pos.x; // no se escapa
      e.pos.z = p.pos.z - 1.6;
      return false;
    });
    assert.ok(e.dead, `${type} sigue vivo`);
    assert.equal(count, hits);
  }
});

test('la espada no golpea a la espalda ni lejos', () => {
  const g = startedGame();
  g.clearEnemies();
  g.place(24, 34);
  const behind = addEnemy(g, 'crab', 24, 36);
  const far = addEnemy(g, 'crab', 24, 28);
  for (const e of [behind, far]) e.update = () => null;
  g.game.player.facing = 0; // mira al norte
  g.press('attack');
  g.run(0.6);
  assert.equal(behind.hp, 4);
  assert.equal(far.hp, 4);
});

test('tocar una babosa quita medio corazón y da invulnerabilidad', () => {
  const g = startedGame();
  g.clearEnemies();
  g.place(24, 34);
  const e = addEnemy(g, 'slime', 24, 34.2);
  e.move = () => false; // quieta en el sitio
  const p = g.game.player;
  g.run(0.1);
  assert.equal(p.hp, P.maxHp - 1);
  assert.ok(p.invuln > 1);
});

test('el cangrejo persigue, avisa y pellizca', () => {
  const g = startedGame();
  g.clearEnemies();
  g.place(24, 34);
  const e = addEnemy(g, 'crab', 24, 27);
  const seen = new Set();
  const p = g.game.player;
  g.run(8, () => { seen.add(e.mode); return p.hp < P.maxHp; });
  assert.deepEqual(['chase', 'windup', 'pinch'].filter((m) => !seen.has(m)), []);
  assert.equal(p.hp, P.maxHp - 2);
});

test('los objetos del mapa se recogen una sola vez', () => {
  const g = startedGame();
  g.clearEnemies();
  const [, x, z] = WORLD.items[0];
  g.place(x, z);
  g.run(0.2);
  assert.equal(g.game.coins, 1);
  g.place(x, z);
  g.run(0.5);
  assert.equal(g.game.coins, 1);
});

test('nadar gasta resistencia y al agotarse se vuelve a tierra con un corazón menos', () => {
  const g = startedGame();
  g.clearEnemies();
  const p = g.game.player;
  g.place(-70, -30);
  p.lastSafe = { x: -44, z: -14 };
  g.hold('forward');
  g.run(0.5);
  assert.ok(p.swimming, 'debería nadar en el lago');
  g.run(30, (i) => { g.input.yaw = i / 30; return p.hp < P.maxHp; });
  assert.equal(p.hp, P.maxHp - 2);
  assert.equal(p.swimming, false);
});

test('caer desde muy alto hace daño', () => {
  const g = startedGame();
  g.clearEnemies();
  g.place(24, 34);
  const p = g.game.player;
  p.body.pos.y += 14;
  p.body.onGround = false;
  g.run(3);
  assert.ok(p.hp < P.maxHp);
});

test('morir lleva a la pantalla de derrota y Enter empieza de nuevo', () => {
  const g = startedGame();
  g.clearEnemies();
  const p = g.game.player;
  g.sim.coins = 7;
  g.sim.hurtPlayer(p, 99, p.pos.x + 1, p.pos.z);
  g.run(3);
  assert.equal(g.game.state, 'gameover');
  g.press('start');
  assert.equal(g.game.state, 'play');
  assert.equal(g.game.player.hp, P.maxHp);
  assert.equal(g.game.coins, 7, 'las monedas se conservan');
});

test('diez minutos de paseo al azar sin salirse del mundo ni valores imposibles', () => {
  const g = startedGame();
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const steps = 600 / DT;
  for (let i = 0; i < steps; i++) {
    if (i % 90 === 0) {
      g.input.yaw = rnd() * 7;
      g.hold('forward', ...(rnd() < 0.4 ? ['sprint'] : []));
    }
    if (rnd() < 0.01) g.input.pressed.add('attack');
    if (rnd() < 0.01) g.input.pressed.add('jump');
    if (g.game.state === 'gameover') g.input.pressed.add('start');
    g.step();
    const { x, y, z } = g.game.player.pos;
    assert.ok(Number.isFinite(x + y + z) && y > -10 && y < 300 && Math.hypot(x, z) <= 701, `posición ${x},${y},${z}`);
  }
});

// Un golpe que llega "at" segundos después de empezar la voltereta
function rollInto(g, at) {
  const p = g.game.player;
  p.stamina = p.staminaMax;
  g.press('roll');
  g.run(at);
  const hurt = g.sim.hurtPlayer(p, 2, p.pos.x + 1, p.pos.z);
  return { p, hurt };
}

test('esquivar en el último momento devuelve la resistencia y deja contraatacar', () => {
  const g = startedGame();
  g.clearEnemies();
  g.place(24, 34);
  const { p, hurt } = rollInto(g, 0.1);
  assert.equal(hurt, false);
  assert.equal(p.hp, P.maxHp);
  assert.ok(p.counter > P.counterTime - 0.1);
  assert.ok(p.stamina > p.staminaMax - 1, `resistencia ${p.stamina}`);
  g.run(P.counterTime + 0.2, null);
  assert.ok(p.counter <= 0, 'la ocasión se pasa si no se aprovecha');
});

test('una voltereta empezada antes esquiva igual, pero no es perfecta', () => {
  const g = startedGame();
  g.clearEnemies();
  g.place(24, 34);
  const { p, hurt } = rollInto(g, P.perfectTime + 0.03);
  assert.ok(p.dodging, 'aún está esquivando');
  assert.equal(hurt, false);
  assert.equal(p.counter, 0);
});

test('el contraataque pega el doble y se gasta con el primer golpe', () => {
  const g = startedGame();
  g.clearEnemies();
  g.place(24, 34);
  g.lookAt(24, 20);
  const { p } = rollInto(g, 0.1);
  g.run(0.8);
  assert.ok(p.counter > 0);
  const strike = () => {
    const f = p.forward;
    const e = addEnemy(g, 'crab', p.pos.x + f.x * 1.7, p.pos.z + f.z * 1.7);
    const hp = e.hp;
    p.combo = 0;
    g.press('attack');
    g.run(0.3);
    const lost = hp - Math.max(0, e.hp);
    g.sim.enemies = g.sim.enemies.filter((q) => q !== e);
    g.run(0.8);
    return lost;
  };
  assert.equal(strike(), 2);
  assert.ok(p.counter <= 0);
  assert.equal(strike(), 1);
});

test('dos que pegan a la vez cuentan los dos; el mismo jugador, tras su golpe, tiene que esperar', () => {
  const g = startedGame();
  g.clearEnemies();
  g.place(24, 34);
  const { sim } = g;
  const [a, b] = [g.game.player, sim.addPlayer({ name: 'Brisa' })];
  for (const type of ['crab', 'ahogado', 'losero', 'rodapiedra', 'boss', 'sira']) {
    const e = addEnemy(g, type, 24, 30);
    e.hp = e.maxHp = 24;
    e.facing = 0; // de espaldas a quien pega: el losero no se cubre
    e.setMode('dazed');
    const hit = (p) => sim.hitEnemy(e, 1, 24, 32, 'sword', p);
    assert.deepEqual([hit(a), hit(a), hit(b), hit(b)], [true, false, true, false], type);
    assert.equal(e.hp, 22, type);
    e.flash = 0;
    assert.ok(hit(b), type);
  }
});

test('la vida de los jefes al acabar cada fase es un número entero, sean cuantos sean', () => {
  const g = startedGame();
  for (const type of ['boss', 'sira']) {
    for (const n of [1, 2, 3, 4]) {
      const e = addEnemy(g, type, 2000, 106);
      e.scaleHp(1 + 0.6 * (n - 1));
      for (let i = 0; i < 3; i++) {
        e.setMode('dazed');
        e.flash = 0;
        g.sim.hitEnemy(e, 99, 2000, 108, 'sword', g.game.player);
        assert.ok(Number.isInteger(e.hp), `${type}, ${n} jugadores: ${e.hp}`);
      }
      assert.ok(e.dead);
    }
  }
});
