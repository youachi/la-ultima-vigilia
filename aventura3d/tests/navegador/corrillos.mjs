// Los vecinos hablando entre ellos: una foto de cada corrillo con la frase en pantalla. Usa INVISIBLE=1.
//   INVISIBLE=1 node tests/navegador/corrillos.mjs
import path from 'node:path';
import { openGame, OUT } from './comun.mjs';
import { CHATS, heardFlag } from '../../src/sim/gossip-data.js';

// nombre, sitio de Maren, hacia dónde mira la cámara, hora y marcas de la partida
const SHOTS = [
  ['camino', [3.4, 27.6], [3.6, 22.6], 11.6, []],
  ['lumbre', [6.2, 32.6], [10.6, 32], 18.4, ['faro']],
  ['diario', [3.4, 27.6], [3.6, 22.6], 11.6, ['faro', 'poniente', ...CHATS.map(heardFlag)]], // sin noticias: lo de diario
];
const { page, errors, close } = await openGame({ width: 1280, height: 720 });
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
let bad = 0;
for (const [name, at, to, hour, flags] of SHOTS) {
  await page.evaluate(([[x, z], [tx, tz], h, fl]) => {
    const g = window.__game;
    if (g.state !== 'play') g.endIntro?.();
    if (g.state !== 'play') g.setState('play');
    const { sim } = g.session;
    document.getElementById('overheard').classList.remove('show');
    for (const f of fl) sim.setFlag(f);
    sim.passTime(h);
    g.player.respawn(x, z);
    g.input.yaw = g.player.facing = Math.atan2(-(tx - x), -(tz - z));
    g.input.pitch = -0.12;
    g.cameraRig.smooth = null;
  }, [at, to, hour, flags]);
  await page.waitForFunction(() => document.getElementById('overheard').classList.contains('show'), null, { timeout: 15000 }).catch(() => { bad++; });
  await page.waitForTimeout(900);
  console.log(name, '·', await page.textContent('#overheard'));
  await page.screenshot({ path: path.join(OUT, `corrillo-${name}.jpg`), type: 'jpeg', quality: 85 });
}
// ventana baja: que no se monte encima del aviso de la tecla
await page.setViewportSize({ width: 900, height: 420 });
await page.waitForTimeout(400);
await page.evaluate(() => { document.getElementById('overheard').classList.add('show'); document.getElementById('prompt').hidden = false; });
const over = await page.evaluate(() => { const [a, b] = ['overheard', 'prompt'].map((i) => document.getElementById(i).getBoundingClientRect()); return a.bottom > b.top || a.top < 0; });
if (over) { bad++; console.log('en una ventana baja se tapan'); }
console.log(bad ? `FALLOS: ${bad}` : 'bien', '· errores', JSON.stringify([...new Set(errors)]));
await close();
process.exit(bad || errors.length ? 1 : 0);
