// Trabajador en segundo plano (Web Worker): calcula qué zonas del terreno quedan a la sombra
// de las montañas para la posición actual del sol, sin congelar el juego mientras tanto.
// También calcula una vez la "oclusión ambiental" del relieve: los valles y hondonadas
// reciben menos luz del cielo que las cimas.
//
// Mensajes:
//   { type: 'init', heights, res, world }  -> guarda el mapa de alturas y calcula la oclusión
//   { type: 'sun', dir: [x, y, z], id }    -> responde { id, data } con sombra (R) y oclusión (G)

let H = null;
let RES = 0;
let CELL = 1;
let ao = null;

function h(x, y) {
  const ix = x < 0 ? 0 : x >= RES ? RES - 1 : x | 0;
  const iy = y < 0 ? 0 : y >= RES ? RES - 1 : y | 0;
  return H[iy * RES + ix];
}

// altura con interpolación bilineal (rayos más suaves)
function hb(x, y) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

function computeAO() {
  ao = new Uint8Array(RES * RES);
  const dirs = 8;
  for (let y = 0; y < RES; y++) {
    for (let x = 0; x < RES; x++) {
      const h0 = h(x, y);
      let occ = 0;
      for (let k = 0; k < dirs; k++) {
        const a = (k / dirs) * Math.PI * 2;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        let maxSlope = 0;
        for (let s = 1; s <= 16; s++) {
          const dist = s * 1.5;
          const slope = (h(x + dx * dist, y + dy * dist) - h0) / (dist * CELL);
          if (slope > maxSlope) maxSlope = slope;
        }
        occ += maxSlope / Math.sqrt(1 + maxSlope * maxSlope); // seno del ángulo del horizonte
      }
      ao[y * RES + x] = Math.max(0, 1 - (occ / dirs) * 1.1) * 255;
    }
  }
}

function computeShadow(dir) {
  const out = new Uint8Array(RES * RES * 4);
  const horiz = Math.hypot(dir[0], dir[2]);
  const rise = dir[1] / Math.max(horiz, 1e-4);         // cuánto sube el rayo por metro horizontal
  const sx = dir[0] / Math.max(horiz, 1e-4);
  const sy = dir[2] / Math.max(horiz, 1e-4);
  const maxSteps = Math.min(220, Math.ceil(500 / CELL));
  for (let y = 0; y < RES; y++) {
    for (let x = 0; x < RES; x++) {
      const h0 = h(x, y) + 0.6;
      let light = 1;
      if (dir[1] <= 0.01) light = 0;
      else {
        for (let s = 1; s <= maxSteps; s++) {
          const t = s * CELL;                          // metros recorridos
          const rayH = h0 + t * rise;
          if (rayH > 260) break;                       // ya por encima de todo
          const th = hb(x + sx * s, y + sy * s);
          // penumbra suave: cuanto más cerca pasa el rayo de la ladera, más oscuro
          const k = (rayH - th) / (t * 0.06 + 0.5);
          if (k < light) light = k;
          if (light <= 0) { light = 0; break; }
        }
      }
      const i = (y * RES + x) * 4;
      out[i] = Math.max(0, Math.min(1, light)) * 255;
      out[i + 1] = ao[y * RES + x];
      out[i + 3] = 255;
    }
  }
  return out;
}

self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'init') {
    H = m.heights;
    RES = m.res;
    CELL = m.world / m.res;
    computeAO();
  } else if (m.type === 'sun') {
    const data = computeShadow(m.dir);
    self.postMessage({ id: m.id, data }, [data.buffer]);
  }
};
