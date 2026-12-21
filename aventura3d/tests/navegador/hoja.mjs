// Junta varias capturas de tests/salida en una sola hoja para compararlas de un vistazo.
//   node tests/navegador/hoja.mjs salida.jpg columnas a.jpg b.jpg c.jpg ...
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { OUT } from './comun.mjs';

const [out, cols, ...files] = process.argv.slice(2);
const n = Number(cols);
const W = Math.floor(1920 / n);
const H = Math.floor((W * 9) / 16);
const tiles = await Promise.all(files.map(async (f, i) => ({
  input: await sharp(readFileSync(path.join(OUT, f))).resize(W, H, { fit: 'cover' }).toBuffer(),
  left: (i % n) * W, top: Math.floor(i / n) * H,
})));
const sheet = await sharp({ create: { width: W * n, height: H * Math.ceil(files.length / n), channels: 3, background: '#000' } })
  .composite(tiles).jpeg({ quality: 86 }).toBuffer();
writeFileSync(path.join(OUT, out), sheet);
process.exit(0);
