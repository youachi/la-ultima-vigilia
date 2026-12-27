// El barco que vuelve a Halmar (sim/ship.js): navega, enciende el farol de noche y, amarrado, deja a su
// patrona y unos sacos en la pasarela.

import * as THREE from 'three';
import { Batch } from '../batch.js';
import { createHuman } from '../character.js';
import { DAY_SECONDS, WATER_LEVEL } from '../sim/config.js';
import { PIER } from '../sim/village-data.js';
import { SHIP, SKIPPER, shipAt, hornBetween } from '../sim/ship.js';
import { createBoat } from './boat-view.js';
import { halo, haloTexture } from './sereno-view.js';
import { skipWhenHidden } from './asleep.js';

const LAMP_FAR = 1300;  // metros a los que se deja de ver el farol
const HULL_FAR = 700;   // ...y el casco
const CREW_FAR = 90;    // ...y la patrona
const HORN = 260;       // la bocina llega a toda la isla, más floja cuanto más lejos
const HORN_MIN = 0.3;
const JUMP = 0.05;      // si la hora salta más que esto (descansar, cargar), el barco no se desliza
const LOOK = {
  body: 'female', skin: '#c68642', hair: '#8a8378', hairStyle: 'ponytail', top: '#6d8791', pants: '#5a5242', sleeves: 'long', trim: '#b98a3a', boots: '#2b2018',
};

export function createShipView(scene) {
  const boat = createBoat({ sail: true, hull: ['#7a5238', '#8a6a4c'] });
  const root = skipWhenHidden(boat.root);
  const glow = halo(haloTexture());
  glow.position.y = -0.48;
  boat.lamp.add(glow);
  root.visible = false;
  scene.add(root);

  const b = new Batch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  for (const [x, y, z, k] of [[-0.5, 0.2, 0, 0], [0.15, 0.2, 0.05, 1], [0.8, 0.2, -0.02, 2], [-0.15, 0.52, 0.02, 3], [0.5, 0.52, 0, 4]]) b.ball(0.34, k % 2 ? '#b8ab8e' : '#a79a7e', x, y, z, [0.95, 0.6, 0.72]);
  const sacks = skipWhenHidden(b.build());
  sacks.position.set(PIER.x0 + 4.6, PIER.top, PIER.z + 0.62);
  sacks.visible = false;
  scene.add(sacks);

  let crew = null;       // la patrona: se crea cuando arde el segundo faro
  let hours = null;      // su propio reloj: en línea la hora llega a saltos de tres pasos
  let near = 0;
  const skipper = new THREE.Vector3(SKIPPER.x, SKIPPER.y, SKIPPER.z);

  const view = {
    at: null,            // dónde está ahora (lo siguen las gaviotas)
    skipper,
    // s: la partida, o null si hay una escena de cámara. Devuelve el volumen de la bocina si suena ahora
    update(dt, now, s, eye, night) {
      if (!s) { root.visible = sacks.visible = false; if (crew) crew.root.visible = false; view.at = null; hours = null; return 0; }
      const has = (f) => s.flags.has(f);
      const before = hours;
      if (hours === null || Math.abs(s.hours - hours) > JUMP) hours = s.hours;
      else {
        hours += (dt * 24) / DAY_SECONDS;
        hours += (s.hours - hours) * (1 - Math.exp(-dt * 3));
      }
      if (!crew && has('poniente')) {
        crew = createHuman(LOOK);
        skipWhenHidden(crew.root);
        scene.add(crew.root);
      }
      const at = view.at = shipAt(hours, has);
      const d = at ? Math.hypot(at.x - eye.x, at.z - eye.z) : Infinity;
      root.visible = d < LAMP_FAR && (night > 0.05 || d < HULL_FAR);
      sacks.visible = !!at?.moored && d < 160;
      if (crew) crew.root.visible = d < CREW_FAR;
      if (root.visible) {
        const swell = Math.max(0.35, Math.min(1, (-at.x - 480) / 120)); // en el río apenas se mueve
        root.position.set(at.x, WATER_LEVEL + 0.02 + Math.sin(now * 0.9) * 0.1 * swell, at.z);
        root.rotation.set(Math.sin(now * 0.75 + 1) * 0.085 * swell, at.turn, Math.sin(now * 0.62) * 0.04 * swell);
        boat.lamp.rotation.set(Math.sin(now * 1.35) * 0.32 * swell, 0, Math.sin(now * 1.1 + 2) * 0.16 * swell);
        boat.canvas(!at.moored);
        const flick = 0.9 + 0.1 * Math.sin(now * 13) * Math.sin(now * 7.3);
        boat.light(0.06 + night * flick * 0.94);
        glow.visible = night > 0.05;
        glow.material.opacity = night * flick * 0.9 * Math.max(0, 1 - (d / LAMP_FAR) ** 2);
        glow.scale.setScalar(Math.max(1.8, d * 0.022));
      }
      if (crew?.root.visible) {
        const { root: body } = crew;
        const home = at.moored ? scene : root;
        if (body.parent !== home) home.add(body);
        if (at.moored) {
          body.position.copy(skipper);
          near = Math.hypot(eye.x - skipper.x, eye.z - skipper.z) < 5 ? Math.atan2(-(eye.x - skipper.x), -(eye.z - skipper.z)) : SKIPPER.facing;
          const turn = near - body.rotation.y;
          body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 5));
        } else { // al timón
          body.position.set(-SHIP.long * 0.36, SHIP.deck, 0);
          body.rotation.y = -Math.PI / 2;
        }
        crew.animate(dt, { speed: 0, onGround: true, swimming: false, vy: 0, attack: -1, roll: -1, combo: 0, talking: [...s.players.values()].some((p) => p.talkingTo === 'patrona') });
      }
      if (!at || before === null || Math.abs(hours - before) > JUMP || !hornBetween(before, hours, has)) return 0;
      return Math.max(HORN_MIN, 1 / (1 + (d / HORN) ** 2));
    },
  };
  return view;
}
