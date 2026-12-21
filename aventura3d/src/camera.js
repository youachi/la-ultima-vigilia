// Cámara en tercera persona: orbita alrededor de Tavi con el ratón, se acerca/aleja con la
// rueda y nunca se mete dentro de muros ni por debajo del terreno.

import * as THREE from 'three';
import { terrainHeight } from './terrain.js';
import { WATER_LEVEL } from './config.js';

const HEAD_HEIGHT = 1.5;

export class CameraRig {
  constructor(camera, colliders) {
    this.camera = camera;
    this.colliders = colliders;
    this.raycaster = new THREE.Raycaster();
    this.distance = 6;
    this.target = new THREE.Vector3();
    this.smooth = null;
    this.dir = new THREE.Vector3();
  }

  update(dt, playerPos, yaw, pitch, zoom) {
    this.target.set(playerPos.x, playerPos.y + HEAD_HEIGHT, playerPos.z);
    if (!this.smooth) this.smooth = this.target.clone();
    this.smooth.lerp(this.target, 1 - Math.exp(-dt * 12));

    // dirección desde Tavi hacia la cámara
    this.dir.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

    // ¿Un muro o el faro en medio? -> acercar la cámara
    let wanted = zoom;
    this.raycaster.set(this.smooth, this.dir);
    this.raycaster.far = zoom + 0.3;
    const hit = this.raycaster.intersectObjects(this.colliders, false)[0];
    if (hit) wanted = Math.max(0.8, hit.distance - 0.3);

    // ¿El terreno (una colina) en medio? -> comprobamos varios puntos del recorrido
    for (let i = 1; i <= 10; i++) {
      const d = (wanted * i) / 10;
      const x = this.smooth.x + this.dir.x * d;
      const y = this.smooth.y + this.dir.y * d;
      const z = this.smooth.z + this.dir.z * d;
      if (y < terrainHeight(x, z) + 0.4) {
        wanted = Math.max(0.8, (wanted * (i - 1)) / 10);
        break;
      }
    }

    if (wanted < this.distance) this.distance = wanted;
    else this.distance += (wanted - this.distance) * (1 - Math.exp(-dt * 4));

    const cam = this.camera;
    cam.position.copy(this.smooth).addScaledVector(this.dir, this.distance);
    const floor = Math.max(terrainHeight(cam.position.x, cam.position.z), WATER_LEVEL) + 0.3;
    if (cam.position.y < floor) cam.position.y = floor;
    cam.lookAt(this.smooth);
  }
}
