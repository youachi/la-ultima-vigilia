// Dibujo de cosas pequeñas: monedas, corazones, el ascua del faro, flechas, bolas de niebla y
// bombas. Todas las del mismo tipo comparten geometría y material.

import * as THREE from 'three';

// Bola de bruma: opaca en el centro, deshilachada en el borde y con remolinos por dentro
const mistTime = { value: 0 };
function mistBall() {
  const material = new THREE.ShaderMaterial({
    uniforms: { t: mistTime },
    transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main() { vP = position * 9.0; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); vV = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float t; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main() {
        float f = max(0.0, dot(normalize(vN), normalize(vV)));
        float swirl = sin(vP.x * 2.1 + t * 5.0 + sin(vP.y * 2.7 - t * 4.0)) * sin(vP.z * 2.4 - t * 3.0 + vP.y);
        vec3 c = mix(vec3(0.24, 0.13, 0.42), vec3(0.95, 0.82, 1.25), smoothstep(0.35, 1.0, f + swirl * 0.22));
        gl_FragColor = vec4(c, smoothstep(0.0, 0.75, f + swirl * 0.18) * 0.92);
      }`,
  });
  const ball = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.27, 20, 16);
  for (const [x, y, z, r] of [[0, 0, 0, 1], [0.1, 0.07, 0.06, 0.62], [-0.09, -0.04, 0.09, 0.7], [0.02, -0.09, -0.08, 0.55]]) {
    const puff = new THREE.Mesh(geo, material);
    puff.position.set(x, y, z);
    puff.scale.setScalar(r);
    ball.add(puff);
  }
  return ball;
}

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
  // carne asada en su hueso
  const meat = new THREE.Group();
  const roast = new THREE.MeshStandardMaterial({ color: '#8a4526', roughness: 0.55 });
  const bone = new THREE.MeshStandardMaterial({ color: '#e6dcc6', roughness: 0.7 });
  meat.add(
    new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12).scale(1, 1.25, 0.9).translate(0, 0.06, 0), roast),
    new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.3, 8).translate(0, -0.26, 0), bone),
    new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6).translate(0.03, -0.41, 0), bone),
    new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6).translate(-0.03, -0.41, 0), bone),
  );
  shared = {
    coin, bomb, arrow, meat,
    heart: new THREE.Mesh(heartGeo, red),
    light: new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 1), light),
    mist: mistBall(),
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
    if (s.kind === 'arrow') { // la llama va siempre, escondida: así pasa por la bruma y el calentamiento como lo demás
      this.flame = getShared().flame.clone();
      this.flame.position.z = -0.38;
      this.flame.visible = !!s.fire;
      this.mesh.add(this.flame);
    }
    scene.add(this.mesh);
  }

  update(dt, s) {
    this.t += dt;
    const m = this.mesh;
    m.position.set(s.pos.x, s.pos.y, s.pos.z);
    if (s.kind === 'arrow') {
      const { x, y, z } = s.v;
      m.rotation.set(Math.atan2(y, Math.hypot(x, z)), Math.atan2(-x, -z), 0, 'YXZ');
      this.flame.visible = !!s.fire;
    } else if (s.kind === 'mist') {
      mistTime.value = this.t;
      m.rotation.set(this.t * 3, this.t * 4.2, 0);
      m.scale.setScalar(1 + Math.sin(this.t * 18) * 0.1);
    } else {
      // la bomba late cada vez más deprisa
      const hurry = Math.max(0, 1.8 - s.life);
      m.scale.setScalar(1 + Math.abs(Math.sin(this.t * (6 + hurry * 9))) * 0.16);
    }
  }

  remove() { this.mesh.removeFromParent(); }
}
