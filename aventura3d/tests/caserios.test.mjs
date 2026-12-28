// Los caseríos: su gente se resguarda y se recoge andando por donde se puede, sin atravesar paredes ni ponerse unos encima de otros.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePhysics } from './helpers/harness.mjs';
import { NPCS } from '../src/sim/npcs-data.js';
import { NpcState, spotAt } from '../src/sim/npc.js';
import { HAMLETS } from '../src/sim/hamlets-data.js';
import { houseAt } from '../src/sim/village.js';
import { Simulation } from '../src/sim/simulation.js';
import { homeState, bedtime } from '../src/village-homes.js';
import { HOUSES } from '../src/sim/village-data.js';
import { MEETINGS, DAILY } from '../src/sim/gossip-data.js';

const phys = makePhysics();
const DT = 1 / 60;
const FOLK = NPCS.filter((n) => n.town);
const about = (n) => `${n.name} en (${n.pos.x.toFixed(1)}, ${n.pos.z.toFixed(1)})`;

// Todos los vecinos de fuera de Halmar, con alguien cerca que los ve andar
function folk() {
  const players = new Map(HAMLETS.map((h) => [h.id, { pos: { x: h.x + 30, y: h.y, z: h.z + 30 } }]));
  return { players, list: FOLK.map((def) => new NpcState(phys, def)) };
}

test('si cambia el tiempo a medio camino dan la vuelta sin chocar con las casas', () => {
  const { players, list } = folk();
  let hours = 5.8;
  let rain = false;
  for (const n of list) n.update(DT, players, hours);
  for (let i = 0, next = 0; hours < 20.5; i++) {
    hours += DT / 24;
    if (i * DT >= next) { rain = !rain; next += 3 + ((i * 7) % 11); } // un chubasco loco: cambia cada pocos segundos
    for (const n of list) {
      const { x, z } = n.pos;
      n.update(DT, players, hours, rain, list);
      const seen = [...players.values()].some((p) => Math.hypot(p.pos.x - x, p.pos.z - z) < 110);
      if (seen) assert.ok(Math.hypot(n.pos.x - x, n.pos.z - z) < 0.5, `${about(n)} se atasca y salta desde (${x.toFixed(1)}, ${z.toFixed(1)}) a las ${hours.toFixed(1)}`);
    }
  }
});

test('lloviendo están todos bajo techo, y de noche en casa', () => {
  for (const def of FOLK) {
    for (let h = 0; h < 24; h += 0.25) assert.ok(houseAt(...spotAt(def, h, true).at), `${def.name} se moja a las ${h}`);
    for (const h of [20, 23, 2, 5]) assert.ok(houseAt(...spotAt(def, h).at), `${def.name} duerme al raso`);
  }
});

test('nadie comparte sitio: a cualquier hora, llueva o no, hay más de un metro entre dos vecinos', () => {
  for (const { id } of HAMLETS) {
    const list = FOLK.filter((n) => n.town === id);
    for (let h = 0; h < 24; h += 0.25) for (const rain of [false, true]) {
      const at = list.map((n) => spotAt(n, h, rain).at);
      at.forEach((a, i) => at.slice(i + 1).forEach((b, k) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 1, `${list[i].name} y ${list[i + 1 + k].name}, a las ${h}${rain ? ', lloviendo' : ''}`)));
    }
  }
});

test('dos que van a la misma puerta no andan uno dentro del otro', () => {
  const { players, list } = folk();
  let close = 0;
  for (const rain of [false, true, false]) {
    for (let t = 0; t < 30; t += DT) {
      for (const n of list) n.update(DT, players, 10, rain, list);
      for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) if (Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < 0.4) close += DT;
    }
  }
  assert.ok(close < 1.5, `pasan ${close.toFixed(1)} s encajados`);
});

// Todo lo que se oye en un caserío con Maren al lado, desde "hours" y durante "seconds"
function heard(town, hours, seconds, { rain = false, flags = [], who = [town] } = {}) {
  const sim = new Simulation({ phys: makePhysics() });
  sim.enemies = [];
  for (const f of flags) sim.setFlag(f);
  sim.hours = hours;
  sim.timeSpeed = 0;
  sim.weather.level = rain ? 1 : 0;
  who.forEach((id) => sim.addPlayer({ name: id, pos: { x: HAMLETS.find((h) => h.id === id).x, z: HAMLETS.find((h) => h.id === id).z } }));
  sim.step();
  [...sim.players.values()].forEach((p, i) => { // a un paso de quien habla
    const [x, z] = sim.npcs.find((n) => n.id === MEETINGS[who[i] + (hours < 13 && !rain ? '-faena' : '')].who[0]).spot.at;
    Object.assign(p.pos, { x: x + 1.2, z: z + 1.2 });
  });
  const said = new Set();
  for (let i = 0; i < seconds * 60; i++) { sim.step(); for (const e of sim.takeEvents()) if (e.t === 'gossip') said.add(e.chat); }
  return [...said];
}

test('en cada caserío se habla del trabajo por la mañana, y de la lluvia bajo el mismo techo', () => {
  for (const { id } of HAMLETS) {
    assert.match(heard(id, 11, 3)[0] ?? 'nada', new RegExp(`^d-${id}-faena`), `${id}, por la mañana`);
    assert.match(heard(id, 18, 3)[0] ?? 'nada', new RegExp(`^d-${id}-`), `${id}, por la tarde`);
    assert.match(heard(id, 18, 3, { rain: true })[0] ?? 'nada', new RegExp(`^d-${id}-lluvia`), `${id}, lloviendo`);
    assert.ok(DAILY.some((c) => c.id === `d-${id}-luz` && c.needs[0].flag === 'poniente'));
  }
});

test('con el grupo repartido, cada uno oye lo de su caserío', () => {
  const said = heard('eras', 18, 4, { who: ['eras', 'boca'] });
  for (const id of ['eras', 'boca']) assert.ok(said.some((c) => c.startsWith(`d-${id}-`)), `${id} se queda callado: ${said}`);
});

test('de noche hay luz donde hay alguien despierto, y las puertas se cierran', () => {
  const far = { x: 5000, z: 5000 };
  // away: en línea no llega dónde está quien queda lejos; se sabe por su horario
  const at = (id, hours, rain = false, away = false) => {
    const h = HOUSES.find((q) => q.id === id);
    const people = FOLK.filter((n) => n.town === h.town).map((def) => ({ def, pos: away ? { x: 0, z: 0 } : (([x, z]) => ({ x, z }))(spotAt(def, hours, rain).at) }));
    return homeState(h, people, hours, rain, away ? far : h);
  };
  for (const h of HOUSES.filter((q) => q.town)) {
    for (const away of [false, true]) {
      const evening = at(h.id, 21, false, away);
      const lives = FOLK.some((n) => n.town === h.town && houseAt(...n.day.at(-1).at) === h);
      assert.equal(evening.light, lives ? 1 : 0.03, `${h.id} a las nueve de la noche`);
      const late = at(h.id, 3, false, away).light;
      if (lives) assert.equal(late, ['vaguada-casa', 'portazgo-posada'].includes(h.id) ? 1 : 0.14, `${h.id} de madrugada`);
    }
    for (const hours of [19, 21, 3, 6]) assert.ok(!at(h.id, hours).open, `${h.id} abierta a las ${hours}`);
    if (h.town) assert.ok(bedtime(h) > 21.5 && bedtime(h) < 24);
  }
  assert.ok(at('colmenar-cera', 9).open, 'Lucio trabaja con la puerta abierta');
  assert.ok(!at('colmenar-cera', 9, true).open, 'y la cierra si llueve');
});

test('si cede el paso en una puerta y entonces cambia el tiempo, tampoco cruza paredes', () => {
  let shoves = 0;
  for (const def of FOLK) {
    const n = new NpcState(phys, def);
    const h = HAMLETS.find((q) => q.id === def.town);
    const far = { pos: { x: h.x + 30, y: h.y, z: h.z + 30 } };
    const players = new Map([['a', far]]);
    let rain = false;
    let left = 0; // lo que queda de empujón
    n.update(DT, players, 9.6);
    for (let t = 0, next = 2; t < 150; t += DT) {
      if (left <= 0 && t > next && n.route.length) { left = 0.4 + (shoves % 7) * 0.4; next = t + left + 0.3 + (shoves % 5) * 0.7; shoves++; }
      if (left > 0) { // alguien le viene de frente y le empuja
        const [p] = n.route;
        const [dx, dz] = p ? [p.x - n.pos.x, p.z - n.pos.z] : [1, 0];
        const d = Math.hypot(dx, dz) || 1;
        players.set('a', { pos: { x: n.pos.x + (dx / d) * 0.6, y: n.pos.y, z: n.pos.z + (dz / d) * 0.6 }, lastCmd: { mx: -dx / d, mz: -dz / d } });
        left -= DT;
        if (left <= 0) { rain = !rain; players.set('a', far); } // y justo entonces cambia el tiempo
      } else if (!n.route.length) rain = !rain;
      const { x, z } = n.pos;
      n.update(DT, players, 9.6, rain);
      if (Math.hypot(x - far.pos.x, z - far.pos.z) < 110) assert.ok(Math.hypot(n.pos.x - x, n.pos.z - z) < 0.5, `${about(n)} salta desde (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
  }
  assert.ok(shoves > 300, `solo ${shoves} empujones`);
});
