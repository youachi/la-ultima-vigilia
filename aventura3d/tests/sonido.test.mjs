// Sonido: no se puede escuchar desde aquí, pero sí comprobar que cada efecto existe y arranca sin
// errores, y que las recetas de la música cumplen lo que se quiere: tonos menores, lentas y con aire.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const param = () => ({ value: 0, setValueAtTime(v) { assert.ok(Number.isFinite(v)); }, setTargetAtTime() {}, exponentialRampToValueAtTime(v, t) { assert.ok(v > 0 && Number.isFinite(t)); } });
let started = 0;
const node = () => ({
  gain: param(), frequency: param(), Q: param(), threshold: param(), delayTime: param(),
  connect(n) { return n; }, start() { started++; }, stop() {},
});
globalThis.AudioContext = class {
  currentTime = 1; sampleRate = 100; state = 'running'; destination = node();
  createDynamicsCompressor() { return node(); } createGain() { return node(); } createOscillator() { return node(); }
  createBufferSource() { return node(); } createBiquadFilter() { return node(); } createDelay() { return node(); }
  createBuffer(_, n) { return { getChannelData: () => new Float32Array(n) }; }
};
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { sfx, initAudio } = await import('../src/audio.js');
const { MOODS } = await import('../src/music.js');

test('todos los efectos que pide el juego existen y suenan', () => {
  initAudio();
  for (const f of ['game.js', 'menus.js', 'dialogue.js']) {
    for (const [, name] of readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8').matchAll(/sfx\.(\w+)/g)) assert.equal(typeof sfx[name], 'function', `falta sfx.${name} (${f})`);
  }
  for (const [name, play] of Object.entries(sfx)) {
    const before = started;
    play(...(name === 'bell' || name === 'stone' ? [1, 1] : []));
    assert.ok(started > before, `${name} no suena`);
  }
});

test('la música: tonos menores, compases largos fuera del combate y pocas notas', () => {
  for (const [name, m] of Object.entries(MOODS)) {
    assert.ok(!m.scale.includes(4), `${name} usa la tercera mayor`);
    assert.ok(m.density < 0.5, `${name} tiene demasiadas notas`);
    if (!m.drum) assert.ok(m.bar >= 6, `${name} va deprisa`);
  }
});
