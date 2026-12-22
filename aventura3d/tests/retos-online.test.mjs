// Los retos en línea: dos jugadores con mala red los superan y ven lo mismo.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { testServer, party, stopRobots, sleep } from './helpers/robots.mjs';
import { RetosBot } from './helpers/retos-bot.mjs';
import { challenge, chestFlag, CHALLENGES } from '../src/sim/challenges-data.js';
import { BTN, NO_CMD } from '../src/sim/player.js';
import { PROTOCOL } from '../src/net/protocol.js';

const server = await testServer();
after(() => server.close());
afterEach(stopRobots);
const START = { templo: [400, -40], torre: [118, 250], circulo: [-250, 198], lago: [230, 159] };

// Las cuatro salas a la vez: cada una tarda lo que una partida de verdad
test('los cuatro retos con dos jugadores, 150 ms y 2 % de pérdida', { timeout: 200000 }, async (t) => {
  await Promise.all(CHALLENGES.map(async (c) => {
    const { robots, room, stop } = await party(server, 2, { network: { latency: 150, loss: 0.02 } });
    const [x, z] = START[c.id];
    robots.forEach((r, i) => room.sim.players.get(r.me.id).respawn(x + i * 1.5, z));
    // que no muera nadie: aquí se prueba la red, no la destreza del robot
    room.sim.hurtPlayer = () => false;
    await sleep(700);
    const seen = robots.map(() => ({ bells: 0, lit: new Set(), prize: 0 }));
    robots.forEach((r, i) => {
      const bot = new RetosBot(r.session, c.id);
      r.think = (s) => {
        seen[i].bells = Math.max(seen[i].bells, s.challenges.bells.filter((q) => q > 0).length);
        if (s.challenges.lit >= 0) seen[i].lit.add(s.challenges.lit);
        // el segundo mira (en las piedras y las campanas dos robots iguales se estorban)
        return i === 0 ? bot.think() : NO_CMD;
      };
    });
    const t0 = performance.now();
    const ok = await robots[0].until(() => robots.every((r) => r.session.flags.has(chestFlag(c))), 170000);
    assert.ok(ok, `«${c.name}» sin terminar`);
    t.diagnostic(`${c.id}: ${Math.round((performance.now() - t0) / 1000)} s, corrección máxima ${robots[0].session.stats.maxError.toFixed(2)} m`);
    for (const r of robots) {
      assert.ok(r.session.flags.has(c.prize.flag), 'el tesoro es de todo el grupo');
      assert.ok(await r.until(() => r.events.some((e) => e.t === 'prize'), 2000), 'los dos ven abrirse el cofre');
    }
    if (c.id === 'templo') assert.ok(seen[1].bells >= 3, 'el compañero ve encenderse las campanas');
    if (c.id === 'circulo') assert.ok(seen[1].lit.size >= 3, 'el compañero ve brillar las piedras');
    stop();
  }));
});

test('el doble salto y la natación rápida se predicen bien con mala red', async () => {
  const { robots: [a], room, stop } = await party(server, 1, { network: { latency: 150, loss: 0.02 } });
  room.sim.enemies = [];
  room.sim.spawns = [];
  for (const f of ['pluma', 'escama']) room.sim.setFlag(f);
  await a.until(() => a.session.flags.has('escama'));
  await sleep(400);
  a.session.stats.maxError = 0;
  let i = 0;
  let top = 0;
  const y0 = a.me.pos.y;
  a.think = (s) => { i++; top = Math.max(top, s.me.pos.y - y0); return { ...NO_CMD, mx: Math.sin(i / 60), mz: Math.cos(i / 60), aim: 0, b: i % 22 === 0 ? BTN.jump : 0 }; };
  await sleep(4000);
  assert.ok(top > 1.7, `solo sube ${top.toFixed(2)} m`);
  assert.ok(a.session.stats.maxError < 1, `corrección de ${a.session.stats.maxError.toFixed(2)} m al saltar`);
  // al lago, a nadar y saltar en el agua
  room.sim.players.get(a.me.id).respawn(233, 146);
  await sleep(700);
  a.session.stats.maxError = 0;
  a.think = () => { i++; return { ...NO_CMD, mx: Math.sin(i / 40), mz: Math.cos(i / 40), b: i % 90 === 0 ? BTN.jump : 0 }; };
  await sleep(4000);
  assert.ok(a.session.stats.maxError < 1, `corrección de ${a.session.stats.maxError.toFixed(2)} m al nadar`);
  stop();
});

test('un tramposo no abre cofres ni enciende faroles desde lejos', async () => {
  const { robots: [a], room, stop } = await party(server, 1);
  a.session.update = () => {};
  await sleep(200);
  for (const m of [{ k: 'prize', id: 'templo' }, { k: 'lamp', id: 0 }, { k: 'altar' }, { k: 'in', c: [[1, 0, 0, 0, 0, BTN.interact]], r: [2, 2, 5, 1, 99, 99, 99, 99] }]) a.connection.send(m);
  await sleep(400);
  assert.deepEqual([...room.sim.flags].filter((f) => !f.startsWith('visto:')), []);
  assert.equal(room.sim.challenges.bells.every((q) => q === 0), true);
  assert.ok(PROTOCOL >= 2 && challenge('templo'));
  stop();
});
