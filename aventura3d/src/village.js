// Dibuja la Aldea de Halmar (casas, pozo, farolas, cartel, cajas...) a partir de los datos de
// world-data.js, con texturas fotográficas: yeso, piedra, madera y tejas.
// (Los caminos los pinta el material del terreno: ver terrain-material.js.)

import * as THREE from 'three';
import { WORLD } from './sim/world-data.js';
import { terrainHeight } from './sim/terrain.js';
import { pbrMaterial, worldBoxUVs } from './assets.js';
import { getTextures } from './textures.js';

function shadowed(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Caja con las UV en metros (la textura mantiene su tamaño real)
function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = shadowed(new THREE.Mesh(worldBoxUVs(new THREE.BoxGeometry(w, h, d), w, h, d), material));
  m.position.set(x, y, z);
  return m;
}

// Material PBR cuya textura se repite cada "meters" metros (para geometrías con UV en metros)
function metric(set, meters, opts = {}) {
  const r = 1 / meters;
  return pbrMaterial(set, { repeat: [r, r], ...opts });
}

// Devuelve { setNight }: setNight(0..1) enciende farolas y ventanas al anochecer
export function addVillage(scene, sets) {
  const lamps = [];
  const M = {
    stone: metric(sets.stone, 2.2, { normalScale: 1.3 }),
    wood: metric(sets.wood, 1.6),
    darkWood: metric(sets.wood, 1.6, { color: '#6b4a33' }),
    iron: new THREE.MeshStandardMaterial({ color: '#2a2f3a', roughness: 0.45, metalness: 0.8 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#1c2635', roughness: 0.05, metalness: 0, clearcoat: 1, emissive: '#ffb860', emissiveIntensity: 0.18 }),
    glow: new THREE.MeshStandardMaterial({ color: '#ffe2a0', emissive: '#ffc070', emissiveIntensity: 2.5 }),
  };

  for (const h of WORLD.houses) buildHouse(scene, h, sets, M);

  for (const p of WORLD.props) {
    const g = new THREE.Group();
    g.position.set(p.x, terrainHeight(p.x, p.z), p.z);
    switch (p.type) {
      case 'well': {
        const ringMat = pbrMaterial(sets.stone, { repeat: [3, 0.5], normalScale: 1.4, side: THREE.DoubleSide });
        const ring = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.9, 24, 1, true), ringMat));
        ring.position.y = 0.45;
        const rim = shadowed(new THREE.Mesh(new THREE.TorusGeometry(1.13, 0.11, 8, 28), ringMat));
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.9;
        const water = new THREE.Mesh(new THREE.CircleGeometry(1.05, 24), new THREE.MeshStandardMaterial({ color: '#0f2230', roughness: 0.02 }));
        water.rotation.x = -Math.PI / 2;
        water.position.y = 0.45;
        g.add(ring, rim, water);
        for (const s of [-1, 1]) g.add(box(0.14, 2.3, 0.14, M.darkWood, s * 1.05, 1.15, 0));
        g.add(box(2.4, 0.1, 0.1, M.darkWood, 0, 2.2, 0));
        const roof = shadowed(new THREE.Mesh(prismGeometry(1.9, 0.75, 2.7), metric(sets.roof, 1.2)));
        roof.rotation.y = Math.PI / 2;
        roof.position.y = 2.25;
        g.add(roof);
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.4, 4), M.darkWood);
        rope.position.y = 1.5;
        g.add(rope, box(0.25, 0.25, 0.25, M.wood, 0, 0.8, 0));
        break;
      }
      case 'lamp': {
        const post = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.8, 10), M.iron));
        post.position.y = 1.4;
        g.add(post, box(0.34, 0.06, 0.34, M.iron, 0, 2.82, 0), box(0.24, 0.3, 0.24, M.glow, 0, 2.62, 0), box(0.32, 0.05, 0.32, M.iron, 0, 2.44, 0));
        // luz cálida que se enciende al anochecer
        const light = new THREE.PointLight(0xffb36b, 0, 16, 1.8);
        light.position.y = 2.6;
        g.add(light);
        lamps.push(light);
        break;
      }
      case 'sign': {
        const post = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2, 8), M.darkWood));
        post.position.y = 1;
        const face = signMaterial(p.text);
        const board = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.6, 0.08), [M.wood, M.wood, M.wood, M.wood, face, face]));
        board.position.y = 1.75;
        g.add(post, board);
        break;
      }
      case 'crate':
        g.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: getTextures().crate, roughness: 0.85 }))));
        g.children[0].position.y = 0.5;
        g.rotation.y = (p.x * 7 + p.z) % 0.4;
        break;
      case 'barrel': {
        const barrel = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 18), pbrMaterial(sets.wood, { repeat: [2, 1], color: '#a4775a' })));
        barrel.position.y = 0.53;
        g.add(barrel);
        for (const y of [0.18, 0.88]) {
          const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.025, 6, 24), M.iron);
          hoop.rotation.x = Math.PI / 2;
          hoop.position.y = y;
          g.add(hoop);
        }
        break;
      }
      case 'anvil':
        g.add(box(0.35, 0.45, 0.3, M.darkWood, 0, 0.22, 0));
        g.add(box(0.8, 0.2, 0.32, M.iron, 0, 0.55, 0), box(0.4, 0.12, 0.22, M.iron, 0, 0.4, 0));
        break;
      case 'bench': addBench(g, M, box, shadowed); break;
    }
    scene.add(g);
  }
  return {
    setNight(night) {
      for (const l of lamps) l.intensity = night * 9;
      M.glow.emissiveIntensity = 0.25 + night * 3;
      M.glass.emissiveIntensity = 0.12 + night * 1.6;
    },
  };
}

// El banco donde Bram enseña lo que vende: tablero, patas, un carcaj, una cota doblada y un barrilito
function addBench(g, M, box, shadowed) {
  g.add(box(2, 0.1, 0.8, M.wood, 0, 0.85, 0));
  for (const x of [-0.88, 0.88]) for (const z of [-0.3, 0.3]) g.add(box(0.1, 0.8, 0.1, M.darkWood, x, 0.4, z));
  g.add(box(1.7, 0.06, 0.6, M.darkWood, 0, 0.25, 0));
  const put = (geo, mat, x, y, z) => { const m = shadowed(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); g.add(m); return m; };
  const quiver = put(new THREE.CylinderGeometry(0.1, 0.075, 0.55, 12), M.darkWood, -0.6, 0.99, 0.05);
  quiver.rotation.z = Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const shaft = put(new THREE.CylinderGeometry(0.009, 0.009, 0.75, 5), M.wood, -0.45, 0.97 + (i % 2) * 0.05, 0.01 + i * 0.03);
    shaft.rotation.z = Math.PI / 2;
  }
  g.add(box(0.5, 0.12, 0.42, M.iron, 0.12, 0.96, 0), box(0.42, 0.06, 0.36, M.iron, 0.12, 1.05, 0));
  put(new THREE.CylinderGeometry(0.15, 0.15, 0.32, 14), M.darkWood, 0.68, 1.06, 0.05);
}

// Prisma triangular (tejado a dos aguas): base "width", altura "height", largo "length" (eje Z)
function prismGeometry(width, height, length) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
  geo.translate(0, 0, -length / 2);
  return geo;
}

// Tejado a dos aguas con UV en metros en sus dos faldones
function roofGeometry(span, rise, length) {
  const geo = new THREE.BufferGeometry();
  const hw = span / 2;
  const hl = length / 2;
  const slopeLen = Math.hypot(hw, rise);
  // dos planos inclinados (y los dos hastiales los pone la pared)
  const v = [
    -hw, 0, -hl, 0, rise, -hl, 0, rise, hl, -hw, 0, hl, // faldón izquierdo
    hw, 0, hl, 0, rise, hl, 0, rise, -hl, hw, 0, -hl,   // faldón derecho
  ];
  const uv = [0, 0, slopeLen, 0, slopeLen, length, 0, length, 0, 0, slopeLen, 0, slopeLen, length, 0, length];
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6]); // caras mirando hacia fuera
  geo.computeVertexNormals();
  return geo;
}

function buildHouse(scene, h, sets, M) {
  const g = new THREE.Group();
  const base = terrainHeight(h.x, h.z);
  g.position.set(h.x, base, h.z);

  const plaster = metric(sets.plaster, 2.5, { color: h.wall });
  const walls = box(h.w, h.h, h.d, plaster, 0, h.h / 2, 0);
  g.add(walls);
  g.add(box(h.w + 0.14, 0.6, h.d + 0.14, M.stone, 0, 0.25, 0)); // zócalo de piedra

  // entramado de madera
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) g.add(box(0.2, h.h, 0.2, M.darkWood, (sx * h.w) / 2, h.h / 2, (sz * h.d) / 2));
  }
  g.add(box(h.w + 0.1, 0.18, 0.2, M.darkWood, 0, h.h - 0.09, h.d / 2));
  g.add(box(h.w + 0.1, 0.18, 0.2, M.darkWood, 0, h.h - 0.09, -h.d / 2));
  g.add(box(0.2, 0.18, h.d + 0.1, M.darkWood, h.w / 2, h.h - 0.09, 0));
  g.add(box(0.2, 0.18, h.d + 0.1, M.darkWood, -h.w / 2, h.h - 0.09, 0));

  // tejado de tejas, con la cumbrera a lo largo del lado más largo
  const along = h.w >= h.d ? 'x' : 'z';
  const span = along === 'x' ? h.d : h.w;
  const length = along === 'x' ? h.w : h.d;
  const roofMat = metric(sets.roof, 1.4, { color: h.roof, side: THREE.DoubleSide, normalScale: 1.4 });
  const roof = shadowed(new THREE.Mesh(roofGeometry(span + 0.9, 1.7, length + 0.8), roofMat));
  if (along === 'x') roof.rotation.y = Math.PI / 2;
  roof.position.y = h.h;
  g.add(roof);
  const gable = shadowed(new THREE.Mesh(prismGeometry(span, 1.55, length - 0.05), plaster));
  if (along === 'x') gable.rotation.y = Math.PI / 2;
  gable.position.y = h.h;
  g.add(gable);
  // cumbrera de madera
  g.add(box(along === 'x' ? length + 0.9 : 0.18, 0.16, along === 'x' ? 0.18 : length + 0.9, M.darkWood, 0, h.h + 1.72, 0));

  if (h.chimney) {
    const cx = along === 'x' ? h.w * 0.25 : 0.5;
    const cz = along === 'x' ? 0.5 : h.d * 0.25;
    g.add(box(0.7, 2.6, 0.7, M.stone, cx, h.h + 1.3, cz));
  }

  // puerta y ventanas
  const faces = {
    n: { x: 0, z: -h.d / 2, ry: Math.PI, len: h.w },
    s: { x: 0, z: h.d / 2, ry: 0, len: h.w },
    e: { x: h.w / 2, z: 0, ry: Math.PI / 2, len: h.d },
    w: { x: -h.w / 2, z: 0, ry: -Math.PI / 2, len: h.d },
  };
  for (const [side, f] of Object.entries(faces)) {
    const face = new THREE.Group();
    face.position.set(f.x, 0, f.z);
    face.rotation.y = f.ry;
    if (side === h.door) {
      face.add(box(1.3, 2.15, 0.12, M.darkWood, 0, 1.08, 0.03));
      face.add(box(1.0, 1.92, 0.1, M.wood, 0, 0.98, 0.07));
      face.add(box(0.08, 0.08, 0.08, new THREE.MeshStandardMaterial({ color: '#c9a25a', metalness: 0.9, roughness: 0.35 }), 0.33, 1.0, 0.14));
      face.add(box(1.5, 0.15, 0.6, M.stone, 0, 0.07, 0.32));
    } else {
      const count = f.len > 5.5 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const wx = count === 1 ? 0 : (i === 0 ? -1 : 1) * f.len * 0.22;
        face.add(box(0.95, 0.85, 0.08, M.darkWood, wx, 1.55, 0.03));
        face.add(box(0.75, 0.65, 0.06, M.glass, wx, 1.55, 0.07));
        face.add(box(0.05, 0.65, 0.1, M.darkWood, wx, 1.55, 0.09));
        face.add(box(0.75, 0.05, 0.1, M.darkWood, wx, 1.55, 0.09));
        face.add(box(1.0, 0.08, 0.22, M.darkWood, wx, 1.1, 0.11));
        // jardinera con flores bajo la ventana
        face.add(box(0.8, 0.16, 0.2, M.wood, wx, 1.0, 0.2));
        for (let k = 0; k < 4; k++) {
          const flower = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: ['#6b2f35', '#7d6a47', '#8f8c84', '#4d3a42'][(k + i) % 4], roughness: 0.8 }));
          flower.position.set(wx - 0.3 + k * 0.2, 1.13, 0.2);
          face.add(flower);
        }
      }
    }
    g.add(face);
  }
  scene.add(g);
}

// Tablón del cartel con el texto pintado
function signMaterial(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 180;
  const ctx = canvas.getContext('2d', { willReadFrequently: true }); // en memoria normal: ver textures.js
  ctx.fillStyle = '#7a5236';
  ctx.fillRect(0, 0, 512, 180);
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = `rgba(40,20,10,${0.1 + Math.random() * 0.15})`;
    ctx.beginPath();
    const y = Math.random() * 180;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + 6, 340, y - 6, 512, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#3e2614';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 500, 168);
  ctx.fillStyle = '#f1e3c4';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 92, 470);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
}
