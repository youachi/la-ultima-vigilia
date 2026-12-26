// ¿Aguanta el servidor publicado? Grupos de jugadores automáticos siguiendo la historia por internet.
//   node tests/largas/publico.mjs https://tu-direccion.onrender.com [grupos] [segundos] [por grupo]
// Mira dos cosas: si la partida va a su velocidad (60 pasos por segundo) y si las fotos llegan
// seguidas (una cada 50 ms). Todos salen de la misma IP: como mucho 8 conexiones.

import { Robot, sleep } from '../helpers/robots.mjs';
import { Bot } from '../helpers/bot.mjs';

const [address, groups = 1, seconds = 40, size = 4] = process.argv.slice(2);
if (!address) { console.log('Falta la dirección: node tests/largas/publico.mjs https://...'); process.exit(1); }
const server = { ws: `${address.replace(/^http/, 'ws').replace(/\/$/, '')}/ws` };

const all = [];
let failed = false;
try {
  for (let g = 0; g < Number(groups); g++) {
    const team = Array.from({ length: Number(size) }, (_, i) => new Robot(server, { name: `Prueba${g + 1}${i + 1}`, look: i }));
    all.push(...team);
    if (!await team[0].create()) throw new Error(`no se pudo crear la sala: ${team[0].log.join(' > ')}`);
    for (const r of team.slice(1)) if (!await r.join(team[0].code)) throw new Error(`no se pudo entrar: ${r.log.join(' > ')}`);
    team[0].session.start();
    for (const r of team) if (!await r.until(() => r.session.buffer.length > 3)) throw new Error('no llegan fotos de la partida');
  }
  const seen = all.map((r) => {
    const bot = new Bot(r.session);
    r.think = () => bot.think();
    const s = { at: [], ticks: [] };
    const receive = r.session.receive.bind(r.session);
    r.session.receive = (m) => { if (m.k === 's') { s.at.push(performance.now()); s.ticks.push(m.t); } receive(m); };
    return s;
  });
  await sleep(Number(seconds) * 1000);
  all.forEach((r, i) => {
    const { at, ticks } = seen[i];
    const gaps = at.slice(1).map((t, j) => t - at[j]).sort((a, b) => a - b);
    const q = (f) => gaps[Math.floor((gaps.length - 1) * f)];
    const speed = (ticks.at(-1) - ticks[0]) / ((at.at(-1) - at[0]) / 1000);
    const cuts = r.log.filter((l) => l.startsWith('reconectando')).length;
    if (speed < 57 || q(0.99) > 250 || cuts) failed = true;
    console.log(`${r.profile.name}: ${speed.toFixed(1)} pasos/s · fotos cada ${q(0.5).toFixed(0)} ms (99 %: ${q(0.99).toFixed(0)}, peor ${q(1).toFixed(0)}) · correcciones ${r.session.stats.corrections}, la mayor ${r.session.stats.maxError.toFixed(2)} m · cortes ${cuts}`);
  });
} catch (e) {
  failed = true;
  console.log('✖', e.message);
}
for (const r of all) r.stop();
await sleep(500);
console.log(failed ? '✖ NO VA BIEN' : '✔ VA BIEN');
process.exit(failed ? 1 : 0);
