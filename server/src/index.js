// Punto de entrada del servidor: crea el servidor HTTP + Socket.io, gestiona salas
// y ejecuta el bucle de juego autoritativo.

import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { SIM_DT, SNAPSHOT_RATE } from '../../shared/constants.js';
import { Room } from './Room.js';

const PORT = Number(process.env.PORT) || 3000;
// En producción pon aquí la URL de tu cliente (p. ej. https://mijuego.netlify.app) para que
// solo tu web pueda conectarse. En local aceptamos cualquier origen.
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';

// Respuesta simple en "/" para comprobar que el servidor está vivo (útil en Render/Railway).
const httpServer = createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(`Servidor del juego funcionando. Salas activas: ${rooms.size}`);
});

const io = new Server(httpServer, { cors: { origin: CLIENT_ORIGIN } });

/** @type {Map<string, Room>} código -> sala */
const rooms = new Map();

// Códigos de 4 caracteres sin letras confusas (sin I, O, 0, 1).
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateCode() {
  let code;
  do {
    code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function cleanName(name) {
  const n = typeof name === 'string' ? name.trim().slice(0, 16) : '';
  return n || 'Jugador';
}

io.on('connection', (socket) => {
  let room = null; // sala en la que está este socket

  // Crear partida
  socket.on('room:create', (data, ack) => {
    if (typeof ack !== 'function') return;
    if (room) return ack({ ok: false, error: 'Ya estás en una sala' });
    room = new Room(generateCode(), io);
    rooms.set(room.code, room);
    room.addPlayer(socket, cleanName(data?.name));
    console.log(`[sala ${room.code}] creada por ${socket.id}`);
    ack({ ok: true, code: room.code, id: socket.id });
  });

  // Unirse con un código
  socket.on('room:join', (data, ack) => {
    if (typeof ack !== 'function') return;
    if (room) return ack({ ok: false, error: 'Ya estás en una sala' });
    const code = typeof data?.code === 'string' ? data.code.trim().toUpperCase() : '';
    const target = rooms.get(code);
    if (!target) return ack({ ok: false, error: 'No existe ninguna sala con ese código' });
    if (target.isFull) return ack({ ok: false, error: 'La sala está llena' });
    room = target;
    room.addPlayer(socket, cleanName(data?.name));
    console.log(`[sala ${room.code}] entra ${socket.id} (${room.players.size} jugadores)`);
    ack({ ok: true, code: room.code, id: socket.id });
  });

  // Entradas del jugador (teclas + dirección de cámara)
  socket.on('inputs', (inputs) => {
    room?.queueInputs(socket.id, inputs);
  });

  // Para medir el ping: el cliente envía y nosotros respondemos al momento
  socket.on('ping:check', (ack) => {
    if (typeof ack === 'function') ack();
  });

  socket.on('disconnect', () => {
    if (!room) return;
    room.removePlayer(socket.id);
    console.log(`[sala ${room.code}] sale ${socket.id} (${room.players.size} jugadores)`);
    if (room.isEmpty) {
      rooms.delete(room.code);
      console.log(`[sala ${room.code}] cerrada`);
    }
    room = null;
  });
});

// --- Bucle de juego ---
// Usamos un "acumulador": medimos el tiempo real transcurrido y damos tantos pasos fijos de
// SIM_DT como quepan. Así la simulación va a 60 pasos/s aunque setInterval no sea exacto.
let last = performance.now();
let accumulator = 0;
let snapshotAccumulator = 0;
const SNAPSHOT_DT = 1 / SNAPSHOT_RATE;

setInterval(() => {
  const now = performance.now();
  accumulator = Math.min(accumulator + (now - last) / 1000, 0.25); // evita "espirales" si el PC se atasca
  last = now;

  while (accumulator >= SIM_DT) {
    for (const r of rooms.values()) r.update();
    accumulator -= SIM_DT;
    snapshotAccumulator += SIM_DT;
  }

  if (snapshotAccumulator >= SNAPSHOT_DT) {
    snapshotAccumulator %= SNAPSHOT_DT;
    for (const r of rooms.values()) r.broadcastSnapshot();
  }
}, 5);

httpServer.listen(PORT, () => {
  console.log(`Servidor escuchando en http://localhost:${PORT}`);
});
