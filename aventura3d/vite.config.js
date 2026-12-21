import { defineConfig } from 'vite';

// Mientras desarrollas ("npm run dev"), arranca también el servidor de las partidas en línea en
// el puerto 3001; Vite le pasa las conexiones. Si cambias algo de server/ o src/sim/, reinicia.
const ONLINE_PORT = 3001;
const onlineServer = {
  name: 'servidor-en-linea',
  apply: 'serve',
  async configureServer(vite) {
    const { startServer } = await import('./server/server.js');
    const { localSecret } = await import('./server/secret.js');
    try {
      const server = await startServer({ port: ONLINE_PORT, host: '127.0.0.1', log() {}, saveSecret: localSecret() });
      vite.httpServer?.on('close', () => server.close());
    } catch (e) {
      vite.config.logger.warn(`Sin partidas en línea: ${e.message}`);
    }
  },
};

export default defineConfig({
  base: './', // rutas relativas: el build funciona en cualquier hosting estático
  plugins: [onlineServer],
  server: { port: 5175, proxy: { '/ws': { target: `ws://127.0.0.1:${ONLINE_PORT}`, ws: true } } },
  build: {
    chunkSizeWarningLimit: 1000, // Three.js ocupa ~600 kB, es normal
    target: 'es2022',            // permite "await" fuera de funciones (carga de recursos en main.js)
  },
});
