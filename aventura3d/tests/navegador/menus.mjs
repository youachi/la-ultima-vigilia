// Fallos que encontró un probador externo en menús, guardado y teclas. Cada paso comprueba que
// uno de ellos no ha vuelto.
//   node tests/navegador/menus.mjs

import path from 'node:path';
import assert from 'node:assert/strict';
import { startGameServer, openBrowser, openPage, OUT } from './comun.mjs';

const web = await startGameServer();
const size = { width: 1000, height: 700 };
const browser = await openBrowser({ uncapped: false, ...size });
const { page, context, errors } = await openPage(browser, web.url, { ...size, raton: true });
const ok = (text) => console.log('✔', text);
const ready = (p = page) => p.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 60000 });
const until = (fn, arg, p = page) => p.waitForFunction(fn, arg, { timeout: 15000 });
const state = (p = page) => p.evaluate(() => window.__game.state);
const is = (s, p = page) => until((x) => window.__game.state === x, s, p);
const keys = () => page.evaluate(() => JSON.parse(localStorage.getItem('tavi-ajustes') ?? '{}').keys ?? {});
let failed = null;

try {
  // --- ventanas bajas: se llega a todos los botones ---
  for (const [width, height] of [[480, 320], [320, 480], [900, 420]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    for (const id of ['btn-new', 'btn-online', 'btn-options']) {
      await page.locator(`#${id}`).scrollIntoViewIfNeeded();
      const b = await page.locator(`#${id}`).boundingBox();
      assert.ok(b.y >= 0 && b.y + b.height <= height + 1, `${id} a ${width}×${height}: ${JSON.stringify(b)}`);
    }
    await page.screenshot({ path: path.join(OUT, `bajo-${width}x${height}.jpg`), type: 'jpeg', quality: 80 });
  }
  await page.setViewportSize(size);
  ok('en ventanas muy pequeñas se llega a todos los botones del título');

  // --- cambiar teclas ---
  await page.click('#btn-options');
  await is('options');
  const keyButton = (label) => page.locator('.key-row', { hasText: label }).locator('button');
  await keyButton('Saltar').click();
  await keyButton('Voltereta').click();
  await page.keyboard.press('x');
  assert.deepEqual(await keys(), { roll: 'KeyX' }, 'solo cambia la última elegida');
  await keyButton('Correr').click();
  await page.keyboard.press('Control');
  assert.deepEqual(await keys(), { roll: 'KeyX' }, 'Ctrl no se acepta');
  await page.waitForTimeout(100);
  await keyButton('Saltar').click();
  await page.click('#btn-options-back');
  await is('title');
  await page.waitForTimeout(100);
  await page.click('#btn-options');
  await page.focus('#opt-volume');
  await page.keyboard.press('Escape');
  await is('title');
  assert.deepEqual(await keys(), { roll: 'KeyX' }, 'salir a mitad no deja nada escuchando');
  ok('cambiar teclas: una a la vez, sin Ctrl, se cancela al salir y Esc cierra aunque haya un deslizador elegido');

  // --- mapa con Tab y pausa muy rápida ---
  await page.click('#btn-new');
  await is('play');
  await page.waitForTimeout(500);
  await page.keyboard.press('Tab');
  await is('map');
  await page.keyboard.press('Tab');
  await is('play');
  ok('Tab abre y cierra el mapa');
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press('p');
    await page.keyboard.press('p');
    await page.keyboard.press('p');
    await page.waitForTimeout(400);
    const s = await page.evaluate(() => ({ s: window.__game.state, lock: !!document.pointerLockElement }));
    assert.ok(!(s.s === 'pause' && s.lock), 'el ratón se queda atrapado en la pausa');
    if (s.s !== 'play') { await page.keyboard.press('p'); await is('play'); }
    await page.waitForTimeout(1300); // Chrome no deja volver a capturar el ratón enseguida
  }
  ok('abrir y cerrar la pausa muy deprisa no deja el ratón atrapado');

  // --- dos pestañas en solitario ---
  const other = await context.newPage();
  other.on('pageerror', (e) => errors.push(`pestaña 2: ${e.message}`));
  await other.goto(web.url);
  await ready(other); // se queda en el título
  await page.bringToFront();
  if (await state() === 'pause') { await page.click('#btn-resume'); await is('play'); } // al cambiar de pestaña se pausa solo
  await page.evaluate(() => { const { sim } = window.__game.session; sim.coins = 30; sim.setFlag('arco'); });
  await page.waitForTimeout(600);
  await other.bringToFront();
  await until(() => /30 monedas/.test(document.getElementById('save-info').textContent), null, other);
  await other.click('#btn-continue');
  await is('play', other);
  assert.equal(await other.evaluate(() => window.__game.coins), 30);
  await page.bringToFront();
  await is('title');
  assert.match(await page.textContent('#toast'), /otra pestaña/);
  await other.close();
  ok('dos pestañas en solitario: la nueva sigue con lo último y la vieja se aparta');

  // --- partidas de grupo: una nueva no borra la avanzada ---
  const startGroup = async () => { await is('lobby'); await page.click('#btn-start'); await is('play'); };
  const leave = async () => { await page.keyboard.press('p'); await page.click('#btn-leave'); await is('title'); await page.waitForTimeout(500); };
  await page.click('#btn-online');
  await page.click('#btn-create');
  await startGroup();
  const room = () => [...web.server.rooms.values()].at(-1);
  room().sim.coins = 27;
  room().sim.setFlag('jefe-vencido');
  await leave(); // enseguida: también tiene que llegar lo último
  await page.click('#btn-online');
  await until(() => /27 monedas/.test(document.getElementById('online-saves').textContent));
  await page.screenshot({ path: path.join(OUT, 'online-guardadas.jpg'), type: 'jpeg', quality: 85 });
  await page.click('#btn-create');
  await startGroup();
  room().sim.setFlag('cripta');
  await leave();
  await page.click('#btn-online');
  assert.equal(await page.locator('#online-saves button').count(), 2);
  await page.locator('#online-saves button', { hasText: '27 monedas' }).click();
  await startGroup();
  assert.ok(await page.evaluate(() => window.__game.session.flags.has('jefe-vencido')));
  ok('una partida de grupo nueva no borra la avanzada, y al salir se guarda lo último');

  // --- otro enciende el faro mientras hablas ---
  const { sim } = room();
  const me = [...sim.players.values()][0];
  sim.enemies = [];
  const npc = sim.npcs[0];
  me.respawn(npc.pos.x + 1.2, npc.pos.z);
  await page.waitForTimeout(600);
  await page.keyboard.press('e');
  await is('dialog');
  sim.setFlag('luz');
  sim.setFlag('faro');
  sim.emit({ t: 'ending', p: 99 });
  await is('ending');
  await page.click('#btn-ending');
  await is('play');
  const from = await page.evaluate(() => ({ ...window.__game.player.pos }));
  await page.waitForTimeout(400);
  await page.keyboard.down('s');
  await page.waitForTimeout(1500);
  await page.keyboard.up('s');
  const to = await page.evaluate(() => ({ ...window.__game.player.pos }));
  assert.ok(Math.hypot(to.x - from.x, to.z - from.z) > 2, 'se queda clavado tras el final');
  ok('si otro enciende el faro mientras hablas, después puedes seguir andando');

  // --- recargar a media charla ---
  me.respawn(npc.pos.x + 1.2, npc.pos.z);
  await page.waitForTimeout(600);
  await page.keyboard.press('e');
  await is('dialog');
  await page.reload();
  await ready();
  await is('play');
  await page.waitForTimeout(1800);
  assert.equal(me.talkingTo, null);
  await leave();
  ok('recargar a media charla en línea no te deja clavado');

  // --- una conexión lenta no te saca de la partida en solitario ---
  await page.evaluate(() => {
    const Real = window.WebSocket;
    window.WebSocket = class extends Real {
      set onmessage(f) { super.onmessage = (e) => setTimeout(() => f(e), 2500); }
    };
  });
  await page.click('#btn-online');
  await page.click('#btn-create');
  await page.waitForTimeout(200);
  await page.focus('#btn-online-back');
  await page.keyboard.press('Escape');
  await is('title');
  await page.click('#btn-continue');
  await is('play');
  await page.waitForTimeout(3500);
  assert.equal(await state(), 'play');
  assert.equal(await page.evaluate(() => window.__game.session.online), false);
  ok('cancelar una conexión lenta la cancela de verdad');

  // --- pegar el enlace en el código ---
  await page.keyboard.press('p');
  await page.click('#btn-leave');
  await page.click('#btn-online');
  await page.fill('#online-code', 'https://nimbra.example/?sala=54nw9');
  assert.equal(await page.inputValue('#online-code'), '54NW9');
  ok('se puede pegar el enlace entero donde va el código');

  // --- navegador que no deja guardar nada ---
  const strict = await browser.newContext({ viewport: size });
  await strict.addInitScript(() => {
    for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('no', 'SecurityError'); } });
  });
  const blocked = await strict.newPage();
  blocked.on('pageerror', (e) => errors.push(`sin almacenamiento: ${e.message}`));
  await blocked.goto(web.url);
  await ready(blocked);
  await blocked.keyboard.press('Enter');
  await is('play', blocked);
  await until(() => /No se puede guardar/.test(document.getElementById('toast').textContent), null, blocked);
  ok('con el almacenamiento bloqueado se avisa y se puede jugar');

  assert.deepEqual(errors, [], 'errores en consola');
  ok('0 errores de consola');
} catch (e) {
  failed = e;
  console.log('✖', e.message.slice(0, 600), await state().catch(() => ''), errors.slice(0, 5));
  await page.screenshot({ path: path.join(OUT, 'menus-fallo.jpg'), type: 'jpeg', quality: 80 }).catch(() => {});
}
await browser.close();
await web.close();
process.exit(failed ? 1 : 0);
