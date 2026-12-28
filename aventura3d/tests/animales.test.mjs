// Los animales: huyen, se fían, se dejan acariciar, se cazan; los de granja tienen dueño y los perros no se tocan
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, makePhysics, text } from './helpers/harness.mjs';
import { testServer, party, stopRobots } from './helpers/robots.mjs';
import { Simulation } from '../src/sim/simulation.js';
import { interactionFor } from '../src/sim/interactions.js';
import { cleanSave } from '../src/sim/save-data.js';
import { ANIMALS, ANIMAL_TYPES, HEADS, pettedKinds, petFlag } from '../src/sim/wildlife-data.js';
import { WILDLIFE_VIEW } from '../src/sim/wildlife.js';
import { EXTRA_QUESTS, sideState, sideProgress, allDone, leftToDo } from '../src/sim/quests-data.js';
import { terrainHeight } from '../src/sim/terrain.js';
import { NO_CMD, BTN } from '../src/sim/player.js';

const DT = 1 / 60;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
let server = null;
after(() => { stopRobots(); server?.close(); });

// Una isla sin enemigos ni gente, de día y en seco, con Maren a dist metros de un animal
function meet(type, dist = 1.4, save = null) {
  const sim = new Simulation({ phys: makePhysics(), save });
  const p = sim.addPlayer({ name: 'Maren' });
  sim.enemies = [];
  sim.hours = 11;
  sim.timeSpeed = 0;
  sim.weather.on = false;
  sim.weather.level = 0;
  const a = sim.wildlife.list.find((q) => q.type === type);
  sim.moveTo(p, a.pos.x, a.pos.z + 40, 0);
  run(sim, p, 0.6); // despierta
  // en un llano despejado, él y ella: 45 m sin nada alrededor (el de antes, 270, 60, es hoy El Colmenar: a veces aparecían contra una casa)
  const spot = ANIMALS[type].swims ? { x: a.pos.x, z: a.pos.z } : { x: -50, z: 230 };
  if (!a.head.pen) { Object.assign(a.pos, spot, { y: ANIMALS[type].swims ? -0.1 : sim.phys.standAt(spot.x, spot.z) }); a.head = { ...a.head, center: { ...spot } }; a.home = { ...spot }; }
  a.facing = Math.PI; // la está viendo: Maren está en +Z
  a.goal = null;
  a.mode = 'pasta';
  a.t = 60;
  for (const q of sim.wildlife.list) if (q !== a && q.type !== type) { q.goneT = 1e9; q.shown = false; }
  sim.moveTo(p, a.pos.x, a.pos.z + dist, 0);
  sim.takeEvents();
  return { sim, p, a };
}
function run(sim, p, seconds, cmd = NO_CMD, each = null) {
  for (let t = 0; t < seconds; t += DT) { sim.stepPlayerInput(p, typeof cmd === 'function' ? cmd() : cmd); sim.step(DT); if (each?.() === false) return; }
}
const press = (sim, p) => sim.interact(p);

test('todos viven en un sitio que les va: en tierra firme los de tierra y en el agua los patos', () => {
  assert.ok(HEADS.length > 150 && HEADS.length < 230, `${HEADS.length} animales`);
  for (const h of HEADS) {
    const y = terrainHeight(h.x, h.z);
    if (ANIMALS[h.type].swims) assert.ok(y < -0.7, `${h.type} en seco: ${h.x.toFixed(0)}, ${h.z.toFixed(0)}`);
    else assert.ok(y > 0.6, `${h.type} en el agua: ${h.x.toFixed(0)}, ${h.z.toFixed(0)}`);
  }
  for (const t of ANIMAL_TYPES) assert.ok(HEADS.some((h) => h.type === t), `no hay ningún ${t}`);
});

test('el ciervo huye de quien llega corriendo mucho antes que de quien llega andando', () => {
  const reach = (btn) => {
    const { sim, p, a } = meet('ciervo', 27);
    let at = 0;
    run(sim, p, 8, () => ({ mx: 0, mz: -1, aim: 0, pitch: 0, b: btn }), () => { if (a.mode === 'huye') { at = flat(p.pos, a.pos); return false; } });
    return at;
  };
  const ran = reach(BTN.sprint);
  const walked = reach(0);
  assert.ok(ran > 14, `corriendo huye a ${ran.toFixed(1)} m`);
  assert.ok(walked > 4 && walked < ran - 4, `andando huye a ${walked.toFixed(1)} m`);
});

test('huye lejos y luego se calma', () => {
  const { sim, p, a } = meet('ciervo', 6);
  sim.wildlife.scare(sim, a, p.pos);
  run(sim, p, 3);
  assert.ok(flat(p.pos, a.pos) > 16, `solo se ha alejado a ${flat(p.pos, a.pos).toFixed(1)} m`);
  run(sim, p, 3);
  assert.notEqual(a.mode, 'huye');
});

test('si te quedas quieta, el del monte se fía, viene y se deja acariciar; la primera vez queda apuntada', () => {
  for (const type of ['ciervo', 'conejo', 'zorro']) {
    const { sim, p } = meet(type, 9);
    run(sim, p, 30, NO_CMD, () => interactionFor(p, sim)?.kind !== 'pet');
    const it = interactionFor(p, sim);
    assert.equal(it?.kind, 'pet', `el ${type} no viene`);
    assert.equal(it.label, `Acariciar ${ANIMALS[type].a}`);
    const a = sim.wildlife.list[it.id]; // puede ser otro de su grupo
    press(sim, p);
    assert.equal(a.mode, 'quieto');
    assert.ok(sim.flags.has(petFlag(type)));
    assert.equal(sim.takeEvents().find((e) => e.t === 'pet')?.first, true);
    run(sim, p, 3);
    assert.notEqual(a.mode, 'huye', 'huye después de la caricia');
  }
});

test('se caza con la espada, con el arco y con la bomba, y la carne va a la mochila', () => {
  const { sim, p, a } = meet('conejo', 1.1);
  p.hp = 2;
  p.facing = 0;
  run(sim, p, 0.4, { ...NO_CMD, b: BTN.attack });
  assert.ok(a.dead, 'la espada no le da');
  assert.equal(sim.kills.conejo, 1);
  const meat = sim.pickups.find((i) => i.kind === 'meat');
  assert.ok(meat, 'no deja carne');
  sim.moveTo(p, meat.pos.x, meat.pos.z, 0);
  run(sim, p, 1);
  assert.equal(sim.meat, 1, 'no se guarda');
  assert.equal(p.hp, 2, 'se come sola');
  assert.ok(sim.eat(p));
  assert.equal(p.hp, 3, 'no da medio corazón');
  assert.equal(sim.meat, 0);
  assert.ok(!sim.eat(p), 'come sin tener');
  run(sim, p, 6);
  assert.ok(!a.shown, 'el cuerpo no desaparece');

  const far = meet('ciervo', 12);
  far.sim.setFlag('arco');
  assert.ok(far.sim.wildlife.arrow(far.sim, { x: far.a.pos.x, y: far.a.pos.y + 1, z: far.a.pos.z }, 1, far.p));
  assert.equal(far.a.mode, 'huye', 'herido, no huye');
  assert.ok(!far.a.dead, 'cae de una flecha');
  far.sim.wildlife.arrow(far.sim, { x: far.a.pos.x, y: far.a.pos.y + 1, z: far.a.pos.z }, 9, far.p);
  assert.equal(far.sim.kills.ciervo, 1);
  assert.ok(!far.sim.wildlife.arrow(far.sim, { x: far.a.pos.x, y: far.a.pos.y + 1, z: far.a.pos.z }, 9, far.p), 'se le puede volver a dar');

  const boom = meet('zorro', 8);
  boom.sim.explode({ pos: { ...boom.a.pos }, by: boom.p.id });
  assert.ok(boom.a.dead, 'la bomba no le hace nada');
});

test('la carne no se malgasta con toda la vida y se guarda en la partida', () => {
  const { sim, p } = meet('conejo', 5);
  sim.meat = 3;
  assert.ok(!sim.eat(p), 'come con toda la vida');
  p.hp = 2;
  assert.ok(sim.eat(p));
  assert.ok(sim.eat(p));
  assert.equal(p.hp, 4);
  const save = cleanSave({ version: 2, ...sim.toSave(p) });
  assert.equal(save.meat, 1);
  assert.equal(new Simulation({ phys: makePhysics(), save }).meat, 1);
  assert.equal(cleanSave({ version: 1, meat: 'x' }).meat, undefined);
});

test('el cazado vuelve al cabo de un rato, pero no delante de nadie', () => {
  const { sim, p, a } = meet('conejo', 2);
  sim.wildlife.strike(sim, a, 9, p);
  run(sim, p, 5.5);
  a.goneT = 1;
  sim.moveTo(p, a.head.x, a.head.z + 20, 0);
  run(sim, p, 3);
  assert.ok(a.goneT > 0, 'aparece a la vista');
  sim.moveTo(p, a.head.x + 90, a.head.z, 0);
  run(sim, p, 8);
  assert.equal(a.goneT, 0, 'no vuelve');
  assert.ok(a.hp === ANIMALS.conejo.hp && !a.dead);
});

test('el jabalí avisa, embiste recto, y apartarse a un lado lo evita', () => {
  const hit = (dodge) => {
    const { sim, p, a } = meet('jabali', 5);
    p.protectedT = 0;
    const hp = p.hp;
    let warned = 0;
    run(sim, p, 2.4, () => (dodge && (a.mode === 'embiste' || (a.mode === 'rasca' && a.t < 0.2)) ? { ...NO_CMD, mx: 1, b: BTN.sprint } : NO_CMD), () => { if (a.mode === 'rasca') warned += DT; return !(a.mode === 'alerta'); });
    assert.ok(warned > 0.7, `solo avisa ${warned.toFixed(2)} s`);
    return hp - p.hp;
  };
  assert.equal(hit(false), 1);
  assert.equal(hit(true), 0);
});

test('los de granja no salen de su corral ni huyendo, y matarlos se paga', () => {
  const { sim, p, a } = meet('oveja', 3);
  const { pen } = a.head;
  sim.coins = 6;
  for (let i = 0; i < 6; i++) { sim.wildlife.scare(sim, a, { x: a.pos.x + Math.cos(i), z: a.pos.z + Math.sin(i) }); run(sim, p, 1.6); }
  assert.ok(a.pos.x >= pen.x0 - 0.01 && a.pos.x <= pen.x1 + 0.01 && a.pos.z >= pen.z0 - 0.01 && a.pos.z <= pen.z1 + 0.01, 'se ha salido');
  sim.takeEvents();
  sim.wildlife.strike(sim, a, 9, p);
  assert.equal(sim.coins, 6 - ANIMALS.oveja.price);
  assert.equal(sim.takeEvents().find((e) => e.t === 'slain').owed, ANIMALS.oveja.price);
  const other = sim.wildlife.list.find((q) => q.type === 'oveja' && !q.dead);
  sim.wildlife.strike(sim, other, 9, p);
  assert.equal(sim.coins, 0, 'queda a deber y la cuenta no baja de cero');
});

test('al perro no se le puede hacer daño; acariciado, te sigue, y si te vas lejos se vuelve', () => {
  const { sim, p, a } = meet('perro', 1.2);
  sim.wildlife.strike(sim, a, 99, p);
  assert.ok(!a.dead && !sim.kills.perro);
  assert.equal(a.mode, 'huye');
  run(sim, p, 6);
  sim.moveTo(p, a.pos.x, a.pos.z + 1.2, 0);
  assert.equal(interactionFor(p, sim)?.kind, 'pet');
  press(sim, p);
  run(sim, p, 3);
  assert.equal(a.mode, 'sigue');
  run(sim, p, 5, { ...NO_CMD, mx: 1 });
  assert.ok(flat(a.pos, p.pos) < 8, `se queda a ${flat(a.pos, p.pos).toFixed(1)} m`);
  sim.moveTo(p, a.pos.x + 60, a.pos.z, 0);
  run(sim, p, 0.5);
  assert.notEqual(a.mode, 'sigue');
});

test('Nerea y Rufina: los encargos salen, cuentan y se cobran, y no reabren una partida terminada', () => {
  const g = startedGame();
  const { sim } = g;
  const s = g.game.session;
  for (const q of EXTRA_QUESTS) {
    assert.ok(sim.npcs.some((n) => n.id === q.giver), `${q.giver} no existe`);
    assert.ok(q.done.length === 1);
    s.talked.add(q.giver);
    const [c] = q.done;
    if (c.kills) sim.kills[c.kills[0]] = c.kills[1] - 1; else ANIMAL_TYPES.slice(0, c.petted - 1).forEach((t) => sim.setFlag(petFlag(t)));
    const n = c.kills?.[1] ?? c.petted;
    assert.equal(sideProgress(q, s), `${n - 1}/${n}`);
    assert.notEqual(sideState(q, s), 'done');
    if (c.kills) sim.kills[c.kills[0]]++; else sim.setFlag(petFlag('vaca'));
    const before = g.game.player.maxHp;
    const npc = sim.npcs.find((k) => k.id === q.giver);
    sim.enemies = [];
    sim.moveTo(g.game.player, npc.pos.x, npc.pos.z + 1.2, 0);
    g.run(0.2);
    sim.moveTo(g.game.player, npc.pos.x, npc.pos.z + 1.2, 0);
    sim.interact(g.game.player);
    sim.endTalk(g.game.player);
    assert.ok(sim.flags.has(q.reward), `${q.giver} no paga`);
    assert.ok(g.game.player.maxHp > before);
  }
  assert.equal(pettedKinds(sim.flags), 6);
  assert.ok(!JSON.stringify(leftToDo(s)).includes('Nerea'));
  assert.equal(typeof allDone(s), 'boolean');
  assert.ok(text);
});

test('la partida guarda caricias y caza, y las antiguas cargan igual', () => {
  const { sim, p, a } = meet('conejo', 2);
  sim.wildlife.strike(sim, a, 9, p);
  sim.setFlag(petFlag('gato'));
  const save = cleanSave({ version: 2, ...sim.toSave() });
  assert.equal(save.kills.conejo, 1);
  assert.ok(save.flags.includes('caricia:gato'));
  const old = new Simulation({ phys: makePhysics(), save: cleanSave({ version: 1, pos: { x: 0, z: 34 }, hours: 11, kills: { slime: 4 } }) });
  old.addPlayer({ name: 'Maren' });
  old.step(DT);
  assert.equal(old.kills.conejo, 0);
  assert.equal(old.kills.slime, 4);
});

test('en línea: los dos ven los mismos animales y a los vecinos de los caseríos, y solo lo que tienen cerca', async () => {
  server = await testServer();
  const { robots: [a, b], room, stop } = await party(server, 2);
  const { sim } = room;
  sim.enemies = [];
  sim.hours = 11;
  const [pa, pb] = [a, b].map((r) => sim.players.get(r.me.id));
  sim.moveTo(pa, 4, 196, 0);
  sim.moveTo(pb, 90, 18, 0);
  const seen = (r, type) => r.session.wildlife.list.filter((q) => q.shown && q.type === type).length;
  assert.ok(await a.until(() => seen(a, 'oveja') === 10, 5000), 'no llegan las ovejas');
  assert.ok(await b.until(() => seen(b, 'vaca') === 4, 5000), 'no llegan las vacas');
  assert.equal(seen(a, 'vaca'), 0, 'le llegan animales de la otra punta');
  for (const q of a.session.wildlife.list) if (q.shown) assert.ok(flat(q.pos, pa.pos) < WILDLIFE_VIEW + 8);
  const real = sim.npcs.find((n) => n.id === 'jacinta');
  const copy = a.session.npcs.find((n) => n.id === 'jacinta');
  assert.ok(await a.until(() => flat(real.pos, copy.pos) < 1.5, 4000), 'Jacinta no está donde dice el servidor');
  // B acaricia una vaca: a A le llega la marca
  const cow = sim.wildlife.list.find((q) => q.type === 'vaca');
  sim.moveTo(pb, cow.pos.x, cow.pos.z + 1.5, 0);
  assert.ok(await b.until(() => interactionFor(b.session.me, b.session)?.kind === 'pet', 4000), 'no sale el aviso');
  sim.interact(pb);
  assert.ok(await a.until(() => a.session.flags.has('caricia:vaca'), 4000));
  // la carne es de los dos: la recoge uno y se la come el otro
  sim.meat = 2;
  pa.hp = 1;
  assert.ok(await a.until(() => a.session.meat === 2 && b.session.meat === 2, 4000), 'no se ve la carne del grupo');
  a.session.eat();
  assert.ok(await a.until(() => a.session.me.hp === 2 && b.session.meat === 1, 4000), 'no se puede comer en línea');
  stop();
});
