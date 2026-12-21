// Objetos que se recogen al pasar por encima: monedas y corazones.
// Los colocados en el mapa tienen "id" (solo se recogen una vez). Los que sueltan los
// enemigos son temporales: parpadean al final y desaparecen.

import * as THREE from 'three';

const TEMP_LIFE = 15;

// Geometrías y materiales compartidos por todos los objetos del mismo tipo
let shared = null;
function getShared() {
  if (shared) return shared;
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.5);
  heartShape.bezierCurveTo(-0.15, -0.35, -0.55, -0.1, -0.5, 0.2);
  heartShape.bezierCurveTo(-0.45, 0.5, -0.1, 0.55, 0, 0.3);
  heartShape.bezierCurveTo(0.1, 0.55, 0.45, 0.5, 0.5, 0.2);
  heartShape.bezierCurveTo(0.55, -0.1, 0.15, -0.35, 0, -0.5);
  const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.18, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3,
  });
  heartGeo.center();
  shared = {
    coinGeo: new THREE.CylinderGeometry(0.28, 0.28, 0.06, 24).rotateX(Math.PI / 2),
    coinMat: new THREE.MeshStandardMaterial({ color: '#ffcd75', metalness: 0.85, roughness: 0.28, emissive: '#5a3a00', emissiveIntensity: 0.4 }),
    heartGeo,
    heartMat: new THREE.MeshStandardMaterial({ color: '#e0435a', roughness: 0.35, emissive: '#5a0010', emissiveIntensity: 0.5 }),
  };
  return shared;
}

export class Pickup {
  constructor(scene, kind, x, y, z, { id = null, temporary = false } = {}) {
    const s = getShared();
    this.kind = kind; // 'coin' o 'heart'
    this.id = id;
    this.pos = { x, y, z };
    this.life = temporary ? TEMP_LIFE : Infinity;
    this.t = Math.random() * 10;
    this.pop = temporary ? 0.4 : 0; // saltito al aparecer
    this.mesh = new THREE.Mesh(kind === 'coin' ? s.coinGeo : s.heartGeo, kind === 'coin' ? s.coinMat : s.heartMat);
    this.mesh.castShadow = true;
    if (kind === 'heart') this.mesh.scale.setScalar(0.55);
    scene.add(this.mesh);
    this.update(0);
  }

  get expired() {
    return this.life <= 0;
  }

  update(dt) {
    this.t += dt;
    this.life -= dt;
    if (this.pop > 0) this.pop = Math.max(0, this.pop - dt);
    const hop = this.pop > 0 ? Math.sin((1 - this.pop / 0.4) * Math.PI) * 1.2 : 0;
    this.mesh.position.set(this.pos.x, this.pos.y + 0.6 + Math.sin(this.t * 2.5) * 0.1 + hop, this.pos.z);
    this.mesh.rotation.y = this.t * 2.2;
    // parpadeo en los últimos 3 segundos
    this.mesh.visible = !(this.life < 3 && Math.floor(this.t * 10) % 2 === 0);
  }

  canBeCollectedBy(player) {
    if (this.pop > 0) return false;
    const p = player.pos;
    return Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 1 && p.y > this.pos.y - 1 && p.y < this.pos.y + 1.6;
  }

  remove() {
    this.mesh.removeFromParent();
  }
}
