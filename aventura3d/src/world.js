// Construye la isla en 3D: cielo con día y noche, bruma atmosférica, terreno con texturas
// fotográficas, agua con reflejos, hierba densa, árboles, rocas, ruinas, faro, aldea e islas
// lejanas. Devuelve la física (con todos los sólidos) y lo que hay que actualizar cada fotograma.
// La cripta es otro decorado (views/dungeon-view.js): al entrar se esconde la isla, y al revés.

import * as THREE from 'three';
import { WORLD } from './sim/world-data.js';
import { terrainHeight, fbm } from './sim/terrain.js';
import { MAP_SIZE } from './sim/config.js';
import { generateTrees, generateRocks, buildSolids, ruinSpan } from './sim/world-gen.js';
import { Physics } from './sim/physics.js';
import { pbrMaterial, worldBoxUVs } from './assets.js';
import { buildTerrainGrid } from './terrain-grid.js';
import { createSky } from './sky.js';
import { createAtmosphere } from './atmosphere.js';
import { createRain } from './views/rain-view.js';
import { createSerenoView } from './views/sereno-view.js';
import { createTerrainTiles } from './terrain-tiles.js';
import { createTerrainMaterial } from './terrain-material.js';
import { createWater } from './water.js';
import { createGrass } from './grass.js';
import { addTrees, addRocks, windTime, foliageLight, cameraGap } from './vegetation.js';
import { addHorizon } from './horizon.js';
import { addVillage } from './village.js';
import { createDungeonView } from './views/dungeon-view.js';
import { createChallengeView } from './views/challenge-view.js';
import { createPlacesView } from './views/places-view.js';
import { createVigilView } from './views/vigil-view.js';
import { createFiresView } from './views/fires-view.js';
import { updateMantles } from './views/mantle-view.js';
import { createVolcanoView } from './views/volcano-view.js';
import { VOLCANO, craterDistance } from './sim/volcano.js';
import { createBoatView } from './views/boat-view.js';
import { createShipView } from './views/ship-view.js';
import { createGulls } from './views/gulls-view.js';
import { createFlockView } from './views/flock-view.js';
import { createWildlifeView } from './views/wildlife-view.js';
import { skipWhenHidden, still } from './views/asleep.js';

export function buildWorld(scene, renderer, assets) {
  const { sets } = assets;
  scene.matrixAutoUpdate = false; // ni la escena ni la isla se mueven: así no arrastran a lo que está quieto
  const outside = skipWhenHidden(still(new THREE.Group())); // la isla entera
  scene.add(outside);
  const grid = buildTerrainGrid();
  const sky = createSky(scene, renderer);
  const atmosphere = createAtmosphere(grid);
  const rain = createRain(outside, grid);
  const terrain = addTerrain(outside, sets, grid.groundTex, rain.soaked);
  const water = createWater(outside, grid);
  const grass = createGrass(outside, grid);

  const trees = generateTrees();
  const rocks = generateRocks();
  addTrees(outside, sets, trees);
  addRocks(outside, sets, rocks);
  addHorizon(outside);
  const village = addVillage(outside, sets);
  addRuins(outside, sets);
  const lighthouses = WORLD.lighthouses.map((L) => addLighthouse(outside, sets, L));
  const challenges = createChallengeView(outside, sets);
  const places = createPlacesView(outside, sets);
  const fires = createFiresView(outside, village.hearth);
  const sereno = createSerenoView(outside, village.hearth);
  const vigil = createVigilView(outside, village.hearth);
  const volcano = createVolcanoView(outside, village.hearth, atmosphere.uniforms);
  const boat = createBoatView(outside, village.hearth, sky.state.fogColor);
  const ship = createShipView(outside);
  const gulls = createGulls(outside);
  const flock = createFlockView(outside);
  const wildlife = createWildlifeView(outside);
  let staged = false;
  const dungeon = createDungeonView(scene, sets, outside);

  const phys = new Physics(buildSolids(trees, rocks));
  const ahead = new THREE.Vector3();
  const CAVE_FOG = new THREE.Color('#0b0a12');
  const CAVE_LIGHT = new THREE.Color('#8d97cc');
  let inside = false;

  return {
    phys,
    sky,
    sun: sky.sun,
    grass,
    atmosphere,
    dungeon,
    challenges,
    places,
    village,
    fires,
    sereno,
    vigil,
    volcano,
    ship,
    gulls,
    flock,
    wildlife,
    rain,
    setRain(level) { sky.state.rain = level; },
    setHours(h) { sky.state.hours = h; },
    // Con los faros encendidos, además, se aparta la niebla (mood.js): algo con el primero y del
    // todo con los dos
    setLighthouse(first, second) {
      lighthouses[0].setLit(first);
      lighthouses[1].setLit(second);
      sky.state.lit = (first ? 0.55 : 0) + (second ? 0.45 : 0);
    },
    // Decorado de las escenas de cámara (film.js): faro, claros del cielo y barco. null: lo de la partida
    stage(s, time) {
      boat.update(time, s?.boat ?? null, s?.t ?? 0);
      if (s) {
        lighthouses[0].setPower(s.lamp);
        sky.state.lit = sky.state.clear = s.clear;
      } else if (staged) {
        lighthouses[0].setPower(1);
        sky.state.clear = sky.state.lit; // al empezar a jugar, el cielo ya está como le toca
      }
      staged = !!s;
    },
    setInside(on) {
      inside = on;
      outside.visible = !on;
      sky.dome.visible = !on;
      sky.sun.visible = !on;
      dungeon.inside.visible = on;
    },
    // La luz del sol (o de la luna) y su zona de sombras siguen a Maren
    follow(target, camera) {
      camera.getWorldDirection(ahead);
      sky.follow(target, ahead);
      // el cielo va con la cámara: si no, desde la costa se veía un agujero al otro lado de la isla
      sky.dome.position.set(camera.position.x, 0, camera.position.z);
    },
    extraFog: 1, // niebla de más (la usan las escenas de cámara, ver film.js)
    // Animaciones del entorno: cielo, agua, viento, hierba y farolas
    update(time, dt, player, camera) {
      sky.update(dt);
      atmosphere.update(sky.state);
      const { mood } = sky.state;
      // el aire de la cripta es denso y no se aclara con la altura; el de fuera depende del faro
      if (inside) atmosphere.uniforms.uFogParams.value.set(0.009, 0.0001, 0, 6500);
      else atmosphere.uniforms.uFogParams.value.set(mood.fog * this.extraFog, 0.010, 0, mood.far);
      if (inside) {
        sky.hemi.intensity = 2.6; // penumbra azulada: se ve por dónde andas sin quitar protagonismo al fuego
        sky.hemi.color.copy(CAVE_LIGHT);
        scene.environmentIntensity = 0.16;
        atmosphere.uniforms.uFogHorizon.value.copy(CAVE_FOG);
        atmosphere.uniforms.uFogSunColor.value.copy(CAVE_FOG);
        cameraGap.value = 100;
        return;
      }
      for (const l of lighthouses) l.update(time);
      water.update(time);
      rain.update(time, dt, sky.state.rain, sky.state, player);
      terrain.update(camera);
      windTime.value = time;
      cameraGap.value = Math.hypot(camera.position.x - player.x, camera.position.y - player.y - 1.2, camera.position.z - player.z);
      grass.update(time, player, camera, sky.state.lightDir, sky.state.lightColor);
      foliageLight.uSunView.value.copy(sky.state.lightDir).transformDirection(camera.matrixWorldInverse);
      foliageLight.uSunColor.value.copy(sky.state.lightColor).multiplyScalar(sky.state.daylight * 0.9 + 0.1);
      village.setNight(sky.state.night);
      updateMantles(time, sky.state.night);
    },
  };
}

// ---------------- Terreno ----------------
// Malla de 1400 x 1400 m con un vértice cada ~2,2 m. Cada vértice lleva la altura del relieve
// y unos "pesos" que dicen cuánto hay de pradera, bosque, arena y nieve en ese punto.
function addTerrain(scene, sets, groundTex, soaked) {
  const SIZE = MAP_SIZE;
  const SEG = 640; // múltiplo del tamaño de los trozos (terrain-tiles.js)
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const splat = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = terrainHeight(x, z);
    pos.setY(i, y);
    const forestNoise = fbm(x / 60 + 50, z / 60 + 50);
    let forest = Math.min(1, Math.max(0, (forestNoise - 0.02) * 5));
    for (const f of WORLD.forests) {
      const d = Math.hypot(x - f.x, z - f.z);
      forest = Math.max(forest, Math.min(1, Math.max(0, (f.r - d) / 15)) * 0.9);
    }
    const sand = Math.min(1, Math.max(0, (1.6 - y) / 1.0));
    const warm = Math.min(1, Math.max(0, (VOLCANO.edge - craterDistance(x, z)) / 30)); // en el volcán la nieve se funde
    const snow = Math.min(1, Math.max(0, (y - 75 - fbm(x / 40, z / 40) * 15) / 10)) * (1 - warm);
    const meadow = 1;
    splat.set([meadow * (1 - forest), forest, sand * 3, snow * 4], i * 4);
  }
  geo.setAttribute('splat', new THREE.BufferAttribute(splat, 4));
  geo.computeVertexNormals();

  return createTerrainTiles(scene, geo, createTerrainMaterial(sets, groundTex, soaked), SEG);
}

// ---------------- Ruinas y faros ----------------
const stoneOf = (sets) => (rx, ry) => pbrMaterial(sets.stone, { repeat: [rx, ry], normalScale: 1.4 });

function addRuins(scene, sets) {
  const stone = stoneOf(sets);
  const wallStone = stone(1, 1); // con UV en metros (worldBoxUVs)
  wallStone.map.repeat.set(0.4, 0.4);
  wallStone.normalMap.repeat.set(0.4, 0.4);
  wallStone.roughnessMap.repeat.set(0.4, 0.4);

  for (const p of WORLD.ruins) {
    const { y0, y1 } = ruinSpan(p);
    const h = y1 - y0;
    let mesh;
    if (p.type === 'column') {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r * 1.12, h, 20), stone(1.2 * p.r * 2, h / 2.5));
    } else {
      mesh = new THREE.Mesh(worldBoxUVs(new THREE.BoxGeometry(p.w, h, p.d), p.w, h, p.d), wallStone);
    }
    mesh.position.set(p.x, y0 + h / 2, p.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(still(mesh));
  }

}

// Un faro: torre de piedra con dos franjas pintadas, galería y linterna apagada
function addLighthouse(scene, sets, L) {
  const stone = stoneOf(sets);
  const base = terrainHeight(L.x, L.z) - 0.5;
  const tower = new THREE.Group();
  tower.position.set(L.x, base, L.z);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(L.r * 0.8, L.r, L.h + 0.5, 32), stone(6, 6));
  body.position.y = (L.h + 0.5) / 2;
  tower.add(body);
  const paint = pbrMaterial(sets.plaster, { repeat: [4, 1], color: L.paint, roughness: 0.9 });
  for (const hf of [0.33, 0.66]) {
    const r = L.r - L.r * 0.2 * hf;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.03, r + 0.05, 1.5, 32, 1, true), paint);
    stripe.position.y = (L.h + 0.5) * hf;
    tower.add(stripe);
  }
  const top = L.h + 0.5;
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(L.r * 1.08, L.r * 1.02, 0.3, 32), stone(6, 0.3));
  gallery.position.y = top;
  const iron = new THREE.MeshStandardMaterial({ color: '#2a2f3a', roughness: 0.45, metalness: 0.8 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), iron);
    post.position.set(Math.cos(a) * L.r * 1.02, top + 0.6, Math.sin(a) * L.r * 1.02);
    tower.add(post);
  }
  const rail = new THREE.Mesh(new THREE.TorusGeometry(L.r * 1.02, 0.035, 6, 40), iron);
  rail.rotation.x = Math.PI / 2;
  rail.position.y = top + 1.05;
  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(L.r * 0.5, L.r * 0.5, 1.8, 16),
    // cristal sencillo: con "transmission" Three.js dibujaría la escena entera dos veces
    new THREE.MeshStandardMaterial({ color: '#9fb4c8', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  lantern.position.y = top + 1.05;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(L.r * 0.72, 1.5, 24), iron);
  roof.position.y = top + 2.7;
  tower.add(gallery, rail, lantern, roof);

  // La luz del faro (solo cuando se le devuelve el corazón): bombilla y dos haces que giran
  const lamp = new THREE.Group();
  lamp.position.y = top + 1.05;
  lamp.visible = false;
  const FLAME = new THREE.Color(14, 10, 5);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ color: FLAME.clone() }));
  lamp.add(bulb);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uPower: { value: 1 } },
    vertexShader: `varying float vAlong; varying vec3 vN; varying vec3 vV;
      void main() { vAlong = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uPower; varying float vAlong; varying vec3 vN; varying vec3 vV;
      void main() {
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); // se deshace por los bordes
        gl_FragColor = vec4(vec3(1.0, 0.82, 0.5) * 0.9, edge * vAlong * vAlong * 0.55 * uPower);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  for (const s of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 9, 150, 72, 1, true), beamMat);
    beam.rotation.z = (s * Math.PI) / 2;
    beam.position.x = s * 75;
    beam.castShadow = false;
    lamp.add(beam);
  }
  tower.add(lamp);
  tower.traverse((o) => {
    if (o.isMesh && o.parent !== lamp) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  scene.add(tower);
  return {
    setLit(on) { lamp.visible = on; },
    // para la apertura: 1 = encendido, 0 = apagado
    setPower(p) { lamp.visible = p > 0; beamMat.uniforms.uPower.value = p; bulb.material.color.copy(FLAME).multiplyScalar(p); },
    update(time) { lamp.rotation.y = time * 0.45; },
  };
}
