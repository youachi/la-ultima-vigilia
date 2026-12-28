// Los recuerdos de los jefes: la vela en cada cámara, la pelea con su cronómetro y la tarjeta al vencer. Mide además el
// peor fotograma al despertarlos (la primera vez que se dibuja a ese jefe en una partida ya terminada). Usa INVISIBLE=1.
//   INVISIBLE=1 node tests/navegador/recuerdos.mjs [calidad]
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const { page, errors, close } = await openGame({ width: 1280, height: 720, quality: process.argv[2] ?? 'alta' });
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
let bad = 0;
const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'bien ' : 'FALLO', text); };
const photo = (name) => page.screenshot({ path: path.join(OUT, `recuerdos-${name}.jpg`), type: 'jpeg', quality: 88 });
// el fotograma más lento de los próximos segundos
const worst = (seconds) => page.evaluate((s) => new Promise((resolve) => {
  let last = performance.now();
  const end = last + s * 1000;
  let max = 0;
  const tick = () => { const now = performance.now(); max = Math.max(max, now - last); last = now; if (now < end) requestAnimationFrame(tick); else resolve(Math.round(max)); };
  requestAnimationFrame(tick);
}), seconds);

await page.evaluate(() => {
  const { sim } = window.__game.session;
  for (const f of ['cripta', 'arco', 'bombas', 'abierta:jefe', 'jefe-vencido', 'luz', 'faro', 'dicho:poniente', 'pozo', 'abierta:mareas', 'abierta:galeria', 'abierta:honda', 'jefa-vencida', 'luz2', 'poniente', 'dicho:sira']) sim.setFlag(f);
  sim.populate();
});
for (const [id, x, z] of [['boss', 2005, -53], ['sira', 2005, 124.5]]) {
  await page.evaluate(([cx, cz]) => {
    const g = window.__game;
    if (g.state !== 'play') g.setState('play');
    g.player.respawn(cx - 0.9, cz + 0.9);
    g.input.yaw = g.player.facing = -0.5;
    g.input.pitch = -0.2;
    g.cameraRig.smooth = null;
  }, [x, z]);
  await page.waitForTimeout(2500);
  await photo(`${id}-1-vela`);
  check((await page.textContent('#prompt')).includes('Recordar'), `${id}: el aviso ofrece recordar`);
  const slow = worst(3);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(900);
  await photo(`${id}-2-despierta`);
  const ms = await slow;
  check(ms < 100, `${id}: peor fotograma al despertar, ${ms} ms`);
  await page.evaluate(() => { const g = window.__game; g.player.calm = 99; g.player.hp = g.player.maxHp; g.session.memory.now.t = 83; });
  await page.waitForTimeout(700);
  await photo(`${id}-3-pelea`);
  check(/ · 1:2\d$/.test(await page.textContent('#boss-name')), `${id}: ${await page.textContent('#boss-name')}`);
  await page.evaluate(() => {
    const { sim, me } = window.__game.session;
    const e = sim.memory.foe;
    Object.assign(e, { phase: 3, mode: 'dazed', hp: 1, flash: 0 });
    sim.hitEnemy(e, 9, e.pos.x, e.pos.z + 1, 'sword', me);
  });
  await page.waitForTimeout(900);
  await photo(`${id}-4-vencido`);
  check(/, en 1:2\d,\d/.test(await page.textContent('#card-title')), `${id}: ${await page.textContent('#card-title')}. ${await page.textContent('#card-text')}`);
  check((await page.textContent('#card-text')).startsWith('A solas.'), `${id}: la tarjeta dice cuántos eran`);
  await page.waitForTimeout(1200);
  check((await page.textContent('#prompt')).endsWith('a solas'), `${id}: ${await page.textContent('#prompt')}`);
}
// el aviso más largo: la Celadora, entre cuatro
await page.evaluate(() => { window.__game.session.memory.party.sira = 4; });
await page.waitForTimeout(4500);
await photo('aviso-largo');
check((await page.textContent('#prompt')).endsWith('entre cuatro'), await page.textContent('#prompt'));
await page.keyboard.press('KeyM');
await page.waitForTimeout(700);
await photo('mapa');
check(/El Extinto: 1:2\d,\d a solas · La Celadora: 1:2\d,\d entre cuatro/.test(await page.textContent('#quest-list')), 'sale en la lista del mapa');
console.log(bad ? `FALLOS: ${bad}` : 'bien', '· errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(bad || errors.length ? 1 : 0);
