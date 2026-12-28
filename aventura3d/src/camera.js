// Cámara en tercera persona: orbita alrededor del jugador, se acerca/aleja con la rueda y nunca
// se mete dentro de muros ni por debajo del terreno.
//  - Al apuntar con el arco se acerca y se pone sobre el hombro, para ver a dónde disparas.
//  - Los golpes la hacen temblar un poco (se puede bajar o quitar en las opciones).

import * as THREE from 'three';
import { terrainHeight } from './sim/terrain.js';
import { WATER_LEVEL } from './sim/config.js';
import { inDungeon, roomAt, DUNGEON } from './sim/dungeon-data.js';
import { settings } from './settings.js';
import { houseAt, WALL } from './sim/village.js';

const HEAD_HEIGHT = 1.5;
const AIM_DISTANCE = 2.6;
const SHOULDER = 0.62;

export class CameraRig {
  constructor(camera, phys) {
    this.camera = camera;
    this.phys = phys;
    this.distance = 6;
    this.target = new THREE.Vector3();
    this.smooth = null;
    this.dir = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.aim = 0;      // 0 = normal, 1 = apuntando
    this.inside = 0;   // 1 = dentro de una casa (el juego abre el ángulo: hay poco sitio)
    this.trauma = 0;   // fuerza del temblor
    this.t = 0;
  }

  shake(amount) { this.trauma = Math.min(1, this.trauma + amount); }

  update(dt, playerPos, yaw, pitch, zoom, aiming = false) {
    this.t += dt;
    this.aim += ((aiming ? 1 : 0) - this.aim) * (1 - Math.exp(-dt * 12));
    this.target.set(playerPos.x, playerPos.y + HEAD_HEIGHT, playerPos.z);
    // un viaje largo (entrar en la cripta, reaparecer) no se recorre: se salta
    if (!this.smooth || this.smooth.distanceTo(this.target) > 12) this.smooth = this.target.clone();
    this.smooth.lerp(this.target, 1 - Math.exp(-dt * 14));

    // dirección desde el jugador hacia la cámara
    this.dir.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    this.right.set(Math.cos(yaw), 0, -Math.sin(yaw));

    // sobre el hombro (si no hay una pared en ese lado)
    const side = this.aim > 0.01 ? Math.min(SHOULDER, this.phys.raycast(this.smooth, this.right, SHOULDER + 0.3) - 0.3) * this.aim : 0;
    this.look.copy(this.smooth).addScaledVector(this.right, Math.max(0, side));

    // ¿Un muro, una roca o el faro en medio? -> acercar la cámara
    const far = zoom + (AIM_DISTANCE - zoom) * this.aim;
    let wanted = Math.max(0.6, this.phys.raycast(this.look, this.dir, far + 0.3) - 0.3);

    // Dentro de una casa la cámara no sale: ni por las paredes ni por la puerta
    const house = houseAt(this.look.x, this.look.z);
    const indoors = house && !inDungeon(playerPos.x);
    this.inside += ((indoors ? 1 : 0) - this.inside) * (1 - Math.exp(-dt * 5));
    if (indoors) {
      const m = WALL + 0.2;
      for (const [p, v, c, size] of [[this.look.x, this.dir.x, house.x, house.w], [this.look.z, this.dir.z, house.z, house.d]]) {
        if (Math.abs(v) > 1e-4) wanted = Math.min(wanted, Math.max(0.6, (c + Math.sign(v) * (size / 2 - m) - p) / v));
      }
    }

    // ¿El terreno (una colina) o el techo en medio? -> comprobamos varios puntos del recorrido
    const dungeon = inDungeon(playerPos.x);
    const ceiling = dungeon ? DUNGEON.floor + (roomAt(playerPos.x, playerPos.z)?.h ?? 5) - 0.55 : Infinity;
    for (let i = 1; i <= 10; i++) {
      const d = (wanted * i) / 10;
      const x = this.look.x + this.dir.x * d;
      const y = this.look.y + this.dir.y * d;
      const z = this.look.z + this.dir.z * d;
      if (y < terrainHeight(x, z) + 0.3 || y > ceiling) {
        wanted = Math.max(0.6, (wanted * (i - 1)) / 10);
        break;
      }
    }
    if (wanted < this.distance) this.distance = wanted;
    else this.distance += (wanted - this.distance) * (1 - Math.exp(-dt * (this.aim > 0.5 ? 12 : 4)));

    const cam = this.camera;
    cam.position.copy(this.look).addScaledVector(this.dir, this.distance);
    const floor = Math.max(terrainHeight(cam.position.x, cam.position.z), WATER_LEVEL) + 0.3;
    if (cam.position.y < floor) cam.position.y = floor;
    cam.lookAt(this.look);

    if (this.trauma > 0) {
      const s = this.trauma * this.trauma * settings.shake;
      cam.position.x += Math.sin(this.t * 71) * 0.16 * s;
      cam.position.y += Math.sin(this.t * 83 + 1) * 0.16 * s;
      cam.rotation.z += Math.sin(this.t * 59 + 2) * 0.03 * s;
      this.trauma = Math.max(0, this.trauma - dt * 2.4);
    }
  }
}
