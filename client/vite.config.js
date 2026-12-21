import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    host: true, // permite abrir el juego desde otro dispositivo de tu red local
    fs: {
      // El cliente importa archivos de ../shared (fuera de la carpeta client); esto lo permite.
      allow: ['..'],
    },
  },
  build: {
    chunkSizeWarningLimit: 1000, // Three.js ocupa ~600 kB; es normal, no hace falta avisar
  },
});
