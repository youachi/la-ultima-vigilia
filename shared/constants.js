// Valores compartidos por cliente y servidor.
// Como los dos importan este mismo archivo, nunca pueden "desincronizarse".

// --- Red y tiempo ---
export const SIM_DT = 1 / 60;          // duración de un paso de simulación (segundos)
export const SNAPSHOT_RATE = 20;       // fotos del mundo que envía el servidor por segundo
export const INTERP_DELAY_MS = 100;    // pintamos a los demás jugadores 100 ms "en el pasado"
export const MAX_PLAYERS = 8;          // jugadores máximos por sala

// --- Jugador ---
// Para las colisiones el personaje es una caja invisible de 0,7 x 1,8 x 0,7 m (tamaño humano).
// El modelo 3D que ves es solo "decoración" encima de esa caja.
export const PLAYER_RADIUS = 0.35;     // mitad del ancho/fondo
export const PLAYER_HEIGHT = 1.8;      // altura total
export const PLAYER_HALF_HEIGHT = PLAYER_HEIGHT / 2;
export const MOVE_SPEED = 6;           // velocidad máxima corriendo (m/s)
export const GROUND_ACCEL = 12;        // lo rápido que alcanzas esa velocidad en el suelo
export const AIR_ACCEL = 2.5;          // control en el aire (menor)
export const JUMP_SPEED = 7;           // velocidad vertical al saltar (salto ≈ 1,1 m)
export const GRAVITY = 22;             // gravedad (m/s²), algo más fuerte que la real para que sea ágil
export const MAX_FALL_SPEED = 30;      // velocidad máxima de caída
export const FALL_LIMIT = -20;         // si caes por debajo de esta altura, reapareces
