// Los avisos del grupo (V, o cruceta arriba) entre dos navegadores: señalar un enemigo, un cofre y un sitio, contestar,
// saludar y pedir ayuda. Fotos de lo que ve cada una y si el primer aviso para la imagen. Usa INVISIBLE=1.
import path from 'node:path';
import { startGameServer, openBrowser, openPage, measure, OUT } from './comun.mjs';
import { PLACES } from '../../src/sim/places-data.js';
import { chestSpot } from '../../src/sim/places.js';

const web = await startGameServer();
const browser = await openBrowser({ uncapped: false, width: 1600, height: 900 });
const size = { width: 1600, height: 900 };
const errors = [];
let bad = 0;
const check = (ok, what, extra = '') => { if (!ok) bad++; console.log(ok ? 'bien ' : 'FALLO', what, extra); };
const shot = (p, name) => p.screenshot({ path: path.join(OUT, `avisos-${name}.jpg`), type: 'jpeg', quality: 88 });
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

const { sim } = web.server.rooms.get(code);
sim.hours = 10;
sim.enemies = [];
sim.spawns = [];
const [ada, bea] = [...sim.players.values()];
const put = async (x, z, bx = x + 2.5, bz = z + 1.5) => { ada.respawn(x, z); bea.respawn(bx, bz); await a.waitForTimeout(900); };
// mirar hacia un punto, con la cámara de verdad
const look = async (p, x, y, z) => {
  for (let i = 0; i < 4; i++) {
    await p.evaluate(([tx, ty, tz]) => {
      const g = window.__game;
      const c = g.camera.position;
      g.input.yaw = Math.atan2(-(tx - c.x), -(tz - c.z));
      g.input.pitch = Math.max(-1.1, Math.min(0.7, Math.atan2(ty - c.y, Math.hypot(tx - c.x, tz - c.z))));
    }, [x, y, z]);
    await p.waitForTimeout(250);
  }
};
const calls = (p) => p.evaluate(() => [0, 1, 2, 3].map((i) => document.getElementById(`call-${i}`)).filter((e) => !e.hidden).map((e) => e.textContent.trim()));
const says = async (p, re, what) => { const list = await calls(p); check(list.some((t) => re.test(t)), what, JSON.stringify(list)); };

check(/V avisar al grupo/.test(await a.textContent('#help')), 'la ayuda de teclas lo dice', await a.textContent('#help'));

// un lobo a lo lejos
await put(-60, 100);
const wolf = sim.addEnemy('lobo', -60, 132);
await a.waitForTimeout(500);
await look(a, wolf.pos.x, wolf.pos.y + 0.5, wolf.pos.z);
await look(b, wolf.pos.x, wolf.pos.y + 2, wolf.pos.z);
const timing = measure(b, 2);
await a.waitForTimeout(400);
await a.keyboard.press('v');
await a.waitForTimeout(700);
await says(b, /^Ada: ¡Cuidado, un lobo de ceniza! · \d+ m$/, 'Bea ve el aviso del lobo');
await says(a, /^¡Cuidado, un lobo/, 'y Ada, que ha salido');
await shot(b, 'lobo');
await shot(a, 'lobo-quien-avisa');
const first = await timing;
check(first.peor < 50, 'el primer aviso no para la imagen', JSON.stringify(first));
check(/pulsa V para contestar/.test(await b.textContent('#toast')), 'la primera vez se explica cómo contestar');
// Bea contesta apuntando a la señal
await look(b, wolf.pos.x, wolf.pos.y + 1.5, wolf.pos.z);
await b.keyboard.press('v');
await b.waitForTimeout(500);
await look(a, bea.pos.x, bea.pos.y + 1.5, bea.pos.z);
await says(a, /^Bea: ¡Voy, Ada!/, 'Ada ve que Bea va');
await shot(a, 'voy');
sim.enemies = [];
await a.waitForTimeout(5000);
check((await calls(b)).length === 0, 'sin el lobo no queda señal', JSON.stringify(await calls(b)));

// un cofre de un lugar perdido
const c = chestSpot(PLACES[0]);
await put(c.x + 9, c.z + 3);
await look(a, c.x, c.y + 0.4, c.z);
await a.keyboard.press('v');
await a.waitForTimeout(600);
await look(b, c.x, c.y + 0.6, c.z);
await says(b, /^Ada: ¡Un cofre!/, 'el cofre');
await shot(b, 'cofre');

// un sitio, y un saludo
await put(10, 62);
await look(a, 0, 1, 90);
await a.keyboard.press('v');
await a.waitForTimeout(600);
await says(b, /^Ada: ¡Aquí!/, 'un sitio');
await a.waitForTimeout(8500);
await look(a, bea.pos.x, bea.pos.y + 1, bea.pos.z);
await a.keyboard.press('v');
await b.waitForTimeout(300);
await look(b, ada.pos.x, ada.pos.y + 1.5, ada.pos.z);
await says(b, /^Ada: ¡Eh, Bea!/, 'un saludo');
await shot(b, 'saludo');

// Ada cae y pide ayuda
sim.hurtPlayer(ada, 99, 0, 0, { force: true, push: false });
await a.waitForTimeout(700);
check(/V para pedir ayuda/.test(await a.textContent('#fallen-text')), 'en el suelo se lee cómo pedirla', await a.textContent('#fallen-text'));
await b.waitForTimeout(300);
await a.keyboard.press('v');
await b.waitForTimeout(600);
await says(b, /^Ada: ¡Ayuda!/, 'la petición de ayuda');
await shot(b, 'ayuda');
await shot(a, 'caida');
check((await calls(a)).length === 0, 'a quien ha caído no le tapa nada', JSON.stringify(await calls(a)));

console.log(bad ? `FALLOS: ${bad}` : 'todo bien', '· errores', JSON.stringify([...new Set(errors)]));
await browser.close();
await web.close();
process.exit(bad || errors.length ? 1 : 0);
