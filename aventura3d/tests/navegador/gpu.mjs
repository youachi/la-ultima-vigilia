// Cuánto tarda la TARJETA GRÁFICA en cada imagen (1920 x 1080, calidad alta) y qué se ahorra quitando
// cada cosa. Es lo que manda en la fluidez y en el calor. Navegador INVISIBLE.
//   node tests/navegador/gpu.mjs [aldea|bosque|campos ...]
import { chromium } from 'playwright-core';
import { startGameServer, openPage } from './comun.mjs';

const PLACES = { aldea: [0, 48, 0, -0.1, 11], bosque: [-230, 160, 40, -0.05, 12], campos: [0, 115, 180, -0.02, 13] };
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['aldea', 'bosque'];
const web = await startGameServer();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-webgl-developer-extensions', '--disable-frame-rate-limit', '--disable-gpu-vsync'], ignoreDefaultArgs: ['--enable-unsafe-swiftshader'] });
// sin límite de imágenes: así la gráfica va siempre a tope de velocidad y las medidas se pueden comparar
const { page, errors } = await openPage(browser, web.url, { width: 1920, height: 1080 });
await page.click('#btn-new'); await page.waitForTimeout(400);
for (let i = 0; i < 3; i++) await page.keyboard.press('KeyG'); // calidad alta y fija
await page.evaluate(() => {
  const gl = window.__renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const { render } = window.__postfx;
  const waiting = [];
  window.__gpu = [];
  window.__hasTimer = !!ext;
  window.__postfx.render = function timed() {
    const q = gl.createQuery();
    gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
    render.call(window.__postfx);
    gl.endQuery(ext.TIME_ELAPSED_EXT);
    waiting.push(q);
    while (waiting.length && gl.getQueryParameter(waiting[0], gl.QUERY_RESULT_AVAILABLE)) {
      const d = waiting.shift();
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) window.__gpu.push(gl.getQueryParameter(d, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(d);
    }
  };
});
if (!await page.evaluate(() => window.__hasTimer)) { console.log('esta gráfica no deja medir el tiempo'); process.exit(1); }
const time = async () => {
  await page.waitForTimeout(250);
  await page.evaluate(() => { window.__gpu.length = 0; });
  await page.waitForTimeout(900);
  return page.evaluate(() => { const a = [...window.__gpu].sort((x, y) => x - y); return a[a.length >> 1] ?? NaN; });
};
const layer = (test) => `(on) => window.__game.scene.traverse((o) => { if ((${test})(o)) o.layers.mask = on ? 1 : 0; })`;
const OFF = {
  hierba: layer('(o) => o.geometry?.attributes?.aRank'),
  'árboles y rocas': layer('(o) => o.isInstancedMesh'),
  sombras: '(on) => { window.__world.sun.castShadow = on; }',
  'rincones (gtao)': '(on) => { window.__postfx.passes.gtao.enabled = on; }',
  resplandor: '(on) => { window.__postfx.passes.bloom.enabled = on; }',
  'bordes suaves (x4)': '(on) => { const t = window.__postfx.target; t.samples = on ? 4 : 0; t.dispose(); }',
  'cielo y nubes': '(on) => { window.__world.sky.dome.visible = on; }',
};
for (const n of names) {
  await page.evaluate(([x, z, yaw, pitch, h]) => {
    const g = window.__game; g.session.sim.hurtPlayer = () => false; g.session.sim.hours = h; g.player.respawn(x, z);
    g.input.yaw = yaw * Math.PI / 180; g.input.pitch = pitch; g.cameraRig.smooth = null;
  }, PLACES[n]);
  await page.waitForTimeout(1000);
  const all = await time();
  console.log(`${n}: ${all.toFixed(2)} ms de gráfica por imagen`);
  for (const [k, fn] of Object.entries(OFF)) {
    await page.evaluate(`(${fn})(false)`);
    const t = await time();
    await page.evaluate(`(${fn})(true)`);
    console.log(`   ${k}: ${(all - t).toFixed(2)}`);
  }
}
console.log('errores', JSON.stringify([...new Set(errors)]));
await browser.close(); await web.close(); process.exit(0);
