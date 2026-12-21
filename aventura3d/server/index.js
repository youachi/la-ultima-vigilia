// Arranca el servidor: npm start
import { startServer } from './server.js';

const server = await startServer();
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
