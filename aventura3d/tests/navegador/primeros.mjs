// Los primeros cinco minutos de alguien que llega de nuevas: la apertura entera, hablar con Aldren y
// el camino hasta la cripta, con teclas de verdad y siguiendo la marca. Una foto cada 10 segundos.
//   INVISIBLE=1 node tests/navegador/primeros.mjs
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const { page, errors, close } = await openGame({ width: 1280, height: 720 });
const t0 = Date.now();
const now = () => ((Date.now() - t0) / 1000).toFixed(0).padStart(3);
const seen = () => page.evaluate(() => {
  const on = (id) => { const e = document.getElementById(id); return !e.hidden && getComputedStyle(e).opacity > 0.3 ? e.innerText.replace(/\s+/g, ' ').trim() : ''; };
  const g = window.__game;
  const p = g.player;
  const near = g.enemies.filter((e) => e.hp > 0).map((e) => [Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z), e.type, e.mode, e.hp]).sort((a, b) => a[0] - b[0])[0];
  return { state: g.state, x: p.pos.x, z: p.pos.z, hp: p.hp, hour: g.session.hours, goal: g.goal, near, inside: !!g.inside, prompt: on('prompt'),
    say: ['quest-text', 'quest-help', 'toast', 'card', 'banner', 'overheard', 'help', 'marker', 'dialog'].map((i) => [i, on(i)]).filter((q) => q[1]).map((q) => q.join(': ')).join(' | ') };
});
let shots = 0;
let last = '';
const look = async (why) => {
  const s = await seen();
  if (s.say.replace(/marker.*/, '') !== last) console.log(`${now()} s [${why}] ${s.state} (${s.x.toFixed(0)}, ${s.z.toFixed(0)}) ${s.hour.toFixed(1)} h, vida ${s.hp} · ${s.say}`);
  last = s.say.replace(/marker.*/, '');
  await page.screenshot({ path: path.join(OUT, `primeros-${String(shots++).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 80 });
  return s;
};
await look('título');
await page.evaluate(() => { window.__game.skipIntro = false; }); // con ?debug se la salta
await page.click('#btn-new');
let held = false;
const walk = async (on) => { if (on !== held) { await page.keyboard[on ? 'down' : 'up']('w'); held = on; } };
let next = 0;
let hp = 6;
let hits = 0;
let stuck = 0;
let was = null;
let talked = false;
while (Date.now() - t0 < 300000) {
  const s = await seen();
  if (Date.now() - t0 > next) { await look('cada 10 s'); next = Date.now() - t0 + 10000; }
  if (s.hp < hp) { hits++; console.log(`${now()} s golpe: vida ${s.hp}, cerca ${JSON.stringify(s.near)}`); await look('golpe'); }
  hp = s.hp;
  if (s.inside) { await page.waitForTimeout(1500); await look('cripta'); break; }
  if (s.state === 'gameover') { await look('muerte'); await page.click('#btn-retry').catch(() => {}); }
  if (s.state === 'dialog') { await walk(false); await page.waitForTimeout(1800); if ((await seen()).state === 'dialog') { await look('diálogo'); await page.keyboard.press('e'); } continue; }
  if (s.state !== 'play') { await page.waitForTimeout(200); continue; }
  const fight = s.near && s.near[0] < 3;
  await page.evaluate((f) => {
    const g = window.__game;
    const p = g.player.pos;
    const e = f && g.enemies.filter((q) => q.hp > 0).sort((a, b) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) - Math.hypot(b.pos.x - p.x, b.pos.z - p.z))[0];
    const to = e ? e.pos : g.goal;
    if (to) g.input.yaw = Math.atan2(-(to.x - p.x), -(to.z - p.z));
  }, fight);
  if (/bajar|entrar/i.test(s.prompt) || /hablar con Aldren/i.test(s.prompt) && !talked) { talked ||= /Aldren/.test(s.prompt); await walk(false); await look('aviso'); await page.keyboard.press('e'); await page.waitForTimeout(400); continue; }
  if (fight) { await walk(s.near[0] > 1.6); await page.keyboard.press('j'); await page.waitForTimeout(500); continue; }
  await walk(true);
  stuck = was && Math.hypot(s.x - was.x, s.z - was.z) < 0.2 ? stuck + 1 : 0;
  was = s;
  if (stuck > 40) { console.log('se ha quedado atascada'); break; }
  if (stuck > 3) { console.log(`${now()} s atascada en ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`); await page.keyboard.down(stuck % 8 < 4 ? 'a' : 'd'); await page.waitForTimeout(900); await page.keyboard.up('a'); await page.keyboard.up('d'); }
  await page.waitForTimeout(200);
}
console.log(`${now()} s fin · golpes ${hits} · errores ${JSON.stringify([...new Set(errors)])}`);
await close();
process.exit(errors.length ? 1 : 0);
