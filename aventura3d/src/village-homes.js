// Los caseríos por la noche: cada ventana se enciende solo si hay alguien dentro y despierto, y la puerta de donde se trabaja de día
// queda abierta. Las ventanas de un caserío van en una sola malla: cuánta luz tiene cada casa es un número por vértice ("lit").

import * as THREE from 'three';
import { spotAt } from './sim/npc.js';

const LIVE = 100;    // a menos de esto se sabe dónde está cada vecino; más lejos, en línea, solo por su horario
const CHECK = 0.4;   // cada cuántos segundos se mira quién hay en casa
const EMBER = 0.14;  // lo que se ve de una casa dormida: las brasas
const DARK = 0.03;   // y de una vacía
const FADE = 2.2;    // lo deprisa que prende o se apaga una vela
const AJAR = 0.7;    // cuánto queda abierta la puerta mientras se trabaja dentro
const ALL_NIGHT = new Set(['vaguada-casa', 'portazgo-posada']); // Amparo deja una luz por si alguien se ha perdido; Úrsula espera huéspedes

const within = (h, x, z, margin = 0) => Math.abs(x - h.x) < h.w / 2 + margin && Math.abs(z - h.z) < h.d / 2 + margin;
// Un número fijo entre 0 y 1 para cada casa: no se acuestan todos a la vez
const own = (id) => ([...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % 100) / 100;
export const bedtime = (h) => 21.8 + own(h.id) * 2;
const waking = (h) => 5 + own(h.id) * 0.9;

// Cómo está una casa: light, de 0 a 1; open, si la puerta se queda abierta. people: los vecinos de ese caserío
export function homeState(h, people, hours, rain, me) {
  const home = people.some((n) => {
    const [x, z] = Math.hypot(n.pos.x - me.x, n.pos.z - me.z) < LIVE ? [n.pos.x, n.pos.z] : spotAt(n.def, hours, rain).at;
    return within(h, x, z);
  });
  if (!home) return { light: DARK, open: false };
  const asleep = !h.work && (hours >= bedtime(h) || hours < waking(h));
  return { light: asleep && !ALL_NIGHT.has(h.id) ? EMBER : 1, open: !rain && hours > 7.5 && hours < 18.4 };
}

// El cristal de las ventanas brilla lo que diga su "lit"
export function litGlass(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit;\nvarying float vLit;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = lit;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vLit;');
  };
  material.customProgramCacheKey = () => 'ventanas';
  return material;
}

// Prepara las ventanas de "group". Sin houses (Halmar), siempre encendidas. Devuelve set(casa, luz)
export function windowsIn(group, glass, houses = []) {
  const parts = new Map(houses.map((h) => [h, []]));
  group.traverse((o) => {
    if (o.material !== glass) return;
    const { position } = o.geometry.attributes;
    const lit = new THREE.BufferAttribute(new Float32Array(position.count).fill(1), 1);
    o.geometry.setAttribute('lit', lit);
    for (let i = 0; i < position.count; i++) {
      const h = houses.find((q) => within(q, position.getX(i), position.getZ(i), 0.4));
      if (h) parts.get(h).push([lit, i]);
    }
  });
  return (h, light) => { for (const [lit, i] of parts.get(h)) { lit.array[i] = light; lit.needsUpdate = true; } };
}

// La vida de un caserío. homes: sus casas, con "door"; set: lo que devuelve windowsIn
export function createHomes(town, homes, set) {
  const list = homes.map(({ h, door }) => ({ h, door, light: -1, want: DARK }));
  let folk = null;
  let wait = 0;
  let last = null;
  return {
    list,
    update(dt, session, rain, me) {
      if (last !== session.npcs) { last = session.npcs; folk = session.npcs.filter((n) => n.def.town === town); wait = 0; }
      const now = wait <= 0;
      wait = now ? CHECK : wait - dt;
      for (const o of list) {
        if (now) {
          const s = homeState(o.h, folk, session.hours, rain, me);
          o.want = s.light;
          o.door.ajar = s.open ? AJAR : 0;
        }
        if (o.light === o.want) continue;
        const next = o.light < 0 || Math.abs(o.want - o.light) < 0.01 ? o.want : o.light + (o.want - o.light) * (1 - Math.exp(-dt * FADE));
        set(o.h, o.light = next);
      }
    },
  };
}
