// El Fogón, el volcán de la Cordillera Blanca: su forma, su sendero y su lava. Se ve desde la aldea,
// con el cráter abierto hacia ella: de noche se le nota el resplandor.
//
// terrain.js lo pone encima del relieve; lo que se ve (lava, humo, brasas) está en views/volcano-view.js.

export const VOLCANO = {
  name: 'El Fogón',
  x: 71, z: -409,
  rim: 32, top: 206,          // radio y altura del borde del cráter
  breach: 140,                // altura del borde por donde está roto
  floor: 136, floorR: 19,     // suelo del cráter
  lava: 135.2, lavaR: 13,     // altura y radio del lago de lava
  hurts: 2,                   // lo que quita tocarla
  whole: 46, edge: 96,        // hasta "whole" metros manda su forma; hasta "edge" se funde con la cordillera
  // Sendero desde el pie hasta dentro del cráter: puntos [x, z, altura]
  trail: [[92, -258, 24], [96, -290, 45], [72, -314, 66], [98, -338, 78], [62, -355, 108], [85, -366, 126], [71, -379, 136], [71, -394, 136]],
  trailHalf: 3.2, trailBank: 9, landing: 2.5, // medio ancho, talud y rellano llano en cada curva
};

const V = VOLCANO;
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const BOX = { x0: V.x - V.edge, x1: V.x + V.edge, z0: V.z - V.edge, z1: -248 };

export const craterDistance = (x, z) => Math.hypot(x - V.x, z - V.z);
export const inLava = (p) => craterDistance(p.x, p.z) < V.lavaR && p.y < V.lava + 0.15 && p.y > V.lava - 4;

// Distancia al sendero y altura que le toca ahí. En las curvas se mezclan los tramos: sin escalones
export function trailAt(x, z) {
  let d = Infinity;
  let sum = 0;
  let all = 0;
  for (let i = 1; i < V.trail.length; i++) {
    const [ax, az, ay] = V.trail[i - 1];
    const [bx, bz, by] = V.trail[i];
    const long = Math.hypot(bx - ax, bz - az);
    const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long ** 2));
    const up = Math.min(1, Math.max(0, (t * long - V.landing) / (long - 2 * V.landing)));
    const q = Math.hypot(x - lerp(ax, bx, t), z - lerp(az, bz, t));
    const weight = 1 / (q ** 3 + 12);
    sum += lerp(ay, by, up) * weight;
    all += weight;
    d = Math.min(d, q);
  }
  return { d, y: sum / all };
}

// Altura del suelo contando con el volcán. h: la que tendría sin él
export function volcanoHeight(x, z, h) {
  if (x < BOX.x0 || x > BOX.x1 || z < BOX.z0 || z > BOX.z1) return h;
  const d = craterDistance(x, z);
  if (d < V.edge) {
    const a = Math.atan2(z - V.z, x - V.x);
    const rim = V.rim * (1 + 0.06 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7));
    // roto por el lado de la aldea (+z): por ahí se entra, y por ahí se le ve arder por dentro
    const away = Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2)));
    const closed = smoothstep(0.3, 1, away);
    const top = lerp(V.breach, V.top + 6 * Math.sin(a * 2 + 0.5) + 4 * Math.sin(a * 5 + 2), closed);
    let y;
    if (d > rim) {
      const s = Math.max(0, d - rim - 5); // el borde tiene 5 m de ancho
      y = top - lerp(1.08, 2.1, closed) * s + 0.008 * closed * s * s + Math.sin(a * 17 + Math.sin(d * 0.13)) * Math.min(1.8, s * 0.12); // barrancos
    } else {
      y = V.floor + (top - V.floor) * Math.max(0, (d - V.floorR) / (rim - V.floorR)) ** 1.25;
      y -= 1.8 * (1 - smoothstep(V.lavaR - 2.5, V.lavaR + 2.5, d)); // el hueco del lago
    }
    h = lerp(h, y, 1 - smoothstep(V.whole, V.edge, d));
  }
  const path = trailAt(x, z);
  if (path.d < V.trailHalf + V.trailBank && d > V.lavaR + 2.5) h = lerp(h, path.y, 1 - smoothstep(V.trailHalf, V.trailHalf + V.trailBank, path.d));
  return h;
}
