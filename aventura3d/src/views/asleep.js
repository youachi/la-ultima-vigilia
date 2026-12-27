// Three.js recalcula en cada fotograma la posición de todo lo que hay en la escena, aunque esté
// oculto. Con cientos de enemigos y lugares eso cuesta más que dibujarlos. A los objetos que pasan
// por aquí se les salta (a ellos y a todo lo que llevan dentro) mientras visible = false.

import * as THREE from 'three';

const { updateMatrixWorld } = THREE.Object3D.prototype;

export function skipWhenHidden(object) {
  object.updateMatrixWorld = function skip(force) { if (this.visible) updateMatrixWorld.call(this, force); };
  return object;
}

// Para lo que se coloca una vez y no se mueve nunca (casas, árboles, hierba): su posición se calcula
// ahora y no se vuelve a mirar en cada fotograma.
export function still(object) {
  object.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; });
  return object;
}
