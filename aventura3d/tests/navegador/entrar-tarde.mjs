// Entrar en una partida ya empezada, con dos navegadores: dónde aparece quien llega, qué lee y si ve por dónde anda el
// grupo. Con SOLO_MIRAR=1 no comprueba nada: solo cuenta y hace las fotos. Usa INVISIBLE=1.
import path from 'node:path';
import { startGameServer, openBrowser, openPage, OUT } from './comun.mjs';
import { DUNGEON as D, inDungeon } from '../../src/sim/dungeon-data.js';

const look = process.env.SOLO_MIRAR === '1';
const web = await startGameServer();
const browser = await openBrowser({ uncapped: false, width: 1600, height: 900 });
const size = { width: 1600, height: 900 };
const errors = [];
let bad = 0;
const check = (ok, what, extra = '') => { if (!ok && !look) bad++; console.log(ok ? 'bien ' : 'FALLO', what, extra); };
const shot = (p, name) => p.screenshot({ path: path.join(OUT, `tarde-${look ? 'antes-' : ''}${name}.jpg`), type: 'jpeg', quality: 88 });
const enter = async (name, code) => {
  const { page, context } = await openPage(browser, web.url, { ...size, errors });
  await page.click('#btn-online');
  await page.fill('#online-name', name);
  if (code) await page.fill('#online-code', code);
  await page.click(code ? '#btn-join' : '#btn-create');
  return { page, context };
};
const playing = (p) => p.waitForFunction(() => window.__game.state === 'play', null, { timeout: 20000 });
const seen = (p) => p.evaluate(() => ({
  tarjeta: document.getElementById('card').classList.contains('show') ? `${document.getElementById('card-title').textContent} | ${document.getElementById('card-text').textContent}` : '',
  aviso: document.getElementById('toast').classList.contains('show') ? document.getElementById('toast').textContent : '',
  mision: document.getElementById('quest-text').textContent,
  grupo: document.getElementById('team').textContent,
  marcas: [0, 1, 2, 3].map((i) => document.getElementById(`mark-${i}`)).filter((e) => !e.hidden).map((e) => e.textContent.trim()),
}));

const { page: a } = await enter('Ada');
await a.waitForSelector('#lobby-screen:not([hidden])');
const code = await a.textContent('#lobby-code');
await a.click('#btn-start');
await playing(a);
const { sim } = web.server.rooms.get(code);
const [ada] = [...sim.players.values()];
sim.hours = 10;
sim.enemies = [];
sim.spawns = [];
sim.talked.add('ilen');
const DONE = ['cripta', 'limpio:nido', 'llave', 'abierta:cerradura', 'abierta:bloques', 'arco', 'abierta:ojo', 'abierta:llamas', 'bombas', 'rota:grieta', 'llave-grande', 'jefe-vencido', 'luz', 'faro'];
for (const f of DONE) sim.setFlag(f);

const arrive = async (name, where) => {
  const { page, context } = await enter(name, code);
  await playing(page);
  await page.waitForTimeout(1200);
  const p = [...sim.players.values()].at(-1);
  const d = Math.hypot(p.pos.x - ada.pos.x, p.pos.z - ada.pos.z);
  console.log(`-- ${where}: a ${d.toFixed(1)} m`, JSON.stringify(await seen(page)));
  await shot(page, where);
  return { page, context, p, d };
};
const away = async (g) => { await g.context.close(); for (const m of [...web.server.rooms.get(code).members.values()]) if (m.player === g.p) web.server.rooms.get(code).leave(m); };

// Ada, lejos de todo, por el campo
ada.respawn(-60, 100);
await a.waitForTimeout(500);
let g = await arrive('Bea', 'campo');
check(g.d < 8, 'aparece al lado');
let s = await seen(g.page);
check(/Ada/.test(s.tarjeta) && /faro/.test(s.tarjeta), 'la tarjeta dice con quién y qué ha pasado', s.tarjeta);
await shot(a, 'campo-ada');
await away(g);

// Ada, en la cripta: a la entrada de la suya, y con una señal hacia ella
ada.respawn(D.boss.x, D.boss.z);
await a.waitForTimeout(500);
g = await arrive('Cloe', 'cripta');
check(inDungeon(g.p.pos.x), 'aparece en la cripta');
s = await seen(g.page);
check(s.marcas.some((t) => /^Ada · \d+ m$/.test(t)), 'una señal lleva hasta ella', JSON.stringify(s.marcas));
g.p.respawn(ada.pos.x + 2, ada.pos.z + 2);
await g.page.waitForTimeout(1200);
ada.respawn(ada.pos.x, ada.pos.z + 14);
await g.page.waitForTimeout(1200);
s = await seen(g.page);
check(s.marcas.length === 0, 'al llegar a ella se quita y no vuelve', JSON.stringify(s.marcas));
await away(g);

// Ada, rodeada: a la hoguera más cercana
ada.respawn(120, 256);
for (let i = 0; i < 3; i++) sim.addEnemy('lobo', 126 + i * 2, 262);
await a.waitForTimeout(300);
g = await arrive('Dora', 'pelea');
check(g.d > 16, 'no aparece en mitad de una pelea');
s = await seen(g.page);
check(s.marcas.some((t) => /^Ada/.test(t)), 'pero ve por dónde está', JSON.stringify(s.marcas));

// recargar la página no lo cuenta otra vez
await g.page.reload();
await g.page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 60000 });
await playing(g.page);
await g.page.waitForTimeout(1200);
s = await seen(g.page);
check(!s.tarjeta, 'al volver de recargar no se repite', s.tarjeta);

console.log(bad ? `FALLOS: ${bad}` : 'todo bien', '· errores', JSON.stringify([...new Set(errors)]));
await browser.close();
await web.close();
process.exit(bad || errors.length ? 1 : 0);
