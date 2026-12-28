// La Aldea de Halmar: casas con interior, huertos, farolas, embarcadero y humo de las chimeneas.
//   sim/village-data.js   qué hay y dónde (para cambiar la aldea, edita ese archivo)
//   sim/village.js        con qué se choca
//   village-house.js, village-furniture.js, village-yard.js   cómo se dibuja cada cosa
// (Los caminos los pinta el material del terreno: ver terrain-material.js.)

import * as THREE from 'three';
import { WORLD } from './sim/world-data.js';
import { HOUSES, FIRES, PIER, WALL_CHART } from './sim/village-data.js';
import { HAMLETS } from './sim/hamlets-data.js';
import { houseBase, houseAt, doorPoint, DOOR, DOOR_HEIGHT, FLOOR, WALL } from './sim/village.js';
import { terrainHeight } from './sim/terrain.js';
import { pbrMaterial } from './assets.js';
import { getTextures } from './textures.js';
import { Batch, tinted } from './batch.js';
import { buildHouse } from './village-house.js';
import { BUILD, STOCK } from './village-furniture.js';
import { addYard, addPier, addBridge, buildBoat } from './village-yard.js';
import { createSmoke } from './smoke.js';
import { createHomes, litGlass, windowsIn } from './village-homes.js';
import { skipWhenHidden, still } from './views/asleep.js';
import { createWallChart } from './views/wall-chart.js';

const INSIDE_SEEN = 26;  // los muebles se dibujan a esta distancia de la casa, si la puerta deja verlos
// Sacos del granero según las marcas del grupo: lo que queda de harina se ve
export const flourLeft = (flags) => (flags.has('barco:hablado') ? 'lleno' : flags.has('aldea:saqueada') ? 'falta' : 'poco');
const DOOR_SEEN = 180;   // la hoja de una puerta, más lejos, no llega a verse
const HAMLET_SEEN = 520; // un caserío más lejos que esto no se dibuja: la bruma ya se lo ha tragado
const RAIN_LIGHT = 0.35;  // con el cielo cerrado se enciende algo dentro, aunque sea de día
const DOOR_OPENS = 2.6;  // la puerta se abre al acercarse alguien

// Tintes (batch.js) de una foto: se repite cada "meters" metros y lleva su color. Los que tienen el mismo relieve comparten
// material, y con él la malla: las casas de un sitio piden una docena de dibujos, sean de los colores que sean.
function createTints() {
  const bases = new Map();
  return (set, meters, { color, normalScale = 1, side = THREE.FrontSide } = {}) => {
    const k = `${set.map.uuid} ${normalScale} ${side}`;
    if (!bases.has(k)) bases.set(k, pbrMaterial(set, { normalScale, side, vertexColors: true }));
    return tinted(bases.get(k), meters, color);
  };
}

export function addVillage(scene, sets) {
  const metric = createTints();
  const M = {
    stone: metric(sets.stone, 2.2, { normalScale: 1.3 }),
    wellStone: pbrMaterial(sets.stone, { repeat: [3, 0.5], normalScale: 1.4, side: THREE.DoubleSide }),
    wood: metric(sets.wood, 1.6),
    darkWood: metric(sets.wood, 1.6, { color: '#6b4a33' }),
    planks: metric(sets.wood, 1.3, { color: new THREE.Color('#a59a88').multiplyScalar(1.7) }),
    floor: metric(sets.wood, 1.8, { color: new THREE.Color('#a08468').multiplyScalar(1.6) }),
    hull: metric(sets.wood, 1.2, { color: new THREE.Color('#8f8272').multiplyScalar(1.7), side: THREE.DoubleSide }),
    straw: metric(sets.wood, 0.5, { color: new THREE.Color('#b59c5e').multiplyScalar(2.4) }),
    bark: metric(sets.bark, 0.8),
    soil: metric(sets.dirt, 1.5, { color: '#8a7766' }),
    roof: metric(sets.roof, 1.4, { color: '#7d6a5c', normalScale: 1.4 }),
    iron: new THREE.MeshStandardMaterial({ color: '#2a2f3a', roughness: 0.45, metalness: 0.8 }),
    crate: new THREE.MeshStandardMaterial({ map: getTextures().crate, roughness: 0.85 }),
    glass: litGlass(new THREE.MeshPhysicalMaterial({ color: '#1c2635', roughness: 0.05, metalness: 0, clearcoat: 1, emissive: '#ffb860', emissiveIntensity: 0.18 })),
    pane: new THREE.MeshStandardMaterial({ color: '#20262c', roughness: 0.2, emissive: '#b9c8d2', emissiveIntensity: 1 }), // el cristal visto desde dentro
    glow: new THREE.MeshStandardMaterial({ color: '#ffe2a0', emissive: '#ffc070', emissiveIntensity: 2.5 }),
    fire: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.85, 0.14) }),
    net: new THREE.MeshStandardMaterial({ map: netTexture(), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1 }),
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
  };
  const WALLS = { yeso: [sets.plaster, 2.5], piedra: [sets.stone, 2], tabla: [sets.wood, 1.5] };
  const ROOFS = { teja: [sets.roof, 1.4, { normalScale: 1.4 }], paja: [sets.wood, 0.42, { normalScale: 1.6 }], tabla: [sets.wood, 1.2, {}] };
  // la foto de la madera es muy oscura: para que se vea el color de los datos hay que aclararla
  const tint = (set, c) => new THREE.Color(c).multiplyScalar(set === sets.wood ? 2.6 : set === sets.stone || set === sets.roof ? 1.35 : 1);
  const outside = new Batch(M.paint);
  const inside = new Batch(M.paint);
  const chimneys = [];
  const doors = createDoors(scene, M);
  let wallChart = null; // la carta terminada (views/wall-chart.js)
  const stock = {}; // lo que hay en el granero en cada caso: solo se ve uno

  // cada caserío, en un grupo: de lejos se esconde entero. Los de Halmar van sueltos
  const towns = new Map(HAMLETS.map((t) => [t.id, skipWhenHidden(still(new THREE.Group()))]));
  for (const g of towns.values()) scene.add(g);
  const placeOf = (o) => towns.get(o.town) ?? scene;
  // Lo de fuera de un caserío (sus casas y su patio) va junto en unas pocas mallas, una por material: suelto costaría cuatro
  // veces más dibujarlo. Lo de Halmar, igual
  const shells = new Map(HAMLETS.map((t) => [t.id, new Batch(M.paint)]));

  // ---------------- Casas ----------------
  const houses = HOUSES.map((h) => {
    const y = houseBase(h);
    const scene = placeOf(h);
    const shell = shells.get(h.town) ?? outside;
    const W = metric(WALLS[h.wall[0]][0], WALLS[h.wall[0]][1], { color: tint(WALLS[h.wall[0]][0], h.wall[1]) });
    const [set, meters, extra] = ROOFS[h.roof[0]];
    const R = metric(set, meters, { color: tint(set, h.roof[1]), ...extra });
    chimneys.push(...buildHouse(shell, inside, h, M, W, R, y));
    const furnish = ([type, x, z, turn, color]) => {
      inside.at(h.x + x, y + FLOOR, h.z + z, (turn * Math.PI) / 2);
      BUILD[type](inside, M, h.h - FLOOR, color);
    };
    const drafts = h.id === WALL_CHART.house ? h.inside.filter(([t]) => t === 'mapa') : []; // va aparte: se quita al final
    h.inside.filter((f) => !drafts.includes(f)).forEach(furnish);
    if (shell === outside) outside.castApart();
    const rooms = skipWhenHidden(still(inside.build({ shadow: false })));
    scene.add(rooms);
    if (drafts.length) {
      drafts.forEach(furnish);
      const old = still(inside.build({ shadow: false }));
      rooms.add(old);
      const at = [h.x + WALL_CHART.x, y + FLOOR + WALL_CHART.y, h.z + WALL_CHART.z];
      wallChart = createWallChart(inside.at(...at, Math.PI), M, rooms, old, ...at);
    }
    if (h.id === 'granero') {
      for (const [k, build] of Object.entries(STOCK)) {
        build(inside.at(h.x, y + FLOOR, h.z));
        rooms.add(stock[k] = still(inside.build({ shadow: false })));
      }
    }
    const [type, fx, fz, turn] = h.inside.find(([t]) => FIRES.includes(t));
    const out = type === 'farol' ? 0 : 0.6; // la luz sale un poco por delante del fuego
    const fire = new THREE.Vector3(h.x + fx + Math.sin((turn * Math.PI) / 2) * out, y + (type === 'farol' ? 2 : 1), h.z + fz + Math.cos((turn * Math.PI) / 2) * out);
    return { h, rooms, fire, door: doors.add(h, y) };
  });
  doors.build();

  // ---------------- Fuera ----------------
  const spots = addYard(outside, M);
  const front = outside.build({ shadow: 'aparte' });
  windowsIn(front, M.glass); // las de Halmar, siempre encendidas
  scene.add(still(front));
  const homes = new Map(); // quién hay en cada casa de cada caserío: sus luces y sus puertas
  const hamletLamps = HAMLETS.flatMap((t) => {
    const lights = addYard(shells.get(t.id), M, t.id);
    const outer = shells.get(t.id).build({ shadow: 'aparte' });
    const own = houses.filter((s) => s.h.town === t.id);
    homes.set(t.id, createHomes(t.id, own, windowsIn(outer, M.glass, own.map((s) => s.h))));
    towns.get(t.id).add(still(outer));
    return lights;
  });
  addBridge(outside, M);
  const pierLamps = addPier(outside, M);
  scene.add(still(outside.build({ shadow: 'aparte' })));
  const boats = PIER.boats.map((B, i) => {
    buildBoat(outside, M, B);
    const g = outside.build();
    g.position.set(B.x, 0, B.z);
    g.rotation.order = 'YXZ';
    g.rotation.y = B.turn;
    scene.add(g);
    return { g, t: i * 2.1, size: B.mast ? 0.6 : 1 };
  });
  for (const p of WORLD.props) if (p.type === 'sign') addSignText(placeOf(p), p);
  const smoke = createSmoke(scene, chimneys);

  // Luces: las farolas y UNA para los interiores, que está siempre en la casa que tengas más cerca
  // (cada luz de más la pagan todos los objetos de la isla)
  const lamps = spots.map(([x, y, z]) => {
    const l = new THREE.PointLight(0xffb36b, 0, 16, 1.8);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  });
  const hearth = new THREE.PointLight(0xff9a55, 0, 11, 1.5);
  scene.add(hearth);
  let night = 0;
  let gloom = 0; // lo que oscurece la lluvia, poco a poco

  return {
    hearth, // la aprovechan también las hogueras (views/fires-view.js)
    wallChart,
    homes, // para las pruebas
    get night() { return night; },
    setNight(n) {
      night = n;
      for (const l of lamps) l.intensity = n * 9;
      M.glow.emissiveIntensity = 0.25 + n * 3;
      M.pane.emissiveIntensity = 0.95 - n * 0.9;
    },
    showAll() { for (const g of towns.values()) g.visible = true; for (const s of houses) s.rooms.visible = true; doors.showAll(); for (const g of Object.values(stock)) g.visible = true; wallChart.showAll(); },
    // people: posiciones de quienes abren puertas (jugadores y vecinos). session: la partida. rain: ¿caen gotas?
    update(dt, time, me, people, session, rain = false) {
      const left = flourLeft(session.flags);
      for (const k in stock) stock[k].visible = k === left;
      hearth.distance = 11;
      gloom += ((rain ? RAIN_LIGHT : 0) - gloom) * (1 - Math.exp(-dt * 0.8));
      M.glass.emissiveIntensity = 0.12 + Math.max(night, gloom) * 1.6;
      for (const t of HAMLETS) {
        const seen = towns.get(t.id).visible = Math.hypot(me.x - t.x, me.z - t.z) < HAMLET_SEEN;
        if (seen) homes.get(t.id).update(dt, session, rain, me);
      }
      let best = null;
      let bestD = INSIDE_SEEN;
      for (const s of houses) {
        const d = Math.hypot(me.x - s.h.x, me.z - s.h.z);
        if (d < bestD) { best = s; bestD = d; }
        s.door.update(dt, d < 80 ? people : null, d < DOOR_SEEN);
        // las ventanas son opacas desde fuera: con la puerta cerrada, dentro no hay nada que ver
        if (s.h.id === WALL_CHART.house) wallChart.update(dt, session, d < INSIDE_SEEN);
        s.rooms.visible = d < INSIDE_SEEN && (s.door.open > 0.001 || houseAt(me.x, me.z) === s.h);
      }
      // de día la farola del embarcadero no necesita luz de verdad; de noche, si no hay casa cerca, es para ella
      const pier = !best && night > 0.05 && Math.hypot(me.x + 50, me.z + 16) < 45;
      if (best) {
        hearth.position.copy(best.fire);
        const here = houseAt(me.x, me.z) === best.h ? 1 : 0.55;
        hearth.intensity = (7 + night * 5) * here * (0.88 + 0.12 * Math.sin(time * 11) * Math.sin(time * 7.3 + 1));
      } else if (pier) {
        const [x, y, z] = pierLamps[me.x > -52 ? 0 : 1];
        hearth.position.set(x, y, z);
        hearth.intensity = night * 8;
      } else {
        // en los caseríos, lo mismo: la única luz de verdad es la de la farola
        const lamp = night > 0.05 && hamletLamps.find(([x, , z]) => Math.hypot(me.x - x, me.z - z) < 45);
        if (lamp) { hearth.position.set(...lamp); hearth.distance = 16; }
        hearth.intensity = lamp ? night * 9 : 0;
      }
      for (const b of boats) {
        const t = time * 0.9 + b.t;
        b.g.position.y = Math.sin(t) * 0.05 * b.size;
        b.g.rotation.z = Math.sin(t * 0.8 + 1) * 0.035 * b.size;
        b.g.rotation.x = Math.sin(t * 0.6) * 0.018 * b.size;
      }
      smoke.update(time, 1 - night);
    },
  };
}

// Las hojas de todas las puertas: son iguales salvo el color, así que se dibujan de una vez (InstancedMesh). Cada una gira
// sobre un lado y se abre hacia dentro
function createDoors(scene, M) {
  const [w, hh] = [DOOR - 0.1, DOOR_HEIGHT - FLOOR - 0.06];
  const b = new Batch(M.paint);
  const piece = () => { const [mesh] = b.build().children; return [mesh.geometry, mesh.material]; };
  for (let i = 0; i < 5; i++) b.box(w / 5 - 0.012, hh, 0.06, '#ffffff', (w / 5) * (i + 0.5), hh / 2, 0);
  const leaf = piece();
  for (const s of [-1, 1]) for (const by of [0.35, hh - 0.35]) b.box(w - 0.06, 0.13, 0.03, M.iron, w / 2, by, s * 0.04);
  const bands = piece();
  for (const s of [-1, 1]) b.ball(0.05, '#c9a25a', w - 0.12, 1, s * 0.09);
  const knobs = piece();
  const list = [];
  let meshes = [];
  const place = new THREE.Matrix4();
  const turn = new THREE.Matrix4();
  const GONE = new THREE.Matrix4().makeScale(0, 0, 0);
  function put(door) {
    if (door.shown) place.makeRotationY(door.turn).setPosition(door.x, door.y, door.z).multiply(turn.makeRotationY(door.open * 1.75).setPosition(-DOOR / 2 + 0.04, 0, 0)); // hacia dentro
    for (const m of meshes) { m.setMatrixAt(door.i, door.shown ? place : GONE); m.instanceMatrix.needsUpdate = true; }
  }
  return {
    add(h, y) {
      const at = doorPoint(h, -WALL / 2);
      const door = { i: list.length, x: at.x, y: y + FLOOR, z: at.z, turn: { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }[h.door], color: h.doorColor, open: 0, ajar: 0, shown: true }; // ajar: lo que se queda abierta sin nadie al lado (village-homes.js)
      // people: quienes la abren (null: están lejos); shown: ¿se ve desde aquí?
      door.update = (dt, people, shown) => {
        const near = !!people?.some((p) => Math.hypot(p.x - at.x, p.z - at.z) < DOOR_OPENS);
        const want = near ? 1 : door.ajar;
        const moves = people && Math.abs(want - door.open) >= 0.001;
        if (moves) door.open += (want - door.open) * (1 - Math.exp(-dt * 6));
        if (!moves && shown === door.shown) return;
        door.shown = shown;
        put(door);
      };
      list.push(door);
      return door;
    },
    build() {
      meshes = [leaf, bands, knobs].map(([geo, mat]) => {
        const m = new THREE.InstancedMesh(geo, mat, list.length);
        m.frustumCulled = false; // están por toda la isla
        m.receiveShadow = true;
        scene.add(still(m));
        return m;
      });
      meshes[0].castShadow = true; // los herrajes no asoman de la hoja
      list.forEach((d) => { meshes[0].setColorAt(d.i, new THREE.Color(d.color)); put(d); });
    },
    showAll() { for (const d of list) { d.shown = true; put(d); } },
  };
}

// Red de pesca: rombos de cuerda sobre fondo transparente
function netTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.strokeStyle = '#8f8060';
  ctx.lineWidth = 3;
  for (let i = -256; i < 512; i += 21.33) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 256, 256); ctx.moveTo(i + 256, 0); ctx.lineTo(i, 256); ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function addSignText(scene, p) {
  const y = terrainHeight(p.x, p.z) + 1.75;
  const mat = signMaterial(p.text);
  for (const s of [0, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.68, 0.58), mat);
    m.position.set(p.x, y, p.z + (s ? -0.045 : 0.045));
    m.rotation.y = s * Math.PI;
    m.receiveShadow = true;
    scene.add(still(m));
  }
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
