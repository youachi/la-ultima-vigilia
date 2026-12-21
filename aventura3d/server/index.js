// Arranca el servidor: npm start
import './env.js'; // lo primero: lee el archivo .env, si lo hay
import { config } from './config.js';
import { localSecret } from './secret.js';
import { startServer } from './server.js';

const WHY = {
  EADDRINUSE: `El puerto ${config.port} ya está ocupado. ¿Hay otro servidor del juego abierto? Ciérralo o usa otro puerto (variable PORT).`,
  EACCES: `No hay permiso para usar el puerto ${config.port}. Prueba con uno mayor de 1024 (variable PORT).`,
  ERR_SOCKET_BAD_PORT: `PORT=${config.port} no vale: tiene que ser un número entre 0 y 65535.`,
};
// En un hosting la clave se pone como variable de entorno; en tu ordenador se guarda en un archivo
const saveSecret = config.saveSecret || (process.env.NODE_ENV === 'production' ? '' : localSecret());
const server = await startServer({ saveSecret }).catch((e) => {
  console.error(WHY[e.code] ?? e);
  process.exit(1);
});
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    if (stopping) return;
    stopping = true;
    console.log('Apagando...');
    setTimeout(() => process.exit(0), 3000).unref();
    await server.close();
    process.exit(0);
  });
}
