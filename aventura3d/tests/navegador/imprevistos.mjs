// Cosas que pasan en la vida real: cerrar la pestaña en pleno salto, que un fotograma falle, que
// se reinicie la tarjeta gráfica o que alguien abra el juego con una partida guardada rota.
//   node tests/navegador/imprevistos.mjs

import assert from 'node:assert/strict';
import { openGame } from './comun.mjs';

const { page, errors, close } = await openGame({ uncapped: false, width: 1280, height: 720 });
const ok = (text) => console.log('✔', text);
const ready = () => page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 60000 });
const start = async () => { await page.keyboard.press('Enter'); await page.waitForFunction(() => window.__game.state === 'play'); };
const pos = () => page.evaluate(() => { const { x, z } = window.__game.player.pos; return { x, z }; });
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
let failed = null;

try {
  // --- cerrar en pleno salto ---
  await start();
  await page.waitForTimeout(1500); // el primer guardado ya está hecho
  await page.keyboard.down('s');
  await page.waitForTimeout(1200);
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  const left = await pos();
  const safe = await page.evaluate(() => { const { x, z } = window.__game.player.lastSafe; return { x, z }; });
  assert.equal(await page.evaluate(() => window.__game.player.onGround), false, 'debería estar en el aire');
  await page.reload();
  await page.keyboard.up('s');
  await ready();
  await start(); // «Continuar» es el botón elegido
  // se guarda el último suelo firme pisado (no un punto en el aire), y tiene que ser reciente
  const back = await pos();
  assert.ok(gap(back, safe) < 0.3, `vuelve a ${JSON.stringify(back)} y el último suelo firme era ${JSON.stringify(safe)}`);
  assert.ok(gap(back, left) < 3, `vuelve a ${gap(back, left).toFixed(1)} m de donde estaba`);
  ok('cerrar la página en pleno salto no pierde el sitio');

  // --- cerrar desde las opciones del título ---
  await page.reload();
  await ready();
  const saved = () => page.evaluate(() => JSON.stringify(window.__game.savedSave));
  const before = await saved();
  await page.click('#btn-options');
  await page.waitForFunction(() => window.__game.state === 'options');
  await page.reload();
  await ready();
  assert.equal(await saved(), before);
  await start();
  ok('cerrar desde las opciones del título no toca la partida guardada');

  // --- un fotograma que falla ---
  await page.evaluate(() => {
    const g = window.__game;
    const { draw } = g;
    g.draw = () => { g.draw = draw; throw new Error('fallo de prueba'); };
  });
  await page.waitForTimeout(400);
  const t0 = await page.evaluate(() => window.__game.time);
  await page.waitForTimeout(400);
  assert.ok(await page.evaluate(() => window.__game.time) > t0, 'el juego se ha quedado congelado');
  assert.ok(errors.some((e) => /fallo de prueba/.test(e)));
  ok('si un fotograma falla, el juego sigue');

  // --- la tarjeta gráfica se reinicia ---
  const here = await pos();
  await page.evaluate(() => {
    window.__antes = true;
    const lose = window.__renderer.getContext().getExtension('WEBGL_lose_context');
    lose.loseContext();
    setTimeout(() => lose.restoreContext(), 800);
  });
  await page.waitForFunction(() => !window.__antes, null, { timeout: 20000 });
  await ready();
  await start();
  assert.ok(gap(await pos(), here) < 1.5);
  ok('si se reinicia la tarjeta gráfica, el juego se recarga y conserva la partida');

  // --- partida guardada rota ---
  for (const broken of ['{"version":2,"pos":{"x":null}', '{"version":2,"pos":{"x":1e9,"z":-4},"hp":"mucho","flags":7}', '[]', 'null']) {
    await page.evaluate((text) => {
      window.__game.saveBeforeClosing = () => {}; // que no la arregle al salir
      for (const k of Object.keys(localStorage)) if (/^\{/.test(localStorage[k])) localStorage[k] = text;
    }, broken);
    await page.reload();
    await ready();
    await start();
    const p = await pos();
    assert.ok(Number.isFinite(p.x) && Math.hypot(p.x, p.z) < 700, `con ${broken} aparece en ${JSON.stringify(p)}`);
  }
  ok('una partida guardada rota no impide jugar');

  const real = errors.filter((e) => !/fallo de prueba|Context Lost|CONTEXT_LOST/i.test(e));
  assert.deepEqual(real, [], 'errores en consola');
  ok('0 errores de consola (sin contar los provocados)');
} catch (e) {
  failed = e;
  console.log('✖', e.message, errors.slice(0, 5));
}
await close();
process.exit(failed ? 1 : 0);
