// Partes móviles de la cripta que afectan al movimiento: puertas, muro agrietado y bloques.
// Lo usan igual el servidor y el navegador: si ambos tienen las mismas marcas y los mismos
// bloques, ambos chocan con lo mismo.

import { DUNGEON as D, dungeonWalls } from './dungeon-data.js';
import { NOTES } from './notes-data.js';
import { MEMORIES } from './memory.js';
import { TideState, ponienteSolids } from './poniente.js';

const F = D.floor;

// Sólidos que nunca cambian: muros y columnas
export function dungeonSolids() {
  const box = (b) => ({
    kind: 'box', minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2,
    y0: F + b.y, y1: F + b.y + b.h,
  });
  const cyl = (x, z, r, h) => ({ kind: 'cyl', x, z, r, y0: F, y1: F + h });
  return [
    ...dungeonWalls().map(box),
    ...D.pillars.map((p) => cyl(p.x, p.z, p.r, p.h)),
    cyl(D.brazier.x, D.brazier.z, 0.7, 1.1),
    ...D.torches.map((t) => cyl(t.x, t.z, 0.35, 1.5)),
    ...NOTES.filter((n) => !n.wall).map((n) => cyl(n.x, n.z, 0.3, 0.9)), // el atril de cada nota
    ...Object.values(MEMORIES).map((m) => cyl(m.x, m.z, 0.25, 1)), // el pie de cada vela
    ...ponienteSolids(),
  ];
}

export class DungeonState {
  constructor(phys) {
    this.doors = D.doors.filter((d) => d.flag).map((d) => {
      const [w, dd] = d.dir === 'ns' ? [D.doorWidth, 0.6] : [0.6, D.doorWidth];
      return this.solid({ x: d.x, z: d.z, w, d: dd, h: D.doorHeight, flag: d.flag, def: d });
    });
    this.wall = this.solid({ ...D.crackedWall, def: D.crackedWall });
    this.blocks = D.blocks.map((b, i) => ({ i, x: b.x, z: b.z, tx: b.x, tz: b.z, solid: this.solid({ x: b.x, z: b.z, w: D.blockSize, d: D.blockSize, h: 1.7 }) }));
    this.chests = D.chests.map((c) => this.solid({ x: c.x, z: c.z, w: 0.95, d: 0.95, h: 0.8, def: c }));
    this.lit = D.torches.map(() => false);
    this.tide = new TideState(); // válvulas, espejos y lente del pozo de Poniente
    phys.dynamic.push(...this.doors, this.wall, ...this.blocks.map((b) => b.solid), ...this.chests);
  }

  solid({ x, z, w, d, h, flag = null, def = null }) {
    return {
      kind: 'box', x, z, minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, y0: F, y1: F + h, w, d, flag, def, on: true,
    };
  }

  // Abre lo que ya esté abierto según las marcas del grupo
  apply(flags) {
    this.tide.apply(flags);
    for (const d of this.doors) d.on = !flags.has(d.flag);
    this.wall.on = !flags.has(this.wall.flag);
    for (const c of this.chests) c.on = !c.def.need || flags.has(c.def.need);
    if (flags.has(D.torchesFlag)) this.lit.fill(true);
  }

  moveBlock(b, x, z) {
    b.x = x;
    b.z = z;
    const s = b.solid;
    const h = D.blockSize / 2;
    Object.assign(s, { x, z, minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h });
  }

  resetBlocks() {
    this.blocks.forEach((b, i) => {
      b.tx = D.blocks[i].x;
      b.tz = D.blocks[i].z;
      this.moveBlock(b, b.tx, b.tz);
    });
  }

  platePressed(plate) {
    return this.blocks.some((b) => Math.hypot(b.x - plate.x, b.z - plate.z) < 0.3);
  }
}
