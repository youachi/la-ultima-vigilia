// Lo que enseñan los golpes: el aviso de la primera herida y la pantalla de derrota. Usa INVISIBLE=1.
//   INVISIBLE=1 node tests/navegador/lecciones.mjs
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const { page, errors, close } = await openGame({ width: 1280, height: 720 });
let bad = 0;
const check = (ok, what) => { console.log(ok ? 'bien ' : 'FALLO', what); if (!ok) bad++; };
const shot = (n) => page.screenshot({ path: path.join(OUT, `leccion-${n}.jpg`), type: 'jpeg', quality: 85 });
const fits = (id) => page.evaluate((i) => { const b = document.getElementById(i).getBoundingClientRect(); return b.width > 0 && b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight; }, id);
await page.click('#btn-new');
await page.waitForFunction(() => window.__game.state === 'play');
await page.evaluate(() => { const g = window.__game; g.player.respawn(0, 58); g.session.sim.addEnemy('crab', 1.6, 57); });
await page.waitForFunction(() => /cangrejo/.test(document.getElementById('toast').textContent), null, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(400);
await shot('aviso');
check(/pinzas.*\(C\)/.test(await page.textContent('#toast')) && await fits('toast'), 'un cangrejo de verdad te hiere y el aviso lo explica');
check(await fits('help'), 'la ayuda de teclas cabe a 1280');
check(await page.evaluate(() => document.getElementById('saved').getBoundingClientRect().bottom <= document.getElementById('toast').getBoundingClientRect().top), '«Partida guardada» no tapa el aviso');
await page.setViewportSize({ width: 800, height: 420 });
await page.waitForTimeout(300);
check(await fits('help') && await fits('toast'), 'la ayuda y el aviso caben a 800 × 420');
await shot('aviso-bajo');
await page.waitForFunction(() => { const g = window.__game; g.session.sim.hurtPlayer(g.player, 20, 0, 0, { why: 'crab', force: true }); return g.state === 'gameover'; }, null, { timeout: 15000 });
await page.waitForTimeout(500);
check(await fits('go-why') && await fits('btn-retry'), 'la derrota cabe en una ventana baja');
await page.setViewportSize({ width: 1280, height: 720 });
await page.waitForTimeout(300);
await shot('derrota');
console.log(await page.textContent('#go-why'));
await page.click('#btn-retry');
check(await page.evaluate(() => window.__game.state) === 'play', 'se vuelve a jugar');
console.log(bad ? `FALLOS: ${bad}` : 'bien', '· errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(bad || errors.length ? 1 : 0);
