// Personas realistas: modelos con esqueleto de Quaternius ("Universal Base Characters") y
// animaciones de captura de movimiento ("Universal Animation Library"), licencia CC0.
//
// Los cuerpos vienen en ropa interior, así que los VESTIMOS en el shader: cada vértice sabe
// qué huesos lo mueven (muslo, pecho, pie...). Con eso decidimos su prenda: pantalón, túnica,
// botas, cinturón... y la pintamos del color que diga su "look". Como la ropa sale de los
// huesos, se dobla de forma natural con las articulaciones.
// Pelo, barba y accesorios (bufanda, zurrón, espada, sombrero, delantal) se enganchan al hueso
// que les toca.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const BASE = './res/characters/';
const HAIRS = ['Hair_Long', 'Hair_Buns', 'Hair_SimpleParted', 'Hair_Buzzed', 'Hair_Beard'];
const CLIPS = [
  'Idle_Loop', 'Idle_Talking_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop',
  'Jump_Start', 'Jump_Loop', 'Jump_Land', 'Swim_Fwd_Loop', 'Swim_Idle_Loop',
  'Sword_Attack', 'Sword_Idle', 'Hit_Chest', 'Death01', 'Roll', 'Push_Loop', 'Pistol_Aim_Neutral',
];

let A = null; // recursos cargados

export function humansLoaded() {
  return A !== null;
}

export async function loadHumans(manager) {
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder); // animaciones comprimidas
  const tex = new THREE.TextureLoader(manager);
  const loadTex = async (file) => {
    const t = await tex.loadAsync(BASE + file);
    t.flipY = false; // las texturas de glTF van "boca abajo" respecto a las normales
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const [female, male, anims, ...hairs] = await Promise.all([
    loader.loadAsync(BASE + 'Superhero_Female_FullBody.gltf'),
    loader.loadAsync(BASE + 'Superhero_Male_FullBody.gltf'),
    loader.loadAsync(BASE + 'animations.glb'),
    ...HAIRS.map((h) => loader.loadAsync(`${BASE}${h}.gltf`)),
  ]);
  const skins = {
    female: { light: await loadTex('T_Superhero_Female_Light_BaseColor.webp'), dark: await loadTex('T_Superhero_Female_Dark_BaseColor.webp') },
    male: { light: await loadTex('T_Superhero_Male_Ligh.webp'), dark: await loadTex('T_Superhero_Male_Dark.webp') },
  };
  const clips = new Map();
  for (const c of anims.animations) if (CLIPS.includes(c.name)) clips.set(c.name, c);
  A = { female, male, clips, skins, hairs: Object.fromEntries(HAIRS.map((h, i) => [h, hairs[i]])) };
}

// ---------------------------------------------------------------------------------------
// Ropa pintada a partir de los huesos

function boneWorld(model, name) {
  const v = new THREE.Vector3();
  model.getObjectByName(name).getWorldPosition(v);
  return v;
}

// Prenda de un vértice según el hueso que lo mueve y su altura (en la postura de reposo)
function zoneOf(bone, y, look, L) {
  if (bone === 'Head' || bone === 'neck_01') return 'skin';
  if (/hand|index|middle|pinky|ring|thumb/.test(bone)) return 'skin';
  if (bone.startsWith('lowerarm')) return look.sleeves === 'long' ? 'top' : 'skin';
  if (bone.startsWith('upperarm')) return look.sleeves === 'none' ? 'skin' : 'top';
  if (bone.startsWith('clavicle') || bone.startsWith('spine')) return 'top';
  if (bone.startsWith('foot') || bone.startsWith('ball')) return 'boots';
  if (bone.startsWith('calf')) {
    if (y < L.bootTop) return 'boots';
    return look.dress && y > L.dressHem ? 'dress' : 'bottom';
  }
  // pelvis y muslos: falda, túnica (llega a medio muslo) o pantalón
  if (look.dress && y > L.dressHem) return 'dress';
  if (y > L.tunicHem) return 'top';
  return 'bottom';
}

function addOutfitAttribute(mesh, model, look) {
  const geo = mesh.geometry;
  const pos = geo.attributes.position;
  const si = geo.attributes.skinIndex;
  const sw = geo.attributes.skinWeight;
  const bones = mesh.skeleton.bones.map((b) => b.name);
  const pelvisY = boneWorld(model, 'pelvis').y;
  const ankleY = boneWorld(model, 'foot_l').y;
  const kneeY = boneWorld(model, 'calf_l').y;
  const L = {
    tunicHem: look.tunic === false ? 99 : pelvisY - 0.2,
    beltY: pelvisY + 0.1,
    bootTop: ankleY + (look.bootHeight ?? 0.3),
    dressHem: look.dressLength === 'long' ? ankleY + 0.12 : kneeY - 0.05,
  };
  const colors = {
    top: new THREE.Color(look.top ?? '#3b5dc9'),
    bottom: new THREE.Color(look.bottom ?? '#333c57'),
    boots: new THREE.Color(look.boots ?? '#5c3a21'),
    belt: new THREE.Color(look.belt ?? '#6b4423'),
    dress: new THREE.Color(look.dress ?? look.top ?? '#7a4b8f'),
  };
  const out = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    let r = 0, g = 0, b = 0, a = 0;
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k);
      if (w <= 0) continue;
      let zone = zoneOf(bones[si.getComponent(i, k)], y, look, L);
      if (zone !== 'skin' && zone !== 'boots' && !look.dress && Math.abs(y - L.beltY) < 0.035 && look.belt !== false) zone = 'belt';
      if (zone === 'skin') continue;
      const c = colors[zone];
      r += c.r * w; g += c.g * w; b += c.b * w; a += w;
    }
    out.set([r, g, b, a], i * 4);
  }
  geo.setAttribute('outfit', new THREE.BufferAttribute(out, 4));
}

function bodyMaterial(original, look, gender) {
  const mat = original.clone();
  mat.map = A.skins[gender][look.skinTone === 'dark' ? 'dark' : 'light'];
  mat.color = new THREE.Color(look.skinTint ?? '#ffffff');
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 outfit;\nvarying vec4 vOutfit;\nvarying vec3 vObjPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOutfit = outfit;\nvObjPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vOutfit;
        varying vec3 vObjPos;
        float gCloth;
        float fHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        gCloth = smoothstep(0.35, 0.65, vOutfit.a);
        vec3 cloth = vOutfit.rgb / max(vOutfit.a, 0.001);
        // tejido: un grano fino para que no parezca plástico
        float weave = 0.94 + 0.06 * fHash(floor(vObjPos * 900.0));
        cloth *= weave;
        diffuseColor.rgb = mix(diffuseColor.rgb, cloth, gCloth);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.93, gCloth);`)
      // la ropa no debe marcar los músculos del relieve de la piel
      .replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * (1.0 - 0.92 * gCloth);');
  };
  return mat;
}

// Pelo: la textura original es de un color; la pasamos a escala de grises y la teñimos
function hairMaterial(original, color) {
  const mat = original.clone();
  const tint = new THREE.Color(color);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.hairTint = { value: tint };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 hairTint;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = hairTint * clamp(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 2.4, 0.25, 1.6);`);
  };
  return mat;
}

function attachHair(model, style, color, materials) {
  const src = A.hairs[style];
  if (!src) return;
  const hair = src.scene.clone(true);
  hair.traverse((o) => {
    if (o.isMesh) {
      o.material = hairMaterial(o.material, color);
      materials.push(o.material);
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  model.add(hair);
  model.updateMatrixWorld(true);
  model.getObjectByName('Head').attach(hair); // la postura de reposo coincide: se queda en su sitio
}

// ---------------------------------------------------------------------------------------
// Accesorios rígidos enganchados a un hueso

function mesh(geo, color, opts = {}) {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts }));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function attachAt(model, boneName, obj) {
  model.add(obj);
  model.updateMatrixWorld(true);
  model.getObjectByName(boneName).attach(obj);
}

function addAccessories(model, look, materials) {
  const neck = boneWorld(model, 'neck_01');
  const pelvis = boneWorld(model, 'pelvis');
  const head = boneWorld(model, 'Head');
  const spine3 = boneWorld(model, 'spine_03');
  // lado izquierdo del personaje (el modelo mira hacia +Z en reposo)
  const leftSign = Math.sign(boneWorld(model, 'thigh_l').x) || 1;
  let sword = null;

  if (look.scarf) {
    const g = new THREE.Group();
    const ring = mesh(new THREE.TorusGeometry(0.068, 0.026, 10, 20), look.scarf, { roughness: 0.95 });
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(1.15, 1, 1);
    const tail = mesh(new THREE.BoxGeometry(0.07, 0.28, 0.02), look.scarf, { roughness: 0.95 });
    tail.position.set(-leftSign * 0.04, -0.15, -0.085);
    tail.rotation.x = -0.25;
    g.add(ring, tail);
    g.position.copy(neck).add(new THREE.Vector3(0, -0.035, 0.005));
    materials.push(ring.material, tail.material);
    attachAt(model, 'spine_03', g);
  }
  // Botas con volumen (tapan los dedos de los pies del modelo base)
  for (const side of ['l', 'r']) {
    const foot = boneWorld(model, `foot_${side}`);
    const ball = boneWorld(model, `ball_${side}`);
    const dir = ball.clone().sub(foot).setY(0).normalize();
    const len = foot.distanceTo(ball) * 1.7 + 0.06;
    const boot = mesh(new THREE.CapsuleGeometry(0.055, len - 0.11, 6, 12), look.boots ?? '#3e2a1c', { roughness: 0.55 });
    boot.geometry.rotateX(Math.PI / 2); // tumbada a lo largo del pie
    boot.scale.set(1.1, 0.85, 1);
    boot.position.copy(foot).lerp(ball, 0.45).setY(0.05);
    boot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    const shaft = mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.2, 14), look.boots ?? '#3e2a1c', { roughness: 0.6 });
    shaft.position.set(foot.x, foot.y + 0.03, foot.z);
    materials.push(boot.material, shaft.material);
    attachAt(model, `foot_${side}`, boot);
    attachAt(model, `foot_${side}`, shaft);
  }

  if (look.satchel) {
    const bag = mesh(new THREE.BoxGeometry(0.07, 0.17, 0.2), '#7a4a2a');
    bag.position.set(pelvis.x + leftSign * 0.27, pelvis.y + 0.02, pelvis.z + 0.02);
    const strap = mesh(new THREE.BoxGeometry(0.03, 0.62, 0.015), '#5c3a21');
    strap.position.set((spine3.x + pelvis.x) / 2, (spine3.y + pelvis.y) / 2 + 0.05, spine3.z + 0.12);
    strap.rotation.z = leftSign * 0.6;
    materials.push(bag.material);
    attachAt(model, 'pelvis', bag);
    attachAt(model, 'spine_03', strap);
  }
  if (look.apron) {
    const apron = mesh(new THREE.BoxGeometry(0.36, 0.7, 0.02), look.apron, { roughness: 0.95 });
    apron.position.set(pelvis.x, pelvis.y + 0.05, pelvis.z + 0.15);
    materials.push(apron.material);
    attachAt(model, 'spine_01', apron);
  }
  if (look.hat) {
    const hat = new THREE.Group();
    hat.add(mesh(new THREE.CylinderGeometry(0.25, 0.26, 0.02, 24), look.hat, { roughness: 0.95 }));
    const crown = mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.12, 20), look.hat, { roughness: 0.95 });
    crown.position.y = 0.06;
    hat.add(crown);
    hat.position.copy(head).add(new THREE.Vector3(0, 0.17, 0.005));
    attachAt(model, 'Head', hat);
  }
  if (look.sword) {
    // La empuñadura en el puño cerrado; la hoja sale por el lado del pulgar, en la línea que
    // va del nudillo del meñique al del índice (así se agarra una espada)
    const hand = boneWorld(model, 'hand_r');
    const index = boneWorld(model, 'index_01_r');
    const pinky = boneWorld(model, 'pinky_01_r');
    const middle = boneWorld(model, 'middle_01_r');
    const dir = index.clone().sub(pinky).normalize();
    sword = new THREE.Group();
    const steel = { color: '#d6dde3', roughness: 0.22, metalness: 0.9 };
    sword.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.15, 10), '#4a2e17'));     // puño
    const guard = mesh(new THREE.BoxGeometry(0.17, 0.025, 0.04), '#c9a25a', { metalness: 0.8, roughness: 0.35 });
    guard.position.y = 0.085;
    const blade = mesh(new THREE.BoxGeometry(0.045, 0.72, 0.01), steel.color, steel);
    blade.position.y = 0.46;
    const tip = mesh(new THREE.ConeGeometry(0.022, 0.07, 4), steel.color, steel);
    tip.position.y = 0.855;
    const pommel = mesh(new THREE.SphereGeometry(0.025, 10, 8), '#c9a25a', { metalness: 0.8, roughness: 0.35 });
    pommel.position.y = -0.08;
    sword.add(guard, blade, tip, pommel);
    sword.position.copy(hand).lerp(middle, 0.6);
    sword.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    attachAt(model, 'hand_r', sword);
  }
  return sword;
}

// Prendas con volumen: el faldón de la túnica o la falda del vestido. Es una "campana" de tela
// enganchada a la cadera, más ancha abajo para que las piernas no la atraviesen al andar.
function addGarments(model, look, materials) {
  const tunic = look.tunic !== false && !look.dress;
  if (!tunic && !look.dress) return;
  const pelvis = boneWorld(model, 'pelvis');
  const ankle = boneWorld(model, 'foot_l');
  const hip = Math.abs(boneWorld(model, 'thigh_l').x) + 0.075;
  const top = pelvis.y + 0.08;
  const bottom = look.dress ? (look.dressLength === 'long' ? ankle.y + 0.1 : pelvis.y - 0.55) : pelvis.y - 0.2;
  const height = top - bottom;
  const flare = look.dress ? 0.16 + height * 0.12 : 0.045;
  const color = look.dress ?? look.top ?? '#3b5dc9';
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide });
  materials.push(mat);

  const skirt = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(hip, hip + flare, height, 28, 4, true), mat);
  cone.scale.set(1, 1, 0.82); // algo más estrecha de delante a atrás, como la cadera
  cone.castShadow = true;
  cone.receiveShadow = true;
  // pequeñas ondas en el borde: parece tela y no un cono perfecto
  const p = cone.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const t = (height / 2 - y) / height; // 0 arriba, 1 abajo
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 + (Math.sin(a * 11) * 0.05 + Math.sin(a * 5 + 1) * 0.03) * t;
    p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k);
  }
  cone.geometry.computeVertexNormals();
  const hem = new THREE.Mesh(new THREE.TorusGeometry(hip + flare, 0.012, 6, 40), new THREE.MeshStandardMaterial({ color: '#4a2e17', roughness: 0.9 }));
  hem.rotation.x = Math.PI / 2;
  hem.position.y = -height / 2;
  hem.scale.set(1, 0.82, 1);
  skirt.add(cone, hem);
  skirt.position.set(pelvis.x, bottom + height / 2, pelvis.z);
  attachAt(model, 'pelvis', skirt);
}

// ---------------------------------------------------------------------------------------
// Animaciones: cambia de una a otra con fundidos suaves

class Animator {
  constructor(model) {
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = {};
    for (const [name, clip] of A.clips) this.actions[name] = this.mixer.clipAction(clip);
    this.current = null;
  }

  play(name, { fade = 0.22, once = false, timeScale = 1 } = {}) {
    const next = this.actions[name];
    if (!next) return null;
    if (this.current === next) {
      next.setEffectiveTimeScale(timeScale);
      return next;
    }
    next.reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = once;
    next.setEffectiveTimeScale(timeScale);
    next.setEffectiveWeight(1);
    next.play();
    if (this.current) this.current.crossFadeTo(next, fade, false);
    else next.fadeIn(fade);
    this.current = next;
    return next;
  }

  get currentName() {
    return this.current?.getClip().name;
  }

  update(dt) {
    this.mixer.update(dt);
  }
}

// ---------------------------------------------------------------------------------------

export function createRealHuman(look) {
  const gender = look.body === 'male' ? 'male' : 'female';
  // Montamos el personaje SIN padre ni giro: así sus coordenadas "del mundo" son las del modelo
  // y los accesorios se colocan bien. Al final lo giramos y lo metemos en su grupo.
  const model = SkeletonUtils.clone(A[gender].scene);
  model.updateMatrixWorld(true);

  const materials = [];
  let body = null;
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    o.frustumCulled = false; // al animarse se sale de su caja original
    if (o.isSkinnedMesh && (!body || o.geometry.attributes.position.count > body.geometry.attributes.position.count)) body = o;
  });
  body.geometry = body.geometry.clone();
  addOutfitAttribute(body, model, look);
  body.material = bodyMaterial(body.material, look, gender);
  materials.push(body.material);
  if (look.eyebrowColor) {
    model.traverse((o) => {
      if (o.isMesh && o !== body && /brow|^Face$/i.test(o.name)) o.material = hairMaterial(o.material, look.eyebrowColor);
    });
  }

  if (look.hair) attachHair(model, look.hair, look.hairColor ?? '#5a3a22', materials);
  if (look.beard) attachHair(model, 'Hair_Beard', look.beard, materials);
  const sword = addAccessories(model, look, materials);
  addGarments(model, look, materials);

  const FRONT = Math.PI; // el modelo mira a +Z; en el juego "adelante" es -Z
  model.rotation.y = FRONT;
  const root = new THREE.Group();
  root.add(model);
  root.scale.setScalar(look.scale ?? 1);

  const anim = new Animator(model);
  anim.play('Idle_Loop', { fade: 0 });
  let wasOnGround = true;
  let landT = 0;
  let deadPlayed = false;

  // Elige la animación según el estado: velocidad, suelo, agua, espadazo, daño, muerte...
  function animate(dt, s) {
    if (s.dead) {
      if (!deadPlayed) {
        anim.play('Death01', { once: true, fade: 0.15 });
        deadPlayed = true;
      }
    } else {
      deadPlayed = false;
      if (s.onGround && !wasOnGround && !s.swimming) landT = 0.25;
      wasOnGround = s.onGround;
      if (landT > 0) landT -= dt;
      let spin = 0;

      if (s.attack >= 0) {
        // el espadazo se "arrastra" con el progreso del ataque: así el golpe coincide
        // exactamente con el momento en que la espada hace daño
        const action = anim.play('Sword_Attack', { fade: 0.08, once: true });
        action.paused = true;
        // combo: tajo, revés (el mismo gesto al contrario) y giro completo
        const t = s.combo === 1 ? 1 - s.attack : s.attack;
        action.time = t * action.getClip().duration * 0.85;
        if (s.combo === 2) { const q = Math.min(1, s.attack / 0.7); spin = Math.PI * 2 * q * q * (3 - 2 * q); }
      } else if (s.roll >= 0) {
        const action = anim.play('Roll', { fade: 0.05, once: true });
        action.paused = true;
        action.time = s.roll * action.getClip().duration * 0.92;
      } else if (s.hurt) {
        anim.play('Hit_Chest', { once: true, fade: 0.08 });
      } else if (s.swimming) {
        anim.play(s.speed > 0.3 ? 'Swim_Fwd_Loop' : 'Swim_Idle_Loop', { timeScale: s.speed > 0.3 ? 1.1 : 1 });
      } else if (!s.onGround) {
        anim.play(s.vy > 1 ? 'Jump_Start' : 'Jump_Loop', { once: s.vy > 1, fade: 0.12 });
      } else if (s.aim) {
        anim.play('Pistol_Aim_Neutral', { fade: 0.12 });
      } else if (s.pushing) {
        anim.play('Push_Loop', { fade: 0.15 });
      } else if (landT > 0 && s.speed < 1) {
        anim.play('Jump_Land', { once: true, fade: 0.08 });
      } else if (s.speed < 0.25) {
        // quien lleva espada espera en guardia, con la espada bien sujeta
        const idle = s.talking ? 'Idle_Talking_Loop' : look.sword ? 'Sword_Idle' : 'Idle_Loop';
        anim.play(idle, { fade: 0.3 });
      } else if (s.speed < 3) {
        anim.play('Walk_Loop', { timeScale: Math.min(1.5, Math.max(0.7, s.speed / 1.5)) });
      } else if (s.speed < 6) {
        anim.play('Jog_Fwd_Loop', { timeScale: Math.min(1.4, Math.max(0.8, s.speed / 4.2)) });
      } else {
        anim.play('Sprint_Loop', { timeScale: Math.min(1.3, Math.max(0.85, s.speed / 7)) });
      }
      if (anim.current) anim.current.paused = (s.attack >= 0 && anim.currentName === 'Sword_Attack') || (s.roll >= 0 && anim.currentName === 'Roll');
      model.rotation.y = FRONT + spin;
    }
    anim.update(dt);
  }

  function setTint(color) {
    for (const m of materials) m.emissive?.set(color);
  }

  return { root, animate, setTint, sword, realistic: true };
}
