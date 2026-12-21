// Lee los ajustes del archivo ".env", si existe (ver .env.example). Lo que ya venga puesto como
// variable de entorno tiene preferencia. Va en su propio archivo porque tiene que ejecutarse
// antes que config.js.

import { fileURLToPath } from 'node:url';

try {
  process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
} catch (e) {
  if (e.code !== 'ENOENT') console.warn(`No se ha podido leer .env: ${e.message}`);
}
