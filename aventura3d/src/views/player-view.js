// Dibuja a un jugador a partir de su estado (el propio o el de un compañero).

import * as THREE from 'three';
import { createHuman } from '../character.js';
import { PLAYER as P } from '../sim/config.js';
import { ITEMS } from '../sim/player.js';
import { LOOKS } from '../looks.js';
import { textSprite } from './text-sprite.js';
import { SwordTrail } from './sword-trail.js';
import { Springs, bump, clamp } from './motion.js';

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
    this.model.root.rotation.order = 'YXZ'; // primero hacia dónde mira y luego cuánto se inclina
    this.lean = new Springs();
    this.last = null;    // cómo iba en el fotograma anterior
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
    if (this.model.realistic) this.leanBody(dt, p, attack, roll);
    // la figura sencilla (sin esqueleto) se tumba girándola entera
    if (!this.model.realistic) {
      if (p.dead || p.down > 0) root.rotateX(Math.PI / 2 * 0.95);
      else if (roll >= 0) root.rotateX(-roll * Math.PI * 2);
    }

    const cutting = attack > 0.12 && attack < 0.72;
    this.trail.update(dt, this.model.sword, cutting && armed, this.counterT > 0 ? 'counter' : p.combo === 2 ? 'heavy' : 'normal');

    if (!this.own) this.updateTag(p);
  }

  // El peso del cuerpo: se inclina en las curvas, se echa adelante al arrancar y atrás al frenar, carga el
  // espadazo con el cuerpo y se dobla al recibir un golpe
  leanBody(dt, p, attack, roll) {
    const was = this.last ?? { facing: p.facing, speed: p.speed };
    this.last = { facing: p.facing, speed: p.speed };
    const turned = Math.atan2(Math.sin(p.facing - was.facing), Math.cos(p.facing - was.facing));
    const steady = p.onGround && !p.dead && !(p.down > 0) && roll < 0 && attack < 0 && !p.swimming;
    const h = Math.max(dt, 1 / 240);
    const side = steady ? clamp((turned / h) * 0.03, -1, 1) * Math.min(1, p.speed / 6) * 0.24 : 0;
    const push = steady ? clamp((p.speed - was.speed) / h / 45, -1, 1) * 0.16 + Math.min(1, p.speed / 8) * 0.05 : 0;
    const heavy = p.combo === 2 ? 1.5 : 1;
    const strike = attack < 0 ? 0 : (bump(attack, 0, 0.3) * -0.09 + bump(attack, 0.26, 0.85) * 0.2) * heavy;
    const { lean, root } = this;
    root.rotation.z = lean.to('z', side, dt, 9, 0.7);
    root.rotation.x = -lean.to('x', push + strike, dt, attack >= 0 ? 24 : 10, 0.7);
  }

  hurt() {
    this.hurtT = 0.4;
    this.lean.kick('x', -3.4);
    this.lean.kick('z', (Math.random() - 0.5) * 3);
  }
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
