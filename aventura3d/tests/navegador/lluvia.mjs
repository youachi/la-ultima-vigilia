// La lluvia en un navegador: la aldea y el lago en seco y lloviendo, de noche, a cubierto, y el granero con lo que queda
// de harina en cada caso. Mide el tiempo por imagen en seco y lloviendo. Usa INVISIBLE=1.
//   INVISIBLE=1 node tests/navegador/lluvia.mjs [calidad] [fotos]     con "fotos", sin medir; con "noche", solo la noche y el saco robado; con "medir", solo medir; con "aviso", solo el aviso de que los enemigos notan menos
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const quality = process.argv[2] ?? 'alta';
const { page, errors, close } = await openGame({ width: 1920, height: 1080 });
await page.evaluate((q) => localStorage.setItem('tavi-calidad', q), quality);
await page.reload();
await page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
const only = process.argv[3]; // fotos, noche o medir
let bad = 0;
const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'bien ' : 'FALLO', text); };

// Maren en (x, z) mirando hacia (tx, tz); level: cuánto llueve; soaked: el suelo ya mojado
const stage = async ([x, z], [tx, tz], hour, level, flags = [], pitch = -0.12) => {
  await page.evaluate(([px, pz, dx, dz, h, l, fl, pt]) => {
    const g = window.__game;
    if (g.state !== 'play') g.setState('play');
    const { sim } = g.session;
    for (const f of fl) sim.setFlag(f);
    sim.passTime(h);
    sim.timeSpeed = 0;
    sim.hurtPlayer = () => false;
    sim.weather.on = l > 0;
    sim.weather.level = l;
    window.__world.rain.soaked.value = l > 0.45 ? 1 : 0;
    g.player.respawn(px, pz);
    g.input.yaw = g.player.facing = Math.atan2(-(dx - px), -(dz - pz)) + 0.12;
    g.input.pitch = pt;
    g.cameraRig.smooth = null;
  }, [x, z, tx, tz, hour, level, flags, pitch]);
  await page.waitForTimeout(3200); // la luz ambiental se rehace cada 2,5 s
};
const shot = (name) => page.screenshot({ path: path.join(OUT, `lluvia-${name}.jpg`), type: 'jpeg', quality: 88 });
const frames = (seconds) => page.evaluate((s) => new Promise((done) => {
  const t = [];
  let last = performance.now();
  const end = last + s * 1000;
  const f = (n) => { t.push(n - last); last = n; if (n < end) requestAnimationFrame(f); else { t.sort((a, b) => a - b); done([t[t.length >> 1], t[Math.floor(t.length * 0.95)], t[Math.floor(t.length * 0.99)]].map((v) => Math.round(v * 100) / 100)); } };
  requestAnimationFrame(f);
}), seconds);

// El aviso sale una sola vez, lloviendo y con un enemigo tranquilo cerca
const warned = async () => {
  const text = () => page.evaluate(() => { const g = window.__game; return { taught: g.taughtRain, seen: !!document.querySelector('#toast.show')?.textContent.startsWith('La lluvia tapa tus pasos') }; });
  const crab = (d) => page.evaluate((n) => { const g = window.__game; const { sim } = g.session; sim.enemies = []; const e = sim.addEnemy('crab', g.player.pos.x, g.player.pos.z - n); e.move = () => false; window.__crab = e; }, d);
  await stage([-60, 100], [-60, 80], 12, 0);
  await crab(9);
  await page.waitForTimeout(600);
  check(!(await text()).taught && await page.evaluate(() => window.__crab.mode !== 'wander'), 'en seco el cangrejo la nota a 9 m, y no hay aviso');
  await stage([-60, 100], [-60, 80], 12, 1);
  await crab(9);
  await page.waitForTimeout(700);
  const t = await text();
  check(t.taught && t.seen, 'lloviendo sale el aviso');
  check(await page.evaluate(() => window.__crab.mode === 'wander'), 'y el cangrejo no la nota a 9 m');
  await shot('aviso');
  await page.waitForTimeout(8500);
  check(!(await text()).seen, 'el aviso se va y no se repite');
};
if (only === 'aviso') { await warned(); for (const e of errors) console.log(e); await close(); process.exit(bad || errors.length ? 1 : 0); }

const VIEWS = { aldea: [[2, 40], [4, 26], 12], camino: [[3, 12], [3, 24], 12], lago: [[-47, -16], [-70, -20], 15.5] };
const cost = {};
for (const round of only && only !== 'medir' ? [] : ['', '2']) {
  for (const [name, [at, to, hour]] of Object.entries(VIEWS)) {
    for (const [k, level] of [['seco', 0], ['lluvia', 1]]) {
      await stage(at, to, hour, level);
      cost[`${name}-${k}${round}`] = await frames(3);
      if (!round) await shot(`${name}-${k}`);
    }
  }
}
console.log('ms por imagen [mediana, p95, p99]', JSON.stringify(cost));
if (only === 'medir') { await close(); process.exit(errors.length ? 1 : 0); }
await stage([2, 40], [4, 26], 12, 0.4);
await shot('se-cierra');
await stage([2, 40], [4, 26], 22.5, 1);
await shot('noche');
// sin Maren, que dentro lo tapa todo
const barn = async (name, hour, level, flags) => {
  await stage([20.6, 27.4], [22, 24.9], hour, level, flags, -0.35);
  await page.evaluate(() => { const g = window.__game; g.view.players.get(g.player.id).root.traverse((o) => { if (o.isMesh) o.material.visible = false; }); });
  await page.waitForTimeout(200);
  await shot(`granero-${name}`);
};
if (only === 'noche') { await barn('falta', 10, 0, ['aldea:saqueada']); await close(); process.exit(errors.length ? 1 : 0); }
await stage([9, 27.5], [12.5, 23], 9.5, 1);
await shot('cobertizo');
await stage([-4, 22], [-9, 20.5], 9.5, 1);
await shot('porche');
await stage([10.2, 19], [14, 19], 11.6, 1);
await page.waitForTimeout(2500);
await shot('fragua');
await barn('lluvia', 18.6, 1, []);
await barn('poco', 10, 0, []);
await barn('falta', 10, 0, ['aldea:saqueada']);
await barn('lleno', 10, 0, ['barco:hablado']);
await stage([2, 40], [4, 26], 12, 1, ['faro', 'poniente']);
await page.waitForTimeout(8000);
await shot('con-faros');
check(await page.evaluate(() => window.__game.rained === 1), 'el dibujo sigue a la partida');
await page.evaluate(() => { window.__game.player.respawn(2000, 0); });
await page.waitForTimeout(800);
check(await page.evaluate(() => window.__game.inside), 'en la cripta no llueve');
await shot('cripta');
console.log(bad ? `FALLOS: ${bad}` : 'bien', '· errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(bad || errors.length ? 1 : 0);
