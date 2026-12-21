// Constantes del juego. Cambiar estos números cambia cómo se siente al jugar.

export const SIM_DT = 1 / 60;       // la lógica avanza en pasos fijos de 1/60 s
export const WATER_LEVEL = 0;       // altura del mar y los lagos
export const GRAVITY = 22;          // m/s²
export const STEP_UP = 0.45;        // escalón máximo que se sube andando (m)
export const MAX_SLOPE = 1.25;      // pendiente máxima para subir andando (≈ 51°)
export const SWIM_DEPTH = 1.05;     // al nadar, los pies quedan a esta profundidad
export const WORLD_BOUND = 700;     // radio máximo al que se puede llegar (nadando)
export const MAP_SIZE = 1400;       // lado del cuadrado de terreno que se dibuja (m)

export const PLAYER = {
  radius: 0.35,
  height: 1.8,
  walkSpeed: 4.5,
  runSpeed: 7.5,         // corriendo con Shift (gasta resistencia)
  swimSpeed: 2.6,
  tiredSpeed: 2.2,       // velocidad cuando te quedas sin resistencia
  jumpSpeed: 7,          // salto ≈ 1,1 m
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
  fallDamageSpeed: 17,   // caer más rápido que esto hace daño
};
