// Las criaturas fuertes y las flechas, con flechas de verdad: la Loba las esquiva (tres fotos seguidas), el capitán las
// para con el timón y la Luz Verde las quema. Comprueba que no hieren y que sale el aviso. Usa INVISIBLE=1.
//   INVISIBLE=1 node tests/navegador/flechas.mjs [calidad]
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';

const { page, errors, close } = await openGame({ width: 1280, height: 720, quality: process.argv[2] ?? 'alta' });
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
let bad = 0;
const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'bien ' : 'FALLO', text); };

for (const [type, mode, word] of [['loba', 'chase', 'agacha'], ['capitan', 'chase', 'timón'], ['luzverde', 'idle', 'arden']]) {
  await page.evaluate(([t, m]) => {
    const g = window.__game;
    if (g.state !== 'play') g.setState('play');
    const { sim } = g.session;
    sim.passTime(12);
    sim.timeSpeed = 0;
    sim.hurtPlayer = () => false;
    sim.spawns = [];
    sim.enemies = [];
    g.player.respawn(-60, 100);
    g.input.yaw = g.player.facing = 0;
    g.input.pitch = -0.12;
    g.cameraRig.smooth = null;
    const e = window.__foe = sim.addEnemy(t, -60, 92);
    const { update } = e;
    e.setMode(m);
    e.facing = Math.PI;
    // quieto, pero la Loba sí puede esquivar
    e.update = (dt, s) => { e.facing = Math.PI; if (t !== 'loba') return; e.wait = 9; update.call(e, dt, s); e.facing = Math.PI; };
    if (t === 'loba') e.walk = (_, dt) => e.move(0, 0, dt);
  }, [type, mode]);
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const g = window.__game;
    const e = window.__foe;
    const p = g.player;
    const d = p.pos.z - e.pos.z;
    window.__x = e.pos.x;
    g.session.sim.shootArrow(p, { aim: Math.atan2(-(e.pos.x - p.pos.x), d), pitch: Math.atan2(e.pos.y + e.body.height * 0.5 - p.pos.y - 1.35 + 0.1, d) });
  });
  for (let i = 1; i <= 3; i++) {
    await page.screenshot({ path: path.join(OUT, `flechas-${type}-${i}.jpg`), type: 'jpeg', quality: 86 });
  }
  await page.waitForTimeout(500);
  const s = await page.evaluate(() => ({ lost: window.__foe.maxHp - window.__foe.hp, aside: Math.abs(window.__foe.pos.x - window.__x), told: document.querySelector('#toast.show')?.textContent ?? '' }));
  check(s.lost === 0, `${type}: la flecha no la hiere`);
  check(s.told.includes(word), `${type}: aviso «${s.told}»`);
  if (type === 'loba') check(s.aside > 1.2, `se aparta ${s.aside.toFixed(1)} m`);
}
console.log(bad ? `FALLOS: ${bad}` : 'bien', '· errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(bad || errors.length ? 1 : 0);
