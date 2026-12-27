// La lluvia, sin dibujo. De vez en cuando se cierra el cielo, llueve unos minutos y escampa. Llueve en toda la isla a la vez.
//
//   level   0 = seco, 1 = lloviendo del todo. Sube y baja poco a poco: primero se oscurece el cielo y
//           después caen las gotas, así que se ve venir (src/views/rain-view.js y src/sky.js)
//   wet     ya caen gotas: los vecinos buscan techo (las filas "wet" de npcs-data.js) y hablan de ello
//   hush    lo que queda del alcance con el que los enemigos te notan (1 = todo): con el ruido del agua, la mitad
//
// No se guarda: al cargar una partida, o al descansar en una hoguera, el cielo vuelve a estar seco.

const FIRST = [240, 480];  // segundos hasta el primer chubasco...
const DRY = [540, 900];    // ...y entre uno y otro
const CLEAR = 1.5;         // con los dos faros llueve menos: el descanso dura estas veces más
const LASTS = [170, 250];  // lo que dura cada uno
const TURN = 35;           // lo que tarda en cerrarse el cielo, y en abrirse
export const DROPS = 0.45; // desde este "level" caen gotas
const HUSH = 0.5;          // lloviendo del todo, los enemigos notan a esta parte de la distancia de siempre

// Cuánta agua cae, de 0 a 1
export const pouring = (level) => Math.max(0, (level - DROPS) / (1 - DROPS));

const between = ([a, b]) => a + Math.random() * (b - a);

export class WeatherState {
  constructor() { this.reset(); }

  reset() {
    this.on = false;
    this.level = 0;
    this.t = between(FIRST);
  }

  get wet() { return this.level > DROPS; }
  get hush() { return 1 - (1 - HUSH) * pouring(this.level); }

  // Empieza o termina ahora, sin esperar (lo usan las pruebas)
  turn(on, clear = false) {
    this.on = on;
    this.t = between(on ? LASTS : DRY) * (!on && clear ? CLEAR : 1);
  }

  step(dt, sim) {
    dt *= sim.timeSpeed; // si el día está parado, el tiempo que hace también
    this.t -= dt;
    if (this.t <= 0) this.turn(!this.on, sim.has('poniente'));
    this.level = Math.max(0, Math.min(1, this.level + (this.on ? dt : -dt) / TURN));
  }
}
