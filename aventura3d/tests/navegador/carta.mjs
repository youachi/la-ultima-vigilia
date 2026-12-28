// La carta terminada: el aviso, la charla con Aldren, la lámina, guardarla como imagen y volver a abrirla
// desde el mapa; en ventanas pequeñas y con cuatro nombres largos. Usa INVISIBLE=1.
import path from 'node:path';
import { statSync } from 'node:fs';
import { startGameServer, openBrowser, openPage, OUT } from './comun.mjs';
import { MAIN_QUEST, SIDE_QUESTS } from '../../src/sim/quests-data.js';
import { CHALLENGES, chestFlag } from '../../src/sim/challenges-data.js';
import { ELITES } from '../../src/sim/elites-data.js';
import { PLACES, placeFlag, placeChestFlag } from '../../src/sim/places-data.js';

const web = await startGameServer();
const browser = await openBrowser({ uncapped: false, width: 1600, height: 900 });
const { page, errors } = await openPage(browser, web.url, { width: 1600, height: 900 });
let bad = 0;
const check = (ok, what, extra = '') => { if (!ok) bad++; console.log(ok ? 'bien ' : 'FALLO', what, extra); };
const shot = (name) => page.screenshot({ path: path.join(OUT, `carta-${name}.jpg`), type: 'jpeg', quality: 90 });
const wait = (ms) => page.waitForTimeout(ms);
const state = () => page.evaluate(() => window.__game.state);

await page.keyboard.press('Enter');
await wait(500);
await page.evaluate((flags) => {
  const g = window.__game;
  const { sim } = g.session;
  sim.hours = 10;
  sim.enemies = sim.enemies.filter((e) => e.pos.x > 1500);
  for (const n of sim.npcs) sim.talked.add(n.id);
  for (const f of flags) sim.setFlag(f);
  sim.kills = { slime: 41, crab: 17, lobo: 23 };
  Object.assign(sim.memory, { best: { boss: 843, sira: 7207 }, party: { boss: 4, sira: 4 } }); // los renglones más largos
  g.player.respawn(6.4, 41);
  g.input.yaw = -1.2;
}, [...MAIN_QUEST.steps.map((s) => s.done.flag).filter(Boolean), ...SIDE_QUESTS.map((q) => q.reward), ...CHALLENGES.map(chestFlag),
  ...Object.values(ELITES).map((e) => e.flag), ...PLACES.map(placeFlag), ...PLACES.slice(3).map(placeChestFlag), 'hoguera:campo-norte', 'hoguera:campo-este']);
await wait(1500);
check(/Aldren/.test(await page.textContent('#toast')), 'se avisa de que hay que ver a Aldren', await page.textContent('#quest-text'));
await shot('aviso');
await page.keyboard.press('KeyE');
await wait(500);
for (let i = 0; i < 30 && (await state()) === 'dialog'; i++) { await page.keyboard.press('Space'); await wait(150); }
check((await state()) === 'chart', 'al acabar la charla sale la carta', await state());
await wait(2200);
check((await state()) === 'chart', 'y el espacio de la charla no la cierra');
await shot('lamina');
const [file] = await Promise.all([page.waitForEvent('download'), page.click('#btn-chart-save')]);
const saved = path.join(OUT, 'carta-guardada.png');
await file.saveAs(saved);
check(file.suggestedFilename() === 'carta-de-halmar.png' && statSync(saved).size > 100000, 'se guarda como imagen', `${Math.round(statSync(saved).size / 1024)} KB`);
for (const [w, h] of [[900, 420], [390, 780]]) {
  await page.setViewportSize({ width: w, height: h });
  await wait(300);
  const box = await page.locator('#btn-chart-close').boundingBox();
  check(box.y + box.height <= h && box.x >= 0, `cabe a ${w}×${h}`, JSON.stringify(box));
  await shot(`${w}`);
}
await page.setViewportSize({ width: 1600, height: 900 });
await page.click('#btn-chart-close');
check((await state()) === 'play', 'se sigue jugando');
await wait(300);
await page.keyboard.press('KeyM');
await wait(600);
await shot('mapa');
// cuatro nombres de los más largos
await page.evaluate(() => { const { sim } = window.__game.session; for (let i = 1; i < 4; i++) sim.addPlayer({ look: i }); let i = 0; for (const p of sim.players.values()) p.name = `Maximiliana ${++i}`; });
const ms = await page.evaluate(() => { const t = performance.now(); document.getElementById('btn-map-chart').click(); return performance.now() - t; });
check((await state()) === 'chart', 'se vuelve a abrir desde el mapa', `${ms.toFixed(0)} ms`);
await wait(2000);
await shot('cuatro');
await page.keyboard.press('Escape');
await wait(200);
check((await state()) === 'play', 'Esc la cierra', await state());

// quienes la anduvieron, aunque hoy no estén
const crew = ['Ana', 'Luis', 'Eva', 'Marta', 'Bruno', 'Inés', 'Hugo', 'Lola', 'Teo', 'Nora', 'Iván', 'Sol'];
for (const [name, names] of [['siete', crew.slice(0, 7)], ['doce', crew], ['doce-largos', crew.map((n) => `${n} Maximiliana`.slice(0, 16))]]) {
  await page.evaluate((list) => { const g = window.__game; g.session.sim.names = list; g.openChart(); }, names);
  await wait(1800);
  await shot(`firmas-${name}`);
  await page.keyboard.press('Escape');
  await wait(200);
}
await page.evaluate(() => { window.__game.session.sim.names = []; });

// ---- colgada en el taller ----
const hung = () => page.evaluate(() => window.__world.village.wallChart.shown);
const stand = async (x, z, hour, light = true) => {
  await page.evaluate(([px, pz, h]) => {
    const g = window.__game;
    const { sim } = g.session;
    for (const [id] of [...sim.players]) if (id !== g.player.id) sim.players.delete(id);
    g.player.name = 'Ana';
    sim.passTime(h);
    sim.timeSpeed = 0;
    sim.weather.on = false;
    sim.weather.level = 0;
    g.player.respawn(px, pz);
    g.input.yaw = g.player.facing = Math.PI;
    g.input.pitch = 0;
    g.cameraRig.smooth = null;
  }, [x, z, hour]);
  await wait(light ? 3200 : 700);
};
const flag = (on) => page.evaluate((o) => { const { flags } = window.__game.session.sim; if (o) flags.add('carta-completa'); else flags.delete('carta-completa'); }, on);
await flag(false);
await stand(12.6, 43.2, 10);
check(!(await hung()), 'sin terminar sigue la carta a medias');
await shot('pared-antes');
await flag(true);
await wait(1500);
check(await hung(), 'terminada, cuelga en la pared');
await shot('pared');
await stand(12.6, 43.2, 23);
await shot('pared-noche');
const slow = await page.evaluate(async () => {
  const g = window.__game;
  const times = [];
  for (let i = 0; i < 4; i++) {
    g.player.name = `Eva ${i}`; // otra firma: hay que volver a pintarla
    let last = performance.now();
    let worst = 0;
    const end = last + 1500;
    while (last < end) { await new Promise(requestAnimationFrame); const n = performance.now(); worst = Math.max(worst, n - last); last = n; }
    times.push(Math.round(worst));
  }
  return times;
});
check(Math.max(...slow) < 50, 'pintarla no para la imagen', `peor imagen: ${slow.join(', ')} ms`);
await stand(11.4, 44.2, 10); // de lado, para que no la tape
await shot('pared-cerca');
await stand(12.6, 44.2, 10, false);
check(/Mirar la carta/.test(await page.textContent('#prompt')), 'se ofrece mirarla', await page.textContent('#prompt'));
await page.keyboard.press('KeyE');
await wait(400);
check((await state()) === 'chart', 'con E se abre');
await page.keyboard.press('Escape');
await wait(200);
// en la lista de partidas de grupo se ve con quién era cada una
const other = await openPage(browser, web.url, { width: 1600, height: 900 });
await other.page.evaluate((names) => {
  const save = (group, extra) => ({ data: JSON.stringify({ version: 2, group, flags: ['arco'], coins: 12, savedAt: Date.now(), ...extra }), sig: 'x' });
  localStorage.setItem('tavi-nimbra-grupos', JSON.stringify([save('aaaaaaaa', { names: names.slice(0, 3) }), save('bbbbbbbb', { names }), save('cccccccc', {})]));
  window.__game.setState('title');
}, crew);
await other.page.click('#btn-online');
await wait(500);
const rows = await other.page.locator('#online-saves small').allTextContents();
check(rows.length === 3 && rows.some((r) => r.startsWith('Ana, Luis y Eva · ')) && rows.some((r) => !/Ana/.test(r)), 'la lista dice con quién', rows.join(' | '));
await other.page.screenshot({ path: path.join(OUT, 'carta-partidas.jpg'), type: 'jpeg', quality: 90 });
errors.push(...other.errors);
check(errors.length === 0, '0 errores', errors.slice(0, 3).join(' | '));
await browser.close();
await web.close();
process.exit(bad ? 1 : 0);
