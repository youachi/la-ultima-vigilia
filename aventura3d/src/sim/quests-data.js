// Misiones como DATOS. El progreso es de todo el grupo.
//
// Cada condición mira el estado de la partida:
//   { flag }    el grupo tiene esa marca (llaves, objetos, puertas, jefe...)
//   { talked }  ya habéis hablado con ese habitante
//   { item }    alguien ha recogido ese objeto del mapa (item + su número en world-data.js)
//   { visited } habéis pisado esa zona
//   { kills: [tipo, cuántos] }
//   { petted }  habéis acariciado a tantas especies distintas (wildlife-data.js)
//   { rain }    está lloviendo (weather.js)

import { DUNGEON } from './dungeon-data.js';
import { CHALLENGES, chestFlag } from './challenges-data.js';
import { ELITES } from './elites-data.js';
import { PLACES, placeFlag } from './places-data.js';
import { WORLD } from './world-data.js';
import { pettedKinds } from './wildlife-data.js';
import { PONIENTE } from './poniente-data.js';

const RUINS = { x: DUNGEON.entrance.x, z: DUNGEON.entrance.z };
const room = (id) => {
  const r = DUNGEON.rooms.find((q) => q.id === id);
  return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
};

// Historia principal: se sigue en orden.
//   text: la pista (qué se busca, sin decir cómo)
//   help: la explicación clara; aparece si pasan unos minutos sin avanzar (ver src/hints.js)
//   npc:  si hay que hablar con alguien, quién (la marca lo sigue, porque cambia de sitio según la hora)
//   at:   por dónde anda (marca del mapa y de la pantalla)      spot: el punto exacto, con la ayuda
export const MAIN_QUEST = {
  id: 'faros',
  name: 'Los faros apagados',
  steps: [
    { text: 'Aldren, el cartógrafo, te espera en la aldea', help: 'Acércate a Aldren y pulsa {interact} para hablar', at: { x: 8, z: 41 }, npc: 'ilen', done: { talked: 'ilen' } },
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
    { text: 'El ascua sabe de dónde salió', help: 'Lleva el ascua a la Colina del Faro, al este de la aldea, y enciende el faro con {interact}', at: { x: 60, z: 94 }, done: { flag: 'faro' } },
    // Segunda parte: el faro de Poniente
    { text: 'Un faro solo no basta. Edda sabe por qué', help: 'Vuelve a la aldea y habla con Edda, junto a su casa', at: { x: -7.5, z: 21 }, npc: 'mirta', done: { flag: 'dicho:poniente' } },
    { text: 'En la costa de poniente hay una torre que nadie nombra', help: 'Sigue el camino del Círculo de los Juramentos hacia el oeste, hasta el mar', at: WORLD.lighthouse2, done: { flag: 'visto:Faro de Poniente' } },
    { text: 'La luz de Poniente está debajo de su torre', help: 'Baja por el pozo que hay junto al faro', at: PONIENTE.entrance, done: { flag: PONIENTE.enter } },
    { text: 'Cuatro válvulas, y un orden que Sira dejó escrito', help: 'Lee la nota del Pie del Pozo. Cierra las válvulas según las olas que llevan grabadas: cuatro, tres, dos y una', at: room('mareas'), done: { flag: PONIENTE.valvesFlag } },
    { text: 'Al bajar el agua se ha abierto la cisterna. No estaba vacía', help: 'Vence a todas las criaturas de la Cisterna, al oeste. A los ahogados hay que rematarlos en el suelo', at: room('cisterna'), done: { flag: 'limpio:cisterna' } },
    { text: 'Los ahogados velaban algo', help: 'Abre el cofre de la Cisterna', at: room('cisterna'), spot: PONIENTE.chests[0], done: { flag: 'llave-pozo' } },
    { text: 'Una llave verde de sal, y una puerta al otro lado', help: 'Abre la puerta del este de la Sala de las Mareas', at: room('mareas'), spot: { x: 2009, z: 138 }, done: { flag: 'abierta:galeria' } },
    { text: 'La luz quiere llegar al cristal. Los espejos miran a otra parte', help: 'Gira los espejos con {interact}. Pon el primero de canto para que la luz pase de largo, y llévala dando la vuelta a la sala hasta el cristal', at: room('galeria'), done: { flag: PONIENTE.mirrorsFlag } },
    { text: 'La reja del norte está abierta. Abajo, alguien sigue de guardia', help: 'Golpea la lente del centro cuando la Celadora esté justo al otro lado. Con la luz encima se la puede herir', at: { x: 2000, z: 127 }, done: { flag: 'jefa-vencida' } },
    { text: 'Sira ha abierto las manos', help: 'Recoge el ascua en el centro de la cámara', at: PONIENTE.boss, done: { flag: PONIENTE.ember } },
    { text: 'Dos fuegos, uno en cada orilla', help: 'Sal del pozo y enciende el faro de Poniente con {interact}', at: WORLD.lighthouse2, done: { flag: 'poniente' } },
  ],
};

// Encargos opcionales. Al cumplirlos, vuelve a hablar con quien te lo pidió (giver).
// at: adónde lleva la marca al señalarlo en el mapa. Si hay varias cosas que hacer, la marca va a cada una (sideSpots).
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

// Encargos de los que llegaron después (neighbors-data.js). Son como los demás, pero no cuentan entre lo que queda por hacer
// para terminar la carta: quien ya la tenía terminada, la sigue teniendo
export const EXTRA_QUESTS = [
  {
    id: 'jabalies', name: 'Los que levantan los huertos', giver: 'rufina',
    text: 'Caza 3 jabalíes. Rondan al oeste de Tala Honda', at: { x: -240, z: 122 },
    done: [{ kills: ['jabali', 3] }],
    lines: ['Tres. Elías dormirá mejor, y las coles también.', 'Es un colgante de colmillo. Lo llevaba mi madre cuando salía sola. Sales sola, así que es para ti.'],
    reward: 'corazon:rufina', rewardText: 'Tu vida máxima aumenta.',
  },
  {
    id: 'cuaderno', name: 'El cuaderno de Nerea', giver: 'nerea',
    text: 'Acaricia a 6 animales distintos. Los del monte solo se acercan a quien se queda quieta', at: { x: 11.5, z: 200 },
    done: [{ petted: 6 }],
    lines: ['Seis. Dime cómo era cada uno, despacio, que lo apunto.', 'Mi abuela dice que quien se gana a un animal aguanta más de pie. No sé si es verdad. Pruébalo tú.'],
    reward: 'corazon:nerea', rewardText: 'Tu vida máxima aumenta.',
  },
];
export const ALL_QUESTS = [...SIDE_QUESTS, ...EXTRA_QUESTS];

// ¿Se cumple una condición? "s" es la partida: { flags, talked, collected, visited, kills }
export function met(cond, s) {
  if (cond.flag) return s.flags.has(cond.flag);
  if (cond.talked) return s.talked.has(cond.talked);
  if (cond.item) return s.collected.has(cond.item);
  if (cond.visited) return s.flags.has(`visto:${cond.visited}`);
  if (cond.petted) return pettedKinds(s.flags) >= cond.petted;
  if (cond.rain) return !!s.weather?.wet;
  if (cond.kills) return (s.kills[cond.kills[0]] ?? 0) >= cond.kills[1];
  return false;
}

// Paso actual de la historia: el primero que falta por cumplir (null = terminada)
export function mainStep(s) {
  return MAIN_QUEST.steps.find((step) => !met(step.done, s)) ?? null;
}

// Lo último: cuando ya no queda nada por hacer, terminar la carta con Aldren. null = aún no toca, o ya está
export const CHART = 'carta-completa';
const LAST_STEP = { text: 'Aldren querrá ver hasta dónde has llegado', at: MAIN_QUEST.steps[0].at, npc: 'ilen', done: { flag: CHART } };
export function lastStep(s) {
  return s.flags.has(CHART) || !allDone(s) ? null : LAST_STEP;
}
export const allDone = (s) => !mainStep(s) && !leftToDo(s);

// Estado de un encargo: 'oculto' (aún no lo han pedido), 'activo', 'listo' (falta cobrarlo) o 'hecho'
export function sideState(q, s) {
  if (s.flags.has(q.reward)) return 'hecho';
  if (!s.talked.has(q.giver)) return 'oculto';
  return q.done.every((c) => met(c, s)) ? 'listo' : 'activo';
}

export function sideProgress(q, s) {
  const c = q.done[0];
  if (c.kills) return `${Math.min(s.kills[c.kills[0]] ?? 0, c.kills[1])}/${c.kills[1]}`;
  if (c.petted) return `${Math.min(pettedKinds(s.flags), c.petted)}/${c.petted}`;
  return q.done.length > 1 ? `${q.done.filter((d) => met(d, s)).length}/${q.done.length}` : '';
}

// Adónde hay que ir para un encargo: los sitios de lo que falta ({ x, z }) o quien lo pidió, si ya está ({ npc })
export function sideSpots(q, s) {
  if (sideState(q, s) === 'listo') return [{ npc: q.giver }];
  return q.done.filter((c) => !met(c, s)).map((c) => {
    const at = c.visited ? WORLD.regions.find((r) => r.name === c.visited)
      : CHALLENGES.find((r) => chestFlag(r) === c.flag)?.area ?? Object.values(ELITES).find((e) => e.flag === c.flag) ?? q.at;
    return { x: at.x, z: at.z };
  });
}

// Lo que queda por hacer en la isla cuando la historia ha terminado ('' = nada)
export function leftToDo(s) {
  const parts = [
    [SIDE_QUESTS.filter((q) => sideState(q, s) !== 'hecho').length, 'encargo', 'encargos'],
    [CHALLENGES.filter((c) => !s.flags.has(chestFlag(c))).length, 'prueba', 'pruebas'],
    [Object.values(ELITES).filter((e) => !s.flags.has(e.flag)).length, 'criatura', 'criaturas'],
    [PLACES.filter((p) => !s.flags.has(placeFlag(p))).length, 'lugar', 'lugares'],
  ].filter(([n]) => n > 0).map(([n, one, many]) => `${n}\u00a0${n === 1 ? one : many}` /* sin partir el número de su palabra */);
  if (!parts.length) return '';
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}` : parts[0];
}

// Qué dice un habitante ahora. Devuelve { lines, quest?, flag?, usual? }: el encargo que se cobra, la marca
// que queda al terminar de leer y si es lo de siempre (entonces, al volver a hablarle, pasa a lo de diario: usualTalk)
export function dialogFor(npc, s) {
  const quest = ALL_QUESTS.find((q) => q.giver === npc.id && sideState(q, s) === 'listo');
  if (quest) return { lines: quest.lines, quest };
  if (!s.talked.has(npc.id)) return { lines: npc.talk };
  // noticias: la primera que toque y no se haya contado
  const list = [].concat(npc.news ?? []);
  const fresh = list.find((n) => !s.flags.has(n.flag) && n.needs.every((f) => s.flags.has(f)) && (!n.allDone || allDone(s)));
  if (fresh) return { lines: fresh.lines, flag: fresh.flag };
  if (s.raid?.on) return { lines: npc.scared };
  // lo que dice según cómo va la historia; si ya sabe alguna noticia, con las palabras de la última
  const say = (moment) => list.filter((n) => s.flags.has(n.flag) && n[moment]).at(-1)?.[moment] ?? npc[moment];
  if (s.flags.has('poniente') && npc.end) return { lines: say('end'), usual: true };
  if (s.flags.has('faro')) return { lines: say('half') ?? say('end'), usual: true };
  if (s.flags.has('luz') && npc.light) return { lines: npc.light };
  return { lines: say('again'), usual: true };
}

// Lo de siempre la primera vez y, si se le sigue hablando, algo de diario. Con la historia a medias lo de siempre es una
// indicación, así que vuelve cada dos veces; terminada, no vuelve hasta dar la vuelta a todo. "seen" es lo que ese jugador le
// ha oído: { main, n, rainy }; si cambia lo de siempre, se empieza de nuevo por ahí. Si llueve, lo comenta una vez
export function usualTalk(npc, lines, s, seen) {
  const known = seen?.main === lines[0];
  const wet = !!s.weather?.wet;
  if (known && wet && npc.rainy && !seen.rainy) return { lines: [npc.rainy], seen: { ...seen, rainy: true } };
  const n = known ? seen.n + 1 : 0;
  const daily = (npc.daily ?? []).filter((d) => (d.needs ?? []).every((c) => met(c, s)) && !(d.not ?? []).some((c) => met(c, s))).map((d) => [d.text]);
  const all = mainStep(s) ? daily.flatMap((d) => [lines, d]) : [lines, ...daily];
  return { lines: all.length ? all[n % all.length] : lines, seen: { main: lines[0], n, ...(wet && known && seen.rainy && { rainy: true }) } };
}
