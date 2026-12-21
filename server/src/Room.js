// Una sala = una partida. Guarda sus jugadores, aplica sus entradas y genera las "fotos" (snapshots).

import { MAX_PLAYERS, SIM_DT } from '../../shared/constants.js';
import { SPAWN_POINTS } from '../../shared/map.js';
import { createPlayerState, stepPlayer } from '../../shared/simulation.js';

const COLORS = ['#ff595e', '#ffca3a', '#1982c4', '#8ac926', '#6a4c93', '#ff924c', '#00c2d1', '#f15bb5'];

const MAX_QUEUE = 60;   // entradas pendientes máximas por jugador (1 s); el resto se descarta
const MAX_CREDIT = 15;  // pasos "ahorrados" máximos (0,25 s) para absorber tirones de la red

// Nunca nos fiamos del cliente: comprobamos que la entrada tiene la forma esperada.
function sanitizeInput(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const seq = raw.seq;
  const yaw = raw.yaw;
  if (!Number.isInteger(seq) || seq < 0) return null;
  if (typeof yaw !== 'number' || !Number.isFinite(yaw)) return null;
  return { seq, yaw, f: !!raw.f, b: !!raw.b, l: !!raw.l, r: !!raw.r, jump: !!raw.jump };
}

export class Room {
  constructor(code, io) {
    this.code = code;
    this.io = io;
    this.players = new Map(); // id -> jugador
  }

  get isFull() { return this.players.size >= MAX_PLAYERS; }
  get isEmpty() { return this.players.size === 0; }

  addPlayer(socket, name) {
    const usedColors = new Set([...this.players.values()].map((p) => p.color));
    const color = COLORS.find((c) => !usedColors.has(c)) ?? COLORS[0];
    const spawn = SPAWN_POINTS[this.players.size % SPAWN_POINTS.length];

    const player = {
      id: socket.id,
      name,
      color,
      state: createPlayerState(spawn), // posición/velocidad OFICIAL
      yaw: 0,
      queue: [],          // entradas recibidas aún sin procesar
      lastQueuedSeq: -1,  // número de la última entrada aceptada
      lastProcessedSeq: 0,// número de la última entrada ya simulada (se envía al cliente)
      credit: 0,          // cuántos pasos puede simular (anti "speed hack")
    };
    this.players.set(socket.id, player);
    socket.join(this.code);
    this.broadcastPlayerList();
    return player;
  }

  removePlayer(id) {
    if (!this.players.delete(id)) return;
    this.broadcastPlayerList();
  }

  // El cliente envía sus entradas en lotes; las validamos y las ponemos en cola.
  queueInputs(id, inputs) {
    const p = this.players.get(id);
    if (!p || !Array.isArray(inputs)) return;
    for (const raw of inputs.slice(0, MAX_QUEUE)) {
      const input = sanitizeInput(raw);
      if (!input || input.seq <= p.lastQueuedSeq) continue; // repetida o antigua
      if (p.queue.length >= MAX_QUEUE) break;
      p.lastQueuedSeq = input.seq;
      p.queue.push(input);
    }
  }

  // Se llama 60 veces por segundo.
  // Cada entrada del cliente equivale a UN paso de simulación. Para que nadie pueda moverse más
  // rápido enviando más entradas, cada jugador gana 1 "crédito" por tick y gastar una entrada cuesta 1.
  update() {
    for (const p of this.players.values()) {
      p.credit = Math.min(p.credit + 1, MAX_CREDIT);
      while (p.credit >= 1 && p.queue.length > 0) {
        const input = p.queue.shift();
        stepPlayer(p.state, input, SIM_DT);
        p.yaw = input.yaw;
        p.lastProcessedSeq = input.seq;
        p.credit -= 1;
      }
    }
  }

  // Foto del mundo que se envía a todos los jugadores de la sala.
  broadcastSnapshot() {
    const players = [];
    for (const p of this.players.values()) {
      const s = p.state;
      players.push({
        id: p.id,
        x: s.x, y: s.y, z: s.z,
        vx: s.vx, vy: s.vy, vz: s.vz,
        g: s.onGround,
        yaw: p.yaw,
        seq: p.lastProcessedSeq, // "he procesado tus entradas hasta esta"
      });
    }
    this.io.to(this.code).emit('snapshot', { t: performance.now(), players });
  }

  // Lista de quién está en la sala (nombre y color). Se envía solo cuando cambia.
  broadcastPlayerList() {
    const list = [...this.players.values()].map((p) => ({ id: p.id, name: p.name, color: p.color }));
    this.io.to(this.code).emit('room:players', list);
  }
}
