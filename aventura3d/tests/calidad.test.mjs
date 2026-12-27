// La calidad automática: cuándo baja y cuándo no
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAutoQuality } from '../src/auto-quality.js';

// Pasa imágenes de "ms" durante "seconds" y devuelve el primer aviso: { drop, at } o null
function run(auto, ms, seconds) {
  for (let t = 0; t < seconds * 1000; t += ms) {
    const drop = auto.drop(ms);
    if (drop) return { drop, at: (t + ms) / 1000 };
  }
  return null;
}

test('un ordenador que va bien se queda en calidad alta', () => {
  assert.equal(run(createAutoQuality(true), 16.7, 60), null);
});

test('si va justo baja un nivel; si va muy lento, baja del todo a la primera', () => {
  const tight = run(createAutoQuality(true), 30, 20);
  assert.equal(tight.drop, 1);
  assert.ok(tight.at < 7, `tarda ${tight.at} s`);
  assert.equal(run(createAutoQuality(true), 60, 20).drop, 2);
});

test('a una imagen por segundo también baja: es quien más lo necesita', () => {
  assert.equal(run(createAutoQuality(true), 1000, 30)?.drop, 2);
});

test('volver a la pestaña tras un rato, o un tirón suelto, no baja la calidad', () => {
  const auto = createAutoQuality(true);
  run(auto, 16.7, 10);
  for (let i = 0; i < 20; i++) {
    assert.equal(auto.drop(60000), 0);
    assert.equal(run(auto, 16.7, 5), null);
  }
});

test('si el jugador elige la calidad, no se toca más', () => {
  const auto = createAutoQuality(true);
  auto.stop();
  assert.equal(run(auto, 100, 20), null);
  assert.equal(run(createAutoQuality(false), 100, 20), null);
});
