// Personaje humano hecho con formas básicas (cápsulas, esferas y cajas) y animado por código.
//
// Está montado como un "esqueleto" de grupos anidados: cada articulación (cadera, rodilla,
// hombro, codo) es un THREE.Group. Al girar un grupo se mueve todo lo que cuelga de él, igual
// que al doblar la rodilla se mueve el pie. Las animaciones solo giran esas articulaciones.
//
// Mide 1,8 m, con el origen en los pies, y mira hacia -Z (el "adelante" de Three.js).

import * as THREE from 'three';
import { MOVE_SPEED } from '../../shared/constants.js';

const SKIN_TONES = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
const HAIR_COLORS = ['#2c1b10', '#4a2f1b', '#7a4b26', '#1a1a1a', '#b5894f'];
const PANTS_COLORS = ['#2f3e5c', '#3b3b3b', '#4b5a3a', '#5a4632'];

// Elige variaciones "aleatorias" pero siempre iguales para el mismo id de jugador
function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

const mat = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });

function part(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function joint(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function createPlayerMesh(id, shirtColor, name) {
  const h = hashString(id);
  const skin = mat(SKIN_TONES[h % SKIN_TONES.length], 0.7);
  // ">>>" (y no ">>") para que el número nunca salga negativo
  const hair = mat(HAIR_COLORS[(h >>> 3) % HAIR_COLORS.length], 0.9);
  const pants = mat(PANTS_COLORS[(h >>> 6) % PANTS_COLORS.length], 0.9);
  const shirt = mat(shirtColor, 0.85);
  const shoes = mat('#2b2420', 0.6);
  const dark = mat('#1b1b1b', 0.4);

  const root = new THREE.Group(); // en los pies; lo movemos y giramos entero
  const body = joint(root, 0, 0.95, 0); // caderas (a 0,95 m del suelo)

  // --- Tronco ---
  const spine = joint(body, 0, 0, 0);
  body.add(part(new THREE.CapsuleGeometry(0.16, 0.12, 4, 12), pants, 0, 0.02, 0)); // pelvis
  const torso = part(new THREE.CapsuleGeometry(0.18, 0.3, 4, 14), shirt, 0, 0.32, 0);
  torso.scale.set(1.15, 1, 0.72);
  spine.add(torso);
  spine.add(part(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), skin, 0, 0.6, 0)); // cuello

  // --- Cabeza ---
  const head = joint(spine, 0, 0.73, 0);
  const skull = part(new THREE.SphereGeometry(0.115, 20, 16), skin);
  skull.scale.set(0.92, 1.08, 1);
  head.add(skull);
  // pelo: media esfera algo más grande, un poco hacia atrás
  const hairMesh = part(new THREE.SphereGeometry(0.122, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.02, 0.012);
  hairMesh.scale.set(0.95, 1.08, 1.03);
  head.add(hairMesh);
  for (const x of [-0.04, 0.04]) head.add(part(new THREE.SphereGeometry(0.014, 8, 6), dark, x, 0.015, -0.105)); // ojos
  head.add(part(new THREE.BoxGeometry(0.025, 0.04, 0.03), skin, 0, -0.015, -0.115)); // nariz
  for (const x of [-0.105, 0.105]) head.add(part(new THREE.SphereGeometry(0.022, 8, 6), skin, x, 0, 0)); // orejas

  // --- Brazos (hombro -> codo -> mano) ---
  const makeArm = (side) => {
    const shoulder = joint(spine, side * 0.24, 0.5, 0);
    shoulder.add(part(new THREE.CapsuleGeometry(0.055, 0.2, 4, 8), shirt, 0, -0.13, 0));
    const elbow = joint(shoulder, 0, -0.28, 0);
    elbow.add(part(new THREE.CapsuleGeometry(0.045, 0.2, 4, 8), skin, 0, -0.12, 0));
    elbow.add(part(new THREE.SphereGeometry(0.05, 10, 8), skin, 0, -0.27, 0));
    return { shoulder, elbow };
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // --- Piernas (cadera -> rodilla -> pie) ---
  const makeLeg = (side) => {
    const hip = joint(body, side * 0.09, -0.02, 0);
    hip.add(part(new THREE.CapsuleGeometry(0.075, 0.3, 4, 10), pants, 0, -0.22, 0));
    const knee = joint(hip, 0, -0.45, 0);
    knee.add(part(new THREE.CapsuleGeometry(0.06, 0.32, 4, 10), pants, 0, -0.21, 0));
    knee.add(part(new THREE.BoxGeometry(0.11, 0.08, 0.25), shoes, 0, -0.44, -0.05));
    return { hip, knee };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Nombre flotando sobre la cabeza
  const label = createNameLabel(name);
  label.position.y = 2.15;
  root.add(label);

  // ---------------- Animación ----------------
  let phase = 0;      // en qué punto del ciclo de zancada estamos
  let facing = 0;     // hacia dónde mira el cuerpo (radianes)
  let time = 0;

  // vx, vz: velocidad horizontal; onGround: si pisa algo; vy: velocidad vertical
  function animate(dt, vx, vz, onGround, vy = 0) {
    time += dt;
    const speed = Math.hypot(vx, vz);
    const amount = Math.min(speed / MOVE_SPEED, 1); // 0 = quieto, 1 = corriendo

    // Girar el cuerpo suavemente hacia donde se mueve
    if (speed > 0.3) {
      const target = Math.atan2(-vx, -vz);
      facing += shortestAngle(facing, target) * (1 - Math.exp(-dt * 12));
      root.rotation.y = facing;
    }

    // Poses objetivo de cada articulación (ángulo en X = adelante/atrás, Z = hacia los lados)
    const T = {
      hipL: 0, kneeL: 0, hipR: 0, kneeR: 0,
      shL: 0, elL: 0, shR: 0, elR: 0, shLz: -0.08, shRz: 0.08,
      lean: 0, bob: 0,
    };

    if (!onGround) {
      // En el aire: una pierna adelantada, la otra flexionada, brazos arriba
      Object.assign(T, {
        hipL: 0.7, kneeL: -1.0, hipR: -0.25, kneeR: -0.5,
        shL: -0.4, elL: 0.6, shR: 0.5, elR: 0.6, shLz: -0.6, shRz: 0.6,
        lean: vy > 0 ? -0.1 : 0.05,
      });
    } else if (amount > 0.05) {
      // Corriendo: piernas y brazos alternos. Más velocidad = zancadas más amplias y rápidas
      phase += dt * (4 + speed * 1.4);
      const s = Math.sin(phase);
      const c = Math.cos(phase);
      const stride = 0.9 * amount;
      T.hipL = s * stride;
      T.hipR = -s * stride;
      // La rodilla se dobla sobre todo cuando la pierna va hacia atrás y sube
      T.kneeL = -(0.15 + Math.max(0, -c) * 1.3) * amount;
      T.kneeR = -(0.15 + Math.max(0, c) * 1.3) * amount;
      T.shL = -s * 0.8 * amount;
      T.shR = s * 0.8 * amount;
      T.elL = T.elR = 0.3 + 0.9 * amount;
      T.lean = -0.18 * amount; // inclinado hacia delante al correr
      T.bob = Math.abs(c) * 0.05 * amount; // sube y baja con cada paso
    } else {
      // Quieto: respiración suave y brazos relajados
      const breathe = Math.sin(time * 2) * 0.03;
      T.shL = breathe; T.shR = breathe;
      T.elL = T.elR = 0.12;
      T.lean = breathe * 0.3;
    }

    // Nos acercamos poco a poco a la pose objetivo (así no hay saltos entre animaciones)
    const k = 1 - Math.exp(-dt * 14);
    const approach = (obj, prop, value) => { obj[prop] += (value - obj[prop]) * k; };
    approach(legL.hip.rotation, 'x', T.hipL);
    approach(legL.knee.rotation, 'x', T.kneeL);
    approach(legR.hip.rotation, 'x', T.hipR);
    approach(legR.knee.rotation, 'x', T.kneeR);
    approach(armL.shoulder.rotation, 'x', T.shL);
    approach(armR.shoulder.rotation, 'x', T.shR);
    approach(armL.shoulder.rotation, 'z', T.shLz);
    approach(armR.shoulder.rotation, 'z', T.shRz);
    approach(armL.elbow.rotation, 'x', T.elL);
    approach(armR.elbow.rotation, 'x', T.elR);
    approach(spine.rotation, 'x', T.lean);
    approach(body.position, 'y', 0.95 + T.bob);
  }

  return { root, animate };
}

function shortestAngle(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Un "sprite" (imagen que siempre mira a la cámara) con el nombre dibujado en un canvas 2D.
function createNameLabel(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 30px system-ui, sans-serif';
  const w = Math.min(ctx.measureText(text).width + 24, 256);
  ctx.fillStyle = 'rgba(20, 26, 38, 0.55)';
  ctx.beginPath();
  ctx.roundRect((256 - w) / 2, 10, w, 44, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33, 232);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false, toneMapped: false }));
  sprite.scale.set(1.4, 0.35, 1);
  return sprite;
}

// Libera la memoria de la GPU cuando un jugador se va.
export function disposePlayerMesh(character) {
  character.root.traverse((obj) => {
    obj.geometry?.dispose();
    obj.material?.map?.dispose();
    obj.material?.dispose();
  });
  character.root.removeFromParent();
}
