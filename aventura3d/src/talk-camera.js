// La cámara de las conversaciones: por encima del hombro, primer plano de quien habla y, de vez en
// cuando, la cara de Maren. Entra y sale despacio; entre plano y plano corta, como en el cine.

import * as THREE from 'three';

const FOV = 40;          // más cerrado que jugando: las caras se ven de verdad
const IN = 2.6;          // lo rápido que entra (y sale) la cámara
const SHOTS = ['hombro', 'cerca', 'hombro', 'escucha', 'cerca'];

export class TalkCamera {
  constructor(phys) {
    this.phys = phys;
    this.k = 0;            // 0 = cámara normal, 1 = cámara de conversación
    this.on = false;
    this.pos = new THREE.Vector3();
    this.at = new THREE.Vector3();
    this.v = new THREE.Vector3();
    this.w = new THREE.Vector3();
    this.q = new THREE.Quaternion();
  }

  // npc: posición de quien habla; size: su escala (Lena es pequeña)
  start(npc, size = 1) { this.on = true; this.npc = npc; this.size = size; this.line = -1; this.t = 0; }
  stop() { this.on = false; }

  // Coloca this.pos y this.at. a: a quién se mira; b: quien está enfrente; angle: cuánto se aparta de la línea entre los dos
  frame(a, headA, b, dist, angle, height) {
    this.at.set(a.x, a.y + headA - 0.16, a.z);
    const base = Math.atan2(b.x - a.x, b.z - a.z);
    let best = -1;
    for (const s of [this.side, -this.side]) { // por el otro lado si hay una pared
      this.v.set(Math.sin(base + angle * s) * dist, height, Math.cos(base + angle * s) * dist);
      const len = this.v.length();
      this.v.divideScalar(len);
      const free = Math.min(len, this.phys.raycast(this.at, this.v, len + 0.25) - 0.25);
      if (free > best + 0.15) { best = free; this.w.copy(this.v); }
    }
    this.pos.copy(this.at).addScaledVector(this.w, Math.max(0.55, best));
  }

  shot(player, line) {
    const { npc, size } = this;
    const head = 1.6 * size;
    const kind = SHOTS[line % SHOTS.length];
    const gap = Math.hypot(player.x - npc.x, player.z - npc.z);
    this.side = line % 4 < 2 ? 1 : -1;
    if (kind === 'hombro') this.frame(npc, head, player, gap + 1 + (1 - size) * 1.6, 0.3, 0.32 + (1 - size) * 0.9);
    else if (kind === 'cerca') this.frame(npc, head, player, 1.35, 0.5, 0.06);
    else this.frame(player, 1.6, npc, 1.4, 0.55, 0.02);
  }

  // camera ya está colocada como al jugar. Devuelve true si la ha movido
  apply(dt, camera, player, line, fov) {
    this.k = Math.min(1, Math.max(0, this.k + (this.on ? dt : -dt) * IN));
    if (this.k === 0 || !this.npc) {
      if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
      return false;
    }
    if (this.on) {
      if (line !== this.line) { this.line = line; this.t = 0; }
      this.t += dt;
      this.shot(player, line);
      this.pos.lerp(this.at, Math.min(0.06, this.t * 0.008)); // se acerca poquísimo a poco
    }
    const k = this.k * this.k * (3 - 2 * this.k);
    this.q.copy(camera.quaternion);
    camera.position.lerp(this.pos, k);
    this.v.copy(camera.position);
    camera.position.copy(this.pos);
    camera.lookAt(this.at);
    camera.quaternion.slerpQuaternions(this.q, camera.quaternion.clone(), k);
    camera.position.copy(this.v);
    camera.fov = fov + (FOV - fov) * k;
    camera.updateProjectionMatrix();
    return true;
  }
}
