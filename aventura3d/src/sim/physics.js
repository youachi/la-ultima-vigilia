// Física sencilla para personajes: andar por el terreno, no subir laderas demasiado
// empinadas, chocar con árboles/rocas/muros, subirse a cosas bajas, saltar, caer y nadar.
//
// Cada personaje es un "cuerpo": un cilindro vertical con
//   pos {x, y, z} (y = altura de los pies), vy (velocidad vertical), radius, height,
//   onGround, swimming.

import { terrainHeight, slopeAt } from './terrain.js';
import { inDungeon, DUNGEON } from './dungeon-data.js';
import { PIER } from './village-data.js';
import { GRAVITY, STEP_UP, MAX_SLOPE, WATER_LEVEL, SWIM_DEPTH, WORLD_BOUND } from './config.js';

const CELL = 8; // tamaño de las celdas de la cuadrícula de búsqueda (m)

export class Physics {
  // solids: lista de sólidos fijos, u otra Physics de la que aprovechar los suyos (el servidor
  // tiene muchas partidas a la vez y todas comparten la misma isla)
  constructor(solids) {
    this.docked = null; // lo que hay en el embarcadero mientras está el barco (ship.js)
    this.stand = null;  // el candelero de la plaza, si se ha comprado (vigil.js)
    this.dynamic = []; // sólidos que cambian: puertas, bloques... (los apagados llevan on: false)
    if (solids instanceof Physics) {
      this.grid = solids.grid;
      return;
    }
    // Repartimos los sólidos en una cuadrícula: así cada personaje solo mira los cercanos
    this.grid = new Map();
    for (const s of solids) {
      const [x0, x1, z0, z1] = s.kind === 'cyl'
        ? [s.x - s.r, s.x + s.r, s.z - s.r, s.z + s.r]
        : [s.minX, s.maxX, s.minZ, s.maxZ];
      for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
        for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
          const k = `${cx},${cz}`;
          if (!this.grid.has(k)) this.grid.set(k, []);
          this.grid.get(k).push(s);
        }
      }
    }
  }

  nearby(x, z) {
    const out = new Set();
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const s of this.grid.get(`${cx + i},${cz + j}`) ?? []) out.add(s);
      }
    }
    if (inDungeon(x)) {
      for (const s of this.dynamic) if (s.on && Math.abs(s.x - x) < 10 && Math.abs(s.z - z) < 10) out.add(s);
    } else {
      if (this.docked && Math.abs(x - PIER.x0) < 14 && Math.abs(z - PIER.z) < 14) for (const s of this.docked) out.add(s);
      if (this.stand && Math.abs(x) < 20 && Math.abs(z - 30) < 14) for (const s of this.stand) out.add(s);
    }
    return out;
  }

  // Altura a la que aparece alguien en (x, z): encima de lo que haya (en la cripta y dentro de las
  // casas, en el suelo)
  standAt(x, z) {
    if (inDungeon(x)) return this.groundAt(x, z, DUNGEON.floor);
    for (const s of this.nearby(x, z)) if (s.indoor && x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ) return s.y1;
    return this.groundAt(x, z, 1000);
  }

  // ¿Hay algo sólido (o el terreno) en ese punto? Para flechas y proyectiles
  blocked(x, y, z) {
    if (y < terrainHeight(x, z)) return true;
    for (const s of this.nearby(x, z)) {
      if (y < s.y0 || y > s.y1) continue;
      if (s.kind === 'cyl' ? Math.hypot(x - s.x, z - s.z) < s.r : x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ) return true;
    }
    return false;
  }

  // Altura del suelo bajo (x, z) para alguien cuyos pies están a altura y:
  // el terreno, o la parte de arriba de un muro/columna/roca si está por debajo de sus pies
  // (o como mucho un escalón por encima).
  groundAt(x, z, y) {
    let g = terrainHeight(x, z);
    for (const s of this.nearby(x, z)) {
      if (s.y1 > y + STEP_UP || s.y1 <= g) continue;
      const inside = s.kind === 'cyl'
        ? Math.hypot(x - s.x, z - s.z) < s.r
        : x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ;
      if (inside) g = s.y1;
    }
    return g;
  }

  // Distancia desde o en la dirección d (unitaria) hasta el primer sólido, o maxDist si no hay.
  // Los troncos no cuentan: la cámara los ve transparentes (ver vegetation.js).
  raycast(o, d, maxDist, pad = 0.15) {
    let best = maxDist;
    const seen = new Set();
    for (let t = 0; t <= maxDist + CELL; t += CELL) {
      for (const s of this.nearby(o.x + d.x * Math.min(t, maxDist), o.z + d.z * Math.min(t, maxDist))) {
        if (s.tree || seen.has(s)) continue;
        seen.add(s);
        // tramo del rayo [t0, t1] dentro del sólido, primero en altura
        let t0 = 0;
        let t1 = best;
        const clip = (p, v, lo, hi) => {
          if (Math.abs(v) < 1e-9) return p >= lo && p <= hi;
          const a = (lo - p) / v;
          const b = (hi - p) / v;
          t0 = Math.max(t0, Math.min(a, b));
          t1 = Math.min(t1, Math.max(a, b));
          return t0 <= t1;
        };
        if (!clip(o.y, d.y, s.y0 - pad, s.y1 + pad)) continue;
        if (s.kind === 'box') {
          if (!clip(o.x, d.x, s.minX - pad, s.maxX + pad) || !clip(o.z, d.z, s.minZ - pad, s.maxZ + pad)) continue;
        } else {
          const ox = o.x - s.x;
          const oz = o.z - s.z;
          const a = d.x * d.x + d.z * d.z;
          const b = ox * d.x + oz * d.z;
          const c = ox * ox + oz * oz - (s.r + pad) ** 2;
          const disc = b * b - a * c;
          if (a < 1e-9 ? c > 0 : disc < 0) continue;
          if (a >= 1e-9) {
            t0 = Math.max(t0, (-b - Math.sqrt(disc)) / a);
            t1 = Math.min(t1, (-b + Math.sqrt(disc)) / a);
            if (t0 > t1) continue;
          }
        }
        if (t0 < best) best = t0;
      }
    }
    return best;
  }

  // Saca al personaje de dentro de los sólidos que tenga a su altura
  pushOut(pos, radius, height) {
    for (const s of this.nearby(pos.x, pos.z)) {
      // ¿Está a la altura del sólido? (si sus pies están casi arriba, se sube en vez de chocar)
      if (pos.y >= s.y1 - STEP_UP || pos.y + height <= s.y0) continue;
      if (s.kind === 'cyl') {
        let dx = pos.x - s.x;
        let dz = pos.z - s.z;
        const d = Math.hypot(dx, dz);
        const min = radius + s.r;
        if (d >= min) continue;
        if (d < 1e-6) { dx = 1; dz = 0; } else { dx /= d; dz /= d; }
        pos.x = s.x + dx * min;
        pos.z = s.z + dz * min;
      } else {
        const cx = Math.min(Math.max(pos.x, s.minX), s.maxX);
        const cz = Math.min(Math.max(pos.z, s.minZ), s.maxZ);
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= radius * radius) continue;
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2);
          pos.x += (dx / d) * (radius - d);
          pos.z += (dz / d) * (radius - d);
        } else {
          // el centro está dentro de la caja: salir por la cara más cercana
          const exits = [
            [pos.x - s.minX, () => (pos.x = s.minX - radius)],
            [s.maxX - pos.x, () => (pos.x = s.maxX + radius)],
            [pos.z - s.minZ, () => (pos.z = s.minZ - radius)],
            [s.maxZ - pos.z, () => (pos.z = s.maxZ + radius)],
          ];
          exits.sort((a, b) => a[0] - b[0])[0][1]();
        }
      }
    }
  }
}

// Mueve un cuerpo (dx, dz) en horizontal y aplica gravedad, suelo y agua.
// Opciones: canSwim (Maren sí; los enemigos no) y avoidWater (los enemigos no se meten).
// Devuelve la velocidad vertical al aterrizar (negativa) o 0 si no ha aterrizado.
export function moveBody(phys, b, dx, dz, dt, { canSwim = false, avoidWater = false, slides = true } = {}) {
  const p = b.pos;

  // 1) Horizontal, eje por eje, sin subir laderas demasiado empinadas
  for (let axis = 0; axis < 2; axis++) {
    const mx = axis === 0 ? dx : 0;
    const mz = axis === 1 ? dz : 0;
    const dist = Math.abs(mx + mz);
    if (dist < 1e-9) continue;
    const nx = p.x + mx;
    const nz = p.z + mz;
    const hOld = terrainHeight(p.x, p.z);
    const hNew = terrainHeight(nx, nz);
    // demasiado empinado SOLO si de verdad hay que subir (en el aire, por encima, se pasa)
    const tooSteep = (hNew - hOld) / dist > MAX_SLOPE && hNew > p.y + 0.02;
    if (tooSteep) continue;
    if (avoidWater && hNew < WATER_LEVEL + 0.2) continue;
    p.x = nx;
    p.z = nz;
  }
  phys.pushOut(p, b.radius, b.height);

  // Límite del mundo (en mar abierto)
  const d = Math.hypot(p.x, p.z);
  if (d > WORLD_BOUND && !inDungeon(p.x)) {
    p.x *= WORLD_BOUND / d;
    p.z *= WORLD_BOUND / d;
  }

  // 2) Vertical
  const ground = phys.groundAt(p.x, p.z, p.y);
  const swimY = WATER_LEVEL - SWIM_DEPTH;

  // ¿Agua profunda? -> flotar
  if (canSwim && ground < swimY && p.y + b.vy * dt <= swimY + 0.02) {
    p.y = swimY;
    b.vy = 0;
    b.onGround = false;
    b.swimming = true;
    return 0;
  }
  b.swimming = false;

  let landed = 0;
  if (b.onGround && b.vy <= 0 && p.y - ground < 0.7) {
    p.y = ground; // pegado al suelo al bajar cuestas o escalones
    b.vy = 0;
  } else {
    b.vy = Math.max(b.vy - GRAVITY * dt, -45);
    p.y += b.vy * dt;
    if (p.y <= ground) {
      if (!b.onGround) landed = b.vy;
      p.y = ground;
      b.vy = 0;
      b.onGround = true;
    } else {
      b.onGround = false;
    }
  }

  // 3) En una ladera demasiado empinada no te puedes quedar: resbalas hacia abajo (vecinos y animales no se meten en ellas: slides false ahorra mirarlo)
  if (slides && b.onGround && p.y - terrainHeight(p.x, p.z) < 0.05) {
    const s = slopeAt(p.x, p.z);
    if (s.mag > MAX_SLOPE * 1.05) {
      p.x -= (s.dx / s.mag) * 5 * dt;
      p.z -= (s.dz / s.mag) * 5 * dt;
    }
  }
  return landed;
}

// Busca un sitio donde se pueda estar de pie cerca de (x, z): en tierra, sin mucha pendiente y
// sin nada encima. Prueba el propio punto y luego círculos cada vez mayores. Si no hay, null.
export function safeSpot(phys, x, z, maxRadius = 40) {
  for (let r = 0; r <= maxRadius; r += 1.5) {
    const n = r === 0 ? 1 : Math.ceil(r * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      const y = terrainHeight(px, pz);
      if (y < WATER_LEVEL + 0.4 || slopeAt(px, pz).mag > MAX_SLOPE * 0.8) continue;
      const pos = { x: px, y, z: pz };
      phys.pushOut(pos, 0.4, 1.8);
      if (Math.hypot(pos.x - px, pos.z - pz) < 0.01) return { x: px, z: pz };
    }
  }
  return null;
}