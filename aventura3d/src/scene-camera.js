// La cámara de los momentos grandes: un jefe que despierta o que cae. Los planos están en boss-scenes.js.
// Entra y sale con suavidad de la cámara de siempre y nunca atraviesa una pared ni una columna.

import * as THREE from 'three';

const IN = 0.35;   // segundos en entrar...
const OUT = 0.6;   // ...y en volver a la espalda de Maren
const smooth = (t) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };
const mix = ([a, b], k) => a + (b - a) * k;

export class SceneCamera {
  constructor(phys) {
    this.phys = phys;
    this.scene = null;
    this.k = 0; // 0 = cámara de siempre, 1 = la de la escena
    this.pos = new THREE.Vector3();
    this.at = new THREE.Vector3();
    this.v = new THREE.Vector3();
    this.q = new THREE.Quaternion();
  }

  // at: los pies del jefe; angle: hacia dónde está Maren desde él; light: adonde vuelve su ascua
  start(scene, at, angle, light = null) {
    this.scene = scene;
    this.anchor = { ...at };
    this.angle = angle;
    this.light = light;
    this.t = 0;
    this.cards = [...scene.cards];
  }

  get on() { return !!this.scene; }
  get left() { return this.scene ? this.scene.seconds - this.t : 0; }
  stop() { this.scene = null; }
  clear() { this.scene = null; this.k = 0; }

  // Avanza y devuelve los rótulos que tocan ahora
  update(dt) {
    if (!this.scene) return [];
    this.t += dt;
    const now = this.cards.filter((c) => c.t <= this.t);
    this.cards = this.cards.filter((c) => c.t > this.t);
    if (this.t >= this.scene.seconds) this.stop();
    return now;
  }

  place() {
    const { shots } = this.scene;
    const i = Math.max(0, shots.findIndex((s) => this.t < s.until));
    const s = shots[i];
    const begin = i ? shots[i - 1].until : 0;
    const k = Math.min(1, (this.t - begin) / (s.until - begin));
    const e = k * 0.5 + smooth(k) * 0.5; // sin quedarse quieta al empezar ni al acabar
    const [a, dist, height] = s.from.map((v, n) => v + (s.to[n] - v) * e);
    this.at.set(this.anchor.x, this.anchor.y + mix(s.look, e), this.anchor.z);
    this.v.set(Math.sin(this.angle + a) * dist, this.anchor.y + height - this.at.y, Math.cos(this.angle + a) * dist);
    const len = this.v.length();
    this.v.divideScalar(len);
    this.pos.copy(this.at).addScaledVector(this.v, Math.max(1.2, Math.min(len, this.phys.raycast(this.at, this.v, len + 0.4) - 0.4)));
    if (s.light && this.light) this.at.lerp(this.v.set(this.light.x, this.light.y, this.light.z), 0.25 + 0.5 * smooth(k));
    this.fov = mix(s.fov, e);
  }

  // camera ya está colocada como al jugar
  apply(dt, camera, fov) {
    if (!this.scene && this.k === 0) return;
    this.k = Math.min(1, Math.max(0, this.k + (this.scene ? dt / IN : -dt / OUT)));
    if (this.k === 0) { camera.fov = fov; camera.updateProjectionMatrix(); return; }
    if (this.scene) this.place();
    const k = smooth(this.k);
    const tremble = camera.rotation.z; // la sacudida que lleve la cámara de siempre también se nota aquí
    this.q.copy(camera.quaternion);
    this.v.copy(camera.position).lerp(this.pos, k);
    camera.position.copy(this.pos);
    camera.lookAt(this.at);
    camera.rotateZ(tremble * k);
    camera.quaternion.slerpQuaternions(this.q, camera.quaternion.clone(), k);
    camera.position.copy(this.v);
    camera.fov = fov + (this.fov - fov) * k;
    camera.updateProjectionMatrix();
  }
}
