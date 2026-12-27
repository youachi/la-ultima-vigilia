// El ambiente de la isla: cuánta niebla hay, cuánto sol pasa y cuánto color queda.
// TODO lo que decide si el juego se ve sombrío o alegre está aquí, para poder ajustarlo.
//
// Hay dos ambientes: SIN_FARO y CON_FARO (la niebla se aparta). Con el primer faro encendido se llega
// a medio camino, y con los dos, al final. Se pasa del uno al otro poco a poco.

import * as THREE from 'three';

export const SIN_FARO = {
  veil: 0.95,          // capa de nubes grises que tapa el cielo: 0 = cielo azul, 1 = todo gris
  sun: 2.35,           // fuerza del sol (y de sus sombras)
  sky: 0.95,           // luz que llega a la sombra
  fog: 0.0042,         // espesor de la niebla: con el doble de número se ve la mitad de lejos
  far: 2600,           // metros a los que ya no se ve nada
};
export const CON_FARO = { veil: 0.42, sun: 3.3, sky: 0.8, fog: 0.0010, far: 6000 };
export const RAIN = { veil: 1, sun: 1.0, sky: 0.9, fog: 0.0056, far: 2300 }; // lloviendo, tapa a los dos
export const RAIN_DIM = 0.3; // y las nubes y la niebla se oscurecen esta parte
export const NIGHT = { sky: 2.6, moon: 2.6 }; // de noche: luz en la sombra y fuerza de la luna
export const CLEAR_SECONDS = 9; // lo que tarda en apartarse la niebla

export const COLORS = {
  veilTop: '#48545f',    // nubes, en lo alto
  veilLow: '#a3a39c',    // nubes, en el horizonte
  dayFog: '#84919a',
  duskFog: '#a37a5c',
  nightFog: '#0c121a',
  dayLight: '#ffe9c4',   // el sol a través de las nubes
  duskLight: '#ff9a52',
  moonLight: '#8c9cc0',
};

// Revelado de la imagen, como el de una película: apaga un poco los verdes y los azules y respeta
// el color de lo que arde. Además, las sombras tiran a azul y las luces a dorado: ese contraste de
// frío y cálido es lo que separa a Maren y a los caminos del fondo.
const GRADE = {
  cold: 0.64,          // color que conservan los tonos fríos (1 = todo, 0 = blanco y negro)
  warm: 0.92,          // color que conservan el fuego y la luz cálida
  contrast: 1.15,
  shadows: [0.90, 0.99, 1.12], // tinte de lo oscuro (rojo, verde, azul)
  lights: [1.07, 1.01, 0.90],  // tinte de lo claro
};

// Sustituye la función vacía que Three.js deja para esto. Vale para todas las calidades gráficas.
export function installGrade(renderer) {
  const f = (n) => n.toFixed(3);
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    `vec3 CustomToneMapping( vec3 color ) {
      color = clamp( NeutralToneMapping( color ), 0.0, 1.0 );
      float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
      // cálido = mucho más rojo que azul, y luminoso
      float warm = smoothstep( 0.10, 0.45, color.r - color.b ) * smoothstep( 0.0, 0.10, color.r - color.g * 0.9 );
      color = mix( vec3( l ) * vec3( 0.97, 1.0, 1.03 ), color, mix( ${f(GRADE.cold)}, ${f(GRADE.warm)}, warm ) );
      color *= mix( vec3( ${GRADE.shadows.map(f)} ), vec3( ${GRADE.lights.map(f)} ), smoothstep( 0.04, 0.45, l ) );
      return clamp( pow( max( color, 0.0 ) / 0.18, vec3( ${f(GRADE.contrast)} ) ) * 0.18, 0.0, 1.0 );
    }`,
  );
  renderer.toneMapping = THREE.CustomToneMapping;
}
