// Dibuja a un jugador a partir de su estado (el propio o el de un compañero).

import * as THREE from 'three';
import { createHuman } from '../character.js';
import { PLAYER as P } from '../sim/config.js';
import { ITEMS } from '../sim/player.js';
import { LOOKS } from '../looks.js';
import { textSprite } from './text-sprite.js';
import { SwordTrail } from './sword-trail.js';

const READY = 5; // segundos que sigue con la espada en la mano después del último peligro

// Arco: una curva de madera con su cuerda, en la mano izquierda
function bowMesh() {
  const wood = new THREE.MeshStandardMaterial({ color: '#7a4a2a', roughness: 0.6 });
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([[0, 0.55, 0.14], [0, 0.3, -0.03], [0, 0, 0.03], [0, -0.3, -0.03], [0, -0.55, 0.14]].map((p) => new THREE.Vector3(...p)));
  const limb = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.016, 6), wood);
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.1, 4), new THREE.MeshStandardMaterial({ color: '#e8dcc4' }));
  string.position.z = 0.14;
  g.add(limb, string);
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

export class PlayerView {
  constructor(scene, state, { own = false } = {}) {
    this.scene = scene;
    this.own = own;
    this.look = state.look ?? 0;
    this.model = createHuman(LOOKS[this.look] ?? LOOKS[0]);
    scene.add(this.model.root);
    this.bow = bowMesh();
    this.bow.visible = false;
    this.model.root.add(this.bow);
    this.tag = null;
    this.tagText = '';
    this.hurtT = 0;
    this.readyT = 0;     // con la espada en la mano hasta que llegue a 0
    this.pointT = 0;     // señalando algo a los demás
    this.counterT = 0;   // acaba de hacer una esquiva perfecta: la estela sale dorada
    this.trail = new SwordTrail(scene);
  }

  get root() { return this.model.root; }

  // offset: corrección suave de la predicción (ver net-session.js)
  // danger: hay algún enemigo cerca que lo ha visto
  update(dt, p, offset = null, danger = false) {
    const { root } = this;
    root.position.set(p.pos.x + (offset?.x ?? 0), p.pos.y + (offset?.y ?? 0), p.pos.z + (offset?.z ?? 0));
    root.rotation.set(0, p.facing, 0);
    if (this.hurtT > 0) this.hurtT -= dt;
    if (this.pointT > 0) this.pointT -= dt;

    // parpadeo mientras es invulnerable tras un golpe
    const blinking = p.blinking ?? p.invuln > 0;
    this.blinkT = blinking && !p.dead && !(p.down > 0) ? (this.blinkT ?? 0) + dt : 0;
    root.visible = !p.away && !(this.blinkT > 0 && Math.floor(this.blinkT * 14) % 2 === 1);
    this.model.setTint(this.hurtT > 0.25 ? '#7a1020' : '#000000');

    const attack = p.attackT < 0 ? -1 : Math.min(1, p.attackT / P.attackTime);
    const roll = p.rollT < 0 ? -1 : Math.min(1, p.rollT / P.rollTime);
    const useBow = p.useT > 0 && ITEMS[p.item] === 'arco';
    this.bow.visible = useBow || !!p.aiming;
    if (this.bow.visible) this.bow.position.set(-0.12, 1.35, -0.5);
    // la espada: en la mano si hay pelea y, si no, a la espalda
    this.readyT = attack >= 0 || danger || this.hurtT > 0 ? READY : Math.max(0, this.readyT - dt);
    if (this.counterT > 0) this.counterT -= dt;
    const armed = this.readyT > 0 && !this.bow.visible && !p.swimming;
    if (this.model.sword) this.model.sword.visible = armed;
    if (this.model.sheathed) this.model.sheathed.visible = !armed;

    this.model.animate(dt, {
      speed: p.speed, onGround: p.onGround, swimming: p.swimming, vy: p.vy,
      attack, combo: p.combo ?? 0, roll, hurt: this.hurtT > 0, dead: p.dead || p.down > 0,
      armed, aim: this.bow.visible, pushing: !!p.pushT && p.pushT > 0.05, talking: false, pointing: this.pointT > 0,
    });
    // la figura sencilla (sin esqueleto) se tumba girándola entera
    if (!this.model.realistic) {
      if (p.dead || p.down > 0) root.rotateX(Math.PI / 2 * 0.95);
      else if (roll >= 0) root.rotateX(-roll * Math.PI * 2);
    }

    const cutting = attack > 0.12 && attack < 0.72;
    this.trail.update(dt, this.model.sword, cutting && armed, this.counterT > 0 ? 'counter' : p.combo === 2 ? 'heavy' : 'normal');

    if (!this.own) this.updateTag(p);
  }

  hurt() { this.hurtT = 0.4; }
  point() { this.pointT = 0.9; }

  // Nombre flotante sobre los compañeros (con aviso si han caído)
  updateTag(p) {
    const text = p.down > 0 ? `${p.name} · ${Math.ceil(p.down)} s` : p.name;
    if (text !== this.tagText) {
      this.tagText = text;
      this.tag?.dispose();
      this.tag = text ? textSprite(text, { color: p.down > 0 ? '#ff8a8a' : '#ffffff' }) : null;
      if (this.tag) this.scene.add(this.tag.sprite);
    }
    if (this.tag) {
      this.tag.sprite.position.copy(this.root.position).y += p.down > 0 ? 0.9 : 2.15;
      this.tag.sprite.visible = !p.away;
    }
  }

  remove() {
    this.tag?.dispose();
    this.trail.remove();
    this.root.removeFromParent();
  }
}
