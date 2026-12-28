// Cómo presenta la cámara a cada jefe y cómo lo despide (lo mueve scene-camera.js). Todo se mide desde el jefe:
//
//   seconds   lo que dura la escena
//   shots     planos: hasta qué segundo dura (until), de dónde a dónde va la cámara y a qué mira
//               from/to  [ángulo, distancia, altura]; ángulo 0 = donde está Maren, en radianes
//               look     [altura al empezar, altura al acabar]     fov  [al empezar, al acabar], en grados
//               light    true: mira al ascua, que vuelve al centro de la cámara
//   cards     [{ t, name, text }] rótulos
//
// "wake" va a la par que el despertar de src/views/boss-view.js y enemy-view-sira.js, y "fall", que su
// caída en src/views/deaths.js.

export const BOSS_SCENES = {
  boss: {
    wake: {
      seconds: 3.2,
      shots: [
        { until: 1.35, from: [0.5, 5.6, 0.5], to: [0.28, 4.7, 0.8], look: [0.75, 1.15], fov: [38, 34] },
        { until: 3.2, from: [-0.22, 6, 0.7], to: [-0.4, 7.2, 1.2], look: [1.35, 1.7], fov: [44, 48] },
      ],
      cards: [{ t: 1.4, name: 'El Extinto', text: 'Se tragó la luz del faro' }],
    },
    fall: {
      seconds: 4.4,
      shots: [
        { until: 1.3, from: [0.95, 6.2, 0.9], to: [0.7, 5.6, 1.4], look: [1.3, 1.4], fov: [42, 38] },
        { until: 2.75, from: [-0.75, 5.8, 0.6], to: [-0.95, 6.2, 0.9], look: [1.6, 0.7], fov: [42, 46] },
        { until: 4.4, from: [0.5, 7.2, 2.4], to: [0.35, 7.8, 2.8], look: [1, 1.3], fov: [44, 48], light: true },
      ],
      cards: [{ t: 2.5, name: 'El Extinto ha caído', text: 'La luz vuelve a ser de Halmar' }],
    },
  },
  sira: {
    wake: {
      seconds: 3.2,
      shots: [
        { until: 1.5, from: [0.55, 2.7, 1.35], to: [0.25, 2.3, 1.75], look: [1.35, 2.05], fov: [38, 34] },
        { until: 3.2, from: [-0.25, 4.6, 0.8], to: [-0.45, 6.2, 1.2], look: [2, 1.8], fov: [42, 48] },
      ],
      cards: [{ t: 1.5, name: 'La Celadora', text: 'Sira, farera de Poniente' }],
    },
    fall: {
      seconds: 5,
      shots: [
        { until: 1.35, from: [0.95, 4, 1.2], to: [0.7, 3.6, 1.5], look: [1.6, 1.8], fov: [42, 38] },
        { until: 3.1, from: [-0.5, 3.4, 1.5], to: [-0.75, 4, 2], look: [2.2, 2.8], fov: [38, 40] },
        { until: 5, from: [0.35, 7.6, 1.6], to: [0.2, 8.4, 2], look: [2.6, 2.4], fov: [44, 48] },
      ],
      cards: [{ t: 2.9, name: 'La guardia de Sira ha terminado', text: 'Ya puede descansar' }],
    },
  },
};
