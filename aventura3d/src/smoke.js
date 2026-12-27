// Humo de las chimeneas: bolas blandas que suben, crecen y se deshacen. Todas las de la aldea se
// dibujan de una vez; el movimiento lo calcula la tarjeta gráfica a partir de la hora.

import * as THREE from 'three';

const PUFFS = 16;

export function createSmoke(scene, chimneys) {
  const n = chimneys.length * PUFFS;
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const from = new Float32Array(n * 4);
  const seed = new Float32Array(n * 2);
  chimneys.forEach((c, i) => {
    for (let k = 0; k < PUFFS; k++) {
      from.set([c.x, c.y, c.z, c.size], (i * PUFFS + k) * 4);
      seed.set([k / PUFFS + i * 0.013, Math.random()], (i * PUFFS + k) * 2);
    }
  });
  geo.setAttribute('from', new THREE.InstancedBufferAttribute(from, 4));
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 2));
  geo.instanceCount = n;
  const uniforms = { uTime: { value: 0 }, uLight: { value: new THREE.Color(1, 1, 1) } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec4 from; attribute vec2 seed; uniform float uTime;
      varying vec2 vUv; varying float vFade;
      void main() {
        float life = fract(uTime * 0.085 + seed.x);
        vec3 p = from.xyz;
        p.y += life * 6.5 * (0.8 + seed.y * 0.4);
        p.x += life * life * 5.0 + sin(uTime * 0.6 + seed.y * 20.0) * 0.25 * life;
        p.z += life * life * 3.2 + cos(uTime * 0.5 + seed.y * 31.0) * 0.25 * life;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float turn = seed.y * 6.28 + life;
        vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * position.xy;
        mv.xy += q * (0.45 + life * 2.6) * from.w;
        vUv = uv * 2.0 - 1.0;
        vFade = smoothstep(0.0, 0.08, life) * (1.0 - life) * (1.0 - life);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uLight; varying vec2 vUv; varying float vFade;
      void main() {
        float d = 1.0 - dot(vUv, vUv);
        if (d <= 0.0) discard;
        gl_FragColor = vec4(uLight, d * d * vFade * 0.42);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.userData.noAO = true;
  scene.add(mesh);
  return {
    update(time, day) {
      uniforms.uTime.value = time;
      uniforms.uLight.value.setRGB(0.05 + 0.5 * day, 0.055 + 0.51 * day, 0.07 + 0.53 * day);
    },
  };
}
