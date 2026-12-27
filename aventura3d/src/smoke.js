// Humo de las chimeneas: bolas blandas que suben, crecen y se deshacen. Todas las de la aldea se
// dibujan de una vez (y las de las hogueras, igual); el movimiento lo calcula la tarjeta gráfica a partir de la hora.

import * as THREE from 'three';

// puffs: bolas por chimenea · rise: metros que sube · drift: cuánto lo lleva el viento · density: opacidad · far: a esa distancia ya no se ve
export function createSmoke(scene, chimneys, { rise = 6.5, drift = 1, density = 0.42, far = 600, puffs = 16 } = {}) {
  const n = chimneys.length * puffs;
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const from = new Float32Array(n * 4);
  const seed = new Float32Array(n * 2);
  chimneys.forEach((c, i) => {
    for (let k = 0; k < puffs; k++) {
      from.set([c.x, c.y, c.z, c.size], (i * puffs + k) * 4);
      seed.set([k / puffs + i * 0.013, Math.random()], (i * puffs + k) * 2);
    }
  });
  const fromAttr = new THREE.InstancedBufferAttribute(from, 4);
  geo.setAttribute('from', fromAttr);
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 2));
  geo.instanceCount = n;
  const uniforms = { uTime: { value: 0 }, uLight: { value: new THREE.Color(1, 1, 1) }, uRise: { value: rise }, uDrift: { value: drift }, uDensity: { value: density }, uFar: { value: far } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec4 from; attribute vec2 seed; uniform float uTime, uRise, uDrift, uFar;
      varying vec2 vUv; varying float vFade;
      void main() {
        float life = fract(uTime * 0.085 + seed.x);
        vec3 p = from.xyz;
        p.y += life * uRise * (0.8 + seed.y * 0.4);
        p.x += life * life * 5.0 * uDrift + sin(uTime * 0.6 + seed.y * 20.0) * 0.25 * life;
        p.z += life * life * 3.2 * uDrift + cos(uTime * 0.5 + seed.y * 31.0) * 0.25 * life;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float turn = seed.y * 6.28 + life;
        vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * position.xy;
        mv.xy += q * (0.45 + life * 2.6) * from.w;
        vUv = uv * 2.0 - 1.0;
        vFade = smoothstep(0.0, 0.08, life) * (1.0 - life) * (1.0 - life) * smoothstep(uFar, uFar * 0.4, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uLight; uniform float uDensity; varying vec2 vUv; varying float vFade;
      void main() {
        float d = 1.0 - dot(vUv, vUv);
        if (d <= 0.0) discard;
        gl_FragColor = vec4(uLight, d * d * vFade * uDensity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.userData.noAO = true;
  scene.add(mesh);
  return {
    // 0 = apagada
    setSize(i, size) {
      if (from[i * puffs * 4 + 3] === Math.fround(size)) return;
      for (let k = 0; k < puffs; k++) from[(i * puffs + k) * 4 + 3] = size;
      fromAttr.needsUpdate = true;
    },
    update(time, day) {
      uniforms.uTime.value = time;
      uniforms.uLight.value.setRGB(0.05 + 0.5 * day, 0.055 + 0.51 * day, 0.07 + 0.53 * day);
    },
  };
}
