// Lo que vende Bram en el banco de la fragua, como DATOS. Se paga con las monedas del grupo y lo
// comprado vale para todos.
//
//   flag:  marca que se consigue (va en la partida guardada: no la cambies)
//   needs: marca necesaria para poder comprarlo (sin arco no sirve de nada un carcaj)
//   owned: qué se lee una vez comprado, si no es "Ya lo llevas"
//   Las marcas "corazon:..." dan un corazón más, como las de los encargos.

import { PLAYER as P } from './config.js';

export const SHOP = { x: 10.6, z: 22.5, radius: 2.1 }; // el banco (también está en WORLD.props)

export const GOODS = [
  { id: 'aliento', flag: 'mejora:aliento', price: 10, name: 'Correaje de cuero', text: 'Reparte el peso. Tardas más en quedarte sin aliento.' },
  { id: 'carcaj', flag: 'mejora:carcaj', price: 12, needs: 'arco', needsText: 'Hace falta un arco', name: 'Carcaj grande', text: 'Llevas 25 flechas en vez de 15.' },
  { id: 'polvora', flag: 'mejora:polvora', price: 15, needs: 'bombas', needsText: 'Hace falta pólvora', name: 'Cinturón de cargas', text: 'Llevas 7 cargas de pólvora en vez de 4.' },
  { id: 'puntas', flag: 'mejora:puntas', price: 30, needs: 'arco', needsText: 'Hace falta un arco', name: 'Puntas de acero', text: 'Tus flechas hacen un daño más.' },
  { id: 'filo', flag: 'mejora:filo', price: 45, name: 'Filo de dos temples', text: 'Tu espada hace un daño más en cada golpe.' },
  { id: 'cota', flag: 'corazon:cota', price: 25, name: 'Cota de malla', text: 'Aguantas un golpe más: un corazón de vida máxima.' },
  { id: 'peto', flag: 'corazon:peto', price: 40, needs: 'corazon:cota', needsText: 'Hace falta la cota', name: 'Peto de placas', text: 'Se lleva sobre la cota. Otro corazón de vida máxima.' },
  { id: 'candelero', flag: 'aldea:candelero', price: 50, owned: 'Está en la plaza', name: 'Candelero para la plaza', text: 'No es para ti. Diecinueve velas, una por cada ahogado de la Perpetua. Se encienden de noche, junto al pozo.' }, // ver vigil.js
];

// Cuánto se puede llevar. "has" dice si el grupo tiene una marca.
export const maxArrows = (has) => P.maxArrows + (has('mejora:carcaj') ? 10 : 0);
export const maxBombs = (has) => P.maxBombs + (has('mejora:polvora') ? 3 : 0);
export const maxStamina = (has) => P.staminaMax + (has('mejora:aliento') ? 40 : 0);

// ¿Se puede comprar ahora? 'comprado', 'falta' (un requisito), 'caro' o 'vale'
export function goodState(g, s) {
  if (s.flags.has(g.flag)) return 'comprado';
  if (g.needs && !s.flags.has(g.needs)) return 'falta';
  return s.coins < g.price ? 'caro' : 'vale';
}
