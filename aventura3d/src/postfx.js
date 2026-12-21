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
  composer.addPass(gtao);
  // El GTAO calcula la oclusión con un dibujo propio de la escena que no respeta la
  // transparencia de hierba y hojas (saldrían rectángulos oscuros). Mientras calcula,
  // ocultamos todo lo marcado con userData.noAO.
  const gtaoRender = gtao.render.bind(gtao);
  gtao.render = (...args) => {
    const hidden = [];
    scene.traverse((o) => {
      if (o.userData.noAO && o.visible) {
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
  composer.addPass(bloom);
  composer.addPass(new OutputPass()); // tone mapping y conversión de color al final

  let quality = 'alta';
  return {
    get quality() { return quality; },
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
      else composer.render();
    },
  };
}
