// Punto de entrada: renderizador, carga de recursos, mundo, efectos de cámara y bucle principal.

import * as THREE from 'three';
import { SIM_DT } from './sim/config.js';
import { loadAssets } from './assets.js';
import { buildWorld } from './world.js';
import { setShadowQuality } from './sky.js';
import { createPostFX, QUALITIES } from './postfx.js';
import { createAutoQuality } from './auto-quality.js';
import { Input } from './input.js';
import { initAudio, sfx } from './audio.js';
import { Game } from './game.js';
import * as ui from './ui.js';

const container = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // bordes suavizados
// "Tone mapping" neutro: convierte la luz HDR (que puede ser muy intensa) en colores de
// pantalla de forma natural, como una cámara de fotos, sin apagar los colores
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.95;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// lejos: hasta las islas del horizonte (la bruma oculta lo demás)
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 9000);

const loadingBar = document.getElementById('loading-bar');
const assets = await loadAssets(renderer, (p) => {
  loadingBar.style.width = `${Math.round(p * 90)}%`;
});
await new Promise((r) => setTimeout(r, 0)); // deja pintar la barra antes de generar la isla

const world = buildWorld(scene, renderer, assets);
const postfx = createPostFX(renderer, scene, camera);

// Calidad gráfica (tecla G): alta / media / baja. Se recuerda en este navegador.
// Si el jugador no la ha elegido, empieza en alta y baja sola si el ordenador va justo.
let quality = localStorage.getItem('tavi-calidad');
const autoQuality = createAutoQuality(!QUALITIES.includes(quality));
if (!QUALITIES.includes(quality)) quality = 'alta';
function applyQuality(q, chosen = false) {
  quality = q;
  postfx.setQuality(q);
  setShadowQuality(world.sun, q);
  world.grass.setQuality(q);
  if (chosen) {
    localStorage.setItem('tavi-calidad', q);
    autoQuality.stop();
  }
}
applyQuality(quality);

// Teclas de ajustes: G = calidad gráfica, T = acelerar el paso del tiempo (día/noche)
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyG') {
    applyQuality(QUALITIES[(QUALITIES.indexOf(quality) + 1) % QUALITIES.length], true);
    ui.toast(`Calidad gráfica: ${quality}`);
  } else if (e.code === 'KeyT') {
    const s = world.sky.state;
    s.speed = s.speed === 1 ? 60 : 1;
    ui.toast(s.speed === 1 ? 'Tiempo normal' : 'Tiempo acelerado x60');
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  postfx.setSize(window.innerWidth, window.innerHeight);
});

const input = new Input(renderer.domElement);
input.onFirstInput = initAudio;
const game = new Game({ scene, camera, world, input, sfx });
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) Object.assign(window, { __game: game, __renderer: renderer, __world: world }); // para depurar

// Bruma atmosférica y sombras de montaña en todos los materiales (ver atmosphere.js)
world.atmosphere.patchScene(scene);

// Compilamos los shaders antes de quitar la pantalla de carga (evita tirones al empezar)
await renderer.compileAsync(scene, camera);
document.getElementById('loading').remove();

// Bucle: lógica en pasos fijos de 1/60 s; dibujo una vez por fotograma
let last = performance.now();
let accumulator = 0;
let patchTimer = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.25);
  if (autoQuality.tooSlow(now - last) && quality !== 'baja') {
    applyQuality(QUALITIES[QUALITIES.indexOf(quality) + 1]);
    ui.toast(`Calidad gráfica: ${quality} (ajuste automático)`);
  }
  accumulator += dt;
  last = now;
  while (accumulator >= SIM_DT) {
    game.update(SIM_DT);
    accumulator -= SIM_DT;
  }
  world.update(now / 1000, dt, game.player.pos, camera);
  // objetos creados durante la partida (monedas, efectos...) también reciben la bruma
  patchTimer -= dt;
  if (patchTimer <= 0) {
    patchTimer = 1;
    world.atmosphere.patchScene(scene);
  }
  postfx.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
