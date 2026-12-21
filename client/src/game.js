// El corazón del cliente. Tres técnicas de red:
//
// 1) PREDICCIÓN: al pulsar una tecla movemos nuestro personaje al instante con la misma
//    simulación que el servidor, sin esperar su respuesta. Guardamos cada entrada en "pending".
//
// 2) RECONCILIACIÓN: cuando llega una foto del servidor, cogemos nuestra posición oficial,
//    tiramos las entradas que el servidor ya ha procesado y re-simulamos las que faltan.
//    Si todo fue bien el resultado es idéntico; si no (p. ej. el servidor nos corrigió),
//    lo corregimos suavemente.
//
// 3) INTERPOLACIÓN: a los demás jugadores los pintamos un poco "en el pasado" (100 ms),
//    deslizándolos entre dos fotos del servidor. Así se mueven suaves aunque las fotos
//    solo lleguen 20 veces por segundo.

import * as THREE from 'three';
import { SIM_DT, INTERP_DELAY_MS, PLAYER_HALF_HEIGHT } from '../../shared/constants.js';
import { stepPlayer } from '../../shared/simulation.js';
import { Input } from './input.js';
import { CameraRig } from './camera.js';
import { createPlayerMesh, disposePlayerMesh } from './players.js';

const MAX_PENDING = 300; // 5 s de entradas sin confirmar como máximo

export class Game {
  constructor({ socket, myId, view }) {
    this.socket = socket;
    this.myId = myId;
    this.view = view;
    this.input = new Input(view.renderer.domElement);
    this.cameraRig = new CameraRig(view.camera, view.cameraColliders);

    // --- Nuestro jugador (predicho) ---
    this.me = null;           // estado actual {x,y,z,vx,vy,vz,onGround}; null hasta la 1ª foto
    this.prevPos = null;      // posición del paso anterior (para suavizar entre pasos)
    this.pending = [];        // entradas enviadas que el servidor aún no ha confirmado
    this.outbox = [];         // entradas por enviar en este fotograma
    this.seq = 0;             // número de la última entrada creada
    this.accumulator = 0;     // tiempo acumulado aún sin simular
    this.correction = new THREE.Vector3(); // desajuste visual que vamos "borrando" poco a poco

    // --- Todos los jugadores (incluido yo): id -> { character, buffer de fotos } ---
    this.entities = new Map();
    this.serverTimeOffset = null; // diferencia entre el reloj del servidor y el nuestro

    this.lastFrame = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  getEntity(id) {
    let e = this.entities.get(id);
    if (!e) {
      e = { character: null, buffer: [] };
      this.entities.set(id, e);
    }
    return e;
  }

  // Lista de jugadores de la sala: creamos/borramos sus personajes.
  setPlayers(list) {
    const ids = new Set(list.map((p) => p.id));
    for (const p of list) {
      const e = this.getEntity(p.id);
      if (!e.character) {
        e.character = createPlayerMesh(p.id, p.color, p.name);
        e.character.root.visible = false; // hasta que sepamos su posición
        this.view.scene.add(e.character.root);
      }
    }
    for (const [id, e] of this.entities) {
      if (!ids.has(id)) {
        if (e.character) disposePlayerMesh(e.character);
        this.entities.delete(id);
      }
    }
  }

  // Llega una foto del mundo desde el servidor.
  onSnapshot(snap) {
    // Estimamos la diferencia de relojes (suavizada para no dar saltos por el "jitter" de la red)
    const offset = snap.t - performance.now();
    this.serverTimeOffset = this.serverTimeOffset === null
      ? offset
      : this.serverTimeOffset + (offset - this.serverTimeOffset) * 0.05;

    for (const ps of snap.players) {
      if (ps.id === this.myId) {
        this.reconcile(ps);
      } else {
        const e = this.getEntity(ps.id);
        e.buffer.push({ t: snap.t, x: ps.x, y: ps.y, z: ps.z, vx: ps.vx, vy: ps.vy, vz: ps.vz, g: ps.g });
        if (e.buffer.length > 40) e.buffer.shift();
      }
    }
  }

  reconcile(ps) {
    const before = this.me ? { x: this.me.x, y: this.me.y, z: this.me.z } : null;

    // 1) Partimos del estado OFICIAL del servidor
    this.me = { x: ps.x, y: ps.y, z: ps.z, vx: ps.vx, vy: ps.vy, vz: ps.vz, onGround: ps.g };
    // 2) Olvidamos las entradas que el servidor ya ha aplicado
    this.pending = this.pending.filter((input) => input.seq > ps.seq);
    // 3) Re-aplicamos las que aún no ha visto
    for (const input of this.pending) stepPlayer(this.me, input, SIM_DT);

    if (!before) {
      this.prevPos = { x: this.me.x, y: this.me.y, z: this.me.z };
      return;
    }

    // 4) Si la posición cambió, no saltamos de golpe: guardamos la diferencia como
    //    "corrección visual" y la vamos reduciendo en cada fotograma.
    const dx = this.me.x - before.x;
    const dy = this.me.y - before.y;
    const dz = this.me.z - before.z;
    this.prevPos.x += dx; this.prevPos.y += dy; this.prevPos.z += dz;
    this.correction.x -= dx; this.correction.y -= dy; this.correction.z -= dz;
    if (this.correction.lengthSq() > 4 * 4) this.correction.set(0, 0, 0); // teletransporte: sin suavizar
  }

  loop(now) {
    requestAnimationFrame(this.loop);
    const dt = Math.min((now - this.lastFrame) / 1000, 0.25);
    this.lastFrame = now;
    this.input.update(dt);

    if (this.me) {
      // Pasos fijos de simulación (60/s), independientes de los FPS de la pantalla
      this.accumulator += dt;
      while (this.accumulator >= SIM_DT) {
        this.accumulator -= SIM_DT;
        const input = { seq: ++this.seq, ...this.input.sample() };
        this.prevPos = { x: this.me.x, y: this.me.y, z: this.me.z };
        stepPlayer(this.me, input, SIM_DT); // predicción
        this.pending.push(input);
        this.outbox.push(input);
      }
      if (this.pending.length > MAX_PENDING) this.pending.splice(0, this.pending.length - MAX_PENDING);
      if (this.outbox.length > 0) {
        this.socket.emit('inputs', this.outbox); // enviamos las entradas en un solo mensaje
        this.outbox = [];
      }
    }

    this.correction.multiplyScalar(Math.exp(-dt * 12)); // la corrección se desvanece en ~0,2 s
    this.updateMe(dt);
    this.updateOthers(now, dt);
    this.view.render(now / 1000);
  }

  updateMe(dt) {
    const e = this.entities.get(this.myId);
    if (!e?.character || !this.me) return;
    const root = e.character.root;
    // Mezclamos el paso anterior y el actual según cuánto tiempo queda en el acumulador:
    // así el movimiento es suave aunque la pantalla vaya a 144 Hz y la simulación a 60.
    const a = this.accumulator / SIM_DT;
    root.position.set(
      lerp(this.prevPos.x, this.me.x, a) + this.correction.x,
      lerp(this.prevPos.y, this.me.y, a) + this.correction.y - PLAYER_HALF_HEIGHT, // el modelo empieza en los pies
      lerp(this.prevPos.z, this.me.z, a) + this.correction.z,
    );
    e.character.animate(dt, this.me.vx, this.me.vz, this.me.onGround, this.me.vy);

    const { yaw, pitch, zoom } = this.input;
    const camDistance = this.cameraRig.update(dt, root.position, yaw, pitch, zoom);
    root.visible = camDistance > 0.8; // si la cámara se mete en la cabeza, ocultamos el cuerpo
  }

  updateOthers(now, dt) {
    if (this.serverTimeOffset === null) return;
    const renderTime = now + this.serverTimeOffset - INTERP_DELAY_MS;

    for (const [id, e] of this.entities) {
      if (id === this.myId || !e.character || e.buffer.length === 0) continue;
      const buf = e.buffer;
      // Quitamos fotos viejas, pero dejamos una anterior a renderTime para interpolar desde ella
      while (buf.length >= 2 && buf[1].t <= renderTime) buf.shift();

      const a = buf[0];
      const b = buf[1];
      let s = a;
      if (b && renderTime >= a.t) {
        const k = (renderTime - a.t) / (b.t - a.t);
        s = {
          x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k),
          vx: lerp(a.vx, b.vx, k), vy: lerp(a.vy, b.vy, k), vz: lerp(a.vz, b.vz, k),
          g: k < 0.5 ? a.g : b.g,
        };
      }
      const root = e.character.root;
      root.position.set(s.x, s.y - PLAYER_HALF_HEIGHT, s.z);
      e.character.animate(dt, s.vx, s.vz, s.g, s.vy);
      root.visible = true;
    }
  }
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}
