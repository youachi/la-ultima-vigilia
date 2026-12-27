// ¿Se para la imagen en la primera pelea con El Extinto? Navegador sin estrenar, la pelea entera, con espadazos de
// verdad (la flecha y la bomba que lo marean se dan por acertadas), y cada imagen de más de 40 ms con lo que acababa de pasar. Medio minuto; sola, sin nada más a la vez.
//   INVISIBLE=1 node tests/navegador/extinto.mjs [traza]   (la traza ocupa unos 700 MB en tests/salida: leerla por renglones y borrarla)
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const LIMIT = 50; // ms sin imagen nueva
const trace = process.argv[2] === 'traza';
const { page, browser, errors, close } = await openGame({ uncapped: false, quality: 'alta', readable: trace });
await page.keyboard.press('Enter');
await page.waitForTimeout(2500);
const file = path.join(OUT, 'extinto-traza.json');
if (trace) await browser.startTracing(page, { path: file, categories: ['devtools.timeline', 'toplevel', 'cc', 'gpu', 'viz', 'blink', 'v8', 'disabled-by-default-devtools.timeline', 'disabled-by-default-gpu.service', 'blink.user_timing'] });

const slow = await page.evaluate(async () => {
  const g = window.__game;
  const { sim } = g.session;
  for (const f of ['cripta', 'arco', 'bombas', 'abierta:jefe']) sim.setFlag(f);
  sim.hurtPlayer = () => false;
  g.player.respawn(2000, -57);
  g.input.yaw = g.player.facing = 0;
  g.cameraRig.smooth = null;
  const boss = g.enemies.find((e) => e.type === 'boss');
  const out = [];
  const log = [];
  const say = (what) => { log.push([performance.now(), what]); if (log.length > 5) log.shift(); };
  const emit = sim.emit.bind(sim);
  sim.emit = (e) => { say(e.t); return emit(e); };
  let last = performance.now();
  let on = true;
  let mode = '';
  const tick = () => {
    const now = performance.now();
    if (boss.mode !== mode) { mode = boss.mode; say(`${mode}/${boss.phase}`); }
    if (now - last > 40) { performance.mark(`TIRON ${Math.round(now - last)}`); out.push({ ms: Math.round(now - last), antes: log.map(([t, w]) => `${w} -${Math.round(now - t)}`).join(', ') }); }
    last = now;
    if (on) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const press = async (code) => { dispatchEvent(new KeyboardEvent('keydown', { code })); await wait(60); dispatchEvent(new KeyboardEvent('keyup', { code })); };
  const until = performance.now() + 40000;
  while (!boss.dead && performance.now() < until) {
    await wait(120);
    if (g.state !== 'play') continue;
    const p = g.player;
    const a = Math.atan2(-(boss.pos.x - p.pos.x), -(boss.pos.z - p.pos.z));
    g.input.yaw = a;
    if (boss.mode === 'dazed') {
      const d = Math.hypot(boss.pos.x - p.pos.x, boss.pos.z - p.pos.z);
      if (d > 2.6) { p.pos.x = boss.pos.x + Math.sin(a) * 2.2; p.pos.z = boss.pos.z + Math.cos(a) * 2.2; }
      p.facing = a;
      await press('KeyJ');
    } else if (boss.mode === 'hover' && boss.modeT > 2) sim.hitEnemy(boss, 1, p.pos.x, p.pos.z, 'arrow', g.session.me);
    else if (boss.phase === 3 && boss.mode === 'aim') { sim.emit({ t: 'boom', x: boss.pos.x, y: boss.pos.y, z: boss.pos.z }); sim.hitEnemy(boss, 1, p.pos.x, p.pos.z, 'bomb', g.session.me); }
  }
  await wait(2500);
  on = false;
  return { out, muerto: !!boss.dead, hp: boss.hp, fase: boss.phase };
});
if (trace) await browser.stopTracing();
console.log(`vencido ${slow.muerto} (fase ${slow.fase}, vida ${slow.hp})`);
for (const s of slow.out) console.log(`${s.ms} ms · ${s.antes}`);
console.log(`errores ${errors.length}`, [...new Set(errors)].join('\n'));
await close();
process.exit(errors.length || !slow.muerto || slow.out.some((s) => s.ms > LIMIT) ? 1 : 0);
