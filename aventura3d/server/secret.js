// La clave con la que se firman las partidas de grupo cuando juegas en tu propio ordenador. Se
// inventa la primera vez y se guarda en ".clave-partidas": así las partidas siguen valiendo
// aunque pares el servidor. Ese archivo no se sube a git ni lo sirve la web.

import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('../.clave-partidas', import.meta.url));

export function localSecret(file = FILE) {
  try {
    const saved = readFileSync(file, 'utf8').trim();
    if (saved.length >= 32) return saved;
  } catch { /* todavía no existe */ }
  const secret = randomBytes(32).toString('hex');
  try {
    writeFileSync(file, `${secret}\n`, { mode: 0o600 });
    return secret;
  } catch {
    return ''; // carpeta de solo lectura: startServer inventará una y avisará
  }
}
