// Las hogueras en los menús: la lista para viajar que hay junto al mapa y la pantalla de descanso.

import { CAMPFIRES, REST_TIMES, campfire, isLit, firesLit, travelBlock } from './sim/campfires.js';

const $ = (id) => document.getElementById(id);
const button = (label, fn, cls = '') => {
  const b = document.createElement('button');
  b.textContent = label;
  b.className = cls;
  b.addEventListener('click', fn);
  return b;
};

// Lista de hogueras encendidas. Se rehace solo si algo ha cambiado: si no, se perdería el botón elegido
let drawn = '';
export function drawFires(game, onPoint) {
  const { session, player } = game;
  const block = travelBlock(player, session);
  const lit = CAMPFIRES.filter((f) => isLit(f, session.flags));
  const key = JSON.stringify([block, lit.map((f) => f.id)]);
  if (key === drawn) return;
  drawn = key;
  $('fires-count').textContent = `${firesLit(session)} de ${CAMPFIRES.length}`;
  $('fires-note').textContent = block ?? (lit.length > 1 ? 'Elige a cuál ir, aquí o en el mapa.' : 'Enciende la hoguera de un campamento para poder viajar a ella.');
  $('fires-note').classList.toggle('error', !!block);
  $('fires-list').replaceChildren(...lit.map((f) => {
    const b = button(f.name, () => game.journey(f.id));
    b.disabled = !!block;
    for (const e of ['focus', 'mouseenter']) b.addEventListener(e, () => onPoint(f.id));
    for (const e of ['blur', 'mouseleave']) b.addEventListener(e, () => onPoint(null));
    return b;
  }));
}
export const forgetFires = () => { drawn = ''; };

// Descansar: hasta cuándo
export function drawRest(game) {
  const { session } = game;
  $('rest-place').textContent = `Hoguera: ${campfire(game.restAt).name}`;
  $('rest-note').textContent = session.online && session.players.size > 1
    ? 'Recuperas la vida, las flechas y las bombas. El tiempo solo pasa si estáis todos junto al fuego.'
    : 'Recuperas la vida, las flechas y las bombas. Si caes, volverás aquí.';
  $('rest-list').replaceChildren(
    button('Descansar un momento', () => game.rest(null)),
    ...REST_TIMES.map((r) => button(r.name, () => game.rest(r.id))),
  );
}
