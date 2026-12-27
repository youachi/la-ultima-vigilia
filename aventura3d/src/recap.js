// Lo que lee al entrar quien llega a una partida en línea que ya tiene historia: con quién está, qué se ha hecho y qué
// lleva encima. Una frase por momento, de lo último a lo primero.

import { PONIENTE } from './sim/poniente-data.js';
import { ITEMS } from './sim/player.js';
import { actionName } from './pad.js';
import { together } from './chart.js';

const MOMENTS = [
  ['poniente', 'Los dos faros arden. Queda andar la isla hasta el último rincón.'],
  [PONIENTE.ember, 'Arde el primer faro, y el ascua del segundo ya está en vuestras manos.'],
  [PONIENTE.enter, 'Arde el primer faro. La luz del segundo está en el fondo del pozo de Poniente.'],
  ['faro', 'Arde el primer faro. Falta el de Poniente, en la otra costa.'],
  ['luz', 'El Extinto ha caído. Su ascua tiene que volver al faro de la colina.'],
  ['cripta', 'Los faros están apagados. Su luz está abajo, en la Cripta del Vigía.'],
];
const START = 'Los faros están apagados y la niebla cerca la isla.';
const THINGS = { arco: 'el arco', bombas: 'la pólvora' };

// { title, text }, o null si no hay nada que contar
export function recap(s) {
  const late = s.arrival === 'tarde';
  if (!late && (s.arrival !== 'inicio' || !(s.flags.size || s.talked.size))) return null;
  const mates = s.members.filter((m) => m.id !== s.id && !m.away).map((m) => m.name);
  const have = ITEMS.filter((i) => s.flags.has(i)).map((i) => THINGS[i]);
  const text = [MOMENTS.find(([flag]) => s.flags.has(flag))?.[1] ?? START];
  if (late && have.length) {
    text.push(`Llevas ${have.join(' y ')}: se ${have.length > 1 ? 'usan' : 'usa'} con ${actionName('use')}${have.length > 1 ? ` y se eligen con ${actionName('item')}` : ''}.`);
  }
  return { title: late && mates.length ? `Te unes a ${together(mates)}` : 'La partida sigue donde la dejasteis', text: text.join(' ') };
}
