// Los encargos de la aldea y el progreso que se guarda.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame } from './helpers/harness.mjs';
import { SIDE_QUESTS, sideState } from '../src/sim/quests-data.js';

// Habla con alguien hasta el final, pulsando E como un jugador
function talk(g, id) {
  const n = g.game.npcs.find((q) => q.id === id);
  g.place(n.pos.x, n.pos.z + 1.4);
  g.lookAt(n.pos.x, n.pos.z);
  g.press('interact');
  g.run(0.1); // si acaba de golpear, la pulsación espera a que termine la micropausa del impacto
  assert.equal(g.game.state, 'dialog', `no se puede hablar con ${id}`);
  for (let i = 0; i < 60 && g.game.state === 'dialog'; i++) { g.press('interact'); g.run(0.1); }
  assert.equal(g.game.state, 'play');
}

for (const q of SIDE_QUESTS) {
  test(`encargo «${q.name}»: se pide, se cumple y se cobra una sola vez`, () => {
    const g = startedGame();
    g.clearEnemies();
    const { sim } = g;
    assert.equal(sideState(q, sim), 'oculto');
    talk(g, q.giver);
    assert.equal(sideState(q, sim), 'activo');
    for (const c of q.done) {
      if (c.item) {
        const it = sim.pickups.find((p) => p.mapId === c.item);
        assert.ok(it, 'existe el objeto pedido');
        g.game.player.body.pos.x = it.pos.x; // subir hasta la columna ya se prueba a mano
        g.game.player.body.pos.y = it.pos.y - 0.4;
        g.game.player.body.pos.z = it.pos.z;
        g.run(0.1);
        assert.ok(sim.collected.has(c.item));
      }
      if (c.visited) sim.setFlag(`visto:${c.visited}`);
      if (c.flag) sim.setFlag(c.flag); // los retos se juegan de verdad en retos.test.mjs
      if (c.kills) {
        const [type, n] = c.kills;
        for (let i = 0; i < n; i++) {
          const e = g.addEnemy(type, 30, 44);
          while (!e.dead) { e.flash = 0; sim.hitEnemy(e, 9, 30, 45, 'sword', g.game.player); }
          g.run(0.05);
        }
      }
    }
    assert.equal(sideState(q, sim), 'listo');
    const maxHp = sim.maxHp;
    talk(g, q.giver);
    assert.equal(sideState(q, sim), 'hecho');
    if (q.reward.startsWith('corazon')) assert.equal(g.game.player.maxHp, maxHp + 2, 'un corazón más');
    const { size } = sim.flags;
    talk(g, q.giver);
    assert.equal(sim.flags.size, size, 'no se cobra dos veces');
  });
}
