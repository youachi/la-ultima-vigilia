// Dos personas juegan en línea solo con mando: escriben su nombre y el código sin teclado.
//   INVISIBLE=1 node tests/navegador/mando-en-linea.mjs

import path from 'node:path';
import { startGameServer, openBrowser, leaveMouseAlone, OUT } from './comun.mjs';

const web = await startGameServer();
const browser = await openBrowser({ uncapped: false, width: 1280, height: 720 });
const errors = [];
let bad = 0;
// si algo falla o se atasca, no deja el navegador abierto
const giveUp = async (e) => { console.log(`✖ ${e?.message ?? e}`, errors.slice(0, 3)); await browser.close().catch(() => {}); await web.close(); process.exit(1); };
process.on('uncaughtException', giveUp);
setTimeout(giveUp, 75000, 'demasiado tiempo').unref();
const check = (name, ok, extra = '') => { if (!ok) bad++; console.log(`${ok ? '✔' : '✖'} ${name}${extra !== '' ? ` (${extra})` : ''}`); };

async function player(who, id, size = { width: 1280, height: 720 }) {
  const context = await browser.newContext({ viewport: size });
  await context.addInitScript((padId) => {
    const pad = { id: padId, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => (window.__padOff ? [null] : [pad]);
    window.__pad = pad;
  }, id);
  await leaveMouseAlone(context);
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${who}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
  await page.goto(web.url);
  await page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });
  // se aprieta y se suelta contando pasos del juego: con dos ventanas, el reloj no basta
  const tap = (i) => page.evaluate((b) => new Promise((done) => {
    const { input } = window.__game;
    const until = (ok, then) => { if (ok()) then(); else setTimeout(() => until(ok, then), 4); };
    const press = (on) => { window.__pad.buttons[b] = { pressed: on, value: on ? 1 : 0 }; };
    const loose = () => input.pad.size === 0;
    until(loose, () => { press(true); until(() => !loose(), () => { press(false); until(loose, done); }); });
  }), i);
  const p = {
    page, tap,
    state: () => page.evaluate(() => window.__game.state),
    focus: () => page.evaluate(() => document.activeElement?.id || document.activeElement?.title),
    value: (el) => page.inputValue(`#${el}`),
    open: () => page.evaluate(() => !document.getElementById('pad-keys').hidden),
    shot: (name) => page.screenshot({ path: path.join(OUT, `mando-linea-${name}.png`) }),
    async reach(el, button = 13) { for (let i = 0; i < 20 && (await p.focus()) !== el; i++) await tap(button); return (await p.focus()) === el; },
    // con la cruceta hasta cada letra, mirando lo que hay en pantalla
    async write(text) {
      for (const char of text) {
        if (char === ' ') { await tap(3); continue; }
        const way = await page.evaluate((c) => {
          const all = [...document.querySelectorAll('#pad-keys-grid span')];
          const columns = getComputedStyle(document.getElementById('pad-keys-grid')).gridTemplateColumns.split(' ').length;
          const to = all.findIndex((k) => k.textContent.toLowerCase() === c.toLowerCase());
          const from = all.findIndex((k) => k.classList.contains('chosen'));
          return { x: (to % columns) - (from % columns), y: Math.floor(to / columns) - Math.floor(from / columns), found: to >= 0 };
        }, char);
        if (!way.found) throw new Error(`no hay tecla para ${char}`);
        // primero de lado y luego de alto: la última fila puede ser corta
        for (let i = 0; i < Math.abs(way.x); i++) await tap(way.x > 0 ? 15 : 14);
        for (let i = 0; i < Math.abs(way.y); i++) await tap(way.y > 0 ? 13 : 12);
        await tap(0);
      }
    },
  };
  return p;
}

// ---------- quien crea la partida ----------
const a = await player('a', 'Xbox 360 Controller (XInput STANDARD GAMEPAD)');
await a.reach('btn-online');
await a.tap(0);
check('A abre «Jugar en línea»', (await a.state()) === 'online' && (await a.focus()) === 'online-name', await a.focus());
await a.shot('panel');
await a.tap(0);
check('A sobre el nombre abre las letras', await a.open());
await a.write('begoña r');
check('el nombre se escribe con el mando', (await a.value('online-name')) === 'Begoña R', await a.value('online-name'));
await a.shot('nombre');
await a.page.evaluate(() => { window.__pad.buttons[2] = { pressed: true, value: 1 }; });
await a.page.waitForTimeout(1800);
await a.page.evaluate(() => { window.__pad.buttons[2] = { pressed: false, value: 0 }; });
check('mantener X lo borra entero', (await a.value('online-name')) === '', await a.value('online-name'));
await a.write('begoña');
await a.tap(1);
check('B cierra las letras, sin salir al título', !(await a.open()) && (await a.state()) === 'online');
check('el nombre queda guardado', await a.page.evaluate(() => JSON.parse(localStorage.getItem('tavi-ajustes'))?.name === 'Begoña'));
await a.tap(13);
const look = await a.focus();
await a.tap(15); await a.tap(0);
check('a los lados se elige la ropa', (await a.focus()) !== look && await a.page.evaluate(() => document.activeElement.classList.contains('chosen')), `${look} → ${await a.focus()}`);
await a.tap(13);
check('abajo se sale de la fila de ropa', (await a.focus()) === 'online-code', await a.focus());
await a.reach('btn-create');
await a.tap(0);
await a.page.waitForFunction(() => window.__game.state === 'lobby', null, { timeout: 15000 });
await a.page.waitForTimeout(200);
check('en la sala, «Empezar» está elegido', (await a.focus()) === 'btn-start', await a.focus());
const code = await a.page.textContent('#lobby-code');

// ---------- quien entra con el código, con un mando de PlayStation y la pantalla baja ----------
const b = await player('b', 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', { width: 1024, height: 540 });
await b.reach('btn-online');
await b.tap(0);
await b.tap(0);
await b.write('iu');
await b.tap(9);
check('Options también cierra las letras, y nada más', !(await b.open()) && (await b.state()) === 'online' && (await b.value('online-name')) === 'Iu', await b.value('online-name'));
await b.reach('online-code');
await b.tap(0);
const wrong = code === 'AAAAA' ? 'BBBBB' : 'AAAAA';
await b.write(wrong);
check('al completar el código, «Entrar» queda elegido', !(await b.open()) && (await b.focus()) === 'btn-join', await b.focus());
await b.tap(0);
await b.page.waitForFunction(() => document.getElementById('online-error').textContent !== '', null, { timeout: 15000 });
check('con un código que no existe, avisa y se puede seguir', (await b.focus()) === 'btn-join', `${await b.page.textContent('#online-error')} · ${await b.focus()}`);
await b.tap(14);
check('a la izquierda está el código', (await b.focus()) === 'online-code', await b.focus());
await b.tap(0);
await b.shot('codigo');
await b.write(code);
check('el código nuevo sustituye al otro', (await b.value('online-code')) === code, await b.value('online-code'));
await b.tap(0);
await b.page.waitForFunction(() => window.__game.state === 'lobby', null, { timeout: 15000 });
await b.page.waitForTimeout(300);
check('quien entra también tiene un botón elegido', (await b.focus()) === 'btn-copy', await b.focus());
await b.shot('sala');
await a.tap(0);
for (const [who, p] of [['a', a], ['b', b]]) {
  await p.page.waitForFunction(() => window.__game.state === 'play', null, { timeout: 30000 }).catch(() => {});
  check(`${who} está jugando`, (await p.state()) === 'play', await p.state());
}
const names = await a.page.evaluate(() => window.__online.session.members.map((m) => m.name).sort().join());
check('cada cual con su nombre', names === 'Begoña,Iu', names);

// ---------- el mando se apaga mientras se escribe ----------
const c = await player('c', 'Xbox 360 Controller (XInput STANDARD GAMEPAD)');
await c.reach('btn-online');
await c.tap(0); await c.tap(0);
const opened = await c.open();
await c.page.evaluate(() => { window.__padOff = true; });
await c.page.waitForTimeout(300);
check('si se apaga el mando, las letras se quitan', opened && !(await c.open()) && (await c.state()) === 'online');

check('0 errores', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
await web.close();
process.exit(bad ? 1 : 0);
