// Constantes del juego. Cambiar estos números cambia cómo se siente al jugar.

export const SIM_DT = 1 / 60;       // la lógica avanza en pasos fijos de 1/60 s
export const DAY_SECONDS = 24 * 60; // duración de un día completo (24 minutos reales)
export const WATER_LEVEL = 0;       // altura del mar y los lagos
export const GRAVITY = 22;          // m/s²
export const STEP_UP = 0.45;        // escalón máximo que se sube andando (m)
export const MAX_SLOPE = 1.25;      // pendiente máxima para subir andando (≈ 51°)
export const SWIM_DEPTH = 1.05;     // al nadar, los pies quedan a esta profundidad
export const WORLD_BOUND = 700;     // radio máximo al que se puede llegar (nadando)
export const MAP_SIZE = 1400;       // lado del cuadrado de terreno que se dibuja (m)

export const MAX_NAMES = 12;        // firmas que caben en la carta (chart.js)

export const PLAYER = {
  radius: 0.35,
  height: 1.8,
  walkSpeed: 4.5,
  runSpeed: 7.5,         // corriendo con Shift (gasta resistencia)
  swimSpeed: 2.6,
  fastSwimSpeed: 4.6,    // con la Escama de carpa (y cansa la mitad)
  tiredSpeed: 2.2,       // velocidad cuando te quedas sin resistencia
  jumpSpeed: 7,          // salto ≈ 1,1 m
  airJumpSpeed: 7,       // segundo salto, con la Pluma del viento
  waterJumpCost: 12,     // resistencia que gasta saltar fuera del agua
  maxHp: 6,              // en medios corazones (6 = 3 corazones)
  staminaMax: 100,
  sprintCost: 24,        // resistencia por segundo corriendo
  swimCost: 9,           // resistencia por segundo nadando
  staminaRegen: 40,      // recuperación por segundo en tierra
  regenDelay: 0.7,       // espera antes de empezar a recuperar
  invulnTime: 1.2,       // segundos invulnerable tras un golpe
  attackTime: 0.55,      // duración del espadazo
  attackRange: 2.3,      // alcance de la espada (m)
  attackArc: 1.35,       // medio ángulo del arco que golpea (rad ≈ 77°)
  comboWindow: 0.15,     // margen para encadenar otro espadazo al terminar el anterior
  fallDamageSpeed: 17,   // caer más rápido que esto hace daño
  rollTime: 0.5,         // duración de la voltereta
  rollSafe: 0.36,        // parte de la voltereta en la que no te pueden golpear
  perfectTime: 0.24,     // si el golpe llega en este principio de la voltereta, es una esquiva perfecta
  counterTime: 2,        // segundos para devolverlo: el siguiente espadazo pega el doble
  rollSpeed: 10.5,       // velocidad al empezar la voltereta (m/s)
  rollCost: 18,          // resistencia que gasta
  useTime: 0.45,         // pausa entre flechas o bombas
  maxArrows: 15,
  arrowRegen: 1.6,       // segundos para recuperar una flecha
  maxBombs: 4,
  bombRegen: 4,
};

export const ARROW = { speed: 34, gravity: 7, damage: 2, life: 2.5 };
export const ECHO = { radius: 4.5, height: 2.2, damage: 1 }; // onda del Anillo del eco (daño: veces la espada)
export const BOMB = { fuse: 1.8, radius: 3.4, damage: 4 };
