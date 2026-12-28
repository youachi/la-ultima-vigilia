// El día en común de cada caserío: a media mañana alguien se acerca a ver trabajar a otro, por la tarde dos se juntan en el centro
// y, si llueve, esos dos se resguardan juntos. Aquí se añaden esas horas al día de cada vecino; quiénes, dónde y de qué hablan
// está en gossip-hamlets-data.js.

import { HAMLETS } from './hamlets-data.js';
import { HOUSES } from './village-data.js';
import { indoors } from './house-kinds.js';
import { PAIRS } from './gossip-more-data.js';
import { FIRST_PAIRS, FAENA, FAENA_HOURS, SHELTER } from './gossip-hamlets-data.js';

const facing = ([x, z], [tx, tz]) => Math.atan2(x - tx, z - tz); // hacia dónde mira quien está en el primero para ver al segundo
const BED = 19.4; // se recogen con la última luz
const rowAt = (day, hours) => day.findLast((r) => r.from <= hours);
const isIn = (h, [x, z]) => Math.abs(x - h.x) < h.w / 2 && Math.abs(z - h.z) < h.d / 2;

// Cambia lo que hace entre dos horas; después sigue con lo que tocaba
function during(day, [from, to], row) {
  const back = { ...rowAt(day, to), from: to };
  return [...day.filter((r) => r.from < from), { ...row, from }, back, ...day.filter((r) => r.from > to)];
}

export function hamletDays(people) {
  const days = new Map(people.map((n) => [n.id, n.day]));
  for (const { id: town, x, z } of HAMLETS) {
    const pair = PAIRS[town];
    if (FIRST_PAIRS[town]) {
      pair.forEach((id, i) => {
        const day = days.get(id);
        const s = i ? 1 : -1;
        const evening = { from: 17, at: [x + s * 1.1, z + 1.7], via: [[x, z]], face: (s * Math.PI) / 2, meet: town, wet: day.at(-1) };
        days.set(id, [...day.slice(0, -1).filter((r) => r.from < 17), evening, { ...day.at(-1), from: BED }]);
      });
    }

    const [worker, guest, dx, dz] = FAENA[town];
    const work = rowAt(days.get(worker), FAENA_HOURS[0]);
    const beside = [work.at[0] + dx, work.at[1] + dz];
    const meet = `${town}-faena`;
    const { wet } = rowAt(days.get(guest), FAENA_HOURS[0]);
    days.set(worker, during(days.get(worker), FAENA_HOURS, { ...work, wander: 0, face: facing(work.at, beside), meet }));
    days.set(guest, during(days.get(guest), FAENA_HOURS, { at: beside, via: work.via, face: facing(beside, work.at), meet, wet }));

    const [houseId, ...own] = SHELTER[town];
    const house = HOUSES.find((h) => h.id === houseId);
    const spots = own.length ? own : house.spots;
    pair.forEach((id, i) => {
      const inside = indoors({ ...house, spots }, i);
      const shelter = { ...inside, via: [[x, z], ...inside.via], face: facing(spots[i], spots[1 - i]), meet: town };
      days.set(id, days.get(id).map((r, k, day) => (k < day.length - 1 && (r.wet || isIn(house, r.at)) ? { ...r, wet: shelter } : r)));
    });
  }
  return people.map((n) => ({ ...n, day: days.get(n.id) }));
}
