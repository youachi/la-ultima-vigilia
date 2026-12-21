// Personajes 3D hechos con formas básicas y un "esqueleto" de grupos anidados:
// cada articulación (cadera, rodilla, hombro, codo) es un THREE.Group; al girarlo se mueve
// todo lo que cuelga de él. Las animaciones solo giran esas articulaciones.
//
// createHuman(look) crea a cualquier persona a partir de su aspecto. Opciones de "look":
//   skin, hair, top, pants, boots: colores
//   hairStyle: 'ponytail' | 'short' | 'bun' | 'pigtails' | 'bald'
//   beard: color (o nada)      scarf: color      apron: color      dress: color (falda larga)
//   hat: { type: 'wide', color }      satchel: true      sword: true
//   scale: tamaño (1 = 1,8 m)   hunch: espalda encorvada (0..0.3)   bulk: corpulencia (1 = normal)
//
// Mide 1,8 m (por scale), el origen está en los pies y mira hacia -Z.

import * as THREE from 'three';
import { humansLoaded, createRealHuman } from './humans.js';

const mat = (color, roughness = 0.8, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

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

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

// Aspecto de Tavi: aprendiz de cartógrafa con coleta, bufanda naranja, túnica azul,
// zurrón de cuero y una espada corta.
export const TAVI_LOOK = {
  body: 'female',
  skin: '#f0c8a0', hair: '#6b3f22', hairStyle: 'ponytail', top: '#3b5dc9', pants: '#333c57',
  boots: '#5c3a21', scarf: '#ef7d57', satchel: true, sword: true,
};

export function createTavi() {
  return createHuman(TAVI_LOOK);
}

// Peinados de los modelos realistas equivalentes a los de las figuras sencillas
const HAIR_MODELS = { ponytail: 'Hair_Long', short: 'Hair_SimpleParted', bun: 'Hair_Buns', pigtails: 'Hair_Buns', bald: 'Hair_Buzzed' };

// Crea una persona: realista si los modelos están cargados (en el navegador) y, si no
// (por ejemplo en las pruebas automáticas), con la figura sencilla de formas básicas.
export function createHuman(look) {
  if (!humansLoaded()) return createSimpleHuman(look);
  const skin = new THREE.Color(look.skin ?? '#f0c8a0');
  const skinDark = skin.r * 0.3 + skin.g * 0.59 + skin.b * 0.11 < 0.62;
  return createRealHuman({
    body: look.body ?? 'female',
    skinTone: skinDark ? 'dark' : 'light',
    hair: HAIR_MODELS[look.hairStyle] ?? 'Hair_SimpleParted',
    hairColor: look.hair,
    eyebrowColor: look.hair,
    beard: look.beard,
    top: look.top,
    bottom: look.pants ?? look.dress,
    boots: look.boots,
    dress: look.dress,
    dressLength: look.dress ? 'long' : undefined,
    sleeves: look.sleeves ?? (look.dress || look.hat ? 'long' : 'short'),
    tunic: look.tunic ?? !look.dress,
    apron: look.apron,
    hat: look.hat?.color,
    scarf: look.scarf,
    satchel: look.satchel,
    sword: look.sword,
    scale: (look.scale ?? 1) * (look.body === 'male' ? 0.98 : 1.0),
  });
}

function createSimpleHuman(look) {
  const L = { pants: '#333c57', boots: '#5c3a21', scale: 1, hunch: 0, bulk: 1, ...look };
  const skin = mat(L.skin, 0.7);
  const hair = mat(L.hair, 0.9);
  const top = mat(L.top, 0.85);
  const pants = mat(L.pants, 0.9);
  const boots = mat(L.boots, 0.7);
  const leather = mat('#8f563b', 0.8);
  const dark = mat('#1a1c2c', 0.4);
  const gold = mat('#ffcd75', 0.35, 0.7);
  const materials = [skin, hair, top, pants, boots, leather]; // para el tinte al recibir daño

  const root = new THREE.Group();
  const scaled = joint(root, 0, 0, 0);
  scaled.scale.setScalar(L.scale);
  const body = joint(scaled, 0, 0.95, 0); // caderas
  const spine = joint(body, 0, 0, 0);

  // ---- Tronco ----
  body.add(part(new THREE.CapsuleGeometry(0.16, 0.12, 4, 12), pants, 0, 0.02, 0));
  const torso = part(new THREE.CapsuleGeometry(0.18, 0.3, 4, 14), top, 0, 0.32, 0);
  torso.scale.set(1.12 * L.bulk, 1, 0.72 * L.bulk);
  spine.add(torso);
  if (L.dress) {
    // falda larga hasta los tobillos
    const dressMat = mat(L.dress, 0.9);
    dressMat.side = THREE.DoubleSide;
    materials.push(dressMat);
    body.add(part(new THREE.CylinderGeometry(0.19, 0.34, 0.85, 16, 1, true), dressMat, 0, -0.36, 0));
  } else {
    const skirtMat = top.clone();
    skirtMat.side = THREE.DoubleSide;
    body.add(part(new THREE.CylinderGeometry(0.17 * L.bulk, 0.24 * L.bulk, 0.22, 14, 1, true), skirtMat, 0, 0.02, 0));
  }
  if (L.apron) {
    const apronMat = mat(L.apron, 0.95);
    materials.push(apronMat);
    spine.add(part(new THREE.BoxGeometry(0.3 * L.bulk, 0.5, 0.02), apronMat, 0, 0.12, -0.14 * L.bulk));
    body.add(part(new THREE.BoxGeometry(0.34 * L.bulk, 0.5, 0.02), apronMat, 0, -0.2, -0.17 * L.bulk));
  }
  const belt = part(new THREE.TorusGeometry(0.17, 0.025, 6, 20), leather, 0, 0.13, 0);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.1 * L.bulk, 0.75 * L.bulk, 1);
  spine.add(belt);
  spine.add(part(new THREE.BoxGeometry(0.06, 0.05, 0.02), gold, 0, 0.13, -0.135 * L.bulk));
  if (L.scarf) {
    const scarf = mat(L.scarf, 0.9);
    materials.push(scarf);
    const ring = part(new THREE.TorusGeometry(0.11, 0.045, 8, 16), scarf, 0, 0.58, 0);
    ring.rotation.x = Math.PI / 2;
    const tail = part(new THREE.BoxGeometry(0.08, 0.3, 0.03), scarf, 0.06, 0.45, 0.16);
    tail.rotation.x = 0.25;
    spine.add(ring, tail);
  }
  if (L.satchel) {
    spine.add(part(new THREE.BoxGeometry(0.16, 0.14, 0.07), leather, -0.2 * L.bulk, 0.02, 0.06));
    const strap = part(new THREE.BoxGeometry(0.03, 0.62, 0.015), leather, 0, 0.3, -0.13 * L.bulk);
    strap.rotation.z = 0.62;
    spine.add(strap);
  }
  spine.add(part(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8), skin, 0, 0.66, 0)); // cuello

  // ---- Cabeza ----
  const head = joint(spine, 0, 0.79, 0);
  const skull = part(new THREE.SphereGeometry(0.115, 20, 16), skin);
  skull.scale.set(0.92, 1.08, 1);
  head.add(skull);
  let ponytailPivot = null;
  if (L.hairStyle !== 'bald') {
    const cap = part(new THREE.SphereGeometry(0.123, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.02, 0.012);
    cap.scale.set(0.96, 1.08, 1.04);
    head.add(cap);
    const fringe = part(new THREE.BoxGeometry(0.17, 0.04, 0.05), hair, 0, 0.075, -0.09);
    fringe.rotation.x = -0.3;
    head.add(fringe);
  } else {
    // calvo: solo una corona de pelo por los lados y detrás
    // arco de 216° con el hueco centrado delante (en la cara)
    const ring = part(new THREE.TorusGeometry(0.105, 0.025, 6, 16, Math.PI * 1.2), hair, 0, 0, 0.01);
    ring.rotation.set(Math.PI / 2, 0, -Math.PI * 0.1);
    head.add(ring);
  }
  if (L.hairStyle === 'ponytail') {
    ponytailPivot = joint(head, 0, 0.06, 0.11);
    const tail = part(new THREE.CapsuleGeometry(0.035, 0.18, 4, 8), hair, 0, -0.1, 0.03);
    tail.rotation.x = 0.35;
    ponytailPivot.add(tail);
  } else if (L.hairStyle === 'bun') {
    head.add(part(new THREE.SphereGeometry(0.06, 12, 10), hair, 0, 0.1, 0.09));
  } else if (L.hairStyle === 'pigtails') {
    for (const s of [-1, 1]) {
      const p = part(new THREE.CapsuleGeometry(0.035, 0.12, 4, 8), hair, s * 0.12, -0.04, 0.03);
      p.rotation.z = s * 0.4;
      head.add(p);
    }
  }
  if (L.beard) {
    const beardMat = mat(L.beard, 0.95);
    const beard = part(new THREE.SphereGeometry(0.09, 12, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), beardMat, 0, -0.03, -0.04);
    beard.scale.set(1, 1.3, 0.9);
    head.add(beard);
    head.add(part(new THREE.BoxGeometry(0.1, 0.02, 0.03), beardMat, 0, -0.035, -0.11)); // bigote
  }
  if (L.hat?.type === 'wide') {
    const hatMat = mat(L.hat.color, 0.9);
    materials.push(hatMat);
    head.add(part(new THREE.CylinderGeometry(0.24, 0.25, 0.02, 20), hatMat, 0, 0.1, 0));
    head.add(part(new THREE.CylinderGeometry(0.1, 0.12, 0.12, 16), hatMat, 0, 0.16, 0));
  }
  for (const x of [-0.04, 0.04]) head.add(part(new THREE.SphereGeometry(0.014, 8, 6), dark, x, 0.01, -0.105));
  head.add(part(new THREE.BoxGeometry(0.022, 0.035, 0.03), skin, 0, -0.02, -0.115));

  // ---- Brazos (hombro -> codo -> mano) ----
  const makeArm = (side) => {
    const shoulder = joint(spine, side * 0.24 * L.bulk, 0.5, 0);
    shoulder.add(part(new THREE.CapsuleGeometry(0.055 * L.bulk, 0.2, 4, 8), top, 0, -0.13, 0));
    const elbow = joint(shoulder, 0, -0.28, 0);
    elbow.add(part(new THREE.CapsuleGeometry(0.045 * L.bulk, 0.2, 4, 8), skin, 0, -0.12, 0));
    const hand = joint(elbow, 0, -0.27, 0);
    hand.add(part(new THREE.SphereGeometry(0.05, 10, 8), skin));
    return { shoulder, elbow, hand };
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Espada en la mano derecha: la hoja sigue la dirección del antebrazo
  let sword = null;
  if (L.sword) {
    const steel = mat('#d6dde3', 0.25, 0.85);
    sword = new THREE.Group();
    sword.add(part(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 8), leather, 0, 0, 0));
    sword.add(part(new THREE.BoxGeometry(0.17, 0.03, 0.045), gold, 0, -0.08, 0));
    sword.add(part(new THREE.BoxGeometry(0.05, 0.72, 0.014), steel, 0, -0.45, 0));
    const tip = part(new THREE.ConeGeometry(0.025, 0.08, 4), steel, 0, -0.85, 0);
    tip.rotation.z = Math.PI;
    sword.add(tip);
    armR.hand.add(sword);
  }

  // ---- Piernas (cadera -> rodilla -> pie) ----
  const makeLeg = (side) => {
    const hip = joint(body, side * 0.09, -0.02, 0);
    hip.add(part(new THREE.CapsuleGeometry(0.075, 0.3, 4, 10), pants, 0, -0.22, 0));
    const knee = joint(hip, 0, -0.45, 0);
    knee.add(part(new THREE.CapsuleGeometry(0.065, 0.3, 4, 10), boots, 0, -0.2, 0));
    knee.add(part(new THREE.BoxGeometry(0.11, 0.08, 0.25), boots, 0, -0.44, -0.05));
    return { hip, knee };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // ---------------- Animación ----------------
  let phase = 0;
  let time = Math.random() * 10;

  // Estado que recibe cada fotograma:
  //   speed (m/s horizontal), onGround, swimming, vy, attack (0..1 durante el espadazo o -1),
  //   talking (true mientras habla: gesticula un poco)
  function animate(dt, s) {
    time += dt;
    const T = {
      hipL: 0, kneeL: 0, hipR: 0, kneeR: 0,
      shL: 0, elL: 0.15, shR: 0, elR: 0.15, shLz: -0.08, shRz: 0.08,
      lean: 0, bob: 0, swim: 0,
    };
    const amount = Math.min(s.speed / 7.5, 1);

    if (s.swimming) {
      // A nado: cuerpo tumbado, patadas y brazadas alternas
      phase += dt * (3 + s.speed * 1.5);
      const sn = Math.sin(phase);
      Object.assign(T, {
        swim: 1.25,
        hipL: sn * 0.5, hipR: -sn * 0.5, kneeL: -0.4, kneeR: -0.4,
        shL: Math.PI * 0.9 + sn * 0.9, shR: Math.PI * 0.9 - sn * 0.9, elL: 0.3, elR: 0.3,
      });
    } else if (!s.onGround) {
      // En el aire
      Object.assign(T, {
        hipL: 0.75, kneeL: -1.1, hipR: -0.3, kneeR: -0.55,
        shL: -0.5, elL: 0.6, shR: 0.4, elR: 0.6, shLz: -0.7, shRz: 0.6,
        lean: s.vy > 0 ? -0.12 : 0.08,
      });
    } else if (amount > 0.04) {
      // Andando o corriendo
      phase += dt * (4 + s.speed * 1.35);
      const sn = Math.sin(phase);
      const cs = Math.cos(phase);
      const stride = 0.35 + 0.6 * amount;
      T.hipL = sn * stride;
      T.hipR = -sn * stride;
      T.kneeL = -(0.15 + Math.max(0, -cs) * 1.3) * stride;
      T.kneeR = -(0.15 + Math.max(0, cs) * 1.3) * stride;
      T.shL = -sn * 0.8 * stride;
      T.shR = sn * 0.6 * stride;
      T.elL = T.elR = 0.3 + 0.9 * amount;
      T.lean = -0.2 * amount;
      T.bob = Math.abs(cs) * 0.05 * stride;
    } else {
      // Quieto: respira (y si habla, mueve las manos)
      const br = Math.sin(time * 2) * 0.03;
      T.shL = br;
      T.shR = br;
      T.lean = br * 0.3;
      if (s.talking) {
        T.shR = 0.5 + Math.sin(time * 5) * 0.25;
        T.elR = 0.9 + Math.sin(time * 7) * 0.3;
        T.shRz = 0.25;
      }
    }

    // Suavizamos hacia la pose objetivo
    const k = 1 - Math.exp(-dt * 14);
    const ap = (obj, prop, v) => { obj[prop] += (v - obj[prop]) * k; };
    ap(legL.hip.rotation, 'x', T.hipL);
    ap(legL.knee.rotation, 'x', T.kneeL);
    ap(legR.hip.rotation, 'x', T.hipR);
    ap(legR.knee.rotation, 'x', T.kneeR);
    ap(armL.shoulder.rotation, 'x', T.shL);
    ap(armL.shoulder.rotation, 'z', T.shLz);
    ap(armL.elbow.rotation, 'x', T.elL);
    ap(spine.rotation, 'x', T.lean - L.hunch);
    ap(body.rotation, 'x', -T.swim);
    ap(body.position, 'y', 0.95 + T.bob - T.swim * 0.35);
    if (ponytailPivot) ponytailPivot.rotation.x = 0.2 + Math.sin(time * 6) * 0.08 * (0.3 + amount);

    // Espadazo: el brazo derecho se mueve directamente (sin suavizar) para que sea rápido.
    // 0-25 %: alza la espada por encima del hombro. 25-55 %: tajo hacia delante. Resto: vuelve.
    if (s.attack >= 0) {
      const p = s.attack;
      let sh, shz, tw;
      if (p < 0.25) {
        const q = ease(p / 0.25);
        sh = lerp(0, -2.5, q); shz = lerp(0.08, 0.5, q); tw = lerp(0, 0.5, q);
      } else if (p < 0.55) {
        const q = ease((p - 0.25) / 0.3);
        sh = lerp(-2.5, 1.25, q); shz = lerp(0.5, -0.35, q); tw = lerp(0.5, -0.45, q);
      } else {
        const q = ease((p - 0.55) / 0.45);
        sh = lerp(1.25, 0.1, q); shz = lerp(-0.35, 0.08, q); tw = lerp(-0.45, 0, q);
      }
      armR.shoulder.rotation.x = sh;
      armR.shoulder.rotation.z = shz;
      armR.elbow.rotation.x = 0.1;
      spine.rotation.y = tw;
    } else {
      ap(armR.shoulder.rotation, 'x', T.shR);
      ap(armR.shoulder.rotation, 'z', T.shRz);
      ap(armR.elbow.rotation, 'x', T.elR);
      ap(spine.rotation, 'y', 0);
    }
  }

  // Destello de color (rojo al recibir daño)
  function setTint(color) {
    for (const m of materials) m.emissive.set(color);
  }

  return { root, animate, setTint, sword };
}
