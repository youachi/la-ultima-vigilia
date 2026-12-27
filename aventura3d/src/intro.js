// La apertura: tres planos cortos al empezar una partida nueva en solitario. Se salta con cualquier
// tecla. Para cambiarla basta con tocar SHOTS.
//
// Las alturas ("up") se cuentan desde el suelo (o el agua) de ese punto.
//   from, to: por dónde va la cámara      look, lookTo: a dónde mira      hours: hora al empezar y al acabar
//   fog: cuántas veces más espesa es la niebla (si no se pone, la de siempre)

import * as THREE from 'three';
import { terrainHeight } from './sim/terrain.js';
import { WATER_LEVEL } from './sim/config.js';
import { WORLD } from './sim/world-data.js';

const L = WORLD.lighthouse;
const S = WORLD.start;

export const SHOTS = [
  {
    seconds: 5.5, hours: [6.3, 6.6], text: 'Mientras el faro arde, los barcos vuelven a Halmar.',
    from: { x: L.x + 34, z: L.z + 30, up: 5 }, to: { x: L.x + 24, z: L.z + 26, up: 3 },
    look: { x: L.x, z: L.z, up: L.h * 0.55 }, lookTo: { x: L.x, z: L.z, up: L.h * 0.95 },
  },
  {
    seconds: 5.5, hours: [6.9, 7.3], fog: 4, text: 'Hace once noches se apagó. Desde entonces, solo hay niebla.',
    from: { x: 6, z: 552, up: 2 }, to: { x: -4, z: 560, up: 3 }, // la playa del sur, mirando a mar abierto
    look: { x: -70, z: 640, up: 3 }, lookTo: { x: -100, z: 640, up: 7 },
  },
  {
    seconds: 7, hours: [7.6, 9.5], text: 'Aldren ha llamado a Maren, su mejor aprendiz. Que vea lo que hay, y vuelva para contarlo.',
    from: { x: S.x - 26, z: S.z + 38, up: 15 }, to: 'maren',
    look: { x: S.x, z: S.z - 10, up: 2 }, lookTo: 'maren',
  },
];

const ground = (x, z) => Math.max(terrainHeight(x, z), WATER_LEVEL);
const ease = (t) => t * t * (3 - 2 * t);

export class Intro {
  constructor() {
    this.a = new THREE.Vector3();
    this.b = new THREE.Vector3();
    this.at = new THREE.Vector3();   // a dónde mira ahora la cámara
    this.play = new THREE.Vector3(); // dónde quedará la cámara al empezar a jugar
    this.restart();
  }

  restart() { this.t = 0; this.shot = 0; }

  get current() { return SHOTS[this.shot]; }
  get hours() { const [a, b] = this.current.hours; return a + (b - a) * (this.t / this.current.seconds); }

  // Devuelve 'cut' al cambiar de plano y 'end' al terminar
  update(dt) {
    this.t += dt;
    if (this.t < this.current.seconds) return null;
    if (this.shot === SHOTS.length - 1) return 'end';
    this.shot++;
    this.t = 0;
    return 'cut';
  }

  // camera ya está colocada como en el juego: el último plano termina justo ahí
  place(camera, target) {
    const s = this.current;
    const k = ease(Math.min(1, this.t / s.seconds));
    const put = (p, out, own) => (p === 'maren' ? out.copy(own) : out.set(p.x, ground(p.x, p.z) + p.up, p.z));
    this.play.copy(camera.position);
    put(s.look, this.a, target);
    put(s.lookTo, this.b, target);
    this.at.lerpVectors(this.a, this.b, k);
    put(s.from, this.a, this.play);
    put(s.to, this.b, this.play);
    camera.position.lerpVectors(this.a, this.b, k);
    camera.position.y = Math.max(camera.position.y, ground(camera.position.x, camera.position.z) + 0.6);
    camera.lookAt(this.at);
  }
}
