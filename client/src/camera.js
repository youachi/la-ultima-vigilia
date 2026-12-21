// Cámara en tercera persona que orbita alrededor del personaje.
//
// - yaw/pitch (del ratón) deciden desde qué ángulo miramos.
// - zoom (rueda) decide a qué distancia.
// - Lanzamos un rayo desde la cabeza del personaje hacia la cámara: si choca con un muro,
//   acercamos la cámara para que nunca se quede al otro lado de una pared.

import * as THREE from 'three';

const HEAD_HEIGHT = 1.55;    // a qué altura del personaje apunta la cámara
const SHOULDER_OFFSET = 0.4; // desplazamiento a la derecha (vista "sobre el hombro")
const WALL_MARGIN = 0.25;    // distancia mínima a la pared

export class CameraRig {
  constructor(camera, colliders) {
    this.camera = camera;
    this.colliders = colliders;
    this.raycaster = new THREE.Raycaster();
    this.distance = 5;          // distancia actual (suavizada)
    this.target = new THREE.Vector3();
    this.smoothTarget = null;   // punto al que mira, suavizado
    this.dir = new THREE.Vector3();
    this.right = new THREE.Vector3();
  }

  // Devuelve la distancia final de la cámara (útil para ocultar al personaje si está muy cerca)
  update(dt, characterPos, yaw, pitch, zoom) {
    // Punto al que mira: la cabeza del personaje, un poco a la derecha
    this.right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    this.target.copy(characterPos).addScaledVector(this.right, SHOULDER_OFFSET);
    this.target.y += HEAD_HEIGHT;

    // Seguimos al personaje con un pelín de suavizado (menos brusco al aterrizar)
    if (!this.smoothTarget) this.smoothTarget = this.target.clone();
    this.smoothTarget.lerp(this.target, 1 - Math.exp(-dt * 20));

    // Dirección desde el personaje hacia la cámara (opuesta a hacia donde miramos)
    this.dir.set(
      Math.sin(yaw) * Math.cos(pitch),
      -Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    );

    // ¿Hay una pared entre el personaje y la cámara?
    this.raycaster.set(this.smoothTarget, this.dir);
    this.raycaster.far = zoom + WALL_MARGIN;
    const hit = this.raycaster.intersectObjects(this.colliders, false)[0];
    const wanted = hit ? Math.max(0.4, hit.distance - WALL_MARGIN) : zoom;

    // Si la pared nos obliga a acercarnos, lo hacemos al instante; al alejarnos, suavemente
    if (wanted < this.distance) this.distance = wanted;
    else this.distance += (wanted - this.distance) * (1 - Math.exp(-dt * 5));

    const cam = this.camera;
    cam.position.copy(this.smoothTarget).addScaledVector(this.dir, this.distance);
    cam.position.y = Math.max(cam.position.y, 0.25); // nunca bajo el suelo
    cam.lookAt(this.smoothTarget);
    return this.distance;
  }
}
