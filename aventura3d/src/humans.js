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
  'Sword_Attack', 'Sword_Idle', 'Hit_Chest', 'Death01', 'Roll', 'Push_Loop', 'Pistol_Aim_Neutral', 'Spell_Simple_Shoot',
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

// Prenda de un vértice según el hueso que lo mueve y su altura (en la postura de reposo).
// arm: por dónde va en el brazo, 0 (hombro o codo) .. 1 (codo o muñeca)
function zoneOf(bone, y, look, L, arm) {
  if (bone === 'Head' || bone === 'neck_01') return 'skin';
  if (/hand|index|middle|pinky|ring|thumb/.test(bone)) return 'skin';
  if (bone.startsWith('lowerarm')) {
    if (look.bracers && arm > 0.32) return 'bracer'; // brazales de cuero
    return look.sleeves === 'long' ? 'top' : 'skin';
  }
  if (bone.startsWith('upperarm')) {
    if (look.sleeves === 'none') return 'skin';
    return look.trim && look.sleeves !== 'long' && arm > 0.82 ? 'trim' : 'top'; // ribete de la manga
  }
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
    bracer: new THREE.Color(look.bracers ?? '#5c3a21'),
    trim: new THREE.Color(look.trim ?? look.top ?? '#c9a25a'),
    apron: new THREE.Color(look.apron ?? '#e8dcc4'),
  };
  // el delantal es parte de la tela: por delante, con peto estrecho hasta el pecho
  const bibTop = boneWorld(model, 'spine_03').y + 0.1;
  const front = boneWorld(model, 'pelvis').z + 0.03;
  const onApron = (x, y, z) => look.apron && z > front && y < bibTop && Math.abs(x) < (y > L.beltY ? 0.1 : 0.17);
  // posición a lo largo de cada tramo del brazo
  const segments = {};
  for (const side of ['l', 'r']) {
    for (const [from, to] of [['upperarm', 'lowerarm'], ['lowerarm', 'hand']]) {
      const a = boneWorld(model, `${from}_${side}`);
      const d = boneWorld(model, `${to}_${side}`).sub(a);
      segments[`${from}_${side}`] = { a, d, len2: d.lengthSq() };
    }
  }
  const P = new THREE.Vector3();
  const along = (bone, i) => {
    const s = segments[bone.replace(/_twist.*?(_[lr])$/, '$1')] ?? segments[bone];
    return s ? P.fromBufferAttribute(pos, i).sub(s.a).dot(s.d) / s.len2 : 0;
  };
  const out = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    let r = 0, g = 0, b = 0, a = 0;
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k);
      if (w <= 0) continue;
      const bone = bones[si.getComponent(i, k)];
      let zone = zoneOf(bone, y, look, L, along(bone, i));
      if (zone !== 'skin' && zone !== 'boots' && zone !== 'bracer' && !look.dress && Math.abs(y - L.beltY) < 0.035 && look.belt !== false) zone = 'belt';
      if ((zone === 'top' || zone === 'dress' || zone === 'belt') && onApron(pos.getX(i), y, pos.getZ(i))) zone = 'apron';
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
        float gCloth, gFold;
        float fHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        // pliegues: arrugas inclinadas que se cruzan, más marcadas unas que otras
        float folds(vec3 p) {
          float side = atan(p.x, p.z);
          float a = sin(p.y * 46.0 + sin(side * 3.0 + p.y * 9.0) * 2.2 + p.x * 14.0);
          float b = sin(side * 9.0 + p.y * 17.0 + sin(p.y * 23.0) * 1.3);
          return a * 0.55 + b * 0.45;
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        gCloth = smoothstep(0.35, 0.65, vOutfit.a);
        vec3 cloth = vOutfit.rgb / max(vOutfit.a, 0.001);
        // tejido: un grano fino para que no parezca plástico
        float weave = 0.94 + 0.06 * fHash(floor(vObjPos * 900.0));
        gFold = folds(vObjPos);
        cloth = mix(vec3(dot(cloth, vec3(0.3, 0.59, 0.11))), cloth, 0.82); // tintes naturales, algo apagados
        cloth *= weave * (0.88 + 0.16 * gFold);
        diffuseColor.rgb = mix(diffuseColor.rgb, cloth, gCloth);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.93, gCloth);`)
      // la ropa no debe marcar los músculos del relieve de la piel: en su lugar, los pliegues
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * (1.0 - 0.95 * gCloth);') + `
        {
          float hgt = gFold * 0.0035 * gCloth;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 grad = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2);
          normal = normalize(abs(det) * normal - grad);
        }`);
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

function addAccessories(model, look, materials, tails) {
  const neck = boneWorld(model, 'neck_01');
  const pelvis = boneWorld(model, 'pelvis');
  const head = boneWorld(model, 'Head');
  const spine3 = boneWorld(model, 'spine_03');
  // lado izquierdo del personaje (el modelo mira hacia +Z en reposo)
  const leftSign = Math.sign(boneWorld(model, 'thigh_l').x) || 1;
  let sword = null;
  let sheathed = null;

  if (look.scarf) {
    const g = new THREE.Group();
    const ring = mesh(new THREE.TorusGeometry(0.068, 0.026, 10, 20), look.scarf, { roughness: 0.95 });
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(1.15, 1, 1);
    const wrap = mesh(new THREE.TorusGeometry(0.075, 0.021, 10, 20), look.scarf, { roughness: 0.95 });
    wrap.rotation.set(Math.PI / 2 + 0.22, 0.1, 0);
    wrap.scale.set(1.2, 1.05, 1);
    wrap.position.y = -0.028;
    const cloth = new THREE.MeshStandardMaterial({ color: look.scarf, roughness: 0.95, side: THREE.DoubleSide });
    materials.push(cloth, wrap.material);
    for (const [x, len, w] of [[-0.045, 0.36, 0.075], [0.02, 0.26, 0.065]]) {
      const geo = new THREE.PlaneGeometry(w, len, 2, 8).translate(0, -len / 2, 0);
      const strip = new THREE.Mesh(geo, cloth);
      strip.position.set(leftSign * x, -0.02, look.body === 'male' ? -0.125 : -0.09);
      strip.castShadow = true;
      strip.receiveShadow = true;
      g.add(strip);
      tails.push({ strip, len, rest: geo.attributes.position.array.slice(), phase: x * 60 });
    }
    if (look.body === 'male') g.scale.set(1.15, 1, 1.15); // cuello más ancho
    g.add(ring, wrap);
    g.position.copy(neck).add(new THREE.Vector3(0, -0.035, 0.005));
    materials.push(ring.material);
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

  if (look.trim && !look.dress) {
    const buckle = mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 4).rotateZ(Math.PI / 4), '#c9a25a', { metalness: 0.8, roughness: 0.35 });
    buckle.position.set(pelvis.x, pelvis.y + 0.1, pelvis.z + 0.145);
    attachAt(model, 'pelvis', buckle);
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

    // La vaina, cruzada a la espalda, con la empuñadura asomando por el hombro derecho. "sheathed"
    // es la espada guardada: se ve solo cuando no la lleva en la mano (ver views/player-view.js)
    const back = new THREE.Group();
    const leather = '#3b2a20';
    const scabbard = mesh(new THREE.BoxGeometry(0.066, 0.74, 0.03), leather, { roughness: 0.7 });
    scabbard.position.y = 0.47;
    const throat = mesh(new THREE.BoxGeometry(0.075, 0.05, 0.038), '#c9a25a', { metalness: 0.8, roughness: 0.4 });
    throat.position.y = 0.12;
    const chape = mesh(new THREE.BoxGeometry(0.07, 0.07, 0.036), '#c9a25a', { metalness: 0.8, roughness: 0.4 });
    chape.position.y = 0.82;
    sheathed = new THREE.Group();
    sheathed.add(...sword.children.filter((o) => o !== blade && o !== tip).map((o) => o.clone()));
    back.add(scabbard, throat, chape, sheathed);
    back.position.set(spine3.x - leftSign * 0.17, spine3.y + 0.2, spine3.z - (look.body === 'male' ? 0.2 : 0.165));
    back.rotation.set(0.05, 0, Math.PI + leftSign * 0.62); // la punta, hacia abajo y a la izquierda
    attachAt(model, 'spine_03', back);
  }
  return { sword, sheathed };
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
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
  materials.push(mat);

  const skirt = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(hip, hip + flare, height, 56, 14, true), mat);
  const depth = look.dress ? 0.95 : 0.82; // algo más estrecha de delante a atrás, como la cadera
  cone.scale.set(1, 1, depth);
  cone.castShadow = true;
  cone.receiveShadow = true;
  // pequeñas ondas en el borde: parece tela y no un cono perfecto
  const p = cone.geometry.attributes.position;
  const tint = new Float32Array(p.count * 3);
  const base = new THREE.Color(color);
  const luma = base.r * 0.3 + base.g * 0.59 + base.b * 0.11;
  base.lerp(new THREE.Color(luma, luma, luma), 0.18); // el mismo tinte apagado que el resto de la ropa
  const apron = look.apron && new THREE.Color(look.apron);
  const edge = new THREE.Color(look.trim ?? color).multiplyScalar(look.trim ? 1 : 0.7);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const t = (height / 2 - y) / height; // 0 arriba, 1 abajo
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const wave = Math.sin(a * 11 + Math.sin(a * 3) * 1.4) * 0.6 + Math.sin(a * 5 + 1) * 0.4;
    const k = 1 + wave * 0.085 * t * (0.4 + 0.6 * t);
    let c = (1 - t) * height < 0.032 ? edge : base; // ribete del borde
    if (apron && Math.abs(a - Math.PI / 2) < 0.95 && t < 0.78) c = apron; // delantal
    const shade = 0.86 + 0.18 * wave * t; // el fondo de cada pliegue, más oscuro
    tint.set([c.r * shade, c.g * shade, c.b * shade], i * 3);
    p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k);
  }
  cone.geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  cone.geometry.computeVertexNormals();
  const hem = new THREE.Mesh(new THREE.TorusGeometry(hip + flare, 0.012, 6, 40), new THREE.MeshStandardMaterial({ color: '#4a2e17', roughness: 0.9 }));
  hem.rotation.x = Math.PI / 2;
  hem.position.y = -height / 2;
  hem.scale.set(1, depth, 1);
  skirt.add(cone, hem);
  skirt.position.set(pelvis.x, bottom + height / 2, pelvis.z);
  attachAt(model, 'pelvis', skirt);
}

// Hueso que más mueve cada vértice
function mainBone(body, i) {
  const { skinIndex, skinWeight } = body.geometry.attributes;
  let best = 0;
  for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
  return body.skeleton.bones[skinIndex.getComponent(i, best)].name;
}
const isTorso = (bone) => /^(spine|pelvis|clavicle)/.test(bone);

// El modelo base es adulto: para una niña se deja el torso recto y liso
function childTorso(body, model) {
  const p = body.geometry.attributes.position;
  const { z } = boneWorld(model, 'spine_02');
  const soften = (v, limit) => (v > limit ? limit + (v - limit) * 0.1 : v);
  for (let i = 0; i < p.count; i++) {
    if (!isTorso(mainBone(body, i))) continue;
    const d = p.getZ(i) - z;
    p.setZ(i, z + (d > 0 ? soften(d, 0.07) : -soften(-d, 0.085)));
  }
  body.geometry.computeVertexNormals();
}

// Blusa suelta para quien lleva vestido: la tela cae recta desde el pecho y no marca el cuerpo
function addBlouse(model, look, body, materials) {
  const p = body.geometry.attributes.position;
  const pelvis = boneWorld(model, 'pelvis');
  const low = pelvis.y + 0.02;
  const high = boneWorld(model, 'spine_03').y + 0.13;
  const cz = boneWorld(model, 'spine_02').z;
  const RINGS = 14;
  const SIDES = 48;
  const rings = Array.from({ length: RINGS }, () => ({ w: 0.08, front: 0.05, back: 0.05 }));
  for (let i = 0; i < p.count; i++) {
    const r = ((p.getY(i) - low) / (high - low)) * (RINGS - 1);
    if (r < -0.5 || r > RINGS - 0.5 || !isTorso(mainBone(body, i))) continue;
    for (const k of [Math.floor(r), Math.ceil(r)]) {
      const ring = rings[Math.max(0, Math.min(RINGS - 1, k))];
      ring.w = Math.max(ring.w, Math.min(0.175, Math.abs(p.getX(i))));
      ring.front = Math.max(ring.front, p.getZ(i) - cz);
      ring.back = Math.max(ring.back, cz - p.getZ(i));
    }
  }
  // el cuerpo, un poco más estrecho bajo la tela para que no la atraviese al moverse
  const legs = { l: boneWorld(model, 'thigh_l').clone(), r: boneWorld(model, 'thigh_r').clone() };
  const ankle = boneWorld(model, 'foot_l').y;
  for (let i = 0; i < p.count; i++) {
    const bone = mainBone(body, i);
    const y = p.getY(i);
    if (isTorso(bone) && y > low && y < high) p.setXYZ(i, p.getX(i) * 0.95, y, cz + (p.getZ(i) - cz) * 0.86);
    if (/^(thigh|calf)/.test(bone) && y > ankle + 0.14) {
      const leg = legs[bone.at(-1)]; // y las piernas, bajo la falda
      p.setXYZ(i, leg.x + (p.getX(i) - leg.x) * 0.6, y, leg.z + (p.getZ(i) - leg.z) * 0.6);
    }
  }
  // de arriba abajo, la tela nunca se mete hacia dentro
  for (let k = RINGS - 2; k >= 0; k--) for (const side of ['w', 'front', 'back']) rings[k][side] = Math.max(rings[k][side], rings[k + 1][side]);
  const dull = (hex) => { const c = new THREE.Color(hex); const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; return c.lerp(new THREE.Color(l, l, l), 0.18); };
  const cloth = dull(look.top);
  const apron = look.apron && new THREE.Color(look.apron);
  const pos = [];
  const col = [];
  const index = [];
  const bow = (v) => Math.sign(v) * Math.abs(v) ** 0.82; // entre elipse y rectángulo, como un torso
  for (let k = 0; k < RINGS; k++) {
    const t = 1 - k / (RINGS - 1); // 0 arriba, 1 en la cintura
    for (let j = 0; j <= SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2;
      const wave = Math.sin(a * 9 + Math.sin(a * 2) * 1.2);
      const out = 0.002 + 0.02 * Math.min(1, t * 5) + wave * 0.006 * t;
      const x = bow(Math.cos(a)) * (rings[k].w + out);
      const z = bow(Math.sin(a)) * ((Math.sin(a) > 0 ? rings[k].front : rings[k].back) + out);
      pos.push(x, low + (high - low) * (1 - t), cz + z);
      const c = apron && Math.sin(a) > 0 && Math.abs(x) < 0.105 && t > 0.12 ? apron : cloth;
      const shade = 0.92 + 0.1 * wave * t;
      col.push(c.r * shade, c.g * shade, c.b * shade);
      if (k < RINGS - 1 && j < SIDES) {
        const n = k * (SIDES + 1) + j;
        index.push(n, n + SIDES + 1, n + 1, n + 1, n + SIDES + 1, n + SIDES + 2);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const blouse = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
  blouse.castShadow = true;
  blouse.receiveShadow = true;
  materials.push(blouse.material);
  attachAt(model, 'spine_02', blouse);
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
  if (look.child) childTorso(body, model);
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
  const tails = []; // puntas de la bufanda
  const { sword, sheathed } = addAccessories(model, look, materials, tails);
  addGarments(model, look, materials);
  if (look.dress) addBlouse(model, look, body, materials);

  const FRONT = Math.PI; // el modelo mira a +Z; en el juego "adelante" es -Z
  model.rotation.y = FRONT;
  const root = new THREE.Group();
  root.add(model);
  root.scale.setScalar(look.scale ?? 1);

  // Fuera de la vista no se dibuja. Al animarse se sale de su caja original, así que se le da una
  // esfera en la que cabe en cualquier postura
  root.updateMatrixWorld(true);
  const all = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.9).applyMatrix4(root.matrixWorld);
  model.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    o.boundingSphere = all.clone().applyMatrix4(o.matrixWorld.clone().invert());
    o.frustumCulled = true;
  });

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
        // el cuerpo acompaña a la hoja: se carga hacia un lado y descarga hacia el otro
        const load = Math.sin(Math.min(1, s.attack / 0.3) * Math.PI) * 0.28;
        const follow = Math.sin(Math.min(1, Math.max(0, (s.attack - 0.25) / 0.75)) * Math.PI) * 0.42;
        spin = (s.combo === 1 ? -1 : 1) * (load - follow);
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
      } else if (s.speed < 0.25 && s.pointing) {
        anim.play('Spell_Simple_Shoot', { once: true, fade: 0.12 });
      } else if (s.speed < 0.25) {
        // en guardia solo con la espada en la mano; si no, de pie y tranquila
        const idle = s.talking ? 'Idle_Talking_Loop' : s.armed ? 'Sword_Idle' : 'Idle_Loop';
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
    waveScarf(dt, s.speed ?? 0);
  }

  // Las puntas de la bufanda se levantan con la velocidad y ondean
  let wind = 0;
  let windT = Math.random() * 10;
  function waveScarf(dt, speed) {
    if (!tails.length) return;
    wind += (Math.min(1, speed / 7) - wind) * (1 - Math.exp(-dt * 5));
    windT += dt * (2 + wind * 9);
    // Si el cuerpo se inclina hacia delante (al atacar), la tela cae: no se queda de pie sobre la cabeza
    const m = tails[0].strip.parent.matrixWorld.elements;
    const lean = Math.atan2(-m[9], Math.hypot(m[5], 1e-6) * Math.sign(m[5] || 1));
    const lift = Math.max(0.05, 0.1 + wind * 1.05 - Math.max(0, lean)); // ángulo respecto a la espalda
    for (const { strip, len, rest, phase } of tails) {
      const p = strip.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = -rest[i * 3 + 1] / len; // 0 en el cuello, 1 en la punta
        const ripple = Math.sin(windT - t * 4 + phase) * (0.012 + 0.03 * wind) * t;
        const d = t * len;
        p.setXYZ(i, rest[i * 3] * (1 - 0.15 * t) + Math.sin(windT * 0.7 + phase) * 0.02 * t, -Math.cos(lift * (0.5 + t * 0.5)) * d + ripple * wind, -Math.sin(lift * (0.5 + t * 0.5)) * d - ripple);
      }
      p.needsUpdate = true;
      strip.geometry.computeVertexNormals();
    }
  }

  function setTint(color) {
    for (const m of materials) m.emissive?.set(color);
  }

  return { root, animate, setTint, sword, sheathed, realistic: true };
}
