// Reparte el trabajo de dibujo: lo que está lejos y es pequeño no pasa por todas las fases. En la
// aldea hay cientos de objetos y cada uno se dibuja dos veces por imagen (sombra del sol y color).
// Aquí se decide, según lo grande que se vea:
//   - color:  si mide menos de un píxel, no se dibuja
//   - sombra: lo pequeño deja de darla cuando ya no se distinguiría
//
// Además, las sombras no se rehacen en cada imagen: ni en pantallas muy rápidas (165 Hz) hacen falta
// más de 70 veces por segundo, y en calidad media y baja se conforman con menos.

import * as THREE from 'three';

const SHADOW_FAR = 32;   // cada metro de radio suma esto a la distancia a la que algo da sombra
const TURNS = 10;        // se revisa una parte de la lista en cada imagen
// Según la calidad. Casi todo el trabajo del procesador es pedir dibujos: en un equipo modesto,
// quitar hierba o efectos (que son de la gráfica) no le ahorra nada; esto sí.
//   seen:   radio / distancia de lo más pequeño que se dibuja (0,0014 es un píxel)
//   near:   hasta estos metros todo da sombra
//   redraw: cada cuántos segundos se rehacen las sombras
const QUALITY = {
  alta: { seen: 0.0014, near: 18, redraw: 1 / 72 },
  media: { seen: 0.003, near: 14, redraw: 1 / 36 },
  baja: { seen: 0.006, near: 9, redraw: 1 / 20 },
};

// Three.js dibuja las sombras de todos con un mismo material, y cada vez que pasa de una pieza normal a
// una persona (o a un bosque) lo rehace entero. Con uno para cada clase no hay que rehacer nada.
const SHADOW = { skinned: new THREE.MeshDepthMaterial(), instanced: new THREE.MeshDepthMaterial() };
function ownShadow(o) {
  if (o.customDepthMaterial || !(o.isSkinnedMesh || o.isInstancedMesh)) return;
  if (o.material.alphaTest > 0) return; // las hojas ya llevan el suyo
  o.customDepthMaterial = o.isSkinnedMesh ? SHADOW.skinned : SHADOW.instanced;
}

export function createDetailBudget(scene, camera, sun) {
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  let list = [];
  let turn = 0;
  let refresh = 0;
  let wait = 0;
  let level = QUALITY.alta;
  const at = new THREE.Vector3();

  // Apunta lo que hay (también lo que se crea durante la partida)
  function collect(o) {
    if (o.isMesh) ownShadow(o);
    // lo que se coloca en el shader o va por miles se queda como está
    if (!o.isMesh || o.isInstancedMesh || !o.frustumCulled) return;
    if (o.castShadow) o.userData.casts = true;
    let sleeper = o.parent; // lo que está oculto y dormido (views/asleep.js) no hay que juzgarlo
    while (sleeper && !Object.hasOwn(sleeper, 'updateMatrixWorld')) sleeper = sleeper.parent;
    list.push({ o, sleeper, s: o.boundingSphere ?? o.geometry.boundingSphere ?? (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere) });
  }

  function judge({ o, s, sleeper }) {
    if (sleeper && !sleeper.visible) return;
    const m = o.matrixWorld.elements;
    const r = s.radius * Math.hypot(m[0], m[1], m[2]);
    const d = at.copy(s.center).applyMatrix4(o.matrixWorld).distanceTo(camera.position);
    o.layers.mask = r < level.seen * d ? 0 : 1;
    if (o.userData.casts) o.castShadow = d - r < level.near + r * SHADOW_FAR;
  }

  return {
    setQuality(q) { level = QUALITY[q]; },
    update(dt) {
      wait -= dt;
      if (wait <= 0) { sun.shadow.needsUpdate = true; wait = Math.max(0, wait + level.redraw); }
      refresh -= dt;
      if (refresh <= 0) { refresh = 1.5; list = []; scene.traverse(collect); }
      turn = (turn + 1) % TURNS;
      for (let i = turn; i < list.length; i += TURNS) judge(list[i]);
    },
  };
}
