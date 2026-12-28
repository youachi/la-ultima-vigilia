// Las mallas que se juntan para pedir menos dibujos deben enseñar lo mismo que sueltas.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Batch, SHADOW_LAYER, tinted } from '../src/batch.js';
import { createRounds, hideBareBones } from '../src/detail-budget.js';
import { createTerrainTiles } from '../src/terrain-tiles.js';
import { SessionView } from '../src/views/session-view.js';

test('el terreno enseña cada trozo una vez, esté la cámara donde esté, con menos dibujos', () => {
  const SEG = 640;
  const geo = new THREE.PlaneGeometry(1400, 1400, SEG, SEG).rotateX(-Math.PI / 2);
  const parent = new THREE.Group();
  const terrain = createTerrainTiles(parent, geo, new THREE.MeshBasicMaterial(), SEG);
  for (const [x, z] of [[0, 0], [650, -600], [-300, 120]]) {
    terrain.update({ position: { x, z } });
    const shown = parent.children.filter((m) => m.visible);
    const triangles = shown.reduce((n, m) => n + m.geometry.index.count, 0);
    assert.equal(triangles, terrain.tiles.reduce((n, t) => n + t.levels[t.level].index.count, 0), 'ni faltan triángulos ni se repiten');
    for (const t of terrain.tiles) {
      const times = +t.mesh.visible + terrain.blocks.filter((b) => b.mesh.visible && b.own.includes(t)).length;
      assert.equal(times, 1);
    }
    assert.ok(shown.length < terrain.tiles.length / 2, `${shown.length} dibujos para ${terrain.tiles.length} trozos`);
  }
});

test('los tintes de una foto comparten malla y conservan su color y su tamaño', () => {
  const base = new THREE.MeshStandardMaterial({ vertexColors: true });
  const b = new Batch(new THREE.MeshStandardMaterial({ vertexColors: true }));
  b.box(2, 1, 1, tinted(base, 2, '#ff0000'), 0, 0, 0).box(2, 1, 1, tinted(base, 0.5, '#0000ff'), 5, 0, 0);
  const { children } = b.build();
  assert.equal(children.length, 1);
  const { color, uv } = children[0].geometry.attributes;
  assert.deepEqual([color.getX(0), color.getZ(0), color.getX(24), color.getZ(24)], [1, 0, 0, 1]);
  const widest = (from) => Math.max(...Array.from({ length: 24 }, (_, i) => uv.getX(from + i)));
  assert.equal(widest(0), 1);  // 2 m de pared con una foto de 2 m
  assert.equal(widest(24), 4); // y con una de medio metro
});

test('la sombra aparte lleva todas las piezas macizas, y las caladas dan la suya', () => {
  const net = new THREE.MeshStandardMaterial({ alphaTest: 0.35, side: THREE.DoubleSide });
  const b = new Batch(new THREE.MeshStandardMaterial({ vertexColors: true }));
  b.box(1, 1, 1, '#ffffff', 0, 0, 0).box(1, 1, 1, new THREE.MeshStandardMaterial(), 3, 0, 0).castApart();
  b.box(1, 1, 1, '#ffffff', 9, 0, 0).box(1, 1, 1, net, 6, 0, 0);
  const { children } = b.build({ shadow: 'aparte' });
  const only = children.filter((m) => m.layers.mask === 1 << SHADOW_LAYER);
  assert.deepEqual(only.map((m) => m.geometry.index.count), [72, 36]); // dos cajas, y después una
  assert.deepEqual(children.filter((m) => m.castShadow && !only.includes(m)).map((m) => m.material), [net]);
});

test('un hueso sin nada colgado no se recorre, y vuelve a verse en cuanto se le cuelga algo', () => {
  const [arm, hand, finger] = [new THREE.Bone(), new THREE.Bone(), new THREE.Bone()];
  arm.add(hand);
  hand.add(finger);
  arm.traverse(hideBareBones);
  assert.deepEqual([arm, hand, finger].map((b) => b.visible), [false, false, false]);
  hand.add(new THREE.Mesh());
  assert.deepEqual([arm, hand].map((b) => b.visible), [true, true]);
  arm.traverse(hideBareBones);
  assert.deepEqual([arm, hand, finger].map((b) => b.visible), [true, true, false]);
});

test('el repaso de la escena se reparte entre imágenes, no se deja nada y ve lo que aparece', () => {
  const scene = new THREE.Scene();
  for (let i = 0; i < 100; i++) { const g = new THREE.Group(); for (let k = 0; k < 9; k++) g.add(new THREE.Object3D()); scene.add(g); }
  let seen = new Set();
  let most = 0;
  let count = 0;
  let laps = 0;
  const rounds = createRounds(scene, 1.5, (o) => { seen.add(o); count++; }, () => { laps++; });
  rounds.whole();
  assert.equal(seen.size, 1001);
  seen = new Set();
  const late = new THREE.Object3D();
  scene.add(late);
  for (let i = 0; i < 95; i++) { count = 0; rounds.update(1 / 60); most = Math.max(most, count); }
  assert.equal(laps, 2);
  assert.ok(seen.has(late) && seen.size === 1002);
  assert.ok(most <= 13, `hasta ${most} objetos en una imagen`);
});

test('las criaturas y vecinos nuevos se reparten entre imágenes, primero los cercanos; los jefes no esperan', () => {
  const made = [];
  const slow = (name) => () => { const end = performance.now() + 4; while (performance.now() < end); made.push(name); };
  const view = { spent: 0, onNew() {} };
  SessionView.prototype.make.call(view, [[90, slow('lejos')], [5, slow('cerca')], [0, slow('jefe')], [0, slow('otro jefe')]]);
  assert.deepEqual(made, ['jefe', 'otro jefe']);
  view.spent = 0; // la imagen siguiente
  SessionView.prototype.make.call(view, [[90, slow('lejos')], [5, slow('cerca')]]);
  assert.equal(made.at(-1), 'cerca');
  assert.equal(made.length, 3);
});
