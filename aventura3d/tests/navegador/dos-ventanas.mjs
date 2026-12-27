// Dos personas en dos ventanas de navegador reales: crean y comparten una sala con los botones
// del menú, ganan juntas un combate con el teclado, una se cae y la otra la levanta, y las dos
// maneras de reconectar (corte de red y recargar la página).
//   node tests/navegador/dos-ventanas.mjs [dirección]
// Sin dirección usa un servidor propio. Con dirección (la URL pública) se salta lo que necesita
// colocar enemigos desde el servidor.

import path from 'node:path';
import assert from 'node:assert/strict';
import { startGameServer, openBrowser, openPage, OUT } from './comun.mjs';

const publicUrl = process.argv[2];
const web = publicUrl ? null : await startGameServer();
const url = publicUrl ? `${publicUrl.replace(/\/$/, '')}/?debug` : web.url;
const size = { width: 940, height: 760 };
const browsers = await Promise.all([openBrowser({ uncapped: false, ...size }), openBrowser({ uncapped: false, ...size })]);
const ok = (text) => console.log('✔', text);
let failed = null;

try {
  const a = await openPage(browsers[0], url, size);
  const shot = (p, name) => p.page.screenshot({ path: path.join(OUT, `dos-${name}.jpg`), type: 'jpeg', quality: 82 });
  const state = (p) => p.page.evaluate(() => window.__game.state);
  const until = (p, fn, arg, timeout = 15000) => p.page.waitForFunction(fn, arg, { timeout });

  // --- sala ---
  await a.page.click('#btn-online');
  await a.page.fill('#online-name', 'Ana');
  await a.page.click('#btn-create');
  await until(a, () => window.__game.state === 'lobby');
  const link = await a.page.evaluate(() => window.__online.link);
  const code = link.split('sala=')[1];
  // la segunda persona abre el enlace que le han pasado
  const b = await openPage(browsers[1], `${link}&debug`, size);
  assert.equal(await state(b), 'online', 'el enlace lleva directamente a la pantalla de entrar');
  assert.equal(await b.page.inputValue('#online-code'), code);
  await b.page.fill('#online-name', 'Berto <b>');
  await b.page.click('#btn-join');
  await until(b, () => window.__game.state === 'lobby');
  await until(a, () => document.querySelectorAll('#lobby-members .member:not(.free)').length === 2);
  assert.ok((await a.page.textContent('#lobby-members')).includes('Berto'));
  assert.equal(await b.page.isVisible('#btn-start'), false, 'solo empieza quien creó la sala');
  await shot(a, 'sala');
  await a.page.click('#btn-start');
  await Promise.all([a, b].map((p) => until(p, () => window.__game.state === 'play')));
  ok(`sala ${code} creada, compartida por enlace y empezada`);
  await a.page.waitForTimeout(1500);

  // --- se ven moverse ---
  const posOf = (p, name) => p.page.evaluate((n) => { const q = [...window.__game.session.players.values()].find((x) => x.name.startsWith(n)); return q && { x: q.pos.x, z: q.pos.z, look: q.look }; }, name);
  const before = await posOf(b, 'Ana');
  await a.page.keyboard.down('s'); // hacia atrás: delante está el pozo
  await a.page.waitForTimeout(1500);
  await a.page.keyboard.up('s');
  await a.page.waitForTimeout(700);
  const own = await posOf(a, 'Ana');
  const seen = await posOf(b, 'Ana');
  assert.ok(Math.hypot(seen.x - before.x, seen.z - before.z) > 3, `se ve andar a la otra persona: ${JSON.stringify({ before, own, seen })}`);
  assert.ok(Math.hypot(seen.x - own.x, seen.z - own.z) < 0.1, `las dos ventanas la ven en el mismo sitio (${Math.hypot(seen.x - own.x, seen.z - own.z).toFixed(3)} m)`);
  assert.notEqual((await posOf(a, 'Berto')).look, own.look, 'aspectos distintos');
  ok('cada ventana ve a la otra persona moverse, en el mismo sitio y con otra ropa');

  if (web) {
    const room = web.server.rooms.get(code);
    const { sim } = room;
    const players = [...sim.players.values()];
    // --- combate juntas ---
    players[0].respawn(24, 30);
    players[1].respawn(28, 30);
    for (const s of sim.spawns) if (!s.room) s.enemy = null;
    sim.enemies = sim.enemies.filter((e) => e.pos.x > 1500);
    const foes = [['slime', 22, 24], ['slime', 30, 24], ['crab', 25, 22], ['crab', 28, 22], ['slime', 26, 20]].map(([t, x, z]) => sim.addEnemy(t, x, z));
    const damage = new Map();
    const original = sim.hitEnemy.bind(sim);
    sim.hitEnemy = (e, amount, x, z, kind, by) => { const r = original(e, amount, x, z, kind, by); if (by) damage.set(by.name, (damage.get(by.name) ?? 0) + 1); return r; };
    await a.page.waitForTimeout(600);
    let photo = false;
    const fight = async (p) => { // fijar objetivo, acercarse y golpear, todo con el teclado
      for (let i = 0; i < 90 && sim.enemies.some((e) => foes.includes(e)); i++) {
        const s = await p.page.evaluate(() => { const g = window.__game; const e = g.enemies.find((q) => q.id === g.lockId); return { locked: g.lockId !== null, d: e ? Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z) : 99, state: g.state }; });
        if (!s.locked) await p.page.keyboard.press('r');
        if (s.d > 1.9) { await p.page.keyboard.down('w'); await p.page.waitForTimeout(160); await p.page.keyboard.up('w'); } else { await p.page.keyboard.press('j'); await p.page.waitForTimeout(210); }
        if (!photo && s.d < 3) { photo = true; await shot(p, 'combate'); }
      }
    };
    await Promise.all([fight(a), fight(b)]);
    assert.ok(!sim.enemies.some((e) => foes.includes(e)), 'quedan enemigos vivos');
    assert.equal(damage.size, 2, `han golpeado los dos: ${JSON.stringify([...damage])}`);
    await a.page.waitForTimeout(800);
    for (const p of [a, b]) assert.equal(await p.page.evaluate(() => window.__game.enemies.filter((e) => e.pos.x < 1500).length), 0, 'las dos ventanas ven el combate ganado');
    ok(`combate ganado entre los dos (golpes: ${[...damage].map(([n, k]) => `${n} ${k}`).join(', ')})`);

    // --- caer y reanimar ---
    players[1].respawn(players[0].pos.x + 0.9, players[0].pos.z);
    sim.hurtPlayer(players[1], 99, players[1].pos.x + 1, players[1].pos.z, { why: 'crab' });
    await until(b, () => !document.getElementById('fallen').hidden);
    await until(b, () => { const why = document.getElementById('fallen-why'); return !why.hidden && /pinzas/.test(why.textContent); }); // y le dice cómo se evita
    await a.page.waitForTimeout(500);
    await shot(b, 'caido');
    await a.page.keyboard.down('e');
    await until(b, () => window.__game.player.active && document.getElementById('fallen').hidden, null, 10000);
    await a.page.keyboard.up('e');
    ok('una persona cae y la otra la levanta manteniendo E');

    // --- corte de red ---
    const member = [...room.members.values()][1];
    const beforeCut = await posOf(b, 'Berto');
    member.link.close(4999, 'corte de prueba');
    await until(b, () => window.__online.connection.state === 'reconectando');
    await until(b, () => window.__online.connection.state === 'dentro', null, 20000);
    const afterCut = await posOf(b, 'Berto');
    assert.ok(Math.hypot(afterCut.x - beforeCut.x, afterCut.z - beforeCut.z) < 1);
    ok('tras un corte de red vuelve solo a la partida, en el mismo sitio');
  }

  // --- recargar la página ---
  await b.page.reload();
  await until(b, () => window.__game && !document.getElementById('loading') && window.__game.state === 'play', null, 60000);
  assert.ok((await b.page.evaluate(() => window.__game.player.name)).startsWith('Berto'));
  ok('tras recargar la página vuelve a su sitio sin escribir el código');

  // --- salir ---
  await b.page.keyboard.press('p');
  await b.page.click('#btn-leave');
  await until(b, () => window.__game.state === 'title');
  await until(a, () => window.__game.session.players.size === 1);
  ok('salir vuelve al título y la otra persona sigue jugando');
  await shot(a, 'final');

  // --- una invitación nueva, en la misma pestaña, gana a la partida vieja ---
  await a.page.goto(`${url.split('?')[0]}?sala=ZZZZZ&debug`);
  await until(a, () => window.__game && !document.getElementById('loading'), null, 60000);
  assert.equal(await state(a), 'online');
  assert.equal(await a.page.inputValue('#online-code'), 'ZZZZZ');
  await a.page.click('#btn-join');
  await until(a, () => /No hay ninguna partida/.test(document.getElementById('online-error').textContent));
  ok('una invitación nueva tiene preferencia sobre la partida anterior, y un código que no existe se avisa');

  // los avisos de conexión cortada a propósito no cuentan
  const errors = [...a.errors, ...b.errors].filter((e) => !/WebSocket/.test(e));
  assert.deepEqual(errors, [], 'errores en consola');
  ok('0 errores de consola en las dos ventanas');
} catch (e) {
  failed = e;
  console.log('✖', e.message);
}
await Promise.all(browsers.map((b) => b.close()));
await web?.close();
process.exit(failed ? 1 : 0);
