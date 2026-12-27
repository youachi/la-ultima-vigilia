// En qué se va el tiempo de cada fotograma, a 1920 x 1080 y en calidad alta. Navegador INVISIBLE.
//   node tests/navegador/perfil.mjs            media, p95, tiempo de CPU, llamadas de dibujo y triángulos
//   node tests/navegador/perfil.mjs partes     además, cuánto se ahorra quitando cada cosa
import { chromium } from 'playwright-core';
import { startGameServer, openPage, measure } from './comun.mjs';

const parts = process.argv[2] === 'partes';
const web = await startGameServer();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--disable-frame-rate-limit', '--disable-gpu-vsync'], ignoreDefaultArgs: ['--enable-unsafe-swiftshader'] });
const { page, errors } = await openPage(browser, web.url, { width: 1920, height: 1080 });
await page.waitForTimeout(500);
await page.click('#btn-new');
await page.keyboard.press('KeyG'); await page.keyboard.press('KeyG'); await page.keyboard.press('KeyG'); // calidad alta y fija
console.log(await page.evaluate(() => {
  const gl = window.__renderer.getContext();
  // tiempo de CPU: lo que tarda en ejecutarse cada fotograma del juego
  window.__cpu = [];
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (fn) => raf((t) => { const a = performance.now(); fn(t); window.__cpu.push(performance.now() - a); });
  window.__game.session.sim.hurtPlayer = () => false;
  const e = gl.getExtension('WEBGL_debug_renderer_info');
  return e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL);
}));
const PLACES = [['aldea', 0, 48, 0, -0.1, 11], ['campos', 0, 115, 180, -0.02, 13], ['bosque', -230, 160, 40, -0.05, 12], ['rediles', 2, 214, 0, -0.1, 12], ['vaguada', 95, 40, 0, -0.1, 12], ['eras', 118, 158, 0, -0.1, 12], ['salgueros', 16, 440, 0, -0.1, 12], ['portazgo', -345, 216, 0, -0.1, 12]];
const OFF = {
  hierba: (w, on) => { w.grassOn = on; w.__scene.traverse((o) => { if (o.geometry?.isInstancedBufferGeometry && o.geometry.attributes.aSeed) o.layers.set(on ? 0 : 5); }); },
  sombras: (w, on) => { w.__world.sun.castShadow = on; },
  gtao: (w, on) => { w.__postfx.passes.gtao.enabled = on; },
  bloom: (w, on) => { w.__postfx.passes.bloom.enabled = on; },
  aldea: (w, on) => { for (const o of w.__villageParts ?? []) o.layers.set(on ? 0 : 5); },
};
for (const [name, x, z, yaw, pitch, hour] of PLACES) {
  await page.evaluate(([px, pz, y, pt, h]) => {
    const g = window.__game;
    window.__scene = g.scene;
    g.session.sim.hours = h;
    g.player.respawn(px, pz);
    g.input.yaw = (y * Math.PI) / 180; g.input.pitch = pt; g.player.facing = g.input.yaw;
    g.cameraRig.smooth = null;
  }, [x, z, yaw, pitch, hour]);
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => new Promise((ok) => {
    const { info } = window.__renderer;
    info.autoReset = false; info.reset();
    requestAnimationFrame(() => requestAnimationFrame(() => { const r = { llamadas: info.render.calls / 2, triangulos: Math.round(info.render.triangles / 2000) + 'k' }; info.autoReset = true; ok(r); }));
  }));
  const go = async () => { await page.evaluate(() => { window.__cpu.length = 0; }); const m = await measure(page, 2.5); m.cpu = +(await page.evaluate(() => { const c = [...window.__cpu].sort((a, b) => a - b); return c[c.length >> 1]; })).toFixed(2); return m; };
  const base = await go();
  console.log(name, JSON.stringify({ ...base, ...info }));
  if (parts) for (const [k, fn] of Object.entries(OFF)) {
    if (k === 'aldea') continue;
    await page.evaluate(`(${fn})(window, false)`); await page.waitForTimeout(300);
    const m = await go();
    await page.evaluate(`(${fn})(window, true)`); await page.waitForTimeout(300);
    console.log(`   sin ${k}: ${m.media} (ahorra ${(base.media - m.media).toFixed(2)}), cpu ${m.cpu}`);
  }
}
console.log('errores', JSON.stringify([...new Set(errors)]));
await browser.close(); await web.close(); process.exit(0);
