// La fragua de Bram: gastar las monedas en mejoras, en solitario y en línea.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame } from './helpers/harness.mjs';
import { testServer, party, stopRobots, sleep } from './helpers/robots.mjs';
import { GOODS, SHOP } from '../src/sim/shop-data.js';
import { WORLD } from '../src/sim/world-data.js';
import { PLACES } from '../src/sim/places-data.js';
import { PLAYER as P } from '../src/sim/config.js';
import { interactionFor } from '../src/sim/interactions.js';
import { BTN } from '../src/sim/player.js';

const server = await testServer();
after(() => server.close());
afterEach(stopRobots);

const good = (id) => GOODS.find((g) => g.id === id);
const toShop = (g) => { g.clearEnemies(); g.place(SHOP.x, SHOP.z + 1.2); g.run(0.1); };

test('se llega andando al banco de Bram, se abre con E y se cierra', () => {
  const g = startedGame();
  g.clearEnemies();
  g.place(8, 30);
  assert.ok(g.walkTo(SHOP.x, SHOP.z + 1.2, { seconds: 10, near: 0.8 }) < 0.9, 'no se llega al banco');
  assert.equal(interactionFor(g.game.player, g.game.session)?.kind, 'shop');
  g.press('interact');
  assert.equal(g.game.state, 'shop');
  g.press('menu');
  assert.equal(g.game.state, 'play');
  g.press('interact');
  g.press('interact');
  assert.equal(g.game.state, 'play', 'E también la cierra');
});

test('comprar: hace falta dinero, lo necesario y estar allí; y solo se paga una vez', () => {
  const g = startedGame();
  toShop(g);
  const { sim } = g;
  const me = g.game.player;
  sim.coins = good('aliento').price - 1;
  assert.equal(sim.buy(me, 'aliento'), false, 'le falta una moneda');
  sim.coins = 100;
  assert.equal(sim.buy(me, 'carcaj'), false, 'sin arco no');
  assert.equal(sim.buy(me, 'no-existe'), false);
  assert.equal(sim.coins, 100, 'lo que no se compra no se cobra');
  assert.equal(sim.buy(me, 'aliento'), true);
  assert.equal(sim.coins, 100 - good('aliento').price);
  assert.equal(sim.buy(me, 'aliento'), false, 'ya comprado');
  assert.equal(sim.coins, 100 - good('aliento').price);
  g.place(0, 60);
  assert.equal(sim.buy(me, 'cota'), false, 'desde lejos no');
});

test('cada mejora hace lo que dice, y se conserva al guardar y cargar', () => {
  const g = startedGame();
  toShop(g);
  const { sim } = g;
  const me = g.game.player;
  sim.setFlag('arco');
  sim.setFlag('bombas');
  sim.coins = GOODS.reduce((n, q) => n + q.price, 0);
  const hp = me.maxHp;
  for (const q of GOODS) assert.equal(sim.buy(me, q.id), true, q.name);
  assert.equal(me.arrows, 25);
  assert.equal(me.bombs, 7);
  assert.equal(me.maxHp, hp + 4, 'la cota y el peto');
  assert.equal(sim.swordDamage, 2);
  assert.equal(sim.arrowDamage, 3);
  g.run(3);
  assert.equal(me.staminaMax, P.staminaMax + 40);
  assert.equal(me.stamina, me.staminaMax);
  me.arrows = 20;
  g.run(P.arrowRegen + 0.5);
  assert.equal(me.arrows, 21, 'se recuperan también por encima de las 15 de antes');
  const left = sim.coins;
  const save = JSON.parse(JSON.stringify(sim.toSave()));
  for (const q of GOODS) assert.ok(save.flags.includes(q.flag), `${q.name} no se guarda`);
  assert.equal(save.coins, left);
});

test('todo se puede pagar con las monedas que hay en la isla y las de los enemigos', () => {
  const total = GOODS.reduce((n, q) => n + q.price, 0);
  const onMap = WORLD.items.filter((i) => i[0] === 'coin').length + PLACES.reduce((n, p) => n + p.coins, 0);
  // lo que falte sale de los enemigos: cuatro de cada diez sueltan una y vuelven a aparecer
  assert.ok(onMap >= Math.min(...GOODS.map((q) => q.price)) * 2, `solo ${onMap} monedas en el mapa`);
  assert.ok((total - onMap) / 0.4 < 100, 'habría que derrotar a demasiados enemigos');
});

test('en línea: una compra vale para todo el grupo y el servidor no se fía del navegador', async () => {
  const { robots: [a, b], room } = await party(server, 2);
  const { sim } = room;
  sim.enemies = [];
  sim.spawns = [];
  const pa = sim.players.get(a.me.id);
  sim.coins = 60;
  a.session.buy('aliento'); // está lejos
  await sleep(200);
  assert.equal(sim.coins, 60, 'compra desde lejos');
  pa.respawn(SHOP.x, SHOP.z + 1.2);
  for (const bad of [null, 7, {}, 'x'.repeat(500), '__proto__']) a.session.buy(bad);
  a.session.buy('carcaj'); // no hay arco
  await sleep(200);
  assert.equal(sim.coins, 60);
  for (let i = 0; i < 5; i++) a.session.buy('aliento'); // pulsado muchas veces
  await b.until(() => b.session.flags.has('mejora:aliento'));
  await a.until(() => a.session.coins === 50 && b.session.coins === 50);
  assert.equal(sim.coins, 50, 'se cobra una sola vez');
  // la carrera del segundo jugador se predice igual que en el servidor
  b.think = () => ({ mx: 0, mz: 1, aim: Math.PI, pitch: 0, b: BTN.sprint });
  await sleep(1500);
  const pb = sim.players.get(b.me.id);
  assert.equal(pb.staminaMax, 140);
  assert.equal(b.me.staminaMax, 140);
  assert.ok(Math.abs(pb.stamina - b.me.stamina) < 12, `resistencia: servidor ${pb.stamina}, navegador ${b.me.stamina}`);
});
