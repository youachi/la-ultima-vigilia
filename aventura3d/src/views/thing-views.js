// Dibujo de cosas pequeñas: monedas, corazones, el corazón de luz, flechas, bolas de niebla y
// bombas. Todas las del mismo tipo comparten geometría y material.

import * as THREE from 'three';

let shared = null;
function getShared() {
  if (shared) return shared;
  const heart = new THREE.Shape();
  heart.moveTo(0, -0.5);
  heart.bezierCurveTo(-0.15, -0.35, -0.55, -0.1, -0.5, 0.2);
  heart.bezierCurveTo(-0.45, 0.5, -0.1, 0.55, 0, 0.3);
  heart.bezierCurveTo(0.1, 0.55, 0.45, 0.5, 0.5, 0.2);
  heart.bezierCurveTo(0.55, -0.1, 0.15, -0.35, 0, -0.5);
  const heartGeo = new THREE.ExtrudeGeometry(heart, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3 });
  heartGeo.center();
  heartGeo.scale(0.55, 0.55, 0.55);
  // moneda con borde y un farito en relieve
  const coin = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: '#ffc95e', metalness: 0.9, roughness: 0.28, emissive: '#5a3a00', emissiveIntensity: 0.4 });
  coin.add(
    new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.045, 28).rotateX(Math.PI / 2), gold),
    new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 8, 28), gold),
    new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.07, 0.24, 8).translate(0, -0.03, 0), gold),
    new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8).translate(0, 0.13, 0), gold),
  );
  const red = new THREE.MeshStandardMaterial({ color: '#e0435a', roughness: 0.3, emissive: '#5a0010', emissiveIntensity: 0.5 });
  const light = new THREE.MeshStandardMaterial({ color: '#ffe3a0', emissive: '#ffbe55', emissiveIntensity: 5, roughness: 0.3 });
  const wood = new THREE.MeshStandardMaterial({ color: '#8a5a34', roughness: 0.8 });
  const steel = new THREE.MeshStandardMaterial({ color: '#cfd8de', metalness: 0.8, roughness: 0.3 });
  const feather = new THREE.MeshStandardMaterial({ color: '#d9713f', roughness: 0.9, side: THREE.DoubleSide });
  const arrow = new THREE.Group(); // apunta hacia -Z
  arrow.add(
    new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 6).rotateX(Math.PI / 2), wood),
    new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.1, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.4), steel),
    new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.14).rotateX(Math.PI / 2).translate(0, 0, 0.3), feather),
    new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.09).rotateY(Math.PI / 2).translate(0, 0, 0.3), feather),
  );
  const bomb = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: '#2b2f3a', metalness: 0.5, roughness: 0.4 });
  const spark = new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ff9a3c', emissiveIntensity: 8 });
  bomb.add(
    new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), iron),
    new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.07, 10).translate(0, 0.2, 0), iron),
    new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 5).translate(0, 0.28, 0), wood),
    new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6).translate(0, 0.35, 0), spark),
  );
  shared = {
    coin, bomb, arrow,
    heart: new THREE.Mesh(heartGeo, red),
    light: new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 1), light),
    mist: new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 2), new THREE.MeshStandardMaterial({ color: '#c7b8dc', emissive: '#7a5fa8', emissiveIntensity: 0.9, transparent: true, opacity: 0.85, roughness: 1 })),
    flame: new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ff8a2c', emissiveIntensity: 7 })),
  };
  for (const o of Object.values(shared)) o.traverse((m) => { m.castShadow = true; });
  return shared;
}

export class PickupView {
  constructor(scene, it) {
    this.mesh = getShared()[it.kind].clone();
    this.t = Math.random() * 10;
    this.pop = it.pop > 0 ? 0.4 : 0; // saltito al aparecer
    scene.add(this.mesh);
  }

  update(dt, it) {
    this.t += dt;
    if (this.pop > 0) this.pop = Math.max(0, this.pop - dt);
    const hop = this.pop > 0 ? Math.sin((1 - this.pop / 0.4) * Math.PI) * 1.2 : 0;
    this.mesh.position.set(it.pos.x, it.pos.y + (it.kind === 'light' ? 1.3 : 0.6) + Math.sin(this.t * 2.5) * 0.1 + hop, it.pos.z);
    this.mesh.rotation.y = this.t * 2.2;
    const ending = it.ending ?? it.life < 3;
    this.mesh.visible = !(it.gone > 0) && !(ending && Math.floor(this.t * 10) % 2 === 0);
  }

  remove() { this.mesh.removeFromParent(); }
}

export class ShotView {
  constructor(scene, s) {
    this.mesh = getShared()[s.kind].clone();
    this.t = 0;
    this.flame = null;
    scene.add(this.mesh);
  }

  update(dt, s) {
    this.t += dt;
    const m = this.mesh;
    m.position.set(s.pos.x, s.pos.y, s.pos.z);
    if (s.kind === 'arrow') {
      const { x, y, z } = s.v;
      m.rotation.set(Math.atan2(y, Math.hypot(x, z)), Math.atan2(-x, -z), 0, 'YXZ');
      if (s.fire && !this.flame) {
        this.flame = getShared().flame.clone();
        this.flame.position.z = -0.38;
        m.add(this.flame);
      }
    } else if (s.kind === 'mist') {
      m.scale.setScalar(1 + Math.sin(this.t * 18) * 0.12);
    } else {
      // la bomba late cada vez más deprisa
      const hurry = Math.max(0, 1.8 - s.life);
      m.scale.setScalar(1 + Math.abs(Math.sin(this.t * (6 + hurry * 9))) * 0.16);
    }
  }

  remove() { this.mesh.removeFromParent(); }
}
