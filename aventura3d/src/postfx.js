// Efectos de cámara ("posprocesado"): se aplican a la imagen ya dibujada.
//   - GTAO (oclusión ambiental): oscurece rincones, juntas y el suelo bajo los objetos,
//     como pasa con la luz real. Es lo que más "asienta" los objetos en el mundo.
//   - Bloom: un leve resplandor alrededor de lo muy brillante (sol en el agua, farolas).
//   - Antialiasing (MSAA x4): bordes suaves.
// Hay tres niveles de calidad (tecla G) para que vaya fluido en ordenadores modestos.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const QUALITIES = ['alta', 'media', 'baja'];

export function createPostFX(renderer, scene, camera) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));

  const gtao = new GTAOPass(scene, camera, w, h);
  gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.5, thickness: 1.2, scale: 1, samples: 12 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  gtao.blendIntensity = 0.9;
  // Esta sombra se pinta por encima de la niebla: a lo lejos dejaría motas negras en las crestas,
  // así que se desvanece con la distancia
  const ao = gtao.gtaoMaterial.fragmentShader;
  if (!ao.includes('ao = pow(ao, scale);')) console.warn('THREE.GTAOPass ha cambiado: revisa postfx.js');
  gtao.gtaoMaterial.fragmentShader = ao.replace('ao = pow(ao, scale);', 'ao = mix(pow(ao, scale), 1.0, smoothstep(50.0, 140.0, -viewPos.z));');
  composer.addPass(gtao);
  // El GTAO calcula la oclusión con un dibujo propio de la escena que no respeta la
  // transparencia de hierba y hojas (saldrían rectángulos oscuros). Mientras calcula,
  // ocultamos todo lo marcado con userData.noAO.
  const gtaoRender = gtao.render.bind(gtao);
  gtao.render = (...args) => {
    const hidden = [];
    scene.traverseVisible((o) => {
      if (o.userData.noAO) {
        o.visible = false;
        hidden.push(o);
      }
    });
    gtaoRender(...args);
    for (const o of hidden) o.visible = true;
  };

  // solo brilla lo MUY luminoso (el sol, sus reflejos en el agua, las farolas de noche): el
  // cielo de día ya es muy intenso y con un umbral bajo lo velaría todo
  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.18, 0.4, 6.0);
  // Al resplandor solo pasa lo que supera el umbral, y con un tope: sin él, el cielo junto al sol
  // (cientos de veces más intenso que lo demás) taparía de blanco media pantalla
  bloom.materialHighPassFilter.fragmentShader = `
    uniform sampler2D tDiffuse; uniform float luminosityThreshold; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
      gl_FragColor = vec4(c * min(max(l - luminosityThreshold, 0.0), 3.5) / l, 1.0);
    }`;
  bloom.materialHighPassFilter.needsUpdate = true;
  composer.addPass(bloom);
  composer.addPass(new OutputPass()); // tone mapping y conversión de color al final

  let quality = 'alta';
  return {
    get quality() { return quality; },
    // dark: 0 a pleno día, 1 de noche o bajo tierra. En la oscuridad las llamas y farolas deslumbran más
    setDarkness(dark) {
      bloom.threshold = 6 - 4.9 * dark;
      bloom.strength = 0.18 + 0.2 * dark;
    },
    setQuality(q) {
      quality = q;
      gtao.enabled = q === 'alta';
      bloom.enabled = q !== 'baja';
      renderer.setPixelRatio(q === 'baja' ? 1 : Math.min(window.devicePixelRatio, q === 'alta' ? 1.5 : 1.25));
      this.setSize(window.innerWidth, window.innerHeight);
    },
    setSize(width, height) {
      renderer.setSize(width, height);
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(width, height);
    },
    render() {
      if (quality === 'baja') renderer.render(scene, camera); // sin efectos: lo más rápido
      else {
        // cada efecto vuelve a dibujar la escena: las posiciones se calculan una vez y sirven para todos
        scene.updateMatrixWorld();
        scene.matrixWorldAutoUpdate = false;
        composer.render();
        scene.matrixWorldAutoUpdate = true;
      }
    },
  };
}
