// Misiones como DATOS. El progreso es de todo el grupo.
//
// Cada condición mira el estado de la partida:
//   { flag }    el grupo tiene esa marca (llaves, objetos, puertas, jefe...)
//   { talked }  ya habéis hablado con ese habitante
//   { item }    alguien ha recogido ese objeto del mapa (item + su número en world-data.js)
//   { visited } habéis pisado esa zona
//   { kills: [tipo, cuántos] }

import { DUNGEON } from './dungeon-data.js';
import { CHALLENGES, chestFlag } from './challenges-data.js';
import { ELITES } from './elites-data.js';

const RUINS = { x: DUNGEON.entrance.x, z: DUNGEON.entrance.z };
const room = (id) => {
  const r = DUNGEON.rooms.find((q) => q.id === id);
  return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
};

// Historia principal: se sigue en orden.
//   text: la pista (qué se busca, sin decir cómo)
//   help: la explicación clara; aparece si pasan unos minutos sin avanzar (ver src/hints.js)
//   at:   por dónde anda (marca del mapa y de la pantalla)      spot: el punto exacto, con la ayuda
export const MAIN_QUEST = {
  id: 'faros',
  name: 'Los faros apagados',
  steps: [
    { text: 'Aldren, el cartógrafo, te espera en la aldea', help: 'Acércate a Aldren y pulsa E para hablar', at: { x: 8, z: 41 }, done: { talked: 'ilen' } },
    { text: 'La cripta duerme bajo las Ruinas del Vigía', help: 'Sigue el camino hacia el norte y baja por la escalera que hay entre los muros', at: RUINS, done: { flag: 'cripta' } },
    { text: 'Algo se mueve al oeste. No ha salido de ahí en mucho tiempo', help: 'Vence a todas las criaturas del Nido, al oeste de los Pilares', at: room('nido'), done: { flag: 'limpio:nido' } },
    { text: 'El Nido guardaba algo', help: 'Abre el cofre que ha aparecido en el Nido', at: room('nido'), spot: DUNGEON.chests[0], done: { flag: 'llave' } },
    { text: 'Una llave de hierro. Alguna cerradura la recuerda', help: 'Abre la puerta cerrada, al este de los Pilares', at: room('pilares'), spot: { x: 2009, z: -20 }, done: { flag: 'abierta:cerradura' } },
    { text: 'La reja pesa. El suelo del almacén también espera un peso', help: 'Empuja los dos bloques hasta las dos placas. La palanca los devuelve a su sitio', at: room('bloques'), done: { flag: 'abierta:bloques' } },
    { text: 'El Vigía no alcanzaba con la espada todo lo que debía tocar', help: 'Abre el cofre de la Cámara del Arco', at: room('arco'), spot: DUNGEON.chests[1], done: { flag: 'arco' } },
    { text: 'Algo te mira desde lo alto', help: 'Dispara una flecha al ojo de cristal, en lo alto de la pared oeste', at: room('arco'), spot: DUNGEON.eye, done: { flag: 'abierta:ojo' } },
    { text: 'Un fuego vivo y cuatro muertos. La madera arde', help: 'Dispara a cada antorcha de modo que la flecha cruce antes las llamas del brasero', at: DUNGEON.brazier, done: { flag: 'abierta:llamas' } },
    { text: 'Joren dejó algo a este lado, para quien viniera a terminarlo', help: 'Abre el cofre de la pólvora, al oeste de las llamas', at: room('grieta'), spot: DUNGEON.chests[2], done: { flag: 'bombas' } },
    { text: 'El muro del oeste se levantó con prisa', help: 'Pon una carga de pólvora junto al muro agrietado y aléjate', at: room('grieta'), spot: DUNGEON.crackedWall, done: { flag: 'rota:grieta' } },
    { text: 'Detrás del muro, alguien guardó una llave hasta el final', help: 'Coge la llave grande del cofre, tras el muro roto', at: room('grieta'), spot: DUNGEON.chests[3], done: { flag: 'llave-grande' } },
    { text: 'Al norte, tras el portón, algo respira', help: 'Abre el portón de la Sala de las Llamas y vence al Extinto: esquiva su golpe, derríbalo con flechas y déjale pólvora en el camino', at: { x: 2000, z: -51 }, done: { flag: 'jefe-vencido' } },
    { text: 'Lo que robó sigue ardiendo', help: 'Recoge el ascua en el centro de la sala', at: room('tragaluz'), done: { flag: 'luz' } },
    { text: 'El ascua sabe de dónde salió', help: 'Lleva el ascua a la Colina del Faro, al este de la aldea, y enciende el faro con E', at: { x: 60, z: 94 }, done: { flag: 'faro' } },
  ],
};

// Encargos opcionales. Al cumplirlos, vuelve a hablar con quien te lo pidió (giver).
export const SIDE_QUESTS = [
  {
    id: 'moneda', name: 'La moneda del farero', giver: 'brisa',
    text: 'Busca la moneda en la columna más baja de las ruinas', at: { x: -13, z: -73.5 },
    done: [{ item: 'item4' }],
    lines: ['Es la suya. Tiene la muesca... Entonces llegó hasta allí.', 'Toma este amuleto. Me lo dio para que me protegiera. Ahora te hace más falta a ti.'],
    reward: 'corazon:brisa', rewardText: 'Tu vida máxima aumenta.',
  },
  {
    id: 'mapa', name: 'La carta incompleta', giver: 'ilen',
    text: 'Explora el Santuario de las Campanas, la Torre de los Caídos, el Círculo de los Juramentos y el Lago de los Ahogados', at: { x: 120, z: 256 },
    done: [{ visited: 'Santuario de las Campanas' }, { visited: 'Torre de los Caídos' }, { visited: 'Círculo de los Juramentos' }, { visited: 'Lago de los Ahogados' }],
    lines: ['El Santuario, la Torre, el Círculo y el Lago. Treinta años llevaba esta carta sin terminar.', 'Ya no tengo nada que enseñarte. Acepta esto: lo llevé conmigo en todos mis viajes.'],
    reward: 'corazon:ilen', rewardText: 'Tu vida máxima aumenta.',
  },
  {
    id: 'pinzas', name: 'Deuda de sangre', giver: 'odon',
    text: 'Derrota a 5 cangrejos acorazados', at: { x: 50, z: 78 },
    done: [{ kills: ['crab', 5] }],
    lines: ['Cinco. Mi hermano puede descansar.', 'Dame la espada... Ya está. Ahora corta como el día en que la forjé.'],
    reward: 'espada-templada', rewardText: 'Espada templada. Tus golpes hacen el doble de daño.',
  },
  {
    id: 'tesoros', name: 'Las reliquias del Vigía', giver: 'mirta',
    text: 'Supera las pruebas del Santuario, la Torre, el Círculo y el Lago, y abre sus cofres', at: { x: 120, z: 256 },
    done: CHALLENGES.map((c) => ({ flag: chestFlag(c) })),
    lines: ['La pluma, el catalejo, el anillo y la escama. Las cuatro. Mi padre las buscó media vida.', 'Esto era suyo. Lo guardaba para quien terminara lo que él empezó.'],
    reward: 'corazon:mirta', rewardText: 'Tu vida máxima aumenta.',
  },
  {
    id: 'cinco', name: 'Cinco nombres', giver: 'nilo',
    text: `Acaba con las cinco criaturas que mandan en la niebla: ${Object.values(ELITES).map((e) => `una en ${e.zone}`).join(', ')}`, at: ELITES.loba,
    done: Object.values(ELITES).map((e) => ({ flag: e.flag })),
    lines: ['Las cinco. Mi abuela las contaba con los dedos para que no saliéramos de noche. Yo se las cuento a los míos.', 'Toma. Es un cabo trenzado con pelo de los que no volvieron. Aquí lo llevamos por suerte. Tú te lo has ganado de otra forma.'],
    reward: 'corazon:nilo', rewardText: 'Tu vida máxima aumenta.',
  },
];

// ¿Se cumple una condición? "s" es la partida: { flags, talked, collected, visited, kills }
export function met(cond, s) {
  if (cond.flag) return s.flags.has(cond.flag);
  if (cond.talked) return s.talked.has(cond.talked);
  if (cond.item) return s.collected.has(cond.item);
  if (cond.visited) return s.flags.has(`visto:${cond.visited}`);
  if (cond.kills) return (s.kills[cond.kills[0]] ?? 0) >= cond.kills[1];
  return false;
}

// Paso actual de la historia: el primero que falta por cumplir (null = terminada)
export function mainStep(s) {
  return MAIN_QUEST.steps.find((step) => !met(step.done, s)) ?? null;
}

// Estado de un encargo: 'oculto' (aún no lo han pedido), 'activo', 'listo' (falta cobrarlo) o 'hecho'
export function sideState(q, s) {
  if (s.flags.has(q.reward)) return 'hecho';
  if (!s.talked.has(q.giver)) return 'oculto';
  return q.done.every((c) => met(c, s)) ? 'listo' : 'activo';
}

export function sideProgress(q, s) {
  const c = q.done[0];
  if (c.kills) return `${Math.min(s.kills[c.kills[0]] ?? 0, c.kills[1])}/${c.kills[1]}`;
  return q.done.length > 1 ? `${q.done.filter((d) => met(d, s)).length}/${q.done.length}` : '';
}

// Qué dice un habitante ahora. Devuelve { lines, quest?, flag? }: el encargo que se cobra y la marca
// que queda al terminar de leer
export function dialogFor(npc, s) {
  const quest = SIDE_QUESTS.find((q) => q.giver === npc.id && sideState(q, s) === 'listo');
  if (quest) return { lines: quest.lines, quest };
  if (!s.talked.has(npc.id)) return { lines: npc.talk };
  const { news } = npc;
  const told = !!news && s.flags.has(news.flag);
  if (news && !told && news.needs.every((f) => s.flags.has(f))) return { lines: news.lines, flag: news.flag };
  if (s.flags.has('faro') && npc.end) return { lines: told ? news.end : npc.end };
  if (s.flags.has('luz') && npc.light) return { lines: npc.light };
  return { lines: told ? news.again : npc.again };
}
