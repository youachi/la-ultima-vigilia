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
  // Los bordes solo se suavizan al dibujar la escena; los efectos trabajan sobre una copia normal
  const drawn = composer.renderTarget2;
  const copy = composer.renderTarget1;
  copy.samples = 0;
  drawn.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); // la usa la sombra de rincones
  composer.addPass(new RenderPass(scene, camera));

  const gtao = new GTAOPass(scene, camera, w, h);
  gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.5, thickness: 1.2, scale: 1, samples: 12 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  gtao.blendIntensity = 0.9;
  // Esta sombra se pinta por encima de la niebla: a lo lejos dejaría motas negras en las crestas,
  // así que se desvanece con la distancia
  const ao = gtao.gtaoMaterial.fragmentShader;
  if (!ao.includes('ao = pow(ao, scale);')) console.warn('THREE.GTAOPass ha cambiado: revisa postfx.js');
  gtao.gtaoMaterial.fragmentShader = ao.replace('ao = pow(ao, scale);', 'ao = mix(pow(ao, scale), 1.0, smoothstep(45.0, 110.0, -viewPos.z));');
  composer.addPass(gtao);
  // Three.js volvería a dibujar la escena entera para calcularla. Le damos la profundidad que ya ha
  // dejado el dibujo normal, y sale casi gratis
  gtao.setGBuffer(drawn.depthTexture);
  // La hierba quedaría manchada: su material deja una marca en el canal alfa (grass.js) y ahí la
  // sombra de rincones apenas se aplica
  gtao.blendMaterial.uniforms.tScene = { value: drawn.texture };
  gtao.blendMaterial.fragmentShader = `
    uniform float intensity; uniform sampler2D tDiffuse, tScene; varying vec2 vUv;
    void main() {
      float ao = texture2D(tDiffuse, vUv).r;
      gl_FragColor = vec4(vec3(mix(1.0, ao, intensity * clamp(texture2D(tScene, vUv).a, 0.0, 1.0))), 1.0);
    }`;
  // y la marca se borra: si llegara a la pantalla, la hierba saldría transparente
  gtao.copyMaterial.fragmentShader = 'uniform sampler2D tDiffuse; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb, 1.0); }';
  // Se calcula a media resolución (es una sombra difusa: no se nota y cuesta la cuarta parte)
  const gtaoSize = gtao.setSize.bind(gtao);
  gtao.setSize = (width, height) => gtaoSize(Math.ceil(width / 2), Math.ceil(height / 2));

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
    passes: { gtao, bloom },
    target: drawn,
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
    // Pide ya los programas de los efectos: quien empieza en calidad baja no los tiene
    compile() {
      const quads = new THREE.Scene();
      const quad = new THREE.PlaneGeometry(2, 2).deleteAttribute('normal'); // como la de los efectos: si no, son otros programas
      const materials = composer.passes.flatMap((pass) => Object.values(pass).flat()).filter((m) => m?.isMaterial);
      for (const m of new Set(materials)) quads.add(new THREE.Mesh(quad, m));
      renderer.compile(quads, camera);
    },
    // plain: tal cual, sin efectos
    render(plain = quality === 'baja') {
      if (plain) renderer.render(scene, camera); // sin efectos: lo más rápido
      else {
        // cada efecto vuelve a dibujar la escena: las posiciones se calculan una vez y sirven para todos
        scene.updateMatrixWorld();
        scene.matrixWorldAutoUpdate = false;
        composer.readBuffer = drawn; // la escena, siempre en la de bordes suaves
        composer.writeBuffer = copy;
        composer.render();
        scene.matrixWorldAutoUpdate = true;
      }
    },
  };
}
