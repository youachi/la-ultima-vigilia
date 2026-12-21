import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // rutas relativas: el build funciona en cualquier hosting estático
  server: { port: 5175, host: true },
  build: {
    chunkSizeWarningLimit: 1000, // Three.js ocupa ~600 kB, es normal
    target: 'es2022',            // permite "await" fuera de funciones (carga de recursos en main.js)
  },
});
