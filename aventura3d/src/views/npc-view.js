// Dibuja a un habitante. Lo que hace (pasear, mirar, hablar) lo decide sim/npc.js.

import { skipWhenHidden } from './asleep.js';
import { createHuman } from '../character.js';

export class NpcView {
  constructor(scene, def) {
    this.model = createHuman(def.look);
    scene.add(skipWhenHidden(this.model.root));
  }

  update(dt, n) {
    const { root } = this.model;
    root.position.set(n.pos.x, n.pos.y, n.pos.z);
    root.rotation.y = n.facing;
    this.model.animate(dt, { speed: n.speed, onGround: true, swimming: false, vy: 0, attack: -1, roll: -1, combo: 0, talking: !!(n.talking || n.speaking) });
  }
}
