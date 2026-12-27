// El asalto a la aldea: la hoguera cuando dan la alarma, Bram en el yunque, las criaturas llegando por
// cada lado, los lobos y la Abuela plantando cara. Mide el tiempo por imagen antes y durante. Usa INVISIBLE=1.
//   INVISIBLE=1 node tests/navegador/asalto.mjs
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const { page, errors, close } = await openGame({ width: 1600, height: 900 });
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
let bad = 0;
const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'bien ' : 'FALLO', text); };
const look = (from, to) => page.evaluate(([[x, z], [tx, tz]]) => {
  const g = window.__game;
  if (g.state !== 'play') g.setState('play');
  g.player.respawn(x, z);
  g.player.calm = 1e6;
  g.input.yaw = g.player.facing = Math.atan2(-(tx - x), -(tz - z)) + 0.2; // que Maren no lo tape
  g.input.pitch = -0.1;
  g.cameraRig.smooth = null;
}, [from, to]);
const start = (i, faro = false) => page.evaluate(async ([n, f]) => {
  const { sim } = window.__game.session;
  sim.setFlag('cripta');
  if (f) sim.setFlag('faro');
  sim.passTime(18.95);
  await new Promise((r) => setTimeout(r, 1500));
  sim.raid.giveUp(sim);
  sim.raid.start(sim, (await window.__raids)[n]);
}, [i, faro]);
const shot = (name) => page.screenshot({ path: path.join(OUT, `asalto-${name}.jpg`), type: 'jpeg', quality: 88 });
const frames = (seconds) => page.evaluate((s) => new Promise((done) => {
  const t = [];
  let last = performance.now();
  const end = last + s * 1000;
  const f = (n) => { t.push(n - last); last = n; if (n < end) requestAnimationFrame(f); else { t.sort((a, b) => a - b); done([t[t.length >> 1], t[Math.floor(t.length * 0.95)]].map((v) => Math.round(v * 100) / 100)); } };
  requestAnimationFrame(f);
}), seconds);
const { RAIDS } = await import('../../src/sim/raid.js');
await page.evaluate((r) => { window.__raids = r; }, RAIDS);

await page.evaluate(() => window.__game.session.sim.passTime(18.9));
await look([5, 33.5], [19, 32]);
await page.waitForTimeout(2500);
console.log('por imagen, antes (mediana y p95):', await frames(4));
await start(0);
await page.waitForTimeout(2200);
check(/yunque/.test(await page.textContent('#toast')), 'sale el aviso');
check(await page.evaluate(() => document.getElementById('overheard').classList.contains('show')), 'se oye a un vecino');
await shot('alarma');
console.log('por imagen, durante:', await frames(4));
await look([3, 26], [6, 21.4]);
await page.waitForTimeout(1500);
await shot('yunque');
await page.waitForFunction(() => { const s = window.__game.session.sim; return s.raid.foes.filter((e) => Math.hypot(e.pos.x - 19, e.pos.z - 34) < 11).length >= 2; }, null, { timeout: 90000 }).catch(() => check(false, 'no llegan'));
await look([12, 33], [24, 35]);
await page.waitForTimeout(700);
await shot('granero');
await page.evaluate(() => { const s = window.__game.session.sim; for (const e of [...s.raid.foes]) while (!e.dead) { e.flash = 0; s.hitEnemy(e, 9, e.pos.x, e.pos.z + 1, 'sword', window.__game.player); } });
await page.waitForTimeout(900);
check(/monedas para ti/.test(await page.textContent('#toast')), 'dan las gracias');
await shot('vencidas');
await look([-23, 29.5], [-40, 27]);
await start(1, true);
await page.waitForTimeout(4200);
await shot('lobos');
// la Abuela (sim/ram.js): sale, escarba, embiste y vuelve
await page.evaluate(() => { const { sim } = window.__game.session; for (const id of ['zarza', 'pizca', 'abuela']) sim.flags.add(`cabra:${id}`); });
await look([-6, 45], [-7, 36]);
await page.waitForTimeout(1500);
await start(0);
await page.waitForTimeout(700);
await shot('abuela-sale');
await look([9, 31], [14, 35.5]);
const wait = (mode) => page.waitForFunction((m) => window.__game.session.ram.mode === m, mode, { timeout: 90000, polling: 30 }).then(() => true, () => false);
// de lado, siempre a la misma distancia de ella
const side = () => page.evaluate(() => {
  const g = window.__game;
  const { pos, facing } = g.session.ram;
  const a = facing + 1.5;
  g.player.respawn(pos.x - Math.sin(a) * 3.4, pos.z - Math.cos(a) * 3.4);
  g.player.calm = 1e6;
  g.input.yaw = g.player.facing = a + Math.PI + 0.45;
  g.input.pitch = -0.12;
  g.input.zoom = 3.4;
  g.cameraRig.smooth = null;
});
check(await wait('escarba'), 'la Abuela se fija en uno');
await side();
await page.waitForTimeout(350);
await shot('abuela-escarba');
check(await wait('embiste'), 'embiste');
await page.waitForTimeout(120);
await shot('abuela-embiste');
await page.waitForFunction(() => window.__game.session.flags.has('abuela:embiste'), null, { timeout: 60000, polling: 20 }).catch(() => check(false, 'no acierta'));
await page.waitForTimeout(150);
await shot('abuela-golpe');
check(/Abuela ha embestido/.test(await page.textContent('#toast')), 'se explica la primera vez');
console.log('por imagen, con la Abuela:', await frames(4));
await page.evaluate(() => { const s = window.__game.session.sim; s.raid.giveUp(s); });
await page.waitForFunction(() => !window.__game.session.ram.out, null, { timeout: 15000 }).catch(() => check(false, 'no vuelve'));
// cómo caen los tres que pueden bajar
await look([0, 48], [0, 40]);
await page.evaluate(() => {
  const { sim } = window.__game.session;
  window.__fallen = ['slime', 'crab', 'lobo'].map((type, i) => sim.addEnemy(type, -1.4 + i * 2.2, 44.5));
});
await page.waitForTimeout(500);
await page.evaluate(() => { const { sim } = window.__game.session; for (const e of window.__fallen) { sim.ram.butt(sim, e); e.kbX = e.kbZ = 0; } });
await page.waitForTimeout(800);
await shot('caidos');
await page.waitForTimeout(1700);
check(await page.evaluate(() => { const g = window.__game; return window.__fallen.every((e) => Math.abs(g.view.enemies.get(e.id).root.rotation.z) < 0.01); }), 'se levantan');
await page.evaluate(() => { for (const e of window.__fallen) e.dead = true; });
await look([-4, 45], [-6, 38]);
await page.waitForTimeout(1200);
await shot('abuela-casa');
console.log(bad ? `FALLOS: ${bad}` : 'bien', '· errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(bad || errors.length ? 1 : 0);
