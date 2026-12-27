// Cielo vivo con ciclo de día y noche.
//   - Cielo físico (dispersión de la luz en la atmósfera) con nubes que se mueven.
//   - El sol sale por el este, cruza el cielo y se pone por el oeste; de noche hay luna y estrellas.
//   - La luz del sol cambia de color (dorada al amanecer y al atardecer) y de intensidad.
//   - La luz ambiental y los reflejos se recalculan a partir del propio cielo cada pocos segundos.
//   - El color de la bruma sigue al del horizonte.
//   - Una capa de nubes grises tapa casi todo el cielo hasta que se enciende el faro (mood.js).
// La hora la manda la partida (DAY_SECONDS en sim/config.js): aquí solo se dibuja.

import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { SIN_FARO, CON_FARO, RAIN, RAIN_DIM, CLEAR_SECONDS, COLORS, NIGHT } from './mood.js';

const ENV_EVERY = 2.5;              // segundos entre recálculos de la luz ambiental

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createSky(scene, renderer) {
  const dome = new THREE.Group(); // todo lo del cielo, para esconderlo bajo tierra
  scene.add(dome);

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
  dome.add(sky);

  // Copia del cielo en una escena aparte para "fotografiarla" como luz ambiental
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(sky.geometry, sky.material));
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;

  // ---- capa de nubes grises: panzas oscuras que se arrastran despacio ----
  const veilMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    uniforms: {
      uVeil: { value: 1 }, uTime: { value: 0 }, uDay: { value: 1 }, uGold: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) },
      uTop: { value: new THREE.Color(COLORS.veilTop) }, uLow: { value: new THREE.Color(COLORS.veilLow) }, uDusk: { value: new THREE.Color(COLORS.duskLight) },
    },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vP;
      uniform float uVeil, uTime, uDay, uGold; uniform vec3 uSun, uTop, uLow, uDusk;
      float hash(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(vP);
        float h = max(d.y, 0.0);
        vec2 p = d.xz / (h + 0.16) * 1.3 + uTime * 0.006;
        float n = noise(p) * 0.5 + noise(p * 2.1 + 7.0) * 0.27 + noise(p * 4.3 + 3.0) * 0.15 + noise(p * 9.0) * 0.08;
        n = mix(0.5, n, smoothstep(0.02, 0.22, h));                    // en el horizonte, liso como la niebla
        vec3 c = mix(uLow, uTop, pow(h, 0.45)) * (0.5 + n * 1.0);
        float s = max(dot(d, uSun), 0.0);
        c += mix(vec3(0.30), uDusk, uGold) * (pow(s, 24.0) * 0.55 + pow(s, 5.0) * 0.16); // por dónde anda el sol
        // los claros se abren entre las nubes más finas
        float a = clamp(uVeil + (n - 0.5) * 2.2 * (1.0 - uVeil), 0.0, 1.0);
        gl_FragColor = vec4(c * uDay, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const veilGeo = new THREE.SphereGeometry(8950, 32, 16);
  const veil = new THREE.Mesh(veilGeo, veilMat);
  veil.frustumCulled = false;
  veil.renderOrder = -2;
  dome.add(veil);
  const envVeil = new THREE.Mesh(veilGeo, veilMat);
  envVeil.renderOrder = -2;
  envScene.add(envVeil);

  // ---- noche: una cúpula azul oscuro que aparece al ponerse el sol (el cielo físico se queda negro) ----
  const nightMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    uniforms: { uNight: { value: 0 }, uRain: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vP; uniform float uNight, uRain;
      void main() {
        float h = max(normalize(vP).y, 0.0);
        vec3 c = mix(vec3(0.055, 0.10, 0.20), vec3(0.010, 0.022, 0.065), pow(h, 0.5));
        c = mix(c, mix(vec3(0.030, 0.038, 0.050), vec3(0.012, 0.015, 0.021), pow(h, 0.5)), uRain); // nubes: ni azul ni estrellas
        gl_FragColor = vec4(c, uNight);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const nightGeo = new THREE.SphereGeometry(8900, 32, 16);
  const nightDome = new THREE.Mesh(nightGeo, nightMat);
  nightDome.frustumCulled = false;
  nightDome.renderOrder = -1;
  dome.add(nightDome);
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
  dome.add(stars);

  // ---- luna ----
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(110, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#e9eef7', fog: false, transparent: true }),
  );
  dome.add(moon);

  // ---- luces ----
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x3a3d33, 0.3);
  scene.add(hemi);
  scene.fog = new THREE.Fog('#a9c3d9', 150, 1400); // el color lo ajustamos cada fotograma

  const state = {
    hours: 9.5,          // hora del día (0-24)
    speed: 1,            // a qué velocidad pasa el tiempo (para las nubes)
    sunDir: new THREE.Vector3(),   // dirección hacia el sol
    lightDir: new THREE.Vector3(), // dirección de la luz que proyecta sombras (sol o luna)
    lightColor: new THREE.Color(),
    night: 0,            // 0 = de día, 1 = noche cerrada
    daylight: 1,
    fogColor: new THREE.Color(),
    lit: 0,              // cuánta luz dan los faros: 0 ninguno, 1 los dos
    clear: 0,            // 0 = niebla cerrada, 1 = la niebla se ha apartado
    rain: 0,             // cuánto llueve (sim/weather.js)
    mood: { ...SIN_FARO },
  };
  let envTimer = 0;
  let cloudTime = 0;
  const lastEnvDir = new THREE.Vector3(0, -2, 0);

  const DAY_FOG = new THREE.Color(COLORS.dayFog);
  const GOLD_FOG = new THREE.Color(COLORS.duskFog);
  const NIGHT_FOG = new THREE.Color(COLORS.nightFog);
  const DAY_LIGHT = new THREE.Color(COLORS.dayLight);
  const GOLD_LIGHT = new THREE.Color(COLORS.duskLight);
  const MOON_LIGHT = new THREE.Color(COLORS.moonLight);

  function computeSun(hours, out) {
    // 6 h: amanece por el este (+X); 12 h: en lo alto, algo al sur; 18 h: se pone por el oeste
    const theta = ((hours - 6) / 12) * Math.PI;
    return out.set(Math.cos(theta), Math.sin(theta) * 0.88, Math.sin(theta) * 0.38 + 0.12).normalize();
  }

  function update(dt) {
    const s = computeSun(state.hours, state.sunDir);
    const elev = s.y;
    state.daylight = smooth(-0.1, 0.12, elev);
    state.night = 1 - smooth(-0.2, 0.02, elev);
    const golden = (1 - smooth(0.05, 0.35, elev)) * state.daylight;

    // ambiente: con el faro encendido, la niebla se va apartando
    const { mood } = state;
    const move = dt / CLEAR_SECONDS;
    state.clear += Math.max(-move, Math.min(move, state.lit - state.clear));
    const k = smooth(0, 1, state.clear);
    const rain = smooth(0, 0.8, state.rain); // el cielo se cierra antes de que caigan las gotas
    for (const key in mood) {
      const dry = SIN_FARO[key] + (CON_FARO[key] - SIN_FARO[key]) * k;
      mood[key] = dry + (RAIN[key] - dry) * rain;
    }
    const dim = 1 - RAIN_DIM * rain;

    u.sunPosition.value.copy(s);
    cloudTime += dt * (0.6 + state.speed * 0.4);
    u.time.value = cloudTime;
    veilMat.uniforms.uVeil.value = mood.veil;
    veilMat.uniforms.uTime.value = cloudTime;
    veilMat.uniforms.uDay.value = state.daylight * dim;
    veilMat.uniforms.uGold.value = golden;
    veilMat.uniforms.uSun.value.copy(s);

    // ¿Quién ilumina y da sombras: el sol o la luna?
    if (elev > -0.06) {
      state.lightDir.copy(s);
      state.lightColor.copy(DAY_LIGHT).lerp(GOLD_LIGHT, golden);
      sun.intensity = mood.sun * smooth(-0.06, 0.2, elev);
    } else {
      state.lightDir.set(-s.x, Math.max(0.35, -s.y), -s.z).normalize();
      state.lightColor.copy(MOON_LIGHT);
      sun.intensity = NIGHT.moon * state.night;
    }
    sun.color.copy(state.lightColor);
    // luz del cielo que llega también a la sombra: sin ella, bosques y noches serían negros
    hemi.intensity = (1.1 + 0.2 * state.daylight) * (mood.sky + (NIGHT.sky - mood.sky) * state.night);
    hemi.color.setHSL(0.58, 0.18, 0.42 + 0.38 * state.daylight);

    // Bruma: gris de día, parda en el ocaso, casi negra de noche
    state.fogColor.copy(DAY_FOG).lerp(GOLD_FOG, golden * 0.8).lerp(NIGHT_FOG, state.night).multiplyScalar(dim);
    scene.fog.color.copy(state.fogColor);

    // Estrellas y luna
    nightMat.uniforms.uNight.value = state.night * 0.96;
    nightMat.uniforms.uRain.value = rain;
    nightDome.visible = state.night > 0.01;
    const gaps = (1 - mood.veil * 0.85) * (1 - rain); // con el cielo tapado apenas se ven estrellas
    starMat.opacity = state.night * 0.95 * gaps;
    stars.visible = state.night > 0.01;
    const moonDir = state.lightDir;
    moon.position.copy(moonDir).multiplyScalar(8000);
    moon.material.opacity = state.night * (0.35 + 0.65 * gaps) * (1 - rain);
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

  // La luz direccional y su zona de sombras siguen a Maren (y un poco hacia donde mira la cámara)
  function follow(target, ahead) {
    sun.target.position.set(target.x + ahead.x * 18, target.y, target.z + ahead.z * 18);
    sun.position.copy(sun.target.position).addScaledVector(state.lightDir, 200);
  }

  update(0);
  return { dome, sun, hemi, state, update, follow };
}

// Tamaño del mapa de sombras y de la zona con sombras nítidas alrededor de Maren según la calidad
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
