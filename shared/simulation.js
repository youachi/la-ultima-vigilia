// Simulación del movimiento de un jugador.
//
// Esta es la pieza CLAVE del multijugador: el servidor y el cliente ejecutan EXACTAMENTE
// esta misma función con las mismas entradas. Así:
//  - el servidor calcula la posición "oficial" (no se puede hacer trampa enviando posiciones)
//  - el cliente puede PREDECIR su movimiento sin esperar al servidor, y el resultado coincide.
//
// Usamos colisiones caja-contra-caja (AABB) hechas a mano en lugar de un motor de física:
// para un personaje son más predecibles y deterministas, que es justo lo que pide la predicción.

import {
  PLAYER_RADIUS, PLAYER_HALF_HEIGHT, MOVE_SPEED, GROUND_ACCEL, AIR_ACCEL, JUMP_SPEED,
  GRAVITY, MAX_FALL_SPEED, FALL_LIMIT,
} from './constants.js';
import { COLLIDERS } from './map.js';

const R = PLAYER_RADIUS;       // medio ancho (ejes X y Z)
const H = PLAYER_HALF_HEIGHT;  // media altura (eje Y)
const EPS = 1e-6; // margen para que "tocar" una pared no cuente como "estar dentro"

// Pre-calculamos los bordes (mínimo y máximo en cada eje) de cada caja sólida del mapa
// (muros, cajas, edificios y troncos de árbol).
const SOLIDS = COLLIDERS.map((b) => ({
  minX: b.x - b.w / 2, maxX: b.x + b.w / 2,
  minY: b.y - b.h / 2, maxY: b.y + b.h / 2,
  minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2,
}));

// Estado de un jugador: posición (centro de su caja), velocidad y si pisa algo.
export function createPlayerState(spawn) {
  return { x: spawn.x, y: H, z: spawn.z, vx: 0, vy: 0, vz: 0, onGround: true };
}

// ¿La caja del jugador se solapa con la caja b?
function overlaps(s, b) {
  return (
    s.x + R - b.minX > EPS && b.maxX - (s.x - R) > EPS &&
    s.y + H - b.minY > EPS && b.maxY - (s.y - H) > EPS &&
    s.z + R - b.minZ > EPS && b.maxZ - (s.z - R) > EPS
  );
}

// Mueve al jugador en UN eje y, si choca, lo saca de la caja por el lado por el que entró.
// Mover los ejes por separado es el truco clásico para poder "deslizar" por las paredes.
function moveAxis(s, axis, delta) {
  if (delta === 0) return;
  s[axis] += delta;
  for (const b of SOLIDS) {
    if (!overlaps(s, b)) continue;
    if (axis === 'x') {
      s.x = delta > 0 ? b.minX - R : b.maxX + R;
      s.vx = 0;
    } else if (axis === 'z') {
      s.z = delta > 0 ? b.minZ - R : b.maxZ + R;
      s.vz = 0;
    } else {
      if (delta < 0) {
        s.y = b.maxY + H; // aterrizamos encima de la caja
        s.onGround = true;
      } else {
        s.y = b.minY - H; // nos damos con la cabeza
      }
      s.vy = 0;
    }
  }
}

// Avanza la simulación un paso de duración dt aplicando una entrada (input).
// input = { f, b, l, r, jump: booleanos ; yaw: ángulo horizontal de la cámara en radianes }
export function stepPlayer(s, input, dt) {
  // 1) Dirección deseada según las teclas, relativa hacia donde mira la cámara
  let ix = (input.r ? 1 : 0) - (input.l ? 1 : 0); // derecha/izquierda
  let iz = (input.f ? 1 : 0) - (input.b ? 1 : 0); // adelante/atrás
  let wishX = 0;
  let wishZ = 0;
  if (ix !== 0 || iz !== 0) {
    const len = Math.hypot(ix, iz); // normalizamos para no ir más rápido en diagonal
    ix /= len;
    iz /= len;
    const sin = Math.sin(input.yaw);
    const cos = Math.cos(input.yaw);
    // "adelante" = (-sin, -cos) y "derecha" = (cos, -sin), igual que la cámara de Three.js
    wishX = iz * -sin + ix * cos;
    wishZ = iz * -cos + ix * -sin;
  }

  // 2) Aceleramos suavemente hacia la velocidad deseada (menos control en el aire)
  const accel = s.onGround ? GROUND_ACCEL : AIR_ACCEL;
  const k = Math.min(1, accel * dt);
  s.vx += (wishX * MOVE_SPEED - s.vx) * k;
  s.vz += (wishZ * MOVE_SPEED - s.vz) * k;

  // 3) Salto y gravedad
  if (input.jump && s.onGround) s.vy = JUMP_SPEED;
  s.vy = Math.max(s.vy - GRAVITY * dt, -MAX_FALL_SPEED);

  // 4) Movimiento con colisiones, eje por eje
  s.onGround = false;
  moveAxis(s, 'x', s.vx * dt);
  moveAxis(s, 'z', s.vz * dt);
  moveAxis(s, 'y', s.vy * dt);

  // 5) Red de seguridad: si algo sale mal y caes del mapa, vuelves al centro
  if (s.y < FALL_LIMIT) {
    s.x = 0; s.y = 5; s.z = 10;
    s.vx = 0; s.vy = 0; s.vz = 0;
  }
}
