// La isla de Halmar definida como DATOS. Para cambiar el mundo, edita este archivo:
// el relieve, los ríos, las ruinas, los enemigos y los objetos se generan a partir de aquí.
//
// Coordenadas en metros: X = este (+) / oeste (-), Z = sur (+) / norte (-).
// La isla mide unos 1,2 km de lado a lado. La aldea está cerca del centro.

import { HOUSES } from './village-data.js';
import { HAMLETS, HAMLET_PROPS } from './hamlets-data.js';
import { VOLCANO } from './volcano.js';

export const WORLD = {
  name: 'Isla de Halmar',
  seed: 7, // semilla: cambiarla genera otras colinas y otros árboles

  terrain: {
    islandRadius: 620,   // a partir de aquí el terreno baja hasta el mar
    baseHeight: 4,       // altura media de las llanuras
    hillAmplitude: 3.5,  // ondulaciones pequeñas
    hillScale: 55,
    bigHillAmplitude: 7, // lomas grandes
    bigHillScale: 210,
    // Elementos del relieve:
    //  mountain: montaña (sube "height" m); ridged: crestas afiladas de alta montaña
    //  plateau:  meseta con acantilados; "ramp" es una cuesta de subida en esa dirección
    //  lake:     hondonada que se llena de agua
    //  flat:     aplana una zona a una altura fija (aldea, ruinas...)
    features: [
      // Cordillera Blanca (norte): grandes cumbres nevadas
      { type: 'mountain', x: -170, z: -400, radius: 190, height: 165, ridged: true },
      { type: 'mountain', x: 40, z: -460, radius: 210, height: 205, ridged: true },
      { type: 'mountain', x: 260, z: -380, radius: 170, height: 150, ridged: true },
      { type: 'mountain', x: -390, z: -270, radius: 150, height: 110, ridged: true },
      // Pico Velado y otras alturas cerca de la aldea
      { type: 'mountain', x: 0, z: -150, radius: 88, height: 55 },
      { type: 'mountain', x: 150, z: -50, radius: 50, height: 26 },
      { type: 'mountain', x: -160, z: 50, radius: 50, height: 22 },
      { type: 'mountain', x: 60, z: 90, radius: 32, height: 12 },
      // Colinas Pardas (sur)
      { type: 'mountain', x: 150, z: 310, radius: 170, height: 24 },
      { type: 'mountain', x: -130, z: 370, radius: 150, height: 20 },
      { type: 'mountain', x: 340, z: 260, radius: 120, height: 34, ridged: true },
      // Meseta Yerma (este): acantilados y una cuesta de subida hacia el sur
      { type: 'plateau', x: 400, z: -60, radius: 110, height: 42, edge: 12, rampAngle: Math.PI / 2, rampWidth: 0.35, rampLength: 130 },
      // Lagos
      { type: 'lake', x: -70, z: -30, radius: 36, depth: 11 },  // Lago Hondo
      { type: 'lake', x: 110, z: 60, radius: 22, depth: 8 },    // Laguna Fría
      { type: 'lake', x: 230, z: 140, radius: 48, depth: 12 },  // Lago de los Ahogados
      // Zonas aplanadas
      { type: 'flat', x: 0, z: 30, radius: 38, height: 4.5 },   // aldea
      { type: 'flat', x: -10, z: -70, radius: 16, height: 7 },  // Ruinas del Vigía
      { type: 'flat', x: 60, z: 90, radius: 9, height: 16 },    // cima de la Colina del Faro
      { type: 'flat', x: -260, z: 210, radius: 20, height: 9 }, // Círculo de los Juramentos
      { type: 'flat', x: -452, z: 284, radius: 21, height: 5 }, // Faro de Poniente
    ],
  },

  // Ríos: cauces excavados hasta debajo del nivel del mar (se llenan de agua solos)
  rivers: [
    { name: 'Río Arlan (alto)', points: [[-40, -250], [-85, -170], [-80, -95], [-70, -45]], halfWidth: 4.5, bank: 12, depth: -2.2 },
    { name: 'Río Arlan', points: [[-70, -30], [-112, -14], [-200, 6], [-330, -8], [-470, 38], [-660, 60]], halfWidth: 7, bank: 14, depth: -2.6 },
  ],

  // Hoyos sin salida, rellenos de piedra suelta: [x, z, radio, altura]. Los dos, detrás del volcán
  fills: [[-1, -481, 8, 150.7], [-3.5, -470, 5, 151.2]],

  start: { x: 0, z: 34 }, // en la plaza de la aldea, junto al pozo

  // Zonas sin árboles
  clearings: [
    { x: 0, z: 30, r: 26 },
    { x: -10, z: -70, r: 15 },
    { x: 60, z: 90, r: 9 },
    { x: 400, z: -60, r: 34 },
    { x: 120, z: 260, r: 12 },
    { x: -260, z: 210, r: 18 },
  ],

  // Zonas con más árboles (además de los bosquecillos que salen solos del ruido)
  forests: [
    { x: -300, z: 140, r: 170, density: 0.85 }, // Bosque de Umbría
    { x: -150, z: 50, r: 55, density: 0.8 },    // Bosque Viejo
    { x: -430, z: -110, r: 120, density: 0.7 },
    { x: 200, z: -200, r: 110, density: 0.6 },
    { x: 120, z: 120, r: 40, density: 0.6 },
    { x: -60, z: 110, r: 35, density: 0.7 },
  ],

  // Nombres que aparecen al entrar en cada zona (se comprueban en este orden). area: zona ancha; en el mapa solo se escribe su nombre
  regions: [
    { name: 'Aldea de Halmar', x: 0, z: 30, r: 24 },
    ...HAMLETS.map((h) => ({ name: h.name, x: h.x, z: h.z, r: 24 })),
    { name: 'Ruinas del Vigía', x: -10, z: -70, r: 22 },
    { name: 'Colina del Faro', x: 60, z: 90, r: 30 },
    { name: 'Santuario de las Campanas', x: 400, z: -60, r: 40 },
    { name: 'Faro de Poniente', x: -452, z: 284, r: 30, hidden: 'dicho:poniente' }, // no sale en el mapa hasta esa marca
    { name: 'Meseta Yerma', x: 400, z: -40, r: 150, area: true },
    { name: 'Torre de los Caídos', x: 120, z: 260, r: 28 },
    { name: 'Círculo de los Juramentos', x: -260, z: 210, r: 28 },
    { name: 'Lago Hondo', x: -70, z: -30, r: 40, area: true },
    { name: 'Laguna Fría', x: 110, z: 60, r: 28, area: true },
    { name: 'Lago de los Ahogados', x: 230, z: 140, r: 60 },
    { name: 'Campos de Halmar', x: 0, z: 30, r: 90, area: true },
    { name: 'Pico Velado', x: 0, z: -150, r: 80, area: true },
    { name: 'Riscos Quebrados', x: 150, z: -50, r: 55, area: true },
    { name: 'Bosque Viejo', x: -160, z: 50, r: 60, area: true },
    { name: 'Bosque de Umbría', x: -300, z: 140, r: 175, area: true },
    { name: VOLCANO.name, x: VOLCANO.x, z: VOLCANO.z, r: 48 },
    { name: 'Cordillera Blanca', x: 40, z: -430, r: 340, area: true },
    { name: 'Colinas Pardas', x: 110, z: 330, r: 240, area: true },
  ],
  defaultRegion: 'Llanuras de Halmar',

  // Ruinas de piedra. box: muro (w = ancho en X, d = fondo en Z, h = alto); column: columna.
  // Se apoyan en el suelo; "y" las eleva (para dinteles sobre columnas). Lo de menos de
  // 1 m de alto se puede saltar.
  ruins: [
    // Ruinas del Vigía
    { type: 'box', x: -10, z: -76, w: 12, d: 1, h: 3.2 },
    { type: 'box', x: -16, z: -72, w: 1, d: 7, h: 2.4 },
    { type: 'box', x: -4, z: -70.5, w: 1, d: 10, h: 3.6 },
    { type: 'box', x: -12.5, z: -64, w: 6, d: 1, h: 1 },
    { type: 'box', x: -6, z: -64, w: 3, d: 1, h: 0.6 },
    { type: 'box', x: -9.5, z: -67, w: 2, d: 1.4, h: 0.8 },
    { type: 'column', x: -13, z: -70, r: 0.5, h: 4.5 },
    { type: 'column', x: -7, z: -70, r: 0.5, h: 2.2 },
    { type: 'column', x: -7, z: -73.5, r: 0.5, h: 5 },
    { type: 'column', x: -13, z: -73.5, r: 0.5, h: 1.1 },
    // Santuario de las Campanas (en lo alto de la meseta): plataforma, anillo de columnas y arcos
    { type: 'box', x: 400, z: -60, w: 10, d: 10, h: 0.5 },
    { type: 'column', x: 389, z: -60, r: 0.7, h: 6 },
    { type: 'column', x: 411, z: -60, r: 0.7, h: 6 },
    { type: 'column', x: 400, z: -71, r: 0.7, h: 6 },
    { type: 'column', x: 400, z: -49, r: 0.7, h: 2.5 },
    { type: 'column', x: 392, z: -52, r: 0.7, h: 6 },
    { type: 'column', x: 408, z: -52, r: 0.7, h: 1.2 },
    { type: 'column', x: 392, z: -68, r: 0.7, h: 6 },
    { type: 'column', x: 408, z: -68, r: 0.7, h: 6 },
    { type: 'box', x: 400, z: -68, w: 17.5, d: 1.6, h: 1, y: 6 },  // dintel norte
    { type: 'box', x: 392, z: -60, w: 1.6, d: 17.5, h: 1, y: 6 },  // dintel oeste
    { type: 'box', x: 415, z: -46, w: 3, d: 2, h: 1 },             // bloques caídos
    { type: 'box', x: 385, z: -75, w: 2, d: 3, h: 0.8 },
    // Torre de los Caídos: atalaya derrumbada
    { type: 'column', x: 120, z: 260, r: 3.4, h: 11 },
    { type: 'box', x: 126, z: 266, w: 3, d: 2, h: 1 },
    { type: 'box', x: 114, z: 268, w: 2, d: 2.5, h: 0.7 },
    { type: 'box', x: 128, z: 254, w: 2.5, d: 2.5, h: 1.6 },
    // Círculo de los Juramentos (en un claro del bosque)
    { type: 'box', x: -251, z: 210, w: 0.8, d: 1.4, h: 3.2 },
    { type: 'box', x: -269, z: 210, w: 0.8, d: 1.4, h: 3.4 },
    { type: 'box', x: -260, z: 201, w: 1.4, d: 0.8, h: 3.1 },
    { type: 'box', x: -260, z: 219, w: 1.4, d: 0.8, h: 3.3 },
    { type: 'box', x: -253.6, z: 203.6, w: 1, d: 1, h: 2.8 },
    { type: 'box', x: -266.4, z: 203.6, w: 1, d: 1, h: 1.2 },
    { type: 'box', x: -253.6, z: 216.4, w: 1, d: 1, h: 3 },
    { type: 'box', x: -266.4, z: 216.4, w: 1, d: 1, h: 2.9 },
    { type: 'box', x: -260, z: 210, w: 2.2, d: 1.2, h: 0.7 },      // piedra del altar
  ],

  // El faro apagado (el objetivo de la aventura más adelante)
  lighthouse: { x: 60, z: 90, r: 2.6, h: 14, name: 'Colina del Faro', ember: 'luz', flag: 'faro', paint: '#7c3631' },
  // Y su gemelo, en la costa oeste. ember: marca del ascua que pide; flag: marca de encendido
  lighthouse2: { x: -452, z: 284, r: 2.6, h: 16, name: 'Faro de Poniente', ember: 'luz2', flag: 'poniente', paint: '#33505c' },
  get lighthouses() { return [this.lighthouse, this.lighthouse2]; },

  // Caminos de tierra: listas de puntos [x, z] unidos por tramos rectos
  roadWidth: 2.4,
  roads: [
    [[0, 30], [0, 8], [-4, -20], [-8, -45], [-8.4, -62], [-7.9, -67.5]],             // aldea -> Ruinas del Vigía
    [[0, 30], [8, 34], [20, 34], [30, 48], [40, 62], [52, 78], [58, 86]], // aldea -> Colina del Faro
    [[0, 30], [-6, 27], [-20, 25.5], [-38, 2], [-44, -16]],               // aldea -> Lago Hondo
    [[0, 30], [0, 70], [40, 150], [100, 230], [118, 252]],                // aldea -> Torre de los Caídos
    [[58, 86], [90, 125], [170, 175], [260, 205], [340, 190], [400, 175], [400, 60]], // -> Meseta
    [[-20, 25.5], [-80, 45], [-150, 95], [-210, 150], [-252, 200]],       // -> Círculo de los Juramentos
    [[-252, 200], [-300, 205], [-360, 197], [-402, 207], [-440, 250], [-447, 272]], // -> Faro de Poniente
  ],

  // ---------------- Aldea de Halmar ----------------
  // Las casas, los huertos y el embarcadero están en village-data.js
  houses: HOUSES,
  // Objetos de la aldea: pozo, farolas, cartel, cajas, barriles y yunque
  props: [
    { type: 'well', x: 0, z: 30 },
    { type: 'lamp', x: -4.5, z: 25.5 }, { type: 'lamp', x: 4.5, z: 34.5 },
    { type: 'lamp', x: 2.2, z: 12 }, { type: 'lamp', x: 18, z: 31.5 },
    { type: 'sign', x: 2.6, z: 9, text: 'Aldea de Halmar' },
    { type: 'anvil', x: 6, z: 22.5 }, { type: 'bench', x: 10.6, z: 22.5 }, // el banco donde vende Bram (shop-data.js)
    { type: 'crate', x: 16.2, z: 22.8 }, { type: 'crate', x: 17.2, z: 22.6 }, { type: 'barrel', x: 8, z: 15.5 },
    { type: 'barrel', x: -9, z: 45.5 }, { type: 'crate', x: 9, z: 46 },
    ...HAMLET_PROPS,
  ],

  // [tipo, x, z]  Los tipos están en enemies.js, enemies-island.js y enemies-dark.js. Las criaturas
  // fuertes de cada zona van aparte, en elites-data.js
  enemies: [
    // alrededor de la aldea
    ['slime', 32, 10], ['slime', -34, 32], ['slime', 8, 64],
    ['slime', -35, -1], ['slime', -71, 7], ['crab', -102, -44],
    ['crab', -10, -69], ['slime', -25, -60],
    ['crab', 50, 78], ['crab', 70, 100], ['slime', 40, 66],
    ['slime', -135, 35], ['slime', -150, 70], ['crab', -125, 55],
    ['crab', 115, -30], ['crab', 125, -75],
    ['crab', 25, 150], ['crab', -35, 160],
    // Meseta Yerma
    ['crab', 380, -40], ['crab', 425, -85], ['slime', 370, -95], ['losero', 430, -30], ['lobo', 396, 110], ['lobo', 404, 114],
    // Colinas Pardas y Torre de los Caídos
    ['slime', 150, 300], ['lobo', 60, 360], ['lobo', 65, 364], ['slime', 220, 260], ['crab', 104, 244], ['crab', 138, 278],
    // Bosque de Umbría y Círculo de los Juramentos
    ['lobo', -300, 140], ['lobo', -304, 145], ['lobo', -350, 95], ['slime', -230, 170], ['crab', -244, 236], ['crab', -282, 196],
    // Lago de los Ahogados y orillas del río
    ['slime', 190, 110], ['ahogado', 270, 180], ['crab', -200, 32], ['crab', -330, 22],
    // faldas de la cordillera y costa oeste
    ['lobo', -110, -200], ['lobo', -106, -204], ['crab', 100, -230], ['ahogado', -480, 90], ['lobo', -440, -40], ['lobo', -436, -44],
  ],

  // [tipo, x, z]  tipos: 'coin' (moneda) y 'heart' (corazón). Se colocan sobre lo que haya
  // debajo (suelo, muro o columna) y solo se pueden recoger una vez.
  items: [
    ['coin', 4, 26], ['coin', -6, 40], ['coin', 18, 34],
    ['coin', -10, -70], ['coin', -13, -73.5], ['heart', -6, -66],
    ['coin', 60, 86], ['coin', 64, 94], ['heart', 56, 94],
    ['coin', 0, -150], ['coin', 3, -147], ['heart', -3, -152],
    ['coin', -29, -41], ['coin', -57, 7],
    ['coin', -150, 50], ['heart', -140, 45],
    ['coin', 140, -50], ['coin', 110, 40], ['coin', 20, 140], ['heart', 0, 120],
    // Santuario de las Campanas (una moneda sobre la columna rota)
    ['coin', 400, -60], ['coin', 408, -52], ['heart', 396, -64], ['coin', 400, 150],
    // Torre de los Caídos y Colinas Pardas
    ['coin', 126, 266], ['coin', 128, 254], ['heart', 112, 255], ['coin', 200, 330], ['coin', -60, 330],
    // Círculo de los Juramentos y bosque
    ['coin', -260, 210], ['heart', -266.4, 203.6], ['coin', -320, 120], ['coin', -380, 60],
    // Lago de los Ahogados, río y costa
    ['coin', 180, 150], ['coin', -150, 30], ['coin', -420, 60], ['heart', 300, 120],
    // El Fogón: por la repisa que rodea la lava, y el corazón al fondo
    ['coin', 54.5, -409], ['coin', 59, -421], ['heart', 71, -426], ['coin', 83, -421], ['coin', 87.5, -409],
  ],
};
