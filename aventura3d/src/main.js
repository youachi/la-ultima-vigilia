// Punto de entrada: renderizador, carga de recursos, mundo, menús y bucle principal.

import * as THREE from 'three';
import { SIM_DT } from './sim/config.js';
import { loadAssets } from './assets.js';
import { buildWorld } from './world.js';
import { setShadowQuality } from './sky.js';
import { installGrade } from './mood.js';
import { createPostFX, QUALITIES } from './postfx.js';
import { createDetailBudget } from './detail-budget.js';
import { createFrameLimit } from './frame-limit.js';
import { settings, onSettings, setLayout } from './settings.js';
import { createAutoQuality } from './auto-quality.js';
import { Input } from './input.js';
import { initAudio, prepareAudio, sfx } from './audio.js';
import { createMusic } from './music.js';
import { Game } from './game.js';
import { OnlineGame } from './net/online-game.js';
import { setupMenus } from './menus.js';
import { loadQuality, writeQuality } from './save.js';
import { createEnemyView, ENEMY_TYPES } from './views/enemy-view.js';
import { PlayerView } from './views/player-view.js';
import { preparePaper } from './map-view.js';
import { rehearse } from './rehearse.js';
import * as ui from './ui.js';

const debug = import.meta.env.DEV || new URLSearchParams(location.search).has('debug');

const loadingError = (text) => { document.getElementById('loading-error').textContent = text; };
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  loadingError('Este navegador no puede dibujar en 3D (le falta WebGL 2). Prueba con Chrome, Edge o Firefox actualizados y con la aceleración gráfica encendida.');
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // bordes suavizados
// Convierte la luz (que puede ser muy intensa) en colores de pantalla, como una cámara de fotos,
// y apaga los colores fríos (ver mood.js)
installGrade(renderer);
renderer.toneMappingExposure = 0.95;
document.getElementById('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
// lejos: hasta las islas del horizonte (la bruma oculta lo demás)
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 9000);

const loadingBar = document.getElementById('loading-bar');
const progress = async (p) => {
  loadingBar.style.width = `${Math.round(p * 100)}%`;
  await new Promise((r) => setTimeout(r, 0)); // deja pintar la barra
};
let assets;
try {
  assets = await loadAssets(renderer, (p) => progress(p * 0.7));
} catch (e) {
  loadingError('No se han podido descargar los archivos del juego. Comprueba la conexión y recarga la página.');
  throw e;
}
performance.mark('descargar'); // tiempos de carga: ver tests/navegador/primera-visita.mjs
await progress(0.72);

const world = buildWorld(scene, renderer, assets);
const postfx = createPostFX(renderer, scene, camera);
performance.mark('construir la isla');
await progress(0.82);

// Calidad gráfica: alta / media / baja (en Opciones, o tecla G). Se recuerda en este navegador.
// Si el jugador no la ha elegido, empieza en alta y baja sola si el ordenador va justo.
const budget = createDetailBudget(scene, camera, world.sun, world.atmosphere.patchObject); // y pone la bruma a lo que se haya quedado sin ella
let quality = loadQuality();
const autoQuality = createAutoQuality(!QUALITIES.includes(quality));
if (!QUALITIES.includes(quality)) quality = 'alta';
function applyQuality(q) {
  quality = q;
  postfx.setQuality(q);
  setShadowQuality(world.sun, q);
  world.sun.shadow.needsUpdate = true;
  world.grass.setQuality(q);
  world.rain.setQuality(q);
  budget.setQuality(q);
}
applyQuality(quality);

// La calidad que elige el jugador. Quien empezó en baja no tiene los programas de la gráfica con los que se dibuja en las
// otras: hacerlos de golpe congelaba la imagen más de seis segundos. Se piden, se sigue jugando, y se cambia al tenerlos
let wanted = quality;
let effectsReady = null; // la promesa de tenerlos
async function chooseQuality(q, say = false) {
  wanted = q;
  writeQuality(q);
  autoQuality.stop();
  if (q !== 'baja' && effectsReady !== true) {
    ui.toast('Preparando la calidad gráfica…', 20000);
    say = true;
    await (effectsReady ??= prepareEffects());
    effectsReady = true;
    if (wanted !== q) return;
  }
  applyQuality(q);
  if (say) ui.toast(`Calidad gráfica: ${q}`);
}
async function prepareEffects() {
  const samples = new Map(); // un objeto de cada material (el programa depende también de la malla: con piel, repetida...)
  scene.traverse((o) => {
    if (o.material && !Array.isArray(o.material)) samples.set(`${o.material.uuid} ${o.type} ${!!o.instanceColor} ${Object.keys(o.geometry.attributes)}`, o);
  });
  const target = (work) => { renderer.setRenderTarget(postfx.target); work(); renderer.setRenderTarget(null); };
  const list = [...samples.values()];
  for (const place of [true, false]) { // la cripta y la isla tienen otras luces, y otros programas
    for (let i = 0; i < list.length;) {
      const inside = !world.sun.visible;
      const start = performance.now();
      world.setInside(place);
      // compile solo recorre lo que se le da: unos pocos objetos en cada imagen, y con las luces de la escena
      target(() => { while (i < list.length && performance.now() - start < 5) { const few = list.slice(i, i += 3); renderer.compile({ traverse: (f) => few.forEach(f), traverseVisible() {} }, camera, scene); } });
      world.setInside(inside);
      await new Promise((r) => setTimeout(r, 16));
    }
  }
  target(() => postfx.compile());
  await programsReady();
  // la gráfica remata cada uno la primera vez que se usa, y son muchos: también de a poco
  let start = performance.now();
  for (const p of [...renderer.info.programs]) {
    p.getUniforms();
    if (performance.now() - start < 4) continue;
    await new Promise((r) => setTimeout(r, 16));
    start = performance.now();
  }
}
// La gráfica los hace a la vez, por su cuenta
async function programsReady() {
  while (!renderer.info.programs.every((p) => p.isReady())) await new Promise((r) => setTimeout(r, 50));
}

const input = new Input(renderer.domElement);
prepareAudio();
input.onFirstInput = initAudio;
window.addEventListener('pointerdown', initAudio); // también al pulsar un botón del menú
const music = createMusic();
const game = new Game({ scene, camera, world, input, sfx, music });
const online = new OnlineGame(game);
const menus = setupMenus({ game, online, input, quality: { get: () => wanted, set: chooseQuality } });
game.onPad = menus.padMenu;
// Los rótulos enseñan las teclas o los botones del mando, según con qué se esté jugando
onSettings(ui.drawKeyNames);
onSettings((s) => {
  document.documentElement.style.setProperty('--text', s.text);
  document.body.classList.toggle('calm', s.calm);
});
navigator.keyboard?.getLayoutMap?.().then((map) => { setLayout(map); ui.drawKeyNames(); }).catch(() => {}); // si no se sabe, el español
input.onDevice = (device) => {
  document.body.classList.toggle('pad', !!device);
  ui.drawKeyNames();
  if (device) ui.remindKeys();
};
input.onPadLost = () => {
  if (game.state === 'play') game.setState('pause');
  ui.toast('El mando se ha desconectado', 5000);
};
// Esc suelta el ratón (lo hace el propio navegador): aprovechamos para abrir la pausa
input.onUnlock = () => { if (game.state === 'play') game.setState('pause'); else game.endIntro(); };
game.skipIntro = debug && !new URLSearchParams(location.search).has('intro'); // las pruebas van directas a jugar

window.addEventListener('keydown', (e) => {
  if (e.repeat || !input.enabled || /^(INPUT|SELECT)$/.test(e.target?.tagName ?? '')) return;
  if ((e.code === 'F2' || !input.bindings[e.code]) && game.cheats.key(e.code)) { e.preventDefault(); return; }
  if (e.code === 'KeyG' && !input.bindings.KeyG) {
    chooseQuality(QUALITIES[(QUALITIES.indexOf(wanted) + 1) % QUALITIES.length], true);
  } else if (e.code === 'KeyT' && debug && !game.session.online) {
    // para probar: acelera el paso del día y la noche
    const { sim } = game.session;
    sim.timeSpeed = sim.timeSpeed === 1 ? 60 : 1;
    world.sky.state.speed = sim.timeSpeed;
    ui.toast(sim.timeSpeed === 1 ? 'Tiempo normal' : 'Tiempo acelerado ×60');
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  postfx.setSize(window.innerWidth, window.innerHeight);
});

if (debug) Object.assign(window, { __game: game, __online: online, __renderer: renderer, __world: world, __music: music, __postfx: postfx }); // para depurar y para las pruebas

// Bruma atmosférica y sombras de montaña en todos los materiales (ver atmosphere.js)
world.atmosphere.patchScene(scene);

// ---------------- Calentamiento ----------------
// La primera vez que la tarjeta gráfica dibuja algo tiene que compilar sus programas y copiar sus
// texturas y mallas, y eso da un tirón. Lo hacemos ahora, detrás de la pantalla de carga: se
// dibuja TODO una vez, aunque no se vea, en la isla y en la cripta.
async function warmUp() {
  // Un ejemplar escondido de cada criatura se queda para siempre. Cuando desaparece el último que
  // usa un programa de la gráfica, este se borra, y habría que compilarlo otra vez (un tirón) al
  // aparecer el siguiente.
  const samples = [...ENEMY_TYPES.map((type) => createEnemyView(type, scene)), new PlayerView(scene, { look: 1 })];
  for (const s of samples) { s.root.position.set(0, -60, 0); world.atmosphere.patchScene(s.root); }
  world.atmosphere.patchScene(scene); // lo que se ha creado con la partida
  budget.prepare();
  const changed = [];
  const hidden = [];
  scene.traverse((o) => {
    if (o.isMesh || o.isPoints || o.isSprite) { if (o.frustumCulled) { changed.push(o); o.frustumCulled = false; } }
    if (o.isMesh && !o.visible) { hidden.push(o); o.visible = true; } // estelas, anillos, marcas: solo salen a ratos
  });
  game.effects.boom(0, -60, 0);
  game.effects.sparkle(0, -60, 0);
  game.effects.update(0.01);
  const scenery = (inside) => {
    game.inside = inside;
    world.setInside(inside);
    for (const v of game.view.enemies.values()) v.root.visible = true;
    game.view.sync(game.view.shots, ['arrow', 'mist', 'bomb'].map((kind, i) => ({ id: -1 - i, kind, fire: true })), (s) => game.view.makeShot(s));
    world.update(0, 0, game.player.pos, camera); // esconde lo lejano: enseñarlo todo, después
    world.challenges.showAll();
    world.places.showAll();
    world.village.showAll();
    world.sun.shadow.needsUpdate = true; // las sombras también se calientan, dentro y fuera
    world.rain.showAll();
    world.wildlife.showAll();
  };
  // primero se piden todos los programas, y la tarjeta los va compilando a la vez...
  // Cada material lleva uno para dibujar en pantalla (calidad baja) y otro para el lienzo de los efectos (postfx.js). Se
  // piden los dos: si no, al bajar la calidad o al aparecer algo escondido hasta entonces, habría que hacerlos en plena partida
  const targets = quality === 'baja' ? [null] : [null, postfx.target];
  for (const inside of [true, false]) {
    scenery(inside);
    for (const target of targets) { renderer.setRenderTarget(target); renderer.compile(scene, camera); }
  }
  renderer.setRenderTarget(null);
  await programsReady();
  if (quality !== 'baja') effectsReady = true;
  await progress(0.95);
  // ...y después se dibuja cada decorado una vez
  for (const inside of [true, false]) {
    scenery(inside);
    if (inside) world.dungeon.takeReflection(renderer, scene);
    postfx.render();
    // y otra vez como en calidad baja: la tarjeta termina cada programa en su primer dibujo, y si no, la imagen se
    // pararía más de una décima justo cuando el juego baja la calidad porque va lento
    if (quality !== 'baja') postfx.render(true);
  }
  for (const s of samples) s.root.visible = false;
  for (const o of changed) o.frustumCulled = true;
  for (const o of hidden) o.visible = false;
  game.view.sync(game.view.shots, []);
  game.effects.clear();
  game.inside = null;
}
game.draw(0);
performance.mark('preparar la partida');
await progress(0.9);
await warmUp();
performance.mark('calentar la gráfica');
await rehearse();
performance.mark('ensayar los rótulos');
await progress(1);
document.getElementById('loading').remove();
if (!online.tryResume(menus.invited)) {
  if (menus.invited) game.setState('online');
  else ui.showScreen('title', game); // ahora que se ve, elige el primer botón
}

// ---------------- Bucle ----------------
// La lógica va en pasos fijos de 1/60 s; el dibujo, una vez por fotograma
let last = performance.now();
let accumulator = 0;
const limit = createFrameLimit();
function frame(now) {
  requestAnimationFrame(frame); // lo primero: si un fotograma falla, el juego no se queda congelado
  const relaxed = { chosen: settings.fps, menu: game.inMenu, away: !document.hasFocus() };
  if (!limit.ready(now, relaxed)) return;
  const dt = Math.min((now - last) / 1000, 0.25);
  const drop = relaxed.chosen || relaxed.menu || relaxed.away || quality === 'baja' ? 0 : autoQuality.drop(now - last);
  if (drop) {
    applyQuality(QUALITIES[Math.min(QUALITIES.indexOf(quality) + drop, QUALITIES.length - 1)]);
    wanted = quality;
    ui.toast(`Calidad gráfica: ${quality} (ajuste automático)`);
  }
  accumulator += dt;
  last = now;
  while (accumulator >= SIM_DT) {
    game.update(SIM_DT);
    accumulator -= SIM_DT;
  }
  game.draw(dt, accumulator / SIM_DT);
  world.update(now / 1000, dt, game.focus, camera);
  budget.update(dt);
  postfx.setDarkness(game.inside ? 1 : world.sky.state.night);
  postfx.render();
}
requestAnimationFrame(frame);
preparePaper();

// ---------------- Imprevistos ----------------
window.addEventListener('storage', () => game.storageChanged()); // otra pestaña ha guardado
window.addEventListener('pagehide', () => game.saveBeforeClosing());

// La tarjeta gráfica se ha reiniciado (pasa al suspender el PC o actualizar el controlador): se
// guarda y se recarga la página. En línea, al recargar se vuelve solo a la misma partida.
renderer.domElement.addEventListener('webglcontextlost', () => {
  game.saveBeforeClosing();
  ui.toast('La tarjeta gráfica se ha reiniciado. Si no se arregla solo, recarga la página.', 60000);
});
renderer.domElement.addEventListener('webglcontextrestored', () => location.reload());
