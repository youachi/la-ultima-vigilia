// Los caseríos en línea: dos personas en la misma sala, cada una en un caserío, ven encendidas las mismas ventanas y oyen a los suyos.
//   INVISIBLE=1 node tests/navegador/caserios-en-linea.mjs
import path from 'node:path';
import { startGameServer, openBrowser, openPage, OUT } from './comun.mjs';
import { HAMLETS } from '../../src/sim/hamlets-data.js';

const web = await startGameServer();
const size = { width: 1100, height: 640 };
const browser = await openBrowser(size);
const errors = [];
let bad = 0;
const check = (ok, text) => { console.log(ok ? '✔' : '✖', text); if (!ok) bad++; };
const a = await openPage(browser, web.url, { ...size, errors });
await a.page.click('#btn-online');
await a.page.fill('#online-name', 'Ana');
await a.page.click('#btn-create');
await a.page.waitForFunction(() => window.__game.state === 'lobby');
const b = await openPage(browser, `${await a.page.evaluate(() => window.__online.link)}&debug`, { ...size, errors });
await b.page.fill('#online-name', 'Berto');
await b.page.click('#btn-join');
await b.page.waitForFunction(() => window.__game.state === 'lobby');
await a.page.click('#btn-start');
for (const p of [a, b]) await p.page.waitForFunction(() => window.__game.state === 'play', null, { timeout: 20000 });

const { sim } = [...web.server.rooms.values()][0];
sim.enemies = [];
sim.hurtPlayer = () => false;
const homes = (p, town) => p.page.evaluate((t) => window.__game.world.village.homes.get(t).list.map((o) => [o.h.id, +o.light.toFixed(2), o.door.open > 0.05]), town);
const go = (hours, rain, places) => {
  sim.timeSpeed = 1;
  sim.passTime(hours);
  sim.timeSpeed = 0;
  sim.weather.level = rain ? 1 : 0;
  for (const n of sim.npcs) n.spot = null;
  [...sim.players.values()].forEach((p, i) => { const h = HAMLETS.find((q) => q.id === places[i][0]); p.respawn(h.x + places[i][1], h.z + places[i][2]); });
};
const heard = (p) => p.page.waitForFunction(() => document.getElementById('overheard').classList.contains('show'), null, { timeout: 9000 }).then(() => p.page.textContent('#overheard'), () => null);

go(18, 0, [['eras', 2.5, 4.5], ['boca', 2.5, 4.5]]);
const said = await Promise.all([heard(a), heard(b)]);
check(said[0] && said[1] && said[0] !== said[1], `cada uno oye lo suyo: ${said.join(' / ')}`);

go(21, 0, [['portazgo', 2, 3], ['portazgo', 3.5, 3]]);
await a.page.waitForTimeout(3500);
const [na, nb] = [await homes(a, 'portazgo'), await homes(b, 'portazgo')];
check(JSON.stringify(na) === JSON.stringify(nb), 'los dos ven las mismas ventanas');
check(na.filter(([, l]) => l > 0.9).length === 3 && na.every(([, , open]) => !open), `tres casas con luz, la cuadra a oscuras y todo cerrado: ${JSON.stringify(na)}`);
await a.page.screenshot({ path: path.join(OUT, 'caserio-en-linea.jpg'), type: 'jpeg', quality: 85 });

go(9.5, 0, [['colmenar', 3, 9], ['colmenar', 1, 9]]);
await a.page.waitForTimeout(2500);
const day = await homes(b, 'colmenar');
check(day.find(([id]) => id === 'colmenar-cera')[2], `Lucio trabaja con la puerta abierta: ${JSON.stringify(day)}`);
check(!errors.length, `errores ${JSON.stringify([...new Set(errors)])}`);
await browser.close();
await web.close();
process.exit(bad ? 1 : 0);
