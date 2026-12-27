// Juega con un mando simulado y prueba las opciones y el cambio de teclas en un navegador real.
//   node tests/navegador/mando.mjs

import path from 'node:path';
import { startGameServer, openBrowser, leaveMouseAlone, OUT } from './comun.mjs';

const web = await startGameServer();
const browser = await openBrowser({ uncapped: false, width: 1280, height: 720 });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
// el mando de mentira tiene la misma forma que uno de verdad (mapa "standard")
await context.addInitScript(() => {
  const pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  navigator.getGamepads = () => (window.__padOff ? [null] : [pad]);
  window.__pad = pad;
});
await leaveMouseAlone(context);
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(web.url);
await page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });

let bad = 0;
const check = (name, ok, extra = '') => { if (!ok) bad++; console.log(`${ok ? '✔' : '✖'} ${name}${extra !== '' ? ` (${extra})` : ''}`); };
const wait = (ms) => page.waitForTimeout(ms);
const hold = (i, on) => page.evaluate(([b, v]) => { window.__pad.buttons[b] = { pressed: v, value: v ? 1 : 0 }; }, [i, on]);
const tap = async (i, ms = 90) => { await hold(i, true); await wait(ms); await hold(i, false); await wait(120); };
const stick = (axis, v) => page.evaluate(([a, x]) => { window.__pad.axes[a] = x; }, [axis, v]);
const state = () => page.evaluate(() => window.__game.state);
const focus = () => page.evaluate(() => document.activeElement?.id);
const look = () => page.evaluate(() => { const g = window.__game; const p = g.player; return { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: g.input.yaw }; });

// ---------- menús con el mando ----------
check('el título tiene un botón elegido', (await focus()) === 'btn-new', await focus());
await tap(13); await tap(13);
check('la cruceta baja por el menú', (await focus()) === 'btn-options', await focus());
await tap(0);
check('A abre las opciones', (await state()) === 'options');
for (let i = 0; i < 30 && (await focus()) !== 'opt-volume'; i++) await tap(13, 50);
const before = await page.inputValue('#opt-volume');
await tap(14);
check('la cruceta baja el volumen', Number(await page.inputValue('#opt-volume')) < Number(before), `${before} → ${await page.inputValue('#opt-volume')}`);
check('el volumen queda guardado', await page.evaluate(() => JSON.parse(localStorage.getItem('tavi-ajustes'))?.volume < 0.8));
const reach = async (id, button) => { for (let i = 0; i < 40 && (await focus()) !== id; i++) await tap(button, 50); };
const picked = (id) => page.inputValue(`#${id}`);
await reach('opt-fps', 13);
await tap(15); await tap(15); await tap(15);
check('la cruceta cambia una lista y se para al final', (await picked('opt-fps')) === '60', await picked('opt-fps'));
check('y queda guardado', await page.evaluate(() => JSON.parse(localStorage.getItem('tavi-ajustes')).fps === 60));
await tap(0);
check('A pasa a la opción siguiente', (await picked('opt-fps')) === '0', await picked('opt-fps'));
check('se ve qué está elegido', await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle === 'solid'));
const from = await focus();
await hold(13, true); await wait(900); await hold(13, false);
check('mantener la cruceta sigue bajando', await page.evaluate((id) => { const all = [...document.querySelectorAll('#options-screen :is(button, input, select)')]; return all.indexOf(document.activeElement) - all.indexOf(document.getElementById(id)) >= 4; }, from));
await tap(1);
check('B vuelve al título', (await state()) === 'title', await state());
for (let i = 0; i < 8 && (await focus()) !== 'btn-new'; i++) await tap(13, 50);
await tap(0);
await wait(600);
check('A empieza la aventura', (await state()) === 'play', await state());

// ---------- jugar con el mando ----------
await page.evaluate(() => { const { sim } = window.__game.session; sim.enemies = sim.enemies.filter((e) => e.pos.x > 1500); for (const s of sim.spawns) if (!s.room) s.enemy = null;
  window.__game.player.respawn(60, 60); window.__game.input.yaw = 0.8; });
await wait(300); // en campo abierto: nada con lo que chocar
const a = await look();
await stick(1, -1); await wait(1500);
const b = await look();
await stick(1, -0.4); await wait(400);
const c0 = await look(); await wait(1000); const c1 = await look();
await stick(1, 0);
const full = Math.hypot(b.x - a.x, b.z - a.z) / 1.5;
const half = Math.hypot(c1.x - c0.x, c1.z - c0.z);
check('el stick izquierdo mueve', full > 2, `${full.toFixed(1)} m/s`);
check('a medio stick va más despacio', half > 0.3 && half < full * 0.7, `${half.toFixed(1)} m/s`);
await stick(2, 1); await wait(500); await stick(2, 0);
check('el stick derecho gira la cámara', Math.abs((await look()).yaw - b.yaw) > 0.5);
const y = (await look()).y;
await tap(0, 60);
let top = y;
for (let i = 0; i < 10; i++) { top = Math.max(top, (await look()).y); await wait(40); }
check('A salta', top > y + 0.4, `${(top - y).toFixed(2)} m`);
await wait(800);
await page.evaluate(() => { const p = window.__game.player; window.__seen = new Set(); const f = () => { if (p.attackT >= 0) window.__seen.add('golpe'); if (p.rollT >= 0) window.__seen.add('voltereta'); requestAnimationFrame(f); }; f(); });
await tap(2); await wait(700); await tap(1); await wait(700);
const seen = await page.evaluate(() => [...window.__seen]);
check('X da un espadazo y B rueda', seen.length === 2, seen.join());
const shown = (id) => page.evaluate((i) => document.getElementById(i).textContent, id);
check('la ayuda enseña los botones', /RT correr.*A saltar.*X espada/.test(await shown('help')), await shown('help'));
// junto a un vecino: el aviso y el diálogo dicen Y
await page.evaluate(() => { const g = window.__game; const n = g.npcs.find((v) => v.name === 'Edda') ?? g.npcs[0]; g.player.respawn(n.pos.x + 1.2, n.pos.z); });
await wait(500);
check('el aviso para hablar dice Y', (await shown('prompt-key')) === 'Y', `${await shown('prompt-key')} ${await shown('prompt-text')}`);
await page.screenshot({ path: path.join(OUT, 'mando-aviso.png') });
await tap(3);
check('Y habla', (await state()) === 'dialog', await state());
await wait(300);
await page.screenshot({ path: path.join(OUT, 'mando-dialogo.png') });
for (let i = 0; i < 40 && (await state()) === 'dialog'; i++) await tap(3, 50);
check('Y termina la conversación', (await state()) === 'play', await state());
await page.evaluate(() => window.__game.player.respawn(60, 60));
await wait(300);
await tap(8);
check('Select abre el mapa', (await state()) === 'map');
for (let i = 0; i < 30 && !(await page.evaluate(() => document.activeElement?.dataset?.quest)); i++) await tap(13, 50);
await tap(0);
check('A señala un encargo en el mapa', await page.evaluate(() => !!window.__game.marks.mine), await page.evaluate(() => window.__game.marks.quest?.name));
await page.screenshot({ path: path.join(OUT, 'mando-mapa.png') });
// la mira: el stick la lleva por el mapa, A marca (y quita), la cruceta vuelve a los botones
const cursor = () => page.evaluate(() => { const c = document.getElementById('map-cursor'); return c.hidden ? null : [parseFloat(c.style.left), parseFloat(c.style.top)]; });
const mark = () => page.evaluate(() => window.__game.marks.mine);
check('la mira no sale hasta mover el stick', (await cursor()) === null);
await stick(0, 1); await stick(1, 0.6); await wait(500); await stick(0, 0); await stick(1, 0); await wait(100);
const c2 = await cursor();
check('el stick lleva la mira', !!c2, JSON.stringify(c2));
await tap(0);
const spot = await mark();
check('A marca el sitio, al sureste de Maren', spot?.x > 100 && spot?.z > 80 && await page.evaluate(() => !window.__game.marks.quest), JSON.stringify(spot));
await wait(600);
await page.screenshot({ path: path.join(OUT, 'mando-mira.png') });
await tap(0);
check('A otra vez la quita', (await mark()) === null, JSON.stringify(await mark()));
await tap(0);
check('la ayuda del mapa dice cómo', /stick y pulsa A/.test(await shown('mark-note')), await shown('mark-note'));
await tap(13);
check('la cruceta vuelve a los botones', (await cursor()) === null && await page.evaluate(() => document.activeElement?.tagName === 'BUTTON'));
await tap(1);
check('B cierra el mapa', (await state()) === 'play');
await stick(1, -1); await wait(200); await tap(8); await wait(300);
check('abrirlo andando no mueve la mira', (await state()) === 'map' && (await cursor()) === null, await state());
await stick(1, 0); await wait(100);
await tap(8);
check('Select cierra el mapa', (await state()) === 'play', await state());
await tap(9);
check('Start pausa', (await state()) === 'pause');
await tap(9);
check('Start sigue', (await state()) === 'play', await state());
// abrir la pausa andando no mueve el botón elegido, y A no hace saltar al cerrarla
await stick(1, -1); await wait(300);
await tap(9);
check('abrir la pausa andando no cambia el botón elegido', (await focus()) === 'btn-resume', await focus());
await stick(1, 0); await wait(100);
await page.screenshot({ path: path.join(OUT, 'mando-pausa.png') });
const ground = (await look()).y;
await hold(0, true);
let jumped = 0;
for (let i = 0; i < 10; i++) { jumped = Math.max(jumped, (await look()).y - ground); await wait(40); }
await hold(0, false);
check('A sigue jugando sin saltar', (await state()) === 'play' && jumped < 0.3, `${jumped.toFixed(2)} m`);
await tap(9); await tap(1);
check('B cierra la pausa', (await state()) === 'play', await state());
await page.evaluate(() => { window.__padOff = true; });
await wait(200);
check('si se apaga el mando, pausa', (await state()) === 'pause' && (await shown('toast')).includes('desconectado'), await state());
check('y los rótulos vuelven al teclado', (await shown('help')).startsWith('WASD'), await shown('help'));
await page.evaluate(() => { window.__padOff = false; });
await tap(0);
check('al volver, se sigue con él', (await state()) === 'play' && (await shown('help')).startsWith('Stick'), await state());

// ---------- cambiar una tecla ----------
await page.keyboard.press('Escape');
await page.click('#btn-pause-options');
const row = page.locator('.key-row', { hasText: 'Voltereta' }).locator('button');
await row.click();
await page.keyboard.press('x');
await wait(100);
check('la tecla nueva se enseña', (await row.textContent()) === 'X', await row.textContent());
await page.click('#btn-options-back');
await page.click('#btn-resume');
await page.evaluate(() => window.__seen.clear());
await page.keyboard.press('x');
await wait(400);
check('la voltereta va con la tecla nueva', await page.evaluate(() => window.__seen.has('voltereta')));

// ---------- la música suena y cambia ----------
await page.keyboard.press('w');
await wait(500);
check('hay música', await page.evaluate(() => !!window.__music.mood), await page.evaluate(() => window.__music.mood));
check('0 errores', errors.length === 0, errors.slice(0, 3).join(' | '));

await browser.close();
await web.close();
process.exit(bad ? 1 : 0);
