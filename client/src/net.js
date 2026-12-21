// Conexión con el servidor (Socket.io).

import { io } from 'socket.io-client';

// En producción definimos VITE_SERVER_URL (p. ej. https://mi-servidor.onrender.com).
// En local usamos el mismo host que la página pero en el puerto 3000.
const SERVER_URL = import.meta.env.VITE_SERVER_URL || `${location.protocol}//${location.hostname}:3000`;

export const socket = io(SERVER_URL, {
  transports: ['websocket'], // directamente WebSocket: menos latencia que "long polling"
});

// Envía un mensaje y espera la respuesta del servidor (con 5 s de margen).
export function request(event, data) {
  return new Promise((resolve) => {
    socket.timeout(5000).emit(event, data, (err, response) => {
      if (err) resolve({ ok: false, error: 'El servidor no responde' });
      else resolve(response);
    });
  });
}

// Mide el ping (tiempo de ida y vuelta) en milisegundos.
export function measurePing() {
  const start = performance.now();
  return new Promise((resolve) => {
    socket.timeout(3000).emit('ping:check', (err) => {
      resolve(err ? null : Math.round(performance.now() - start));
    });
  });
}
