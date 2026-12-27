// Los doce caseríos que llegaron en la segunda tanda. El formato es el de hamlets-data.js; las casas salen de los modelos de
// house-kinds.js: build(id, nombre, modelo, x, z, puerta, aspecto, color). Todo en metros desde el centro.
// Sus vecinos: neighbors-more-data.js.

import { build } from './house-kinds.js';

// Medidas de los objetos de fuera (con lo que se choca): así cada caserío solo dice cuáles y dónde
const SIZE = {
  hay: [1.8, 1.8, 1.3], trough: [0.6, 1.4, 0.55], woodpile: [2.6, 0.7, 1.1], line: [3.6, 0.15, 1.8], wool: [1.6, 1.2, 0.9], logs: [4.4, 1.8, 1.3], chop: [0.8, 0.8, 0.6],
  cart: [1.7, 2.8, 0.9], skins: [2.2, 0.2, 1.9], log: [1.9, 0.4, 0.34], hives: [0.7, 1.6, 1.1], rack: [3, 0.3, 1.7], beached: [1.7, 4.2, 0.8],
  kiln: [3, 3, 1.7], salt: [2.6, 1.6, 0.8], stall: [2.6, 1.3, 2.2], pots: [1.8, 1, 0.8], stones: [2.2, 1.4, 0.9], scarecrow: [0.4, 0.4, 1.9],
};
const yard = (...list) => list.map(([type, x, z]) => { const [w, d, h] = SIZE[type]; return { type, x, z, w, d, h }; });
const props = (...list) => list.map(([type, x, z]) => ({ type, x, z }));

export const MORE_HAMLETS = [
  { // la posada del camino de Poniente
    id: 'portazgo', name: 'El Portazgo', x: -345, z: 199, y: 2.4, flat: 21, edge: 36, lane: [],
    houses: [
      build('portazgo-posada', 'Posada del Portazgo', 'ancha', -6, -13, 's', 'cal', '#6b3b35', { loft: 1.6 }),
      build('portazgo-damian', 'Casa del portazguero', 'ancha', 7, -13, 's', 'piedra', '#3d4a3a'),
      build('portazgo-cuadra', 'Cuadra', 'establo', -7, 13, 'n', 'tabla', '#54442f'),
      build('portazgo-cosme', 'Casa de Cosme', 'chica', 6.5, 13, 'n', 'brea', '#48616b'),
    ],
    gardens: [{ x: 14.5, z: 6.5, w: 4.6, d: 4.4, crop: ['col', 'nabo'], gate: 'w' }], pens: [],
    yard: yard(['cart', -13.6, 6], ['trough', -14.4, -5.4], ['hay', -13.6, 12], ['woodpile', 0.6, -14.6], ['stall', 14, -5.6], ['line', 13, 12]),
    props: props(['lamp', 1.8, -5], ['sign', 17, -3.2], ['barrel', -10.6, -8.6], ['barrel', -1.6, -8.9], ['crate', 1.4, 9.4]),
  },
  { // las eras, a los dos lados del camino de la Meseta
    id: 'eras', name: 'Las Eras', x: 118, z: 142, y: 4.7, flat: 21, edge: 36, lane: [],
    houses: [
      build('eras-herminia', 'Casa de Herminia', 'hogar', 2, -14, 's', 'cal', '#7a4a2c', { porch: true }),
      build('eras-blas', 'Casa de Blas', 'recia', 13, -5, 'w', 'piedra', '#3d3129'),
      build('eras-ines', 'Casa de Inés', 'chica', -13, 5, 'e', 'barro', '#5b4a6b'),
      build('eras-panera', 'Panera', 'establo', -1, 14, 'n', 'tabla', '#54442f'),
    ],
    gardens: [{ x: 11, z: 12.8, w: 5, d: 4.4, crop: ['nabo', 'calabaza'], gate: 'w' }], pens: [],
    yard: yard(['hay', -6, -10.4], ['hay', -8.6, -13], ['hay', -8.4, 12], ['cart', -10.8, 14], ['scarecrow', 11, 16.6], ['woodpile', 9, -11.4], ['trough', 16.8, 2.4]),
    props: props(['lamp', 5.4, -7.4], ['sign', 16.8, 5.6], ['crate', 4.8, 9.2], ['barrel', 8.8, -9.2]),
  },
  { // carboneros, en lo hondo del bosque
    id: 'carboneras', name: 'Carboneras', x: -288, z: 70, y: 4.2, flat: 21, edge: 35, lane: [[-199, 110], [-206, 111], [-218.5, 111], [-288, 70]],
    houses: [
      build('carboneras-toribio', 'Casa de Toribio', 'honda', -13, -3, 'e', 'brea', '#3d3129'),
      build('carboneras-engracia', 'Casa de Engracia', 'ancha', 1, -14, 's', 'tabla', '#6b4a33'),
      build('carboneras-silvestre', 'Choza de Silvestre', 'chica', 13, -6, 'w', 'brea', '#3d4a3a'),
      build('carboneras-lenera', 'Carbonera', 'taller', -3, 14, 'n', 'tabla', '#2f2a26'),
    ],
    gardens: [], pens: [],
    yard: yard(['kiln', -12.4, 7.4], ['kiln', 6.6, 13.4], ['logs', -9.4, 13.6], ['chop', -6.6, 6], ['woodpile', 7.4, -13.2], ['cart', 10.6, 11.4], ['skins', -5.8, -9.4]),
    props: props(['lamp', 5, -7.6], ['sign', 17, 4.6], ['barrel', -8.4, -7], ['crate', 1.4, 10.2]),
  },
  { // colmeneros, entre los dos lagos
    id: 'colmenar', name: 'El Colmenar', x: 272, z: 54, y: 7.3, flat: 21, edge: 36, lane: [[296, 198], [296, 162], [302, 144], [272, 90], [272, 54]],
    houses: [
      build('colmenar-benita', 'Casa de Benita', 'hogar', -13, -4.5, 'e', 'cal', '#a07a2c', { porch: true }),
      build('colmenar-lucio', 'Casa de Lucio', 'chica', -12.6, 6.6, 'e', 'piedra', '#48616b'),
      build('colmenar-paloma', 'Casa de Paloma', 'recia', 13, -5, 'w', 'cal', '#5d3a4a'),
      build('colmenar-cera', 'Cerería', 'despensa', 13, 5.6, 'w', 'barro', '#54442f'),
    ],
    gardens: [{ x: 5.4, z: -14, w: 5, d: 4.4, crop: ['calabaza', 'col'], gate: 's' }], pens: [],
    yard: yard(['hives', -8.6, -13.4], ['hives', -6.2, -14.6], ['hives', -8.2, -16.2], ['hives', 6.4, 14.4], ['hives', 8.6, 12.4], ['hives', 10.8, 14.4], ['line', -6.6, 13.6], ['log', 4.4, 9]),
    props: props(['lamp', -4.8, 8.8], ['sign', 3.2, 18], ['barrel', 9.2, 9.6], ['crate', 9, -9.4]),
  },
  { // huertas al pie del Círculo
    id: 'huertas', name: 'Huertas Viejas', x: -176, z: 214, y: 5.1, flat: 21, edge: 36, lane: [[-206, 148], [-182, 190], [-176, 214]],
    houses: [
      build('huertas-casilda', 'Casa de Casilda', 'hogar', -13.4, -5, 'e', 'cal', '#4a5a48'),
      build('huertas-fermin', 'Casa de Fermín', 'honda', -13.4, 6, 'e', 'barro', '#6b3b35'),
      build('huertas-aurora', 'Casa de Aurora', 'recia', 13.4, -4.6, 'w', 'piedra', '#5b4a6b'),
      build('huertas-aperos', 'Cobertizo de aperos', 'taller', 2, 14, 'n', 'tabla', '#54442f'),
    ],
    gardens: [
      { x: 13, z: 5, w: 6, d: 5, crop: ['col', 'nabo', 'col'], gate: 'w' }, { x: 9.6, z: 13.2, w: 5.4, d: 4.6, crop: ['calabaza', 'nabo'], gate: 'n' }, { x: 6.2, z: -14, w: 6, d: 5, crop: ['nabo', 'col'], gate: 's' },
    ],
    pens: [],
    yard: yard(['scarecrow', 16.8, 9], ['cart', -8.6, 13.4], ['trough', 5, 5.4], ['woodpile', -11, -10.8], ['hay', -5, 16.4]),
    props: props(['lamp', 5.4, -5.2], ['sign', -8, -17], ['barrel', -8.8, -8.8], ['crate', -8.6, 9.8]),
  },
  { // pastores y mimbreros, en la costa del sur
    id: 'salgueros', name: 'Los Salgueros', x: 16, z: 422, y: 5.1, flat: 21, edge: 36, lane: [[0, 192], [0.4, 212], [-2, 236], [-4, 248], [-4, 262], [4, 276], [16, 302], [16, 338], [4, 362], [16, 404], [16, 422]],
    houses: [
      build('salgueros-leocadia', 'Casa de Leocadia', 'hogar', -13.4, -5, 'e', 'piedra', '#48616b'),
      build('salgueros-martin', 'Casa de Martín', 'chica', -13, 6, 'e', 'gris', '#6b4a33'),
      build('salgueros-olalla', 'Casa de Olalla', 'recia', 13, -5, 'w', 'piedra', '#5d3a4a'),
      build('salgueros-mimbre', 'Taller del mimbre', 'taller', -1, 14.4, 'n', 'tabla', '#54442f'),
    ],
    gardens: [], pens: [{ x: 10.8, z: 12, w: 8, d: 6.4, gate: 'w' }],
    yard: yard(['wool', -5.4, -11.4], ['hay', -8.4, 12.6], ['line', 7.4, -13.6], ['trough', 13.6, 11.2], ['woodpile', -12, -11], ['log', -4.4, 6.4]),
    props: props(['lamp', 5, -8.6], ['sign', 4, -17.6], ['crate', 3.6, 10], ['barrel', 9, -9.4]),
  },
  { // canteros, bajo la cordillera
    id: 'penalba', name: 'Peñalba', x: 200, z: -138, y: 5.8, flat: 21, edge: 36, lane: [[272, 54], [268, 24], [250, 4], [249, -14], [236, -54], [232, -78], [216, -96], [212, -126], [200, -138]],
    houses: [
      build('penalba-ramiro', 'Casa de Ramiro', 'ancha', 0, -14, 's', 'pizarra', '#3d3129'),
      build('penalba-consuelo', 'Casa de Consuelo', 'hogar', -13.4, -4.6, 'e', 'pizarra', '#6b3b35'),
      build('penalba-bruno', 'Casa de Bruno', 'recia', 13, -5, 'w', 'piedra', '#48616b'),
      build('penalba-taller', 'Taller de cantería', 'taller', -12.6, 6.6, 'e', 'piedra', '#54442f'),
    ],
    gardens: [], pens: [],
    yard: yard(['stones', -6, 12.6], ['stones', -2.6, 14.6], ['stones', 14.4, 2.4], ['cart', 1.6, 12.6], ['woodpile', 7, -13.2], ['chop', -6.6, -9.4], ['trough', 16.8, 5.2]),
    props: props(['lamp', 5, -8.2], ['sign', 15.4, 12.4], ['barrel', -8.6, -9], ['crate', -8.6, 9.8]),
  },
  { // pescadores, donde el río llega al mar
    id: 'boca', name: 'Boca del Arlan', x: -496, z: -18, y: 7.2, flat: 21, edge: 36, lane: [[-136, -90], [-172, -90], [-220, -114], [-232, -108], [-268, -108], [-292, -96], [-328, -66], [-436, -12], [-472, -12], [-496, -18]],
    houses: [
      build('boca-petra', 'Casa de Petra', 'hogar', 0, -14, 's', 'gris', '#2f6070'),
      build('boca-saul', 'Casa de Saúl', 'chica', -13, -5, 'e', 'gris', '#48616b', { nets: true }),
      build('boca-irene', 'Casa de Irene', 'honda', -13.4, 6, 'e', 'brea', '#6b3b35'),
      build('boca-secadero', 'Secadero', 'despensa', 1, 14, 'n', 'tabla', '#54442f'),
    ],
    gardens: [], pens: [],
    yard: yard(['rack', 8.6, -10], ['rack', 9.4, -13], ['beached', 13.6, -5.4], ['beached', -7.6, 14.4], ['line', 9.6, 12], ['woodpile', -8, -12.4]),
    props: props(['lamp', 5.2, -6.4], ['sign', 17.6, 1.4], ['barrel', -8.8, -9.2], ['crate', 5.6, 10.2], ['barrel', 6.6, 11.6]),
  },
  { // viven de lo que trae el mar
    id: 'rompiente', name: 'El Rompiente', x: 440, z: -218, y: 4.6, flat: 21, edge: 36, lane: [[218, -122], [254, -134], [308, -164], [338, -170], [386, -194], [410, -212], [428, -212], [440, -218]],
    houses: [
      build('rompiente-macario', 'Casa de Macario', 'ancha', -3, -14, 's', 'gris', '#2f4a5a'),
      build('rompiente-dolores', 'Casa de Dolores', 'recia', 13, -5, 'w', 'brea', '#5b4a6b'),
      build('rompiente-nicolas', 'Casa de Nicolás', 'chica', 12.6, 6, 'w', 'gris', '#6b4a33'),
      build('rompiente-almacen', 'Almacén de restos', 'establo', 0, 14, 'n', 'tabla', '#3d3129'),
    ],
    gardens: [], pens: [],
    yard: yard(['beached', -13.4, -5.4], ['logs', -10.6, 10.4], ['rack', 5.4, -12], ['woodpile', -9.6, -12.4], ['chop', -6.4, 7.6], ['line', -9.4, 14.4]),
    props: props(['lamp', 4.6, -7.6], ['sign', -17, 4.6], ['crate', 6.4, 11], ['crate', 6.6, 12.6], ['barrel', 8.6, -9]),
  },
  { // tejedoras, al otro lado del río: se cruza por BRIDGE
    id: 'tejos', name: 'Los Tejos', x: -136, z: -98, y: 3.4, flat: 21, edge: 36, lane: [[-8, -45], [-28, -52], [-46, -64], [-59, -70], [-95, -70], [-118, -78], [-136, -80], [-136, -98]],
    houses: [
      build('tejos-elvira', 'Casa de Elvira', 'hogar', -1, -14, 's', 'cal', '#5d3a4a'),
      build('tejos-justo', 'Casa de Justo', 'honda', -13.4, -3.4, 'e', 'piedra', '#3d4a3a'),
      build('tejos-marta', 'Casa de Marta', 'recia', 13, -5, 'w', 'cal', '#48616b'),
      build('tejos-telar', 'El telar', 'despensa', 12.8, 6, 'w', 'barro', '#54442f'),
    ],
    gardens: [{ x: -10.6, z: 13.4, w: 5, d: 4.4, crop: ['nabo', 'col'], gate: 'e' }], pens: [],
    yard: yard(['line', 7, 12.6], ['line', 6.4, 15], ['wool', 6.6, -10.6], ['woodpile', -8.6, -12], ['trough', -14.8, 3.6], ['log', 4.6, 7]),
    props: props(['lamp', 4.6, -7.4], ['sign', -5, 17.4], ['barrel', 8.8, 10], ['crate', -8.8, -7.4]),
  },
  { // alfareros
    id: 'rambla', name: 'La Rambla', x: 256, z: 430, y: 5.9, flat: 21, edge: 36, lane: [[16, 422], [36, 421], [112, 466], [148, 466], [160, 460], [178, 466], [204, 459], [224, 452], [240, 432], [256, 430]],
    houses: [
      build('rambla-pura', 'Casa de Pura', 'hogar', -2, -14, 's', 'barro', '#8a4b26', { porch: true }),
      build('rambla-hilario', 'Casa de Hilario', 'recia', 13, -5, 'w', 'barro', '#3d3129'),
      build('rambla-sabina', 'Casa de Sabina', 'chica', 12.8, 6, 'w', 'cal', '#4a5a48'),
      build('rambla-alfar', 'El alfar', 'taller', -3, 14, 'n', 'barro', '#54442f'),
    ],
    gardens: [], pens: [],
    yard: yard(['kiln', 5.6, 13.6], ['pots', 6.4, -9.8], ['pots', -8.6, 9.8], ['pots', 1.6, 9.8], ['cart', -12.6, 8], ['woodpile', -9.4, -11.6], ['trough', -13.4, -5.4], ['stall', -11, 14]),
    props: props(['lamp', 4.4, -6.8], ['sign', -17, -3.2], ['barrel', 8.8, -9.2], ['crate', 9, 10]),
  },
  { // salineros, en la costa del suroeste
    id: 'salinas', name: 'Las Salinas', x: -296, z: 334, y: 4.8, flat: 21, edge: 36, lane: [[-302, 208], [-302, 226], [-308, 238], [-308, 316], [-296, 334]],
    houses: [
      build('salinas-gregoria', 'Casa de Gregoria', 'recia', 13, -5, 'w', 'cal', '#2f6070'),
      build('salinas-efren', 'Casa de Efrén', 'hogar', 13, 6, 'w', 'gris', '#6b3b35'),
      build('salinas-tomasa', 'Casa de Tomasa', 'ancha', -3, 14.2, 'n', 'cal', '#5b4a6b'),
      build('salinas-alfoli', 'Alfolí de la sal', 'despensa', -14, 3, 'e', 'tabla', '#54442f'),
    ],
    gardens: [], pens: [],
    yard: yard(['salt', -12.6, 9.4], ['salt', -9.6, 12.4], ['salt', 5.4, -13.4], ['salt', 2, -15.4], ['cart', -12.8, -4.4], ['rack', 6.8, 12.6], ['woodpile', 8, -10.6]),
    props: props(['lamp', 4.8, -6.6], ['sign', -13.4, -13], ['barrel', 8.4, 9.9], ['crate', -9.4, 6.6]),
  },
];

// La pasarela del río alto, por donde se va a Los Tejos y a Boca del Arlan. De este a oeste, de x0 a x1; top: altura de las tablas
export const BRIDGE = { x0: -95, x1: -59, z: -70, width: 2.4, top: 2.95 };
