// Que nadie se pierda: el mapa, los encargos y los avisos, a 1280×720 y 1920×1080.
//   INVISIBLE=1 node tests/navegador/orientacion.mjs [prefijo de las fotos]
import path from 'node:path';
import { startGameServer, openBrowser, openPage, OUT } from './comun.mjs';

const tag = process.argv[2] ?? 'orientacion';
const web = await startGameServer();
const browser = await openBrowser({ uncapped: false, width: 1920, height: 1080 });
for (const [width, height] of [[1280, 720], [1920, 1080]]) {
  const { page, context, errors } = await openPage(browser, web.url, { width, height });
  const shot = (name) => page.screenshot({ path: path.join(OUT, `${tag}-${height}-${name}.jpg`), type: 'jpeg', quality: 88 });
  const map = async (name) => { await page.keyboard.press('m'); await page.waitForTimeout(500); await shot(name); await page.keyboard.press('Escape'); await page.waitForTimeout(400); };
  await page.click('#btn-new');
  await page.waitForTimeout(1500);
  await shot('1-empieza');
  await map('2-mapa-nuevo');
  await page.evaluate(() => { const { sim } = window.__game.session; sim.talked.add('ilen'); sim.enemies = sim.enemies.filter((e) => e.pos.x > 1500); });
  await page.waitForTimeout(700);
  await map('3-mapa-tras-aldren');
  await page.evaluate(() => {
    const { sim } = window.__game.session;
    for (const id of ['brisa', 'odon', 'mirta', 'nilo', 'rufina', 'nerea']) sim.talked.add(id);
    for (const n of ['Los Rediles', 'Tala Honda', 'Las Albarradas', 'La Vaguada', 'El Portazgo', 'Las Eras', 'Carboneras', 'El Colmenar', 'Huertas Viejas', 'Los Salgueros', 'Peñalba', 'Boca del Arlan', 'El Rompiente', 'Los Tejos', 'La Rambla', 'Las Salinas']) sim.setFlag(`visto:${n}`);
  });
  await page.waitForTimeout(500);
  await map('4-mapa-caserios');
  await page.evaluate(async () => {
    const { sim } = window.__game.session;
    for (const n of ['Ruinas del Vigía', 'Colina del Faro', 'Santuario de las Campanas', 'Faro de Poniente', 'Meseta Yerma', 'Torre de los Caídos', 'Círculo de los Juramentos', 'Lago Hondo', 'Laguna Fría', 'Lago de los Ahogados', 'Campos de Halmar', 'Pico Velado', 'Riscos Quebrados', 'Bosque Viejo', 'Bosque de Umbría', 'El Fogón', 'Cordillera Blanca', 'Colinas Pardas']) sim.setFlag(`visto:${n}`);
    for (const n of [ 'norte', 'pinar', 'joren', 'cumbre', 'este', 'riscos', 'vado', 'costa', 'hondo', 'sur']) { sim.setFlag(`lugar:campo-${n}`); sim.setFlag(`hoguera:campo-${n}`); }
    for (const n of ['perpetua', 'alondra', 'atalaya-norte', 'atalaya-este', 'cueva-eco', 'tumbas-rio', 'granja-alta', 'granja-seca']) sim.setFlag(`lugar:${n}`);
    sim.setFlag('arco'); sim.setFlag('bombas');
    window.__game.marks.follow('mapa');
  });
  await page.waitForTimeout(6000);
  await map('5-mapa-lleno');
  await page.keyboard.press('m');
  await page.waitForTimeout(300);
  const [fx, fy] = await page.evaluate(() => { const r = document.getElementById('map-canvas').getBoundingClientRect(); return [r.left + ((430 + 660) / 1320) * r.width, r.top + ((-340 + 660) / 1320) * r.height]; });
  await page.mouse.move(fx, fy);
  await page.waitForTimeout(200);
  await shot('5b-senalando');
  // lo que cuesta redibujar el mapa entero al pasar el ratón de una cosa a otra
  const ms = await page.evaluate(([x, y]) => {
    const c = document.getElementById('map-canvas');
    const t = performance.now();
    for (let i = 0; i < 20; i++) c.dispatchEvent(new MouseEvent('mousemove', { clientX: i % 2 ? x : 5, clientY: y }));
    return ((performance.now() - t) / 20).toFixed(1);
  }, [fx, fy]);
  console.log(`${height}: el mapa se redibuja en ${ms} ms`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // jugando con todo a la vez
  await page.evaluate(async () => { const g = window.__game; g.hints.stepT = 999; g.session.sim.meat = 3; g.player.respawn(118, 236); });
  await page.waitForTimeout(700);
  await page.evaluate(() => { const g = window.__game; const s = g.goal; g.input.yaw = Math.atan2(-(s.x - g.player.pos.x), -(s.z - g.player.pos.z)); });
  await page.waitForTimeout(500);
  await shot('6-jugando-todo');
  await page.evaluate(() => { const g = window.__game; g.input.yaw += 2; g.session.sim.talked.delete('nerea'); });
  await page.waitForTimeout(600);
  await page.evaluate(() => { window.__game.session.sim.talked.add('nerea'); });
  await page.waitForTimeout(900);
  await shot('7-aviso-y-flecha');
  // el camino a la cripta entra por el hueco del muro
  await page.evaluate(() => { const g = window.__game; g.player.respawn(-7, -52); g.input.yaw = 0.1; });
  await page.waitForTimeout(1500);
  await shot('8-entrada-ruinas');
  console.log(height, errors);
  await context.close();
}
await browser.close();
await web.close();
