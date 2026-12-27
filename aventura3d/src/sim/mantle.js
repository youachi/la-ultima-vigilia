// El manto: la niebla que echan los faros se agarra a lo que guarda los lugares perdidos. Quien lo lleva
// pega más fuerte y no nota las flechas ni los espadazos. Se lo quitan:
//
//   la pólvora               de una vez, y además hiere
//   devolver una esquiva     (el golpe tras una esquiva perfecta) de una vez, y además hiere
//   la onda del Anillo       de una vez, a todos los que alcanza, pero no hiere
//   los espadazos            un jirón cada uno: al tercero se deshace
//
// Al perderlo se quedan aturdidos. Con un faro encendido lo lleva uno por lugar; con los dos, todos. No se
// guarda: sale de las marcas. e.mantle son los jirones que le quedan (0 = sin manto).

export const SHREDS = 3;
export const TORN_STUN = 1.2; // segundos aturdido cuando se lo quitan
const FURY = 1;               // medios corazones de más en cada golpe
const WEARERS = new Set(['crab', 'lobo', 'ahogado']); // los demás ya tienen su propia defensa o pelean de lejos

// ¿A qué puestos de enemigos les toca manto? spawns: los de la simulación, en su orden de siempre
export function wearsMantle(spawns, has) {
  const out = new Set();
  if (!has('faro')) return out;
  const both = has('poniente');
  const places = new Set();
  for (const s of spawns) {
    if (!s.place || !WEARERS.has(s.type) || (!both && places.has(s.place))) continue;
    places.add(s.place);
    out.add(s);
  }
  return out;
}

export function wrapMantle(e) {
  if (!e.mantle) e.damage += FURY;
  e.mantle = SHREDS;
  e.wrapped = true;
}

function tear(e) {
  e.mantle = 0;
  e.damage -= FURY;
  e.setMode('chase');
  e.cooldown = e.wait = TORN_STUN;
  e.stun = TORN_STUN;
}

// Un golpe contra el manto. Devuelve 'nada' (se lo traga), 'cae' (se queda sin él) o 'hiere' (sin él, y el golpe entra)
export function strikeMantle(e, kind, { counter, echo }) {
  if (e.mode === 'wander') e.setMode('chase'); // por lo menos, sabe que hay alguien
  if (kind === 'sword' && !counter) e.mantle = echo ? 0 : e.mantle - 1;
  else if (kind === 'arrow') return 'nada';
  else { tear(e); return 'hiere'; }
  if (e.mantle > 0) return 'nada';
  tear(e);
  return 'cae';
}
