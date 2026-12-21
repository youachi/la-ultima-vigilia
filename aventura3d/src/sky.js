// Cielo vivo con ciclo de día y noche.
//   - Cielo físico (dispersión de la luz en la atmósfera) con nubes que se mueven.
//   - El sol sale por el este, cruza el cielo y se pone por el oeste; de noche hay luna y estrellas.
//   - La luz del sol cambia de color (dorada al amanecer y al atardecer) y de intensidad.
//   - La luz ambiental y los reflejos se recalculan a partir del propio cielo cada pocos segundos.
//   - El color de la bruma sigue al del horizonte.
// Un día completo dura DAY_SECONDS segundos reales (la tecla T acelera el tiempo).

import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

export const DAY_SECONDS = 24 * 60; // 24 minutos reales por día
const ENV_EVERY = 2.5;              // segundos entre recálculos de la luz ambiental

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createSky(scene, renderer) {
  // ---- cielo con nubes ----
  const sky = new Sky();
  sky.scale.setScalar(20000);
  const u = sky.material.uniforms;
  Object.assign(u.turbidity, { value: 2.4 });
  Object.assign(u.rayleigh, { value: 1.25 });
  Object.assign(u.mieCoefficient, { value: 0.004 });
  Object.assign(u.mieDirectionalG, { value: 0.82 });
  u.cloudCoverage.value = 0.42;
  u.cloudDensity.value = 0.55;
  u.cloudScale.value = 0.00022;
  u.cloudSpeed.value = 0.00025;
  u.cloudElevation.value = 0.55;
  scene.add(sky);

  // Copia del cielo en una escena aparte para "fotografiarla" como luz ambiental
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(sky.geometry, sky.material));
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;

  // ---- noche: una cúpula azul oscuro que aparece al ponerse el sol (el cielo físico se queda negro) ----
  const nightMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    uniforms: { uNight: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vP; uniform float uNight;
      void main() {
        float h = max(normalize(vP).y, 0.0);
        vec3 c = mix(vec3(0.055, 0.10, 0.20), vec3(0.010, 0.022, 0.065), pow(h, 0.5));
        gl_FragColor = vec4(c, uNight);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const nightGeo = new THREE.SphereGeometry(8900, 32, 16);
  const nightDome = new THREE.Mesh(nightGeo, nightMat);
  nightDome.frustumCulled = false;
  nightDome.renderOrder = -1;
  scene.add(nightDome);
  envScene.add(new THREE.Mesh(nightGeo, nightMat));

  // ---- estrellas ----
  const starCount = 2600;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 0.95 + 0.05, Math.random() * 2 - 1).normalize().multiplyScalar(9000);
    starPos.set([v.x, v.y, v.z], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#dfe8ff', size: 1.6, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);

  // ---- luna ----
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(110, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#e9eef7', fog: false, transparent: true }),
  );
  scene.add(moon);

  // ---- luces ----
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x4a5a2a, 0.3);
  scene.add(hemi);
  scene.fog = new THREE.Fog('#a9c3d9', 150, 1400); // el color lo ajustamos cada fotograma

  const state = {
    hours: 9.5,          // hora del día (0-24)
    speed: 1,            // multiplicador del paso del tiempo (tecla T)
    sunDir: new THREE.Vector3(),   // dirección hacia el sol
    lightDir: new THREE.Vector3(), // dirección de la luz que proyecta sombras (sol o luna)
    lightColor: new THREE.Color(),
    night: 0,            // 0 = de día, 1 = noche cerrada
    daylight: 1,
    fogColor: new THREE.Color(),
  };
  let envTimer = 0;
  let cloudTime = 0;
  const lastEnvDir = new THREE.Vector3(0, -2, 0);

  const DAY_FOG = new THREE.Color('#b4cde2');
  const GOLD_FOG = new THREE.Color('#e9b88f');
  const NIGHT_FOG = new THREE.Color('#0d1626');
  const DAY_LIGHT = new THREE.Color('#fff4e4');
  const GOLD_LIGHT = new THREE.Color('#ffb26b');
  const MOON_LIGHT = new THREE.Color('#8fa8e6');

  function computeSun(hours, out) {
    // 6 h: amanece por el este (+X); 12 h: en lo alto, algo al sur; 18 h: se pone por el oeste
    const theta = ((hours - 6) / 12) * Math.PI;
    return out.set(Math.cos(theta), Math.sin(theta) * 0.88, Math.sin(theta) * 0.38 + 0.12).normalize();
  }

  function update(dt) {
    state.hours = (state.hours + (dt * state.speed * 24) / DAY_SECONDS) % 24;
    const s = computeSun(state.hours, state.sunDir);
    const elev = s.y;
    state.daylight = smooth(-0.1, 0.12, elev);
    state.night = 1 - smooth(-0.2, 0.02, elev);
    const golden = (1 - smooth(0.05, 0.35, elev)) * state.daylight;

    u.sunPosition.value.copy(s);
    cloudTime += dt * (0.6 + state.speed * 0.4);
    u.time.value = cloudTime;

    // ¿Quién ilumina y da sombras: el sol o la luna?
    if (elev > -0.06) {
      state.lightDir.copy(s);
      state.lightColor.copy(DAY_LIGHT).lerp(GOLD_LIGHT, golden);
      sun.intensity = 3.3 * smooth(-0.06, 0.2, elev);
    } else {
      state.lightDir.set(-s.x, Math.max(0.35, -s.y), -s.z).normalize();
      state.lightColor.copy(MOON_LIGHT);
      sun.intensity = 0.95 * state.night;
    }
    sun.color.copy(state.lightColor);
    // luz del cielo que llega también a la sombra: sin ella, bosques y noches serían negros
    hemi.intensity = 0.75 + 0.55 * state.daylight;
    hemi.color.setHSL(0.59, 0.45, 0.42 + 0.38 * state.daylight);

    // Bruma: azul de día, dorada en el ocaso, azul noche
    state.fogColor.copy(DAY_FOG).lerp(GOLD_FOG, golden * 0.8).lerp(NIGHT_FOG, state.night);
    scene.fog.color.copy(state.fogColor);

    // Estrellas y luna
    nightMat.uniforms.uNight.value = state.night * 0.96;
    nightDome.visible = state.night > 0.01;
    starMat.opacity = state.night * 0.95;
    stars.visible = state.night > 0.01;
    const moonDir = state.lightDir;
    moon.position.copy(moonDir).multiplyScalar(8000);
    moon.material.opacity = state.night;
    moon.visible = state.night > 0.01;

    // Luz ambiental y reflejos: recalculamos de vez en cuando (es una operación cara)
    envTimer -= dt;
    if (envTimer <= 0 || lastEnvDir.distanceTo(s) > 0.03 * Math.max(1, state.speed / 20)) {
      envTimer = ENV_EVERY;
      lastEnvDir.copy(s);
      u.showSunDisc.value = 0;
      const rt = pmrem.fromScene(envScene, 0, 1, 30000);
      u.showSunDisc.value = 1;
      scene.environment = rt.texture;
      envRT?.dispose();
      envRT = rt;
    }
    scene.environmentIntensity = 0.7 + 0.3 * state.daylight;
  }

  // La luz direccional y su zona de sombras siguen a Tavi (y un poco hacia donde mira la cámara)
  function follow(target, ahead) {
    sun.target.position.set(target.x + ahead.x * 18, target.y, target.z + ahead.z * 18);
    sun.position.copy(sun.target.position).addScaledVector(state.lightDir, 200);
  }

  update(0);
  return { sky, sun, state, update, follow, setHours: (h) => (state.hours = h) };
}

// Tamaño del mapa de sombras y de la zona con sombras nítidas alrededor de Tavi según la calidad
export function setShadowQuality(sun, quality) {
  const [size, extent] = { alta: [4096, 60], media: [2048, 50], baja: [1024, 40] }[quality];
  if (sun.shadow.mapSize.x !== size) {
    sun.shadow.mapSize.set(size, size);
    sun.shadow.map?.dispose();
    sun.shadow.map = null; // se vuelve a crear con el nuevo tamaño
  }
  Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 1, far: 500 });
  sun.shadow.camera.updateProjectionMatrix();
}
