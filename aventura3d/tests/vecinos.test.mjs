// La aldea por dentro: se entra y se sale de las casas, los muebles no estorban el paso y cada vecino
// llega andando a su sitio a su hora.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePhysics } from './helpers/harness.mjs';
import { HOUSES, GARDENS, PIER, FURNITURE, FIRES } from '../src/sim/village-data.js';
import { doorPoint, houseAt, houseBase, FLOOR } from '../src/sim/village.js';
import { terrainHeight } from '../src/sim/terrain.js';
import { NPCS } from '../src/sim/npcs-data.js';
import { NpcState, pushOutOfNpc, spotAt } from '../src/sim/npc.js';
import { Simulation } from '../src/sim/simulation.js';
import { Physics } from '../src/sim/physics.js';
import { NO_CMD } from '../src/sim/player.js';
import { interactionFor } from '../src/sim/interactions.js';
import { moveBody, safeSpot } from '../src/sim/physics.js';

const phys = makePhysics();
const DT = 1 / 60;

// Anda en línea recta hacia (x, z); devuelve a cuánto se queda
function walk(body, { x, z }, seconds = 4) {
  for (let t = 0; t < seconds; t += DT) {
    const dx = x - body.pos.x;
    const dz = z - body.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.08) return 0;
    const step = Math.min(d, 3 * DT) / d;
    moveBody(phys, body, dx * step, dz * step, DT, {});
  }
  return Math.hypot(x - body.pos.x, z - body.pos.z);
}
const bodyAt = ({ x, z }) => ({ pos: { x, y: phys.standAt(x, z), z }, vy: 0, radius: 0.35, height: 1.7, onGround: true, swimming: false });

test('se puede entrar en todas las casas y volver a salir', () => {
  for (const h of HOUSES) {
    const body = bodyAt(doorPoint(h, 2.2));
    assert.ok(walk(body, doorPoint(h, 0.5)) < 0.3, `${h.id}: algo tapa la entrada`);
    assert.ok(walk(body, doorPoint(h, -1.1)) < 0.3, `${h.id}: no se puede entrar`);
    assert.equal(houseAt(body.pos.x, body.pos.z), h);
    assert.ok(Math.abs(body.pos.y - houseBase(h) - FLOOR) < 0.05, `${h.id}: no pisa el suelo de la casa (${body.pos.y})`);
    assert.ok(walk(body, doorPoint(h, 1.5)) < 0.3, `${h.id}: no se puede salir`);
  }
});

test('el terreno no asoma por el suelo de ninguna casa ni la deja en el aire', () => {
  for (const h of HOUSES) for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) {
    const up = terrainHeight(h.x + a * h.w, h.z + b * h.d) - houseBase(h);
    assert.ok(up < FLOOR + 0.02 && up > -0.7, `${h.id}: el suelo está a ${up.toFixed(2)} m`);
  }
});

test('las paredes paran a quien no entra por la puerta', () => {
  for (const h of HOUSES) {
    for (const side of ['n', 's', 'e', 'w'].filter((s) => s !== h.door)) {
      const body = bodyAt(doorPoint({ ...h, door: side }, 0.6));
      walk(body, h, 2);
      assert.equal(houseAt(body.pos.x, body.pos.z), null, `${h.id}: se atraviesa la pared ${side}`);
    }
  }
});

test('todas las casas tienen un fuego o un farol que las ilumine y muebles que existen', () => {
  for (const h of HOUSES) {
    assert.ok(h.inside.some(([t]) => FIRES.includes(t)), `${h.id} está a oscuras`);
    for (const [type] of h.inside) assert.ok(FURNITURE[type], `${h.id}: no existe el mueble "${type}"`);
  }
});

test('una partida guardada dentro de una casa vuelve al suelo, no al tejado', () => {
  for (const h of HOUSES) {
    const p = doorPoint(h, -1.1);
    const s = safeSpot(phys, p.x, p.z);
    assert.ok(Math.hypot(s.x - p.x, s.z - p.z) < 1.6 && phys.standAt(s.x, s.z) < houseBase(h) + 0.5, `${h.id}: aparece en (${s.x}, ${phys.standAt(s.x, s.z)}, ${s.z})`);
  }
});

test('se entra en los huertos por su hueco y se anda por todo el embarcadero', () => {
  for (const g of GARDENS) {
    const body = bodyAt(doorPoint({ ...g, door: g.gate }, 1.5));
    assert.ok(walk(body, g, 5) < 0.4, `huerto de (${g.x}, ${g.z}): no se puede entrar`);
  }
  const body = bodyAt({ x: PIER.x1 + 2, z: PIER.z });
  assert.ok(walk(body, { x: PIER.x0 + 0.6, z: PIER.z }, 9) < 0.3, 'no se llega al final');
  assert.ok(Math.abs(body.pos.y - PIER.top) < 0.05, `anda a ${body.pos.y}, no sobre las tablas`);
});

test('cada vecino va andando de un sitio a otro sin quedarse atascado', () => {
  // alguien mira desde lejos, para que no aparezcan de golpe en su sitio
  for (const def of NPCS) {
    const at = def.town ? { x: def.x + 40, z: def.z + 40 } : { x: -20, z: 50 };
    const players = new Map([['a', { pos: { ...at, y: 5 } }]]);
    const npc = new NpcState(phys, def);
    npc.update(DT, players, def.day.at(-1).from + 0.1);
    for (const spot of def.day) {
      const hours = spot.from + 0.1;
      const from = { ...npc.pos };
      for (let t = 0; t < 150; t += DT) {
        const { x, z } = npc.pos;
        npc.update(DT, players, hours);
        assert.ok(Math.hypot(npc.pos.x - x, npc.pos.z - z) < 0.5, `${def.name} se atasca en (${x.toFixed(1)}, ${z.toFixed(1)}) yendo a las ${spot.from}`);
        if (!npc.route.length) break;
      }
      const d = Math.hypot(npc.pos.x - spot.at[0], npc.pos.z - spot.at[1]);
      assert.ok(d < 0.6, `${def.name}, a las ${spot.from}, se queda a ${d.toFixed(1)} m (salía de ${from.x.toFixed(0)}, ${from.z.toFixed(0)})`);
    }
  }
});

test('a cualquier hora cada vecino está en un sitio libre y se puede llegar a su lado', () => {
  for (const def of NPCS) {
    for (let hours = 0; hours < 24; hours += 0.5) {
      const [x, z] = spotAt(def, hours).at;
      const p = { x, y: phys.standAt(x, z), z };
      phys.pushOut(p, 0.32, 1.7);
      assert.ok(Math.hypot(p.x - x, p.z - z) < 0.05, `${def.name} choca con algo a las ${hours}`);
      const free = [...Array(12).keys()].some((i) => {
        const q = { x: x + Math.cos(i * 0.524) * 1.1, z: z + Math.sin(i * 0.524) * 1.1 };
        const y = phys.standAt(q.x, q.z);
        const r = { ...q, y };
        phys.pushOut(r, 0.35, 1.7);
        return Math.abs(y - p.y) < 0.5 && Math.hypot(r.x - q.x, r.z - q.z) < 0.05;
      });
      assert.ok(free, `${def.name}: no hay sitio para hablarle a las ${hours}`);
    }
  }
});

// Orden de andar en línea recta de a hasta b
const towards = (a, b) => {
  const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { ...NO_CMD, mx: (b.x - a.x) / d, mz: (b.z - a.z) / d };
};
const inHouse = (at, h) => houseAt(...at) === h;

test('si te cruzas con un vecino en la puerta, cede el paso y luego sigue su camino andando', () => {
  let crossings = 0;
  for (const def of NPCS) for (const [i, spot] of def.day.entries()) for (const enters of [true, false]) {
    const before = def.day.at(i - 1);
    const h = houseAt(...(enters ? spot : before).at);
    if (!h || inHouse((enters ? before : spot).at, h)) continue;
    const npc = new NpcState(phys, def);
    const far = { pos: { ...doorPoint(h, 25), y: 5 } };
    const players = new Map([['a', far]]);
    npc.update(DT, players, (spot.from + 23.9) % 24);
    const [from, to] = enters ? [doorPoint(h, -0.9), doorPoint(h, 1.6)] : [doorPoint(h, 1.6), doorPoint(h, -0.9)];
    const door = doorPoint(h, 0);
    const me = bodyAt(from); // espera al otro lado y echa a andar cuando el vecino llega a la puerta
    let pushing = 0;
    let crossed = false;
    for (let t = 0; t < 200; t += DT) {
      if (!crossed && !pushing && Math.hypot(npc.pos.x - door.x, npc.pos.z - door.z) < 2.2) { players.set('a', me); pushing = DT; }
      if (pushing && !crossed) {
        pushing += DT;
        me.lastCmd = towards(me.pos, to);
        moveBody(phys, me, me.lastCmd.mx * 4 * DT, me.lastCmd.mz * 4 * DT, DT, {});
        pushOutOfNpc(npc.pos, me.pos, me.radius);
        assert.ok(pushing < 4, `${def.name} tapa la puerta de ${h.id} al ${enters ? 'entrar' : 'salir'}`);
        if (Math.hypot(me.pos.x - to.x, me.pos.z - to.z) < 0.35) { crossed = true; crossings++; players.set('a', far); }
      }
      const { x, z } = npc.pos;
      npc.update(DT, players, (spot.from + 0.05) % 24);
      assert.ok(Math.hypot(npc.pos.x - x, npc.pos.z - z) < 0.3, `${def.name} da un salto en ${h.id}`);
      if (crossed && !npc.route.length) break;
    }
    if (crossed) assert.ok(Math.hypot(npc.pos.x - spot.at[0], npc.pos.z - spot.at[1]) < 0.6, `${def.name} no llega a su sitio tras dejar pasar (${h.id})`);
  }
  assert.ok(crossings > 100, `solo ${crossings} cruces`);
});

test('en la partida de verdad: se sale de casa de Leandro aunque él vuelva en ese momento', () => {
  const h = HOUSES.find((q) => q.id === 'leandro');
  const sim = new Simulation({ phys: new Physics(phys) });
  sim.enemies = [];
  sim.spawns = [];
  sim.hours = 15.99;
  const p = sim.addPlayer({ name: 'A' });
  p.respawn(doorPoint(h, -0.9).x, doorPoint(h, -0.9).z);
  const leandro = sim.npcs.find((n) => n.id === 'leandro');
  const door = doorPoint(h, 0);
  const out = doorPoint(h, 1.8);
  let met = false;
  let t = 0;
  for (; t < 60 && Math.hypot(p.pos.x - out.x, p.pos.z - out.z) > 0.4; t += DT) {
    met ||= Math.hypot(leandro.pos.x - door.x, leandro.pos.z - door.z) < 0.6;
    sim.stepPlayerInput(p, met ? towards(p.pos, out) : NO_CMD);
    sim.step();
  }
  assert.ok(met && t < 60, `sigue encerrado en (${p.pos.x.toFixed(1)}, ${p.pos.z.toFixed(1)})`);
});

test('a cualquier hora, llueva o no, con cada vecino se puede hablar: ningún otro ocupa su mismo sitio', () => {
  const sim = new Simulation({ phys: new Physics(phys) });
  const p = sim.addPlayer({ name: 'A' });
  for (const rain of [false, true]) for (let hours = 0.1; hours < 24; hours += 0.5) {
    for (const n of sim.npcs) { n.spot = null; n.update(DT, new Map(), hours, rain); }
    for (const n of sim.npcs) {
      const ok = [0.8, 1.2, 1.6].some((d) => [...Array(24).keys()].some((i) => {
        const q = { x: n.pos.x + Math.cos(i * 0.262) * d, z: n.pos.z + Math.sin(i * 0.262) * d };
        q.y = phys.standAt(q.x, q.z);
        const free = { ...q };
        phys.pushOut(free, 0.35, 1.7);
        if (Math.abs(q.y - n.pos.y) > 0.6 || Math.hypot(free.x - q.x, free.z - q.z) > 0.03) return false;
        Object.assign(p.pos, q);
        return interactionFor(p, sim)?.id === n.id;
      }));
      assert.ok(ok, `con ${n.name} no se puede hablar a las ${hours.toFixed(1)}${rain ? ' si llueve' : ''}`);
    }
  }
});
