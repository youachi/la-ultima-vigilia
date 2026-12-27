// El candelero de la plaza en un navegador: de día, a medias, con la aldea velando y la vela de más. Usa INVISIBLE=1.
//   INVISIBLE=1 node tests/navegador/velas.mjs [calidad]
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const { page, errors, close } = await openGame({ width: 1920, height: 1080 });
await page.evaluate((q) => localStorage.setItem('tavi-calidad', q), process.argv[2] ?? 'alta');
await page.reload();
await page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
let bad = 0;
const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'bien ' : 'FALLO', text); };
const shot = (name) => page.screenshot({ path: path.join(OUT, `velas-${name}.jpg`), type: 'jpeg', quality: 88 });
const stage = async ([x, z], [tx, tz], hour, pitch = -0.12, turn = 0.2) => {
  await page.evaluate(([px, pz, dx, dz, h, pt, tn]) => {
    const g = window.__game;
    if (g.state !== 'play') g.setState('play');
    const { sim } = g.session;
    if (sim.hours !== h) for (const n of sim.npcs) n.spot = null; // ya donde les toca, no de camino
    sim.hours = h;
    sim.timeSpeed = 0;
    sim.hurtPlayer = () => false;
    g.player.respawn(px, pz);
    g.input.yaw = g.player.facing = Math.atan2(-(dx - px), -(dz - pz)) + tn;
    g.input.pitch = pt;
    g.cameraRig.smooth = null;
  }, [x, z, tx, tz, hour, pitch, turn]);
  await page.waitForTimeout(3000); // la luz ambiental se rehace cada 2,5 s
};
const frames = (seconds) => page.evaluate((s) => new Promise((done) => {
  const t = [];
  let last = performance.now();
  const end = last + s * 1000;
  const f = (n) => { t.push(n - last); last = n; if (n < end) requestAnimationFrame(f); else { t.sort((a, b) => a - b); done([t[t.length >> 1], t[Math.floor(t.length * 0.95)]].map((v) => Math.round(v * 100) / 100)); } };
  requestAnimationFrame(f);
}), seconds);
const candles = () => page.evaluate(() => window.__game.session.candles);
const FRONT = [[-5.9, 29.7], [-7.5, 29.7]];

await stage([2, 34], [-7.5, 29.7], 22);
const without = await frames(3);
await page.evaluate(() => { const { sim } = window.__game.session; sim.setFlag('aldea:candelero'); sim.coins = 30; });
await stage(...FRONT, 11);
await shot('dia');
await stage(...FRONT, 22);
await page.keyboard.press('KeyE');
await page.waitForTimeout(900);
if (await candles() !== 1) { // sin la primera no hay nada más que mirar
  console.log(await page.evaluate(() => { const g = window.__game; return JSON.stringify([g.state, g.player.pos, g.session.hours, g.coins, [...g.session.flags], document.getElementById('hint')?.textContent]); }));
  await shot('primera');
  await close();
  process.exit(1);
}
check(await candles() === 1, 'E enciende una vela');
await shot('primera');
for (let i = 0; i < 8; i++) { await page.keyboard.press('KeyE'); await page.waitForTimeout(110); }
await page.waitForTimeout(900);
check(await candles() === 9, 'y otra cada vez que se pulsa');
await shot('nueve');
for (let i = 0; i < 10; i++) { await page.keyboard.press('KeyE'); await page.waitForTimeout(110); }
check(await candles() === 19 && await page.evaluate(() => window.__game.coins === 11), 'las diecinueve, por diecinueve monedas');
await stage([-4.3, 29.5], [-7.5, 29.7], 22, -0.15, 0.1);
await page.waitForFunction(() => window.__game.npcs.every((n) => n.chatting), null, { timeout: 40000 });
await page.waitForTimeout(3500);
await shot('velando');
const lit = await (async () => { await stage([2, 34], [-7.5, 29.7], 22); return frames(3); })();
await shot('de-lejos');
await stage([-4.3, 29.5], [-7.5, 29.7], 22, -0.15, 0.1);
await page.waitForFunction(() => window.__game.session.candles === 20, null, { timeout: 60000 });
await page.waitForTimeout(700);
check(await page.evaluate(() => window.__game.player.maxHp === 8), 'un corazón más');
await shot('veinte');
await stage(...FRONT, 22, -0.45, 0.5);
await page.waitForTimeout(3000);
await shot('suelo');
console.log('ms por imagen [mediana, p95] sin candelero', without, 'velando', lit);
console.log(bad ? `FALLOS: ${bad}` : 'bien', '· errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(bad || errors.length ? 1 : 0);
