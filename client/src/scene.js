// Todo lo visual del mundo: renderizador, cámara, cielo, luz y el mapa.

import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAP_BOXES, MAP_SIZE, TREES, COLLIDERS } from '../../shared/map.js';
import { getTextures } from './textures.js';

// Posición del sol: altura y orientación en grados
const SUN_ELEVATION = 38;
const SUN_AZIMUTH = 135;
const FOG_COLOR = new THREE.Color('#c3d1dc');

export function createView(container) {
  // --- Renderizador ---
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // "Tone mapping" ACES: convierte la luz a colores de pantalla como lo haría una cámara de cine
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(FOG_COLOR, 35, 170); // la niebla esconde el final del mundo

  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 600);

  const textures = getTextures();
  const sky = addSkyAndLight(scene, renderer);
  const cameraColliders = addMap(scene, textures, renderer);
  // Los árboles también acercan la cámara: si no, una copa podría taparte el personaje
  cameraColliders.push(...addVegetation(scene, textures));

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  return {
    scene,
    camera,
    renderer,
    cameraColliders, // objetos contra los que choca la cámara (muros, cajas…)
    render: (timeSeconds = 0) => {
      sky.material.uniforms.time.value = timeSeconds; // las nubes se desplazan
      renderer.render(scene, camera);
    },
  };
}

// ---------------- Cielo y luz ----------------
function addSkyAndLight(scene, renderer) {
  const sunDir = new THREE.Vector3().setFromSphericalCoords(
    1,
    THREE.MathUtils.degToRad(90 - SUN_ELEVATION),
    THREE.MathUtils.degToRad(SUN_AZIMUTH),
  );

  // Cielo físico (modelo de Preetham, incluido en Three.js): color según la posición del sol
  const sky = new Sky();
  sky.scale.setScalar(1000);
  const u = sky.material.uniforms;
  u.turbidity.value = 3;
  u.rayleigh.value = 1.2;
  u.mieCoefficient.value = 0.004;
  u.mieDirectionalG.value = 0.8;
  u.sunPosition.value.copy(sunDir);

  // Iluminación ambiental realista: "fotografiamos" el cielo y lo usamos como luz que llega
  // de todas direcciones (environment map). Así las sombras no quedan negras.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(sky);
  u.showSunDisc.value = 0;
  scene.environment = pmrem.fromScene(envScene).texture;
  scene.environmentIntensity = 0.55;
  u.showSunDisc.value = 1;
  pmrem.dispose();
  scene.add(sky);

  // Sol: luz direccional cálida que proyecta sombras
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.6);
  sun.position.copy(sunDir).multiplyScalar(60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = MAP_SIZE / 2 + 6;
  Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 150 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  // Un toque de luz rebotada: azulada desde arriba y verdosa desde el suelo
  scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x4a5a2a, 0.35));
  return sky;
}

// ---------------- Mapa: suelo y construcciones ----------------

// Por defecto una BoxGeometry estira la textura entera sobre cada cara, así que un muro de
// 60 m quedaría con ladrillos gigantes. Aquí reescalamos las coordenadas UV de cada cara para
// que la textura se repita cada "metersPerTile" metros, sea cual sea el tamaño de la caja.
function boxWithWorldUVs(w, h, d, metersPerTile) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  // Orden de caras de BoxGeometry: +X, -X, +Y, -Y, +Z, -Z (4 vértices cada una)
  const spans = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let face = 0; face < 6; face++) {
    const [su, sv] = spans[face];
    for (let i = 0; i < 4; i++) {
      const idx = face * 4 + i;
      uv.setXY(idx, (uv.getX(idx) * su) / metersPerTile, (uv.getY(idx) * sv) / metersPerTile);
    }
  }
  return geo;
}

function createMaterials(t) {
  // bumpMap = la propia textura: las zonas oscuras (juntas, grietas) parecen hundidas
  return {
    stone: { tile: 2.5, mat: new THREE.MeshStandardMaterial({ map: t.stone, bumpMap: t.stone, bumpScale: 3, roughness: 0.95 }) },
    brick: { tile: 2, mat: new THREE.MeshStandardMaterial({ map: t.brick, bumpMap: t.brick, bumpScale: 3, roughness: 0.9 }) },
    plaster: { tile: 3, mat: new THREE.MeshStandardMaterial({ map: t.plaster, bumpMap: t.plaster, bumpScale: 2, roughness: 0.95 }) },
    wood: { tile: null, mat: new THREE.MeshStandardMaterial({ map: t.wood, bumpMap: t.wood, bumpScale: 2, roughness: 0.8 }) },
  };
}

function addMap(scene, textures, renderer) {
  const materials = createMaterials(textures);
  const cameraColliders = [];

  // Suelo: un plano enorme (más grande que el patio) para que fuera de las murallas siga habiendo campo
  textures.grass.repeat.set(100, 100);
  textures.grass.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  for (const b of MAP_BOXES) {
    if (b.ground) continue; // el suelo ya lo dibuja el plano
    const m = materials[b.material] ?? materials.stone;
    const geo = m.tile ? boxWithWorldUVs(b.w, b.h, b.d, m.tile) : new THREE.BoxGeometry(b.w, b.h, b.d);
    const mesh = new THREE.Mesh(geo, m.mat);
    mesh.position.set(b.x, b.y, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    cameraColliders.push(mesh);
  }

  // Almenas sobre las murallas (solo decoración)
  const merlonGeo = boxWithWorldUVs(1, 0.6, 1.2, 2.5);
  const merlons = [];
  for (let i = -30; i <= 30; i += 2) {
    merlons.push([i, -30.5], [i, 30.5], [-30.5, i], [30.5, i]);
  }
  const merlonMesh = new THREE.InstancedMesh(merlonGeo, materials.stone.mat, merlons.length);
  const m4 = new THREE.Matrix4();
  merlons.forEach(([x, z], i) => merlonMesh.setMatrixAt(i, m4.makeTranslation(x, 3.8, z)));
  merlonMesh.castShadow = true;
  merlonMesh.receiveShadow = true;
  scene.add(merlonMesh);

  return cameraColliders;
}

// ---------------- Vegetación ----------------

function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

// Deforma un poco cada vértice según su posición: las copas dejan de ser esferas perfectas.
// (Usamos una función de la posición para que los vértices compartidos se muevan igual.)
function jitter(geo, amount) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
    const k = 1 + (n - Math.floor(n) - 0.5) * amount;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

function addVegetation(scene, textures) {
  // Árboles de dentro del patio (los mismos que usa el servidor para colisiones) + bosque exterior
  const rand = seeded(99);
  const forest = [...TREES];
  for (let i = 0; i < 320; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 36 + Math.pow(rand(), 0.7) * 110;
    forest.push({
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      kind: rand() < 0.5 ? 'oak' : 'pine',
      height: 4 + rand() * 4,
      rotation: rand() * Math.PI * 2,
    });
  }
  const treeMeshes = addTrees(scene, textures, forest, rand);
  addGrassTufts(scene, textures, rand);
  addRocksAndBushes(scene, textures, rand);
  return treeMeshes;
}

// Usamos InstancedMesh: una sola geometría dibujada cientos de veces en una única llamada a la
// GPU. Es muchísimo más rápido que crear un Mesh por árbol.
function addTrees(scene, textures, trees, rand) {
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 1, 8, 1).translate(0, 0.5, 0);
  const bark = textures.bark.clone();
  bark.repeat.set(1, 3);
  const trunkMat = new THREE.MeshStandardMaterial({ map: bark, roughness: 1 });

  const blobGeo = jitter(new THREE.IcosahedronGeometry(1, 2), 0.35);
  const coneGeo = jitter(new THREE.ConeGeometry(1, 1, 10, 2).translate(0, 0.5, 0), 0.12);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });

  const oaks = trees.filter((t) => t.kind === 'oak');
  const pines = trees.filter((t) => t.kind === 'pine');
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
  const blobs = new THREE.InstancedMesh(blobGeo, leafMat, oaks.length * 4);
  const cones = new THREE.InstancedMesh(coneGeo, leafMat, pines.length * 4);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let ti = 0, bi = 0, ci = 0;

  for (const t of trees) {
    const trunkH = t.kind === 'oak' ? t.height * 0.55 : t.height * 0.35;
    const girth = 0.8 + t.height * 0.08;
    dummy.position.set(t.x, 0, t.z);
    dummy.rotation.set(0, t.rotation, 0);
    dummy.scale.set(girth, trunkH, girth);
    dummy.updateMatrix();
    trunks.setMatrixAt(ti++, dummy.matrix);

    if (t.kind === 'oak') {
      // Copa: 4 "bolas" de hojas alrededor de la punta del tronco
      const r = t.height * 0.3;
      for (let k = 0; k < 4; k++) {
        const a = t.rotation + k * 2.1;
        const off = k === 0 ? 0 : r * 0.6;
        dummy.position.set(t.x + Math.cos(a) * off, trunkH + r * (k === 0 ? 0.9 : 0.5), t.z + Math.sin(a) * off);
        dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        dummy.scale.setScalar(r * (k === 0 ? 1 : 0.75));
        dummy.updateMatrix();
        blobs.setMatrixAt(bi, dummy.matrix);
        blobs.setColorAt(bi++, color.setHSL(0.25 + rand() * 0.06, 0.45 + rand() * 0.15, 0.2 + rand() * 0.08));
      }
    } else {
      // Pino: 4 conos apilados, cada uno más estrecho
      for (let k = 0; k < 4; k++) {
        const r = t.height * 0.27 * (1 - k * 0.2);
        dummy.position.set(t.x, trunkH * 0.7 + k * t.height * 0.19, t.z);
        dummy.rotation.set(0, rand() * 3, 0);
        dummy.scale.set(r, t.height * 0.36, r);
        dummy.updateMatrix();
        cones.setMatrixAt(ci, dummy.matrix);
        cones.setColorAt(ci++, color.setHSL(0.33 + rand() * 0.05, 0.4 + rand() * 0.15, 0.13 + rand() * 0.06));
      }
    }
  }

  for (const mesh of [trunks, blobs, cones]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere(); // necesario para que el rayo de la cámara pueda detectarlos
    scene.add(mesh);
  }
  return [trunks, blobs, cones];
}

// ¿Este punto (x, z) cae dentro de algo sólido? (para no poner hierba dentro de un muro)
function insideCollider(x, z, margin = 0.3) {
  return COLLIDERS.some((b) => b.h < 50 && b.y > -0.4 &&
    Math.abs(b.x - x) < b.w / 2 + margin && Math.abs(b.z - z) < b.d / 2 + margin);
}

// Matas de hierba: tres planos cruzados con una textura transparente de briznas
function addGrassTufts(scene, textures, rand) {
  const planes = [0, 1, 2].map((i) =>
    new THREE.PlaneGeometry(0.7, 0.5).translate(0, 0.25, 0).rotateY((i * Math.PI) / 3));
  const geo = mergeGeometries(planes);
  // Normales hacia arriba: así la mata se ilumina igual que el suelo y no "brilla" de lado
  const n = geo.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);

  const mat = new THREE.MeshStandardMaterial({
    map: textures.grassBlades, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1,
  });
  const count = 7000;
  const tufts = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let placed = 0;
  while (placed < count) {
    // 70 % dentro del patio y el resto fuera, alrededor de las murallas
    const inside = placed < count * 0.7;
    const range = inside ? MAP_SIZE / 2 - 0.8 : 70;
    const x = (rand() * 2 - 1) * range;
    const z = (rand() * 2 - 1) * range;
    if (!inside && Math.abs(x) < 31.5 && Math.abs(z) < 31.5) continue;
    if (insideCollider(x, z)) continue;
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    const s = 0.4 + rand() * 0.6;
    dummy.scale.set(s, s * (0.7 + rand() * 0.5), s);
    dummy.updateMatrix();
    tufts.setMatrixAt(placed, dummy.matrix);
    // el color de cada instancia se multiplica por la textura: tonos algo más oscuros y variados
    const v = rand();
    tufts.setColorAt(placed, color.setRGB(0.5 + v * 0.25, 0.6 + v * 0.2, 0.35 + rand() * 0.15));
    placed++;
  }
  tufts.receiveShadow = true;
  scene.add(tufts);
}

// Piedras sueltas y arbustos (decorativos: no chocan)
function addRocksAndBushes(scene, textures, rand) {
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const rockGeo = jitter(new THREE.DodecahedronGeometry(1, 1), 0.4);
  const rockMat = new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 1, flatShading: true });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 140);
  for (let i = 0; i < rocks.count; i++) {
    let x, z;
    do {
      x = (rand() * 2 - 1) * 80;
      z = (rand() * 2 - 1) * 80;
    } while (insideCollider(x, z, 0.6));
    const s = 0.12 + rand() * 0.35;
    dummy.position.set(x, s * 0.2, z);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.scale.set(s * (1 + rand()), s, s * (1 + rand()));
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.castShadow = rocks.receiveShadow = true;
  scene.add(rocks);

  // Arbustos pegados a las murallas por dentro
  const bushGeo = jitter(new THREE.IcosahedronGeometry(1, 2), 0.4);
  const bushMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, 70);
  for (let i = 0; i < bushes.count; i++) {
    const side = Math.floor(rand() * 4);
    const along = (rand() * 2 - 1) * 28;
    const inset = 29.2 - rand() * 0.6;
    const x = side < 2 ? along : (side === 2 ? -inset : inset);
    const z = side < 2 ? (side === 0 ? -inset : inset) : along;
    const s = 0.5 + rand() * 0.6;
    dummy.position.set(x, s * 0.5, z);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.scale.set(s * 1.3, s, s * 1.3);
    dummy.updateMatrix();
    bushes.setMatrixAt(i, dummy.matrix);
    bushes.setColorAt(i, color.setHSL(0.27 + rand() * 0.05, 0.45, 0.18 + rand() * 0.07));
  }
  bushes.castShadow = bushes.receiveShadow = true;
  scene.add(bushes);
}
