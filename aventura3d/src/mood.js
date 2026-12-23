// El ambiente de la isla: cuánta niebla hay, cuánto sol pasa y cuánto color queda.
// TODO lo que decide si el juego se ve sombrío o alegre está aquí, para poder ajustarlo.
//
// Hay dos ambientes: SIN_FARO y CON_FARO (la niebla se aparta). Con el primer faro encendido se llega
// a medio camino, y con los dos, al final. Se pasa del uno al otro poco a poco.

import * as THREE from 'three';

export const SIN_FARO = {
  veil: 1,             // capa de nubes grises que tapa el cielo: 0 = cielo azul, 1 = todo gris
  sun: 1.55,           // fuerza del sol (y de sus sombras)
  sky: 0.95,           // luz que llega a la sombra
  fog: 0.0048,         // espesor de la niebla: con el doble de número se ve la mitad de lejos
  far: 2600,           // metros a los que ya no se ve nada
};
export const CON_FARO = { veil: 0.5, sun: 2.6, sky: 1.05, fog: 0.0010, far: 6000 };
export const CLEAR_SECONDS = 9; // lo que tarda en apartarse la niebla

export const COLORS = {
  veilTop: '#59636b',    // nubes, en lo alto
  veilLow: '#8b9396',    // nubes, en el horizonte
  dayFog: '#7d878b',
  duskFog: '#8f7868',
  nightFog: '#0c121a',
  dayLight: '#e9e6de',   // el sol a través de las nubes
  duskLight: '#e39a63',
  moonLight: '#8c9cc0',
};

// Revelado de la imagen, como el de una película: apaga los verdes y los azules, y respeta el
// color de lo que arde. Así el fuego, las farolas y el ascua son lo único cálido de la isla.
const GRADE = {
  cold: 0.52,          // color que conservan los tonos fríos (1 = todo, 0 = blanco y negro)
  warm: 0.92,          // color que conservan el fuego y la luz cálida
  contrast: 1.05,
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
      return clamp( pow( max( color, 0.0 ) / 0.18, vec3( ${f(GRADE.contrast)} ) ) * 0.18, 0.0, 1.0 );
    }`,
  );
  renderer.toneMapping = THREE.CustomToneMapping;
}
