// La mochila: la carne de la caza se guarda y se come cuando hace falta. Es del grupo, como las monedas, y va en la partida
// guardada. En línea lo decide el servidor.

export const MAX_MEAT = 99;
export const MEAT_HEALS = 1; // medios corazones por pieza

// ¿Puede comer ahora? 'vale', o por qué no
export function eatState(p, s) {
  if (!(s.meat > 0)) return 'vacia';
  if (p.hp >= p.maxHp) return 'lleno';
  return p.dead || p.down > 0 || p.swimming ? 'ahora-no' : 'vale';
}

export function eat(sim, p) {
  if (!p.active || eatState(p, sim) !== 'vale') return false;
  sim.meat--;
  sim.progress++;
  p.heal(MEAT_HEALS);
  sim.emit({ t: 'eat', p: p.id, x: p.pos.x, y: p.pos.y + 1.4, z: p.pos.z });
  return true;
}
