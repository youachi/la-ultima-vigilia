// Cazar, recoger la carne, comer, mirar la mochila y acariciar solo con el mando: en solitario y con dos en línea.
//   INVISIBLE=1 node tests/navegador/mando-caza.mjs
import path from 'node:path';
import { startGameServer, openBrowser, leaveMouseAlone, OUT } from './comun.mjs';

const web = await startGameServer({ readable: true });
const browser = await openBrowser({ uncapped: false, width: 1280, height: 720 });
const errors = [];
let bad = 0;
const giveUp = async (e) => { console.log(`✖ ${e?.message ?? e}`, errors.slice(0, 3)); await browser.close().catch(() => {}); await web.close(); process.exit(1); };
process.on('uncaughtException', giveUp);
process.on('unhandledRejection', giveUp);
setTimeout(giveUp, 100000, 'demasiado tiempo').unref();
const check = (name, ok, extra = '') => { if (!ok) bad++; console.log(`${ok ? '✔' : '✖'} ${name}${extra !== '' ? ` (${extra})` : ''}`); };

async function open(url) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await context.addInitScript(() => {
    const pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [pad];
    window.__pad = pad;
  });
  await leaveMouseAlone(context);
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.stack.slice(0, 500)));
  await page.goto(url);
  await page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 60000 });
  return page;
}

// sim: la partida de verdad (la del navegador o la del servidor). setup(fn, arg) la prepara; lo demás es con el mando
async function hunt(who, page, setup) {
  const wait = (ms) => page.waitForTimeout(ms);
  const hold = (i, on) => page.evaluate(([b, v]) => { window.__pad.buttons[b] = { pressed: v, value: v ? 1 : 0 }; }, [i, on]);
  const tap = async (i, ms = 100) => { await hold(i, true); await wait(ms); await hold(i, false); await wait(150); };
  const say = (name, ok, extra) => check(`${who}: ${name}`, ok, extra);
  const get = (fn) => page.evaluate(fn);
  const text = (id) => page.evaluate((i) => document.getElementById(i).textContent, id);
  // anda hacia un sitio con el stick, sin tocar la cámara
  const walk = async (target, near, tilt = 1) => {
    for (let i = 0; i < 120; i++) {
      const done = await page.evaluate(([src, d, k]) => {
        const g = window.__game; const at = new Function('g', `return ${src}`)(g); const p = g.player.pos;
        const dx = at ? at.x - p.x : 0; const dz = at ? at.z - p.z : 0; const len = Math.hypot(dx, dz);
        if (!at || len < d) { window.__pad.axes[0] = window.__pad.axes[1] = 0; return true; }
        const s = Math.sin(g.input.yaw); const c = Math.cos(g.input.yaw);
        window.__pad.axes[0] = ((dx * c - dz * s) / len) * k; window.__pad.axes[1] = ((dx * s + dz * c) / len) * k;
        return false;
      }, [target, near, tilt]);
      if (done) return true;
      await wait(60);
    }
    await get(() => { window.__pad.axes[0] = window.__pad.axes[1] = 0; });
    return false;
  };

  await setup();
  await wait(700);
  await tap(4);
  say('el rótulo del arco dice cómo', /Mantén RB para apuntar/.test(await text('item-keys')), await text('item-keys'));
  await tap(6);
  const locked = await get(() => window.__game.lockId);
  say('LT fija al ciervo', typeof locked === 'string', String(locked));
  await hold(5, true); await wait(500);
  await page.screenshot({ path: path.join(OUT, `caza-${who}-apuntar.jpg`), type: 'jpeg', quality: 88 });
  await hold(5, false);
  let shots = 1;
  const down = () => get(() => window.__game.session.wildlife.list.some((a) => a.type === 'ciervo' && a.shown && a.mode === 'cae'));
  for (; shots < 9 && !(await down()); shots++) { // herido, corre: se vuelve a fijar si se ha soltado
    await wait(500);
    if (await get(() => window.__game.lockId === null)) await tap(6);
    await hold(5, true); await wait(350); await hold(5, false); await wait(450);
  }
  say('RB lo caza', await down(), `${shots} flechas`);
  const near = "g.session.pickups.filter((q) => q.kind === 'meat').sort((a, b) => Math.hypot(a.pos.x - g.player.pos.x, a.pos.z - g.player.pos.z) - Math.hypot(b.pos.x - g.player.pos.x, b.pos.z - g.player.pos.z))[0]?.pos";
  const has = () => get(() => window.__game.session.meat);
  for (let i = 0; i < 4 && (await has()) < 2; i++) { await walk(near, 0.3); await wait(300); }
  say('se recoge la carne', (await has()) >= 2, `${await has()} piezas`);
  const hp = () => get(() => window.__game.player.hp);
  let before = await hp();
  say('el rótulo de la carne dice ↓', (await text('meat-key')) === '↓');
  await tap(13); await wait(400);
  say('↓ come', (await hp()) === before + 1, `${before} → ${await hp()}`);
  await tap(15);
  say('→ abre la mochila, con la carne elegida', await get(() => window.__game.state === 'bag' && document.activeElement?.dataset.bag === 'carne'));
  await page.screenshot({ path: path.join(OUT, `caza-${who}-mochila.jpg`), type: 'jpeg', quality: 88 });
  before = await hp();
  const meat = await has();
  await tap(13); await tap(12); await wait(200);
  say('moverse por la mochila no come', (await hp()) === before && (await has()) === meat);
  await tap(0); await wait(400);
  say('A come desde la mochila', (await hp()) === before + 1);
  await tap(15);
  say('→ la cierra', (await get(() => window.__game.state)) === 'play');
  await setup(true);
  await wait(600);
  const dog = "g.session.wildlife.list.filter((a) => a.type === 'perro' && a.shown).sort((a, b) => Math.hypot(a.pos.x - g.player.pos.x, a.pos.z - g.player.pos.z) - Math.hypot(b.pos.x - g.player.pos.x, b.pos.z - g.player.pos.z))[0]?.pos";
  const offered = () => get(() => !document.getElementById('prompt').hidden && /Acariciar/.test(document.getElementById('prompt-text').textContent));
  for (let i = 0; i < 6 && !(await offered()); i++) { await walk(dog, 1.1, 0.75); await wait(120); } // el perro también anda
  say('junto al perro, Y acaricia', (await text('prompt-key')) === 'Y' && /Acariciar/.test(await text('prompt-text')), await text('prompt-text'));
  await tap(3); await wait(500);
  say('se deja', await get(() => [...window.__game.session.flags].some((f) => /perro/.test(f))));
}

// Un ciervo a 17 m en el llano, o (pet) un perro a 6 m
const prepare = (sim, player, pet) => {
  sim.timeSpeed = 0; sim.hours = 11;
  sim.enemies = sim.enemies.filter((e) => e.pos.x > 1500); for (const s of sim.spawns) if (!s.room) s.enemy = null;
  player.respawn(-50, 230);
  for (const f of ['arco']) sim.setFlag(f);
  player.hp = 2;
  const a = sim.wildlife.list.filter((q) => q.type === (pet ? 'perro' : 'ciervo'))[0];
  const z = pet ? 224 : 213;
  a.reset(); if (!a.placed) sim.wildlife.settle(a);
  Object.assign(a.pos, { x: -50, y: sim.phys.groundAt(-50, z, -99), z });
  Object.assign(a, { shown: true, goneT: 0, facing: 0 });
};

const solo = await open(web.url);
await solo.evaluate(() => window.__game.newGame());
await solo.waitForTimeout(400);
await hunt('solitario', solo, (pet = false) => solo.evaluate(([src, p]) => { const g = window.__game; g.input.yaw = 0; new Function(`return ${src}`)()(g.session.sim, g.player, p); }, [prepare.toString(), pet]));
await solo.context().close();

const a = await open(web.url);
await a.evaluate(() => window.__online.create());
await a.waitForFunction(() => window.__game.state === 'lobby');
const b = await open(web.url.replace('?debug', `?debug&sala=${await a.evaluate(() => window.__online.code)}`));
await b.click('#btn-join');
await b.waitForFunction(() => window.__game.state === 'lobby');
await a.evaluate(() => window.__online.session.start());
await a.waitForFunction(() => window.__game.state === 'play');
await a.bringToFront();
const room = [...web.server.rooms.values()][0];
const id = await a.evaluate(() => window.__game.player.id);
await hunt('en línea', a, async (pet = false) => { await a.evaluate(() => { window.__game.input.yaw = 0; }); prepare(room.sim, room.sim.players.get(id), pet); });
check('0 errores', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
await web.close();
process.exit(bad ? 1 : 0);
