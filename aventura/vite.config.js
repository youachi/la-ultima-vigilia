import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // rutas relativas: el build funciona en cualquier carpeta o hosting estático
  server: { port: 5174, host: true },
});
