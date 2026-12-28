// ¿Se para la imagen la primera vez que sale cada rótulo o pantalla, al levantarse, con el faro o al cambiar la calidad? El navegador prepara entonces los programas de la
// gráfica con que los pinta, y en una primera visita aún no los tiene guardados. Se recorren dos veces: la segunda, con
// todo ya preparado, sirve para comparar. Un minuto; sola, sin nada más a la vez.
//   INVISIBLE=1 node tests/navegador/rotulos.mjs

import { openGame, openPage } from './comun.mjs';

const LIMIT = 50; // ms sin imagen nueva
const { page, browser, url, errors, loadMs, close } = await openGame({ uncapped: false, quality: 'alta' });
console.log(`carga ${(loadMs / 1000).toFixed(1)} s`);
await page.waitForTimeout(1500);

// Hace algo y dice lo peor que tarda una imagen en los instantes siguientes
const worst = (name, arg) => page.evaluate(([n, a]) => new Promise((resolve) => {
  const g = window.__game;
  const el = (id) => document.getElementById(id);
  const flash = (id, text) => { if (text) el(id).append(text); el(id).classList.add('show'); setTimeout(() => el(id).classList.remove('show'), 600); };
  const does = {
    partida: () => { g.newGame(); g.session.sim.hurtPlayer = () => false; g.session.sim.timeSpeed = 0; },
    estado: () => g.setState(a),
    rotulo: () => flash(a, a === 'card' || a === 'damage-flash' || a === 'fade' ? '' : 'Halmar'),
    apertura: () => { g.skipIntro = false; g.newGame(); },
    seguir: () => { g.skipIntro = true; g.endIntro(); },
    charla: () => g.startTalk('Aldren', ['Halmar lleva once días sin barcos.', 'Baja a la cripta.']),
    muestra: () => { el(a).hidden = false; setTimeout(() => { el(a).hidden = true; }, 350); },
    // una barra que mengua ya a la vista: enseñarla menguada desde el principio no repinta lo mismo
    mengua: () => {
      const [box, bar] = { jefe: ['boss', 'boss-fill'], enemigo: ['foe', 'foe-fill'], pulsar: ['prompt', 'prompt-bar'], levantar: ['fallen', 'fallen-bar'] }[a].map(el);
      const falls = a === 'jefe' || a === 'enemigo';
      const paint = (v) => { bar.style.cssText = falls ? `transform: scaleX(${v})` : `width: ${v * 100}%`; };
      if (a === 'enemigo') box.style.transform = 'translate(50vw, 40vh)';
      paint(falls ? 1 : 0);
      box.hidden = false;
      setTimeout(() => paint(falls ? 0.96 : 0.04), 400);
      setTimeout(() => paint(0.6), 700);
      setTimeout(() => { box.hidden = true; bar.style.cssText = ''; }, 1000);
    },
    corre: () => { g.player.stamina = 40; },
    final: () => g.startEnding('faro'),
    levantarse: () => g.retry(),
    faro: () => { g.player.respawn(57, 92); g.session.sim.setFlag('faro'); g.setState('play'); g.input.yaw = 0; g.input.pitch = 0.3; },
    calidad: () => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG' })), // a media, a baja y otra vez a alta
    poca: () => { g.player.hp = 2; },
  };
  let last = performance.now();
  const end = last + ({ apertura: 3500, mengua: 1200 }[n] ?? 450);
  let peor = 0;
  does[n]();
  const tick = () => {
    const now = performance.now();
    peor = Math.max(peor, now - last);
    last = now;
    if (now < end) requestAnimationFrame(tick); else resolve(Math.round(peor));
  };
  requestAnimationFrame(tick);
}), [name, arg]);

const STEPS = [['apertura'], ['seguir'], ['partida'], ['corre'], ['rotulo', 'banner'], ['rotulo', 'toast'], ['rotulo', 'saved'], ['charla'], ['estado', 'play'],
  ['rotulo', 'overheard'], ['muestra', 'prompt'], ['muestra', 'foe'], ['muestra', 'boss'], ['mengua', 'jefe'], ['mengua', 'enemigo'], ['mengua', 'pulsar'], ['mengua', 'levantar'], ['muestra', 'crosshair'], ['muestra', 'item'], ['rotulo', 'damage-flash'], ['poca'],
  ['rotulo', 'card'], ['rotulo', 'fade'], ['estado', 'pause'], ['estado', 'map'], ['estado', 'shop'], ['estado', 'options'],
  ['estado', 'gameover'], ['final'], ['estado', 'play'],
  ['levantarse'], ['faro'], ['calidad'], ['calidad'], ['calidad']];
const laps = [[], []];
for (const lap of laps) for (const s of STEPS) lap.push(await worst(...s));
STEPS.forEach((s, i) => console.log(s.join(' ').padEnd(22), `${laps[0][i]}`.padStart(5), 'ms la primera vez ·', `${laps[1][i]}`.padStart(4), 'la segunda'));
const slow = (lap) => lap.filter((v) => v > LIMIT);
const sum = (a) => a.reduce((x, y) => x + y, 0);
console.log(`más de ${LIMIT} ms: ${slow(laps[0]).length} la primera vez (${sum(slow(laps[0]))} ms), ${slow(laps[1]).length} la segunda (${sum(slow(laps[1]))} ms) · errores ${errors.length}`, [...new Set(errors)].join('\n'));
// Quien empezó en calidad baja y la sube: hay que preparar casi todos los programas. Se sigue jugando mientras tanto, y el
// cambio da un solo salto corto (de golpe eran más de seis segundos)
const RAISE_LIMIT = 1000;
await page.close();
const low = await openPage(browser, url, { quality: 'baja', errors });
const raise = await low.page.evaluate(() => new Promise((resolve) => {
  window.__game.newGame();
  const gaps = [];
  const start = performance.now();
  let last = start;
  let after = 0;
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG' }));
  const tick = () => {
    const now = performance.now();
    gaps.push(now - last);
    last = now;
    if (window.__postfx.quality === 'alta') after++;
    if (after < 60 && now - start < 30000) return requestAnimationFrame(tick);
    gaps.sort((a, b) => b - a);
    resolve({ segundos: +((now - start) / 1000).toFixed(1), peores: gaps.slice(0, 3).map(Math.round), llega: after > 0 });
  };
  requestAnimationFrame(tick);
}));
console.log('subir de baja a alta', JSON.stringify(raise), 'errores', errors.length);
await close();
const stops = STEPS.filter((_, i) => laps[0][i] > LIMIT);
process.exit(errors.length || stops.length || !raise.llega || raise.peores[0] > RAISE_LIMIT ? 1 : 0);
