// El polvo, las chispas y el ruido que piden los enemigos al moverse y al caer (EnemyView.fx). Cada uno
// recibe: g (el juego), x, y, z, power (fuerza) y v (cuánto se oye desde donde está el jugador, 0..1).

const few = (g, x, y, z, o) => g.effects.spawn(x, y, z, o);
const ROCK = ['#4c4a44', '#35312f', '#6b665c'];

export const CREATURE_FX = {
  // una pisada de las que retumban
  step(g, x, y, z, power, v) {
    g.effects.dust(x, y, z, Math.round(3 + power * 5));
    g.sfx.stomp(v * power);
    if (v > 0.5) g.jolt(0.2 * power * v, false);
  },
  // un cuerpo que da en el suelo
  fall(g, x, y, z, power, v) {
    g.effects.dust(x, y, z, Math.round(5 + power * 16));
    if (power < 0.8) { g.sfx.thud(v * (0.5 + power)); return; }
    g.sfx.boom(0.55 * v * power);
    g.effects.ring(x, y, z, 3.2 * power, '#cbbfa2', 0.5, 0.35);
    g.jolt(0.5 * v * power);
  },
  land(g, x, y, z, power, v) { CREATURE_FX.fall(g, x, y, z, 1.3, v); },
  // el rugido: aire que empuja y polvo que cae del techo. Al cambiar de fase saltan trozos de coraza
  roar(g, x, y, z, phase, v) {
    g.sfx.roar(Math.max(v, 0.6));
    g.jolt(0.85);
    g.effects.ring(x, y - 1.5, z, 3.6, '#b9ad97', 0.45, 0.14); // pequeño y tenue: que no parezca la onda que hace daño
    few(g, x, y + 3.2, z, { pool: 'smoke', count: 22, colors: ['#8d8372', '#6b6357'], speed: 1, size: 0.09, life: 1.3, gravity: 7, up: 0, spread: 9 });
    if (phase > 1) {
      few(g, x, y, z, { pool: 'smoke', count: 14, colors: ROCK, speed: 6, size: 0.24, life: 0.9, gravity: 15, up: 5, spread: 1 });
      g.effects.sparkle(x, y, z, '#ff9a4a', 26);
    }
  },
  daze(g, x, y, z) { few(g, x, y, z, { count: 6, colors: ['#ffd98a', '#e8b860'], speed: 2.6, size: 0.055, life: 0.9, gravity: -0.5, up: 0.8, drag: 2 }); },
  flash(g, x, y, z, power, v) {
    g.sfx.boom(0.7 * v);
    few(g, x, y, z, { count: 34, colors: ['#fff2c0', '#ffb347', '#ff6a2c'], speed: 8, size: 0.28, life: 0.5, gravity: 3, up: 4, drag: 3 });
    g.effects.ring(x, y - 1.4, z, 6, '#ffd98a', 0.5, 0.7);
    g.jolt(1);
  },
  shard(g, x, y, z, power, v) {
    g.sfx.stomp(v * 0.7);
    few(g, x, y, z, { pool: 'smoke', count: 7, colors: ROCK, speed: 3.5, size: 0.2, life: 0.8, gravity: 14, up: 4 });
    g.effects.sparkle(x, y, z, '#ff9a4a', 10);
    g.jolt(0.25 * v, false);
  },
  ember(g, x, y, z) { few(g, x, y, z, { count: 1, colors: ['#ff9a4a', '#ffe3a0'], speed: 1.6, size: 0.12, life: 0.9, gravity: -2, up: 1.6 }); },
  spark(g, x, y, z) { few(g, x, y, z, { count: 1, colors: ['#ffe3a0', '#ffb347'], speed: 0.7, size: 0.13, life: 0.7, gravity: 0.8, up: 0.3, spread: 0.25 }); },
  ash(g, x, y, z) {
    few(g, x, y, z, { pool: 'smoke', count: 1, colors: ['#3a3733', '#5b5750', '#25221f'], speed: 0.6, size: 0.13, life: 1.1, gravity: -1, up: 0.7, drag: 1.5, spread: 0.3 });
    if (Math.random() < 0.35) few(g, x, y, z, { count: 1, colors: ['#ff7a2c'], speed: 0.5, size: 0.07, life: 0.9, gravity: -1.2, up: 0.9 });
  },
  soul(g, x, y, z) { few(g, x, y, z, { count: 1, colors: ['#7fb5aa', '#a9cfc6'], speed: 0.35, size: 0.055, life: 1.4, gravity: -1.6, up: 0.5, spread: 0.3 }); },
  drops(g, x, y, z, power, v) {
    g.sfx.splash(v * 0.7 * power);
    few(g, x, y, z, { pool: 'smoke', count: Math.round(22 * power), colors: ['#9fd0dc', '#dff4ff', '#6fa3ab'], speed: 4.2 * power, size: 0.12, life: 0.8, gravity: 12, up: 3.2, spread: 0.8 * power });
  },
  mist(g, x, y, z) { g.effects.mist(x, y, z, 7); },
  fluff(g, x, y, z) { few(g, x, y, z, { pool: 'smoke', count: 16, colors: ['#8f8d86', '#c9c6bd'], speed: 1.6, size: 0.07, life: 1.6, gravity: -0.4, up: 0.9, drag: 1.6, spread: 0.7 }); },
  rubble(g, x, y, z) { few(g, x, y, z, { pool: 'smoke', count: 13, colors: ['#8d8a86', '#5f5c60', '#6a6b5c'], speed: 3, size: 0.2, life: 0.8, gravity: 14, up: 3, spread: 0.6 }); },
};
