// Modo en línea: salas, sincronización con mala red, trampas, reanimar, reconectar y salir.
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { testServer, party, stopRobots, Robot, sleep } from './helpers/robots.mjs';
import { BTN, NO_CMD } from '../src/sim/player.js';
import { PLAYER as P } from '../src/sim/config.js';
import { WORLD } from '../src/sim/world-data.js';
import { PROTOCOL, parseCode, cleanName } from '../src/net/protocol.js';

const server = await testServer();
after(() => server.close());
afterEach(stopRobots);

const walk = (yaw, b = 0) => () => ({ mx: -Math.sin(yaw), mz: -Math.cos(yaw), aim: yaw, pitch: 0, b });
const official = (room, robot) => room.sim.players.get(robot.me.id);
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// Cliente "en crudo", para enviar lo que un cliente normal nunca enviaría
async function raw(options = {}) {
  const ws = new WebSocket(`ws://127.0.0.1:${server.port}/ws`, options);
  const got = [];
  ws.on('message', (d) => got.push(JSON.parse(d)));
  let closed = null;
  ws.on('close', (code) => { closed = code; });
  let refused = 0;
  ws.on('error', (e) => { refused = Number(/response: (\d+)/.exec(e.message)?.[1] ?? 0); });
  await new Promise((r) => { ws.on('open', r); ws.on('error', r); });
  return {
    ws, got, send: (m) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)),
    get closed() { return closed; },
    get refused() { return refused; },
    async wait(k, ms = 3000) {
      for (let t = 0; t < ms; t += 10) {
        const m = got.find((q) => q.k === k);
        if (m) return m;
        await sleep(10);
      }
      return null;
    },
  };
}

test('crear sala, entrar con el código, aspecto distinto y nombres sin repetir', async () => {
  const a = new Robot(server, { name: 'Ana', look: 2 });
  assert.ok(await a.create());
  assert.match(a.code, /^[A-Z2-9]{5}$/);
  const b = new Robot(server, { name: 'Ana', look: 2 });
  assert.ok(await b.join(a.code.toLowerCase()));
  await a.until(() => a.session.members.length === 2);
  const [m1, m2] = a.session.members;
  assert.equal(m1.name, 'Ana');
  assert.equal(m2.name, 'Ana 2');
  assert.notEqual(m1.look, m2.look);
  a.stop();
  b.stop();
});

test('código inexistente, sala llena y versión antigua dan un aviso claro', async () => {
  const x = new Robot(server);
  await x.join('ZZZZZ');
  assert.match(x.log.at(-1), /No hay ninguna partida/);
  const { robots, stop } = await party(server, 4);
  const five = new Robot(server);
  await five.join(robots[0].code);
  assert.match(five.log.at(-1), /completa/);
  stop();
  const old = await raw();
  old.send({ k: 'create', v: PROTOCOL - 1, name: 'x' });
  assert.match((await old.wait('error')).error, /recarga/);
  old.ws.close();
  x.stop();
  five.stop();
});

for (const [label, network] of [
  ['con red perfecta', {}],
  ['con 150 ms y 2 % de reenvíos', { latency: 150, loss: 0.02 }],
  ['con 150 ms y 2 % de mensajes tirados', { latency: 150, loss: 0.02, drop: true }],
]) {
  test(`dos jugadores se ven donde están ${label}`, async () => {
    const { robots: [a, b], room, stop } = await party(server, 2, { network });
    room.sim.enemies = [];
    room.sim.spawns = [];
    a.think = (s, r) => walk(performance.now() / 900, r.me.stamina > 40 ? BTN.sprint : 0)();
    b.think = () => walk(-performance.now() / 1300, Math.random() < 0.02 ? BTN.jump : 0)();
    await sleep(6000);
    a.think = b.think = () => NO_CMD;
    await sleep(1200);
    for (const r of [a, b]) {
      const o = official(room, r);
      assert.ok(gap(r.me.pos, o.pos) < 0.05, `${r.profile.name} está a ${gap(r.me.pos, o.pos).toFixed(3)} m de su posición oficial`);
    }
    const seen = a.session.players.get(b.me.id);
    assert.ok(gap(seen.pos, official(room, b).pos) < 0.05, 'A ve a B en otro sitio');
    assert.ok(gap(official(room, a).pos, { x: 0, y: 4.5, z: 34 }) > 0.5, 'A no se ha movido');
    assert.ok(a.session.stats.maxError < 1, `corrección máxima ${a.session.stats.maxError.toFixed(2)} m`);
    stop();
  });
}

test('un tramposo no corre más por enviar más órdenes ni por mentir en ellas', async () => {
  const { robots: [a], room, stop } = await party(server, 1);
  room.sim.enemies = [];
  room.sim.spawns = [];
  const me = official(room, a);
  a.session.update = () => {}; // dejamos de jugar limpio: enviamos a mano
  a.session.receive = () => {};
  await sleep(500);
  const from = { ...me.pos };
  let seq = 1000;
  const t0 = performance.now();
  while (performance.now() - t0 < 3000) {
    // 10 veces más órdenes de las debidas, con una dirección 50 veces más larga
    a.connection.send({ k: 'in', c: Array.from({ length: 20 }, () => [seq++, 5000, 0, 0, 0, BTN.sprint]) });
    a.connection.send({ k: 'in', c: [[seq++, 1e9, 1e9, 0, 0, 0]], x: 500, pos: { x: 500 }, hp: 999, coins: 999 });
    await sleep(33);
  }
  const secs = (performance.now() - t0) / 1000;
  const speed = gap(me.pos, from) / secs;
  assert.ok(speed <= P.runSpeed * 1.12, `ha ido a ${speed.toFixed(1)} m/s (máximo ${P.runSpeed})`);
  assert.ok(speed > 1, 'debería moverse');
  assert.equal(me.hp, P.maxHp);
  stop();
});

test('un tramposo no consigue daño, objetos ni marcas de más', async () => {
  const { robots: [a], room, stop } = await party(server, 1);
  const { sim } = room;
  const me = official(room, a);
  a.session.update = () => {};
  await sleep(300);
  // mensajes inventados que no existen o que piden lo que no toca
  for (const m of [
    { k: 'item', i: 0 }, { k: 'item', i: 99 }, { k: 'item', i: -1 }, { k: 'endTalk' }, { k: 'hurt', id: 1, amount: 99 }, { k: 'coins', c: 999 },
    { k: 'progress', flags: ['arco', 'luz'] }, { k: 'save', data: '{}' }, { k: 'start' }, { k: 'look', i: 'x' }, { k: 'in', c: 'x' }, { k: 'in', c: [null, 5, [1, 2]] },
  ]) a.connection.send(m);
  await sleep(200);
  assert.deepEqual([...sim.flags].filter((f) => !f.startsWith('visto:')), []);
  assert.equal(sim.coins, 0);
  assert.equal(me.item, -1);
  assert.equal(sim.talked.size, 0);
  assert.equal(room.members.size, 1, 'la sala sigue viva');

  // martillear el ataque no golpea más rápido que la espada: contamos golpes a un muñeco duro
  sim.enemies = [];
  sim.spawns = [];
  const crab = sim.addEnemy('crab', me.pos.x, me.pos.z - 1.5);
  crab.hp = crab.maxHp = 1000;
  crab.update = (dt) => crab.tick(dt);
  let seq = 5000;
  const t0 = performance.now();
  while (performance.now() - t0 < 4000) {
    a.connection.send({ k: 'in', c: Array.from({ length: 8 }, () => [seq++, 0, 0, 0, 0, BTN.attack | BTN.lock | BTN.use]) });
    await sleep(33);
  }
  // el combo máximo honrado: 3 golpes (4 de daño) cada ~1,35 s
  const max = ((performance.now() - t0) / 1000 / 1.3) * 4 + 4;
  assert.ok(1000 - crab.hp <= max, `ha hecho ${1000 - crab.hp} de daño (máximo ${max.toFixed(0)})`);
  assert.ok(crab.hp < 1000, 'debería haber golpeado');
  assert.equal(sim.shots.length, 0, 'ha disparado sin tener arco');
  stop();
});

test('una partida guardada inventada o retocada no se acepta; la firmada sí', async () => {
  const fake = JSON.stringify({ version: 2, flags: ['arco', 'luz'], coins: 9999 });
  for (const save of [{ data: fake, sig: 'x' }, { data: fake, sig: '0'.repeat(64) }, { data: 5 }, 'x']) {
    const c = await raw();
    c.send({ k: 'create', v: PROTOCOL, name: 'T', save });
    assert.equal((await c.wait('error')).code, 'partida');
    c.ws.close();
  }
  const { robots: [a], room, stop } = await party(server, 1);
  room.sim.setFlag('arco');
  room.sim.coins = 12;
  room.sendSave();
  assert.ok(await a.until(() => a.save));
  stop();
  const again = await party(server, 1, { save: a.save });
  assert.equal(again.room.sim.coins, 12);
  assert.ok(again.room.sim.has('arco'));
  again.stop();
});

test('mensajes basura, demasiados mensajes, mensajes enormes y webs ajenas se cortan', async () => {
  const garbage = await raw();
  garbage.send('esto no es json');
  await sleep(100);
  assert.equal(garbage.closed, 4000);
  const flood = await raw();
  for (let i = 0; i < 500; i++) flood.send({ k: 'ping', t: i });
  await sleep(300);
  assert.equal(flood.closed, 4008);
  const huge = await raw();
  huge.send(`"${'x'.repeat(200000)}"`);
  await sleep(100);
  assert.equal(huge.closed, 1009);
  const foreign = await raw({ headers: { origin: 'https://otra-web.example' } });
  assert.equal(foreign.refused, 403);
  assert.notEqual(foreign.ws.readyState, 1);
  const own = await raw({ headers: { origin: `http://127.0.0.1:${server.port}` } });
  assert.equal(own.ws.readyState, 1);
  own.ws.close();
});

test('un compañero caído se puede reanimar; si caen todos, vuelven juntos', async () => {
  const { robots: [a, b], room, stop } = await party(server, 2);
  const { sim } = room;
  sim.enemies = [];
  sim.spawns = [];
  const pa = official(room, a);
  const pb = official(room, b);
  sim.coins = 5;
  sim.hurtPlayer(pb, 99, pb.pos.x, pb.pos.z, { push: false });
  assert.ok(pb.down > 0 && !pb.dead);
  await a.until(() => a.session.players.get(b.me.id)?.down > 0);
  a.think = () => ({ ...NO_CMD, b: BTN.hold });
  assert.ok(await a.until(() => pb.down === 0, 5000), 'no se ha reanimado');
  assert.equal(pb.hp, 4);
  assert.equal(pb.dead, false);
  a.think = () => NO_CMD;
  // ahora caen los dos
  pa.invuln = pb.invuln = 0;
  sim.hurtPlayer(pb, 99, 0, 0, { push: false });
  sim.hurtPlayer(pa, 99, 0, 0, { push: false });
  assert.ok(await a.until(() => pa.hp === pa.maxHp && pb.hp === pb.maxHp && !pa.dead && pb.down === 0, 6000), 'no han vuelto');
  assert.equal(sim.coins, 5);
  stop();
});

test('tras un corte se vuelve a la misma partida, en el mismo sitio y con lo mismo', async () => {
  const { robots: [a, b], room, stop } = await party(server, 2, { network: { latency: 60 } });
  room.sim.enemies = [];
  room.sim.spawns = [];
  b.think = walk(2);
  await sleep(1500);
  b.think = () => NO_CMD;
  await sleep(300);
  const p = official(room, b);
  p.hp = 3;
  const { id } = b.me;
  const pos = { ...p.pos };
  b.connection.ws.terminate(); // tirón del cable
  assert.ok(await a.until(() => p.away, 3000));
  assert.ok(await b.until(() => b.connection.state === 'reconectando'), 'no nota el corte');
  assert.ok(await b.until(() => b.connection.state === 'dentro', 5000), 'no se reconecta');
  await b.until(() => b.session.buffer.length > 3);
  assert.equal(b.me.id, id);
  assert.equal(b.me.hp, 3);
  assert.ok(gap(b.me.pos, pos) < 0.1);
  assert.equal(room.members.size, 2);
  // y sigue pudiendo jugar
  b.think = walk(2);
  await sleep(800);
  assert.ok(gap(p.pos, pos) > 1, 'tras volver no se mueve');
  stop();
});

test('un intento de reconexión que se queda colgado no impide volver', async () => {
  const { robots: [, b], room, stop } = await party(server, 2);
  const real = b.connection.WS;
  let hung = 0;
  // los dos primeros intentos no contestan nunca (ni error, ni cierre), como con el wifi a medias
  b.connection.WS = class extends real {
    constructor(url) {
      super(url);
      if (hung++ < 2) { this.dead = true; this.real.terminate(); this.pass = () => {}; }
    }
    get readyState() { return this.dead ? 0 : super.readyState; }
    set onclose(f) { if (!this.dead) this.closing = f; }
    get onclose() { return this.closing; }
  };
  b.connection.answerMs = 600;
  b.connection.ws.terminate();
  assert.ok(await b.until(() => hung === 3 && b.connection.state === 'dentro', 12000), `intentos: ${hung}, estado: ${b.connection.state}`);
  assert.equal(room.members.size, 2);
  stop();
});

test('con la pestaña oculta no se acumulan sucesos, y al volver se sigue en la partida', async () => {
  const { robots: [a, b], room, stop } = await party(server, 2);
  // un navegador deja de dibujar las pestañas ocultas: llegan mensajes, pero nadie da pasos
  const { update, takeEvents } = b.session;
  b.session.update = () => {};
  b.session.takeEvents = () => [];
  for (let i = 0; i < 300; i++) {
    room.sim.emit({ t: 'chest', x: 0, y: 0, z: 0 });
    if (i % 30 === 0) await sleep(40);
  }
  a.think = walk(2);
  await sleep(1500);
  a.think = () => NO_CMD;
  await sleep(500);
  assert.ok(b.session.events.length > 0 && b.session.events.length <= 60, `sucesos guardados: ${b.session.events.length}`);
  Object.assign(b.session, { update, takeEvents });
  await sleep(800);
  assert.equal(b.connection.state, 'dentro');
  const seen = b.session.players.get(a.me.id);
  assert.ok(gap(seen.pos, official(room, a).pos) < 0.1, 'al volver ve a la otra persona donde está');
  stop();
});

test('al salir se recibe lo último conseguido, y la sala de espera no manda partidas vacías', async () => {
  const { robots: [a], room, stop } = await party(server, 1);
  room.sim.setFlag('luz');
  await sleep(60);
  a.save = null;
  a.connection.leave();
  assert.ok(await a.until(() => a.save, 2000), 'no llega el guardado al salir');
  const data = JSON.parse(a.save.data);
  assert.ok(data.flags.includes('luz'));
  assert.match(data.group, /^[a-z0-9]{8,32}$/);
  stop();

  const lobby = await testServer();
  const b = new Robot(lobby);
  await b.create();
  await lobby.close(); // el hosting reinicia el servidor con la sala sin empezar
  await sleep(300);
  assert.equal(b.save, null);
  b.stop?.();
});

test('la partida seguida conserva su identificador', async () => {
  const first = await party(server, 1);
  first.room.sim.setFlag('arco');
  await sleep(60);
  first.robots[0].connection.leave();
  await first.robots[0].until(() => first.robots[0].save, 2000);
  const { save } = first.robots[0];
  first.stop();
  const second = await party(server, 1, { save });
  assert.equal(second.room.group, JSON.parse(save.data).group);
  second.stop();
});

test('un corte a media charla no la estropea, y una charla interrumpida no cuenta', async () => {
  const { robots: [a], room, stop } = await party(server, 1, { network: { latency: 60 } });
  const p = official(room, a);
  p.talkingTo = 'ilen';
  p.talkT = 0;
  a.connection.ws.terminate();
  assert.ok(await a.until(() => a.connection.state === 'reconectando'));
  assert.ok(await a.until(() => a.connection.state === 'dentro', 5000));
  a.session.endTalk();
  assert.ok(await a.until(() => room.sim.talked.has('ilen')), 'la charla no ha contado');
  p.talkingTo = 'odon';
  p.talkT = 0;
  a.session.endTalk(true);
  assert.ok(await a.until(() => !p.talkingTo));
  assert.ok(!room.sim.talked.has('odon'));
  stop();
});

test('reconectar una y otra vez no hace invulnerable', async () => {
  const { robots: [a], room, stop } = await party(server, 1);
  const p = official(room, a);
  const back = async () => {
    a.connection.ws.terminate();
    await a.until(() => a.connection.state === 'reconectando');
    await a.until(() => a.connection.state === 'dentro', 5000);
  };
  await back();
  assert.ok(p.invuln > 1, 'la primera vez sí protege');
  p.invuln = 0;
  await back();
  assert.ok(p.invuln <= 0, 'la segunda seguida no');
  stop();
});

test('mientras suena el final nadie recibe daño', async () => {
  const { robots: [a, b], room, stop } = await party(server, 2);
  const { sim } = room;
  sim.setFlag('luz');
  const p = official(room, a);
  p.respawn(WORLD.lighthouse.x, WORLD.lighthouse.z + WORLD.lighthouse.r + 1);
  sim.interact(p);
  assert.ok(sim.flags.has('faro'));
  for (const r of [a, b]) assert.equal(sim.hurtPlayer(official(room, r), 2, 0, 0), false);
  stop();
});

test('códigos pegados y nombres raros', () => {
  for (const t of [' 54nw9', '54NW9 ', 'https://x.onrender.com/?sala=54NW9', 'http://localhost:3000/?debug&sala=54nw9#a']) assert.equal(parseCode(t), '54NW9', t);
  assert.equal(parseCode(null), '');
  assert.equal(cleanName('\u3164\u200b'), 'Viajera');
  assert.equal(cleanName('Jose\u0301 <b>'), 'José b');
});

test('pasados 60 s sin volver se libera el sitio; al salir bien, al momento', async () => {
  const { robots: [a, b, c], room, stop } = await party(server, 3);
  b.connection.closed = true; // no intentará volver
  b.connection.ws.terminate();
  await a.until(() => a.session.members.find((m) => m.id === b.me.id)?.away);
  assert.equal(room.members.size, 3);
  room.members.get(b.me.id).goneAt = Date.now() - 61000;
  await a.until(() => a.session.members.length === 2);
  assert.equal(room.members.size, 2);
  c.connection.leave();
  assert.ok(await a.until(() => room.members.size === 1, 1000));
  assert.ok(server.rooms.has(room.code));
  a.connection.leave();
  await sleep(200);
  assert.ok(!server.rooms.has(room.code), 'la sala vacía sigue abierta');
  stop();
});

test('la causa del golpe llega a quien lo recibe, para decirle cómo se evita', async () => {
  const { robots: [a], room, stop } = await party(server, 1);
  official(room, a).respawn(0, 50);
  room.sim.addEnemy('spitter', 7, 50); // hiere de lejos: la niebla llega después de soltarla
  assert.ok(await a.until(() => a.events.some((e) => e.t === 'hurt')));
  assert.equal(a.events.find((e) => e.t === 'hurt').why, 'spitter');
  stop();
});
