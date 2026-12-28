// Opciones de accesibilidad y pantallas con cada tamaño de letra. Fotos en tests/salida.
//   INVISIBLE=1 node tests/navegador/controles.mjs [prefijo] [720|1080|linea]
import path from 'node:path';
import { startGameServer, openBrowser, openPage, OUT } from './comun.mjs';

const prefix = process.argv[2] ?? 'controles';
const web = await startGameServer();
const browser = await openBrowser({ uncapped: false, width: 1280, height: 720 });
const errors = [];
let bad = 0;
const check = (name, ok, extra = '') => { if (!ok) bad++; console.log(`${ok ? '✔' : '✖'} ${name}${extra !== '' ? ` (${extra})` : ''}`); };

// Lo que se sale de la ventana o se pisa, en lo que se ve ahora mismo
const problems = (page, ids) => page.evaluate((list) => {
  const boxes = list.flatMap((id) => { const e = document.querySelector(id); const r = e?.getBoundingClientRect(); return r?.width && getComputedStyle(e).visibility !== 'hidden' ? [{ id, r }] : []; });
  const out = boxes.filter(({ r }) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map(({ id }) => `${id} se sale`);
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 2 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 2) out.push(`${a.id} pisa ${b.id}`);
  }));
  return out;
}, ids);

for (const [width, height] of [[1280, 720], [1920, 1080]].filter(([, h]) => !process.argv[3] || h === Number(process.argv[3]))) {
  const { page, context } = await openPage(browser, web.url, { width, height, errors });
  const shot = (name) => page.screenshot({ path: path.join(OUT, `${prefix}-${name}-${height}.jpg`), type: 'jpeg', quality: 88 });
  const go = async (state) => { await page.evaluate((s) => window.__game.setState(s), state); await page.waitForTimeout(350); };
  for (const size of ['1', '1.25', '1.5']) {
    await go('options');
    const has = await page.$('#opt-text');
    if (!has && size !== '1') break; // antes de que existiera la opción
    if (has) await page.selectOption('#opt-text', size);
    await page.waitForTimeout(250);
    const name = (what) => `${what}-${size.replace('.', '')}`;
    await shot(name('opciones'));
    check(`${height} letra ${size}: las opciones caben`, !(await problems(page, ['#options-screen .panel'])).length && await page.evaluate(() => { const p = document.querySelector('#options-screen .panel'); return p.scrollWidth <= p.clientWidth + 1; }));
    await go('title'); await page.waitForTimeout(1500); await shot(name('titulo'));
    if (size === '1') { await page.click('#btn-new'); await page.waitForTimeout(500); }
    await page.evaluate(() => {
      const g = window.__game; const s = g.session; const { sim } = s;
      sim.hurtPlayer = () => false; sim.timeSpeed = 0; sim.hours = 11;
      sim.enemies = sim.enemies.filter((e) => e.pos.x > 1500); for (const q of sim.spawns) if (!q.room) q.enemy = null;
      for (const f of ['arco', 'bombas']) s.flags.add(f);
      sim.meat = 4; sim.coins = 20; g.player.hp = 2; g.player.stamina = 40; g.player.tired = true;
      const n = g.npcs.find((v) => v.name === 'Edda'); g.player.respawn(n.pos.x + 1.2, n.pos.z); g.player.hp = 2;
    });
    await go('play');
    await page.evaluate(() => { const g = window.__game; g.player.item = 0; g.player.stamina = 30; g.player.tired = true; });
    await page.waitForTimeout(500);
    await shot(name('jugar'));
    const seen = await problems(page, ['#hearts', '#top-right', '#prompt', '#item', '#help', '#toast.show']);
    check(`${height} letra ${size}: nada se pisa jugando`, !seen.length, seen.join(', '));
    await go('map'); await page.waitForTimeout(400); await shot(name('mapa'));
    const map = await problems(page, ['#map-box', '#map-screen .quests']);
    check(`${height} letra ${size}: el mapa cabe`, !map.length, map.join(', '));
    await go('bag'); await shot(name('mochila'));
    await go('shop'); await shot(name('fragua'));
    check(`${height} letra ${size}: la fragua cabe a lo ancho`, await page.evaluate(() => { const r = document.querySelector('#shop-screen .panel').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1; }));
    await page.evaluate(() => window.__game.startTalk('Edda', ['La niebla no baja sola, Maren. Alguien le ha abierto la puerta, y esa puerta está al norte, pasado el muro viejo.']));
    await page.waitForTimeout(2600); await shot(name('charla'));
    check(`${height} letra ${size}: el diálogo cabe`, !(await problems(page, ['#dialog'])).length);
  }
  await context.close();
}
// En línea, con la letra muy grande y los destellos suaves: un compañero cae y pide ayuda
if (!process.argv[3] || process.argv[3] === 'linea') {
  const size = { width: 1280, height: 720, errors };
  const { page: a } = await openPage(browser, web.url, size);
  await a.evaluate(() => window.__online.create());
  await a.waitForFunction(() => window.__game.state === 'lobby');
  const { page: b } = await openPage(browser, web.url.replace('?debug', `?debug&sala=${await a.evaluate(() => window.__online.code)}`), size);
  await b.fill('#online-name', 'Compañera');
  await b.click('#btn-join');
  await b.waitForFunction(() => window.__game.state === 'lobby');
  check('en línea: la ropa se dice con su nombre', /^\S+$/.test(await b.textContent('#lobby-look-name')), await b.textContent('#lobby-look-name'));
  await a.evaluate(() => window.__online.session.start());
  await a.waitForFunction(() => window.__game.state === 'play');
  await a.bringToFront();
  await a.evaluate(() => window.__game.openOptions());
  await a.selectOption('#opt-text', '1.5');
  await a.check('#opt-calm');
  await a.click('#btn-options-back');
  const { sim } = [...web.server.rooms.values()][0];
  const [p, q] = [...sim.players.values()];
  sim.timeSpeed = 0; sim.hours = 11; sim.enemies = []; for (const s of sim.spawns) s.enemy = null;
  p.respawn(-50, 230); q.respawn(-46, 224); p.hp = 1; p.safeT = 0; q.safeT = 0;
  q.hp = 0; q.down = 25;
  await a.waitForTimeout(400);
  await b.evaluate(() => window.__game.session.call(null));
  await a.waitForTimeout(500);
  const row = await a.textContent('.mate');
  check('en línea: quien cae lo dice con letras', /en el suelo/.test(row), row);
  check('en línea: con destellos suaves nada late', await a.evaluate(() => ['#hearts .heart', '.marker.call i'].every((s) => { const e = document.querySelector(s); return getComputedStyle(e, s.endsWith('i') ? '::after' : null).animationName === 'none'; })));
  const seen = await problems(a, ['#hearts', '#team', '#top-right', '#help']);
  check('en línea: nada se pisa', !seen.length, seen.join(', '));
  await a.screenshot({ path: path.join(OUT, `${prefix}-linea.jpg`), type: 'jpeg', quality: 88 });
  await b.screenshot({ path: path.join(OUT, `${prefix}-linea-caida.jpg`), type: 'jpeg', quality: 88 });
}
check('0 errores', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
await web.close();
process.exit(bad ? 1 : 0);
