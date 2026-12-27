// El barco que vuelve a Halmar. Dónde está depende solo de la hora y de los faros que ardan, así que no
// hace falta enviarlo por la red ni guardarlo: el servidor y cada navegador lo calculan igual.
//
//   ningún faro    no hay barco
//   el primero     de noche se acerca por poniente, da dos vueltas ante la costa, toca la bocina y se va
//   los dos        cada mañana entra por el Río Arlan y amarra en Lago Hondo hasta la tarde
//
// Amarrado, su patrona está en la pasarela y se puede hablar con ella.

import { DAY_SECONDS } from './config.js';
import { PIER } from './village-data.js';

const HOUR = DAY_SECONDS / 24;  // segundos reales que dura una hora del juego
const SAIL = 5;                 // m/s a los que navega (Maren anda a 4,5)
const BRAKE = 16;               // segundos en los que frena al amarrar y arranca al zarpar
const BEND = 9;                 // metros en los que redondea las esquinas de su ruta
export const SHIP = { name: 'la Buena Hora', long: 7.4, wide: 2.3, deck: 0.22 };
export const BERTH = { x: PIER.x0 - 1.9, z: PIER.z };                     // donde amarra, atravesado al final de la pasarela
export const SKIPPER = { name: 'Runa', x: PIER.x0 + 1.5, y: PIER.top, z: PIER.z - 0.35, facing: -Math.PI / 2, flag: 'barco:hablado', pay: 15 };

const route = (path) => {
  const at = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  return { path, at, length: at.at(-1) };
};
const RIVER = [[-112, -14], [-200, 6], [-330, -8], [-470, 38], [-660, 60], [-1150, 116]]; // del lago al mar abierto
const berth = [BERTH.x, BERTH.z];
const IN = route([...RIVER.toReversed(), [-92, -22], [-76, -36], [-65, -35], [BERTH.x, -27], berth]);
const OUT = route([berth, [BERTH.x, -8.5], [-70, -8], [-84, -13], ...RIVER]);
// Dos vueltas ante la boca del río, sin atreverse a entrar
const LOOP = { x: -740, z: 200, r: 42, sides: 16, turns: 2 };
const DOUBT = route([[-1200, 420],
  ...Array.from({ length: LOOP.sides * LOOP.turns + 1 }, (_, i) => { const a = Math.PI + (i / LOOP.sides) * Math.PI * 2; return [LOOP.x + Math.cos(a) * LOOP.r, LOOP.z - Math.sin(a) * LOOP.r]; }),
  [-1200, 60]]);

const lasts = (r) => r.length / SAIL / HOUR;            // horas que tarda sin parar
const docks = (r) => (r.length / SAIL + BRAKE / 2) / HOUR; // ...y contando con que frena o arranca
const ARRIVES = 12;   // hora a la que está amarrado
const LEAVES = 17;
const COMES = 21.4;   // con un solo faro, a esta hora de la noche asoma

// Los viajes de cada situación. horns: a qué horas toca la bocina
const mouth = IN.at[1]; // la boca del río
const TRIPS = {
  one: { from: COMES, to: COMES + lasts(DOUBT), horns: [1, 1.9].map((n) => COMES + (DOUBT.at[1] + n * 2 * Math.PI * LOOP.r) / SAIL / HOUR) },
  both: { from: ARRIVES - docks(IN), to: LEAVES + docks(OUT), horns: [ARRIVES - docks(IN) + mouth / SAIL / HOUR, LEAVES] },
};
export const tripFor = (has) => (!has('faro') ? null : has('poniente') ? TRIPS.both : TRIPS.one);

// Horas desde que empezó el viaje (los hay que pasan de medianoche)
const since = (trip, hours) => (hours - trip.from + 24) % 24;

// Un punto de la ruta; las esquinas se redondean mirando un poco antes y un poco después
function point(r, s) {
  const q = Math.max(0, Math.min(r.length, s));
  let i = 1;
  while (i < r.at.length - 1 && r.at[i] < q) i++;
  const t = (q - r.at[i - 1]) / (r.at[i] - r.at[i - 1]);
  const [a, b] = [r.path[i - 1], r.path[i]];
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t };
}
function place(r, s, speed) {
  const bend = Math.min(BEND, s, r.length - s); // en las puntas, justo en su sitio
  const [a, o, b] = [point(r, s - bend), point(r, s), point(r, s + bend)];
  const [p, q] = [point(r, Math.max(0, Math.min(r.length - 2, s - bend))), point(r, Math.min(r.length, Math.max(2, s + bend)))];
  return { x: (a.x + o.x * 2 + b.x) / 4, z: (a.z + o.z * 2 + b.z) / 4, turn: Math.atan2(-(q.z - p.z), q.x - p.x), speed, moored: false };
}
// Metros recorridos tras t segundos si arranca desde parado
const start = (t) => (t < BRAKE ? (SAIL * t * t) / (2 * BRAKE) : SAIL * (t - BRAKE / 2));

// Dónde está ahora: { x, z, turn (0 = proa al este), speed, moored } o null si no se le ve
export function shipAt(hours, has) {
  const trip = tripFor(has);
  if (!trip) return null;
  const h = since(trip, hours);
  if (h >= trip.to - trip.from) return null;
  if (trip === TRIPS.one) return place(DOUBT, h * HOUR * SAIL, SAIL);
  const left = (ARRIVES - trip.from - h) * HOUR;  // segundos que faltan para amarrar
  if (left > 0) return place(IN, IN.length - start(left), SAIL * Math.min(1, left / BRAKE));
  const gone = (h - (LEAVES - trip.from)) * HOUR; // segundos desde que zarpó
  if (gone > 0) return place(OUT, start(gone), SAIL * Math.min(1, gone / BRAKE));
  return { x: BERTH.x, z: BERTH.z, turn: -Math.PI / 2, speed: 0, moored: true };
}

export const isMoored = (hours, has) => has('poniente') && hours >= ARRIVES && hours <= LEAVES;

// ¿Ha tocado la bocina entre estas dos horas (seguidas)?
export function hornBetween(before, now, has) {
  const trip = tripFor(has);
  if (!trip) return false;
  const [a, b] = [since(trip, before), since(trip, now)];
  return a <= b && trip.horns.some((h) => h - trip.from > a && h - trip.from <= b);
}

// Con qué se choca mientras está amarrado: el casco y la patrona
const HULL = [
  { kind: 'box', minX: BERTH.x - SHIP.wide * 0.43, maxX: BERTH.x + SHIP.wide * 0.43, minZ: BERTH.z - SHIP.long * 0.43, maxZ: BERTH.z + SHIP.long * 0.43, y0: -0.6, y1: 0.6 },
  { kind: 'cyl', x: SKIPPER.x, z: SKIPPER.z, r: 0.32, y0: PIER.top - 0.3, y1: PIER.top + 1.7 },
];
export function dockShip(phys, hours, has) { phys.docked = isMoored(hours, has) ? HULL : null; }

// ---------------- Hablar con la patrona ----------------

export function shipInteraction(p, s) {
  if (!isMoored(s.hours, (f) => s.flags.has(f)) || Math.hypot(p.pos.x - SKIPPER.x, p.pos.z - SKIPPER.z) > 2.4 || Math.abs(p.pos.y - SKIPPER.y) > 1.5) return null;
  return { kind: 'skipper', label: `Hablar con ${SKIPPER.name}, la patrona` };
}

const FIRST = [
  'Así que las luces son cosa tuya. Te hacía con más años.',
  'Yo estaba ahí fuera cuando solo ardía una. Di dos vueltas delante del río y me volví. Una luz dice que hay tierra. No dice por dónde se entra.',
  'Con dos es otra cosa. Las puse una detrás de la otra, como me enseñaron, y detrás estaba el río.',
  'Traigo harina para todo el invierno, sal, y hierro para el herrero. La harina no se cobra. He pasado muchas noches oyendo mi bocina sin que contestara nadie.',
  `Esto es tuyo: ${SKIPPER.pay} monedas. Es lo que se le paga al práctico que te mete en puerto. Y esta vez, Maren, no iba a bordo.`,
];
const AGAIN = [
  { needs: 'dicho:brisa', line: 'La niña me preguntó si había visto a su padre ahí fuera. Le dije que no. Me dio las gracias y me pidió que le enseñara el nudo de la amarra.' },
  { needs: 'dicho:sira', line: 'La anciana bajó ayer hasta aquí. No quería nada. Estuvo mirando el barco y dijo: «Por aquí se marchaba la gente». Le dije que también se llega.' },
  { line: 'A las cinco suelto amarras y mañana vuelvo. No sabes el gusto que da decirlo así, sin más.' },
];

// Lo hace. Devuelve true si era cosa del barco
export function doShip(sim, p, it) {
  if (it.kind !== 'skipper') return false;
  p.facing = Math.atan2(-(SKIPPER.x - p.pos.x), -(SKIPPER.z - p.pos.z));
  const first = !sim.has(SKIPPER.flag);
  const ready = AGAIN.filter((a) => !a.needs || sim.has(a.needs));
  sim.startTalk(p, 'patrona', null, first ? SKIPPER.flag : null);
  sim.emit({ t: 'skipper', p: p.id, lines: first ? FIRST : [ready[(p.skipperLine = (p.skipperLine ?? -1) + 1) % ready.length].line] });
  return true;
}
// Se ha leído entera por primera vez: paga
export function shipPaid(sim, p) {
  sim.addCoins(SKIPPER.pay);
  sim.emit({ t: 'pilot', p: p.id });
}
