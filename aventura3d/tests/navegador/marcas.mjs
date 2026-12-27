// Las marcas del mapa: señalar un encargo, pinchar en un sitio, verlas entre dos y con el mando, y lo que
// se lee al terminar la historia. Usa INVISIBLE=1.
import path from 'node:path';
import { startGameServer, openBrowser, openPage, OUT } from './comun.mjs';
import { MAIN_QUEST } from '../../src/sim/quests-data.js';

const web = await startGameServer();
const browser = await openBrowser({ uncapped: false, width: 1600, height: 900 });
const size = { width: 1600, height: 900 };
const { page, errors } = await openPage(browser, web.url, size);
let bad = 0;
const check = (ok, what, extra = '') => { if (!ok) bad++; console.log(ok ? 'bien ' : 'FALLO', what, extra); };
const shot = (p, name) => p.screenshot({ path: path.join(OUT, `marcas-${name}.jpg`), type: 'jpeg', quality: 88 });
// punto de la pantalla donde cae (x, z) en el mapa
const onMap = (p, x, z) => p.evaluate(([wx, wz]) => {
  const c = document.getElementById('map-canvas');
  const r = c.getBoundingClientRect();
  return [r.left + c.clientLeft + ((wx + 660) / 1320) * c.clientWidth, r.top + c.clientTop + ((wz + 660) / 1320) * c.clientHeight];
}, [x, z]);
const mine = (p) => p.evaluate(() => window.__game.marks.mine);
const label = (p, id) => p.evaluate((i) => { const e = document.getElementById(i); return e.hidden ? null : e.textContent.trim(); }, id);

// ---------- a solas ----------
await page.keyboard.press('Enter');
await page.waitForTimeout(500);
await page.evaluate(() => {
  const g = window.__game;
  const { sim } = g.session;
  for (const id of ['odon', 'mirta', 'nilo', 'brisa']) sim.talked.add(id);
  for (const f of ['visto:Torre de los Caídos', 'visto:Colina del Faro', 'visto:Lago de los Ahogados']) sim.setFlag(f);
  sim.enemies = sim.enemies.filter((e) => e.pos.x > 1500);
  g.player.respawn(10, 62);
});
await page.keyboard.press('m');
await page.waitForTimeout(700);
await page.click('[data-quest="tesoros"]');
await page.waitForTimeout(700);
check(await page.evaluate(() => window.__game.marks.quest?.id) === 'tesoros', 'el botón señala el encargo');
check(await page.evaluate(() => document.activeElement.dataset.quest) === 'tesoros', 'el botón sigue elegido al rehacer la lista');
await shot(page, 'mapa-encargo');
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
const aim = () => page.evaluate(() => { const g = window.__game; const s = g.marks.spot; g.input.yaw = Math.atan2(-(s.x - g.player.pos.x), -(s.z - g.player.pos.z)) + 0.15; g.input.pitch = -0.1; });
await aim();
await page.waitForTimeout(1200);
check(/reliquias.*0\/4/.test(await label(page, 'quest-mark') ?? ''), 'se lee bajo el objetivo', await label(page, 'quest-mark'));
check(/^\d+ m$/.test(await label(page, 'mark-0') ?? ''), 'y sale en pantalla', await label(page, 'mark-0'));
await shot(page, 'jugando');

await page.keyboard.press('m');
await page.waitForTimeout(500);
await page.mouse.click(...await onMap(page, 65, 94)); // cerca del faro: se pega a él
check(JSON.stringify(await mine(page)) === '{"x":60,"z":90}', 'pinchar cerca de un lugar visto lo marca justo', JSON.stringify(await mine(page)));
check(await page.evaluate(() => window.__game.marks.quest) === null, 'y deja de seguir el encargo');
await page.waitForTimeout(600);
await shot(page, 'mapa-sitio');
const [mx, my] = await onMap(page, 60, 90);
await page.mouse.click(mx, my - 8);
check(await mine(page) === null, 'pinchar en la marca la quita');
await page.mouse.click(...await onMap(page, 0, 36)); // la hoguera de la plaza está al lado
check(await page.evaluate(() => window.__game.state) === 'play' || await mine(page) !== null, 'en una hoguera se viaja; al lado, se marca');

// terminada la historia
await page.evaluate((steps) => {
  const g = window.__game;
  if (g.state !== 'play') g.setState('play');
  const { sim } = g.session;
  sim.talked.add('ilen');
  for (const { done } of steps) if (done.flag) sim.setFlag(done.flag);
  sim.passTime(11);
  g.player.respawn(10, 62);
}, MAIN_QUEST.steps);
await page.waitForTimeout(6500);
check(/^Quedan 5\sencargos/.test(await label(page, 'quest-help') ?? ''), 'el objetivo dice lo que queda', await label(page, 'quest-help'));
await shot(page, 'despues');
await page.keyboard.press('m');
await page.waitForTimeout(700);
await shot(page, 'mapa-despues');

// ---------- entre dos ----------
const a = (await openPage(browser, web.url, { ...size, errors })).page;
const b = (await openPage(browser, web.url, { ...size, errors })).page;
await a.click('#btn-online');
await a.fill('#online-name', 'Ada');
await a.click('#btn-create');
await a.waitForSelector('#lobby-screen:not([hidden])');
const code = await a.textContent('#lobby-code');
await b.click('#btn-online');
await b.fill('#online-name', 'Bea');
await b.fill('#online-code', code);
await b.click('#btn-join');
await b.waitForSelector('#lobby-screen:not([hidden])');
await a.click('#btn-start');
for (const p of [a, b]) await p.waitForFunction(() => window.__game.state === 'play', null, { timeout: 20000 });
await a.waitForTimeout(800);
await a.keyboard.press('m');
await a.waitForTimeout(500);
await a.mouse.click(...await onMap(a, 60, 90));
await b.waitForTimeout(700);
check(/Ada ha marcado un sitio/.test(await b.textContent('#toast')), 'el otro recibe el aviso', await b.textContent('#toast'));
await b.evaluate(() => { const g = window.__game; g.input.yaw = Math.atan2(-(60 - g.player.pos.x), -(90 - g.player.pos.z)); g.input.pitch = -0.1; });
await b.waitForTimeout(900);
check(/^Ada · \d+ m$/.test(await label(b, 'mark-0') ?? ''), 'y la ve con su nombre', await label(b, 'mark-0'));
await shot(b, 'grupo');
await b.keyboard.press('m');
await b.waitForTimeout(700);
await shot(b, 'grupo-mapa');

// ---------- otro día ----------
await b.keyboard.press('Escape');
const before = JSON.stringify(await mine(a));
await a.reload(); // vuelve a su sitio, con su marca
await a.waitForFunction(() => window.__game?.state === 'play', null, { timeout: 120000 });
await a.waitForTimeout(500);
check(before !== 'null' && JSON.stringify(await mine(a)) === before, 'al recargar en línea, la marca sigue', JSON.stringify(await mine(a)));
await page.evaluate(() => { const g = window.__game; if (g.state !== 'play') g.setState('play'); g.marks.follow('tesoros'); });
await page.waitForTimeout(300);
await page.reload();
await page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });
await page.click('#btn-continue');
await page.waitForTimeout(800);
check(await page.evaluate(() => window.__game.marks.quest?.id) === 'tesoros', 'al continuar a solas, se sigue el mismo encargo', await label(page, 'quest-mark'));

console.log(bad ? `FALLOS: ${bad}` : 'todo bien', '· errores', JSON.stringify([...new Set(errors)]));
await browser.close();
await web.close();
process.exit(bad || errors.length ? 1 : 0);
