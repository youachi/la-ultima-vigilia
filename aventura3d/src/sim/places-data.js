// Los lugares pequeños que hay repartidos por la isla, como DATOS: campamentos, cuevas,
// naufragios, tumbas, granjas quemadas y atalayas. Cada uno tiene un cofre con monedas; algunos,
// una nota (los textos están en notes-data.js) y casi todos, alguien que los guarda.
//
//   id:     va en la partida guardada (no lo cambies)
//   turn:   hacia dónde mira, en cuartos de vuelta (0 = la entrada da al sur)
//   coins:  lo que hay en el cofre
//   fire:   (campamentos) nombre corto de su hoguera en el mapa: ver campfires.js
//   foes:   enemigos [tipo, x, z], en metros desde el centro del lugar y antes de girarlo
//
// Las reglas están en places.js y el dibujo en views/places-view.js.

export const PLACES = [
  // Costa: barcos que se guiaron por un solo faro
  { id: 'perpetua', kind: 'naufragio', name: 'La Perpetua', x: -70, z: 550, turn: 2, coins: 5, foes: [['ahogado', 4, 5], ['ahogado', -5, 4]] },
  { id: 'alondra', kind: 'naufragio', name: 'La Alondra', x: -300, z: 440, turn: 0, coins: 5, foes: [['ahogado', 0, 6], ['crab', -5, 5]] },
  { id: 'santa-olaya', kind: 'naufragio', name: 'La Santa Olaya', x: 300, z: 515, turn: 3, coins: 6, foes: [['ahogado', 5, 5], ['crab', -4, 6], ['ahogado', 0, 8]] },
  { id: 'golondrina', kind: 'naufragio', name: 'La Golondrina', x: 585, z: 90, turn: 1, coins: 6, foes: [['ahogado', 3, 6], ['crab', -5, 5]] },
  { id: 'brava', kind: 'naufragio', name: 'La Brava', x: -540, z: 0, turn: 1, coins: 5, foes: [['ahogado', 4, 5]] },
  { id: 'candela', kind: 'naufragio', name: 'La Candela', x: 510, z: -210, turn: 3, coins: 6, foes: [['ahogado', 4, 5], ['spitter', -5, 6]] },
  { id: 'sin-nombre', kind: 'naufragio', name: 'Barco sin nombre', x: 120, z: 520, turn: 0, coins: 5, foes: [['ahogado', 3, 5], ['slime', -3, 6]] },

  // Atalayas de la guardia
  { id: 'atalaya-norte', kind: 'atalaya', name: 'Atalaya del norte', x: 430, z: -340, turn: 0, coins: 6, foes: [['vilano', 3, 6]] },
  { id: 'atalaya-sur', kind: 'atalaya', name: 'Atalaya del sur', x: 370, z: 350, turn: 1, coins: 5, foes: [['candelilla', 0, 7]] },
  { id: 'atalaya-oeste', kind: 'atalaya', name: 'Atalaya del oeste', x: -535, z: -165, turn: 3, coins: 6, foes: [['vilano', -4, 6]] },
  { id: 'atalaya-este', kind: 'atalaya', name: 'Atalaya del este', x: 520, z: 215, turn: 2, coins: 5, foes: [['spitter', 5, 5]] },
  { id: 'atalaya-risco', kind: 'atalaya', name: 'Atalaya del risco', x: 505, z: -130, turn: 0, coins: 5, foes: [['vilano', 4, 5]] },
  { id: 'atalaya-rota', kind: 'atalaya', name: 'Atalaya de la playa', x: 560, z: -70, turn: 1, coins: 4, foes: [['crab', 4, 6]] },

  // Cuevas
  { id: 'cueva-ceniza', kind: 'cueva', name: 'Cueva de la Ceniza', x: 250, z: -190, turn: 0, coins: 5, foes: [['lobo', 2, 5], ['lobo', -2, 6]] },
  { id: 'cueva-vigia', kind: 'cueva', name: 'Refugio del Vigía', x: 0, z: -235, turn: 0, coins: 6, foes: [['rodapiedra', 3, 6]] },
  { id: 'cueva-nieve', kind: 'cueva', name: 'Cueva del Deshielo', x: 375, z: -225, turn: 2, coins: 5, foes: [['losero', -1, 5]] },
  { id: 'cueva-raiz', kind: 'cueva', name: 'Cueva de las Raíces', x: -350, z: -80, turn: 1, coins: 4, foes: [['candelilla', 0, 6]] },
  { id: 'cueva-parda', kind: 'cueva', name: 'Cueva Parda', x: -140, z: 355, turn: 0, coins: 5, foes: [['losero', 0, 5], ['spitter', -4, 5]] },
  { id: 'cueva-eco', kind: 'cueva', name: 'Cueva del Eco', x: 280, z: 315, turn: 3, coins: 5, foes: [['rodapiedra', 0, 7]] },
  { id: 'cueva-yerma', kind: 'cueva', name: 'Cueva Yerma', x: 435, z: -170, turn: 0, coins: 5, foes: [['losero', 0, 5]] },

  // Campamentos de quienes buscaron a Joren, o la luz
  { id: 'campo-norte', kind: 'campamento', name: 'Campamento de los buscadores', fire: 'Los buscadores', x: -285, z: -155, turn: 0, coins: 4, foes: [['lobo', 4, 5], ['lobo', -4, 4], ['lobo', 0, 8]] },
  { id: 'campo-pinar', kind: 'campamento', name: 'Campamento del pinar', fire: 'El pinar', x: 160, z: -160, turn: 1, coins: 4, foes: [['lobo', 0, 7], ['lobo', 5, 5]] },
  { id: 'campo-joren', kind: 'campamento', name: 'Campamento de Joren', fire: 'Joren', x: -410, z: 190, turn: 2, coins: 4, foes: [['candelilla', 4, 6]] },
  { id: 'campo-cumbre', kind: 'campamento', name: 'Campamento de la loma', fire: 'La loma', x: -160, z: 435, turn: 3, coins: 4, foes: [['lobo', 2, 6], ['lobo', -3, 6]] },
  { id: 'campo-este', kind: 'campamento', name: 'Campamento de los pastores', fire: 'Los pastores', x: 420, z: 260, turn: 0, coins: 4, foes: [['lobo', 4, 6], ['lobo', -4, 6], ['lobo', 0, 8]] },
  { id: 'campo-riscos', kind: 'campamento', name: 'Campamento bajo los riscos', fire: 'Los riscos', x: 230, z: -95, turn: 2, coins: 4, foes: [['slime', 3, 6]] },
  { id: 'campo-vado', kind: 'campamento', name: 'Campamento del vado', fire: 'El vado', x: -120, z: 150, turn: 0, coins: 3, foes: [['slime', 0, 7]] },
  { id: 'campo-costa', kind: 'campamento', name: 'Campamento de los náufragos', fire: 'Los náufragos', x: 490, z: 55, turn: 1, coins: 4, foes: [['ahogado', 3, 6]] },
  { id: 'campo-hondo', kind: 'campamento', name: 'Campamento de los leñadores', fire: 'Los leñadores', x: -450, z: -130, turn: 3, coins: 4, foes: [['lobo', 0, 7], ['lobo', 5, 4]] },
  { id: 'campo-sur', kind: 'campamento', name: 'Campamento de la guardia', fire: 'La guardia', x: 210, z: 445, turn: 0, coins: 4, foes: [['crab', -4, 6], ['lobo', 4, 6]] },

  // Tumbas
  { id: 'tumbas-perpetua', kind: 'tumbas', name: 'Los diecinueve', x: 260, z: 0, turn: 0, coins: 4, foes: [['ahogado', 0, 6]] },
  { id: 'tumba-sira', kind: 'tumbas', name: 'Tumba vacía', x: -335, z: 325, turn: 2, coins: 5, foes: [['candelilla', 4, 6], ['candelilla', -4, 6]] },
  { id: 'tumbas-camino', kind: 'tumbas', name: 'Tumbas del camino', x: -125, z: 235, turn: 1, coins: 4, foes: [['losero', 0, 6]] },
  { id: 'tumbas-pardas', kind: 'tumbas', name: 'Tumbas de las colinas', x: 15, z: 470, turn: 0, coins: 4, foes: [['candelilla', 0, 7], ['losero', 2, 7]] },
  { id: 'tumbas-rio', kind: 'tumbas', name: 'Tumbas del río', x: -185, z: -115, turn: 3, coins: 4, foes: [['losero', 0, 7]] },
  { id: 'tumbas-mar', kind: 'tumbas', name: 'Tumbas de la orilla', x: 305, z: 420, turn: 0, coins: 5, foes: [['ahogado', 4, 6], ['ahogado', -4, 6]] },
  { id: 'tumbas-cuesta', kind: 'tumbas', name: 'Tumbas de la cuesta', x: 340, z: 40, turn: 1, coins: 4, foes: [['slime', 0, 6]] },

  // Granjas quemadas
  { id: 'granja-niebla', kind: 'granja', name: 'Granja de los Arce', x: 5, z: 255, turn: 0, coins: 4, foes: [['slime', 4, 7], ['slime', -4, 7]] },
  { id: 'granja-loma', kind: 'granja', name: 'Granja de la loma', x: -225, z: 345, turn: 1, coins: 4, foes: [['lobo', 2, 8], ['lobo', -2, 8]] },
  { id: 'granja-vela', kind: 'granja', name: 'Granja de la vela', x: 485, z: 140, turn: 3, coins: 5, foes: [['ahogado', 0, 7]] },
  { id: 'granja-alta', kind: 'granja', name: 'Granja Alta', x: -65, z: 425, turn: 2, coins: 4, foes: [['losero', 0, 7.5]] },
  { id: 'granja-ribera', kind: 'granja', name: 'Granja de la ribera', x: -275, z: -50, turn: 0, coins: 4, foes: [['crab', 4, 7]] },
  { id: 'granja-colina', kind: 'granja', name: 'Granja de la colina', x: 120, z: 430, turn: 1, coins: 4, foes: [['lobo', 3, 8], ['crab', -4, 8]] },
  { id: 'granja-seca', kind: 'granja', name: 'Granja Seca', x: 300, z: -130, turn: 2, coins: 4, foes: [['losero', 0, 7.5]] },
];

export const PAD = { flat: 7.5, edge: 12.5 }; // el terreno se allana hasta "flat" metros y se une al resto en "edge"

// ---------------- De qué está hecho cada lugar ----------------
// Piezas, en metros desde el centro. La entrada da a +Z.
//   s: forma ('box', 'cyl', 'rock' roca irregular, 'tent' lona, 'rib' costilla de barco)
//   m: material ('wood', 'char' madera quemada, 'stone', 'rock', 'cloth', 'iron', 'ash')
//   y: altura a la que empieza; rx, ry, rz: inclinación (solo dibujo)
//   hit: true = choca su caja entera · número = choca un cilindro de ese radio · nada = se atraviesa
//   line: el cilindro está tumbado y choca a todo su largo (metros)
//   ghost: choca, pero no se dibuja
const box = (m, x, y, z, w, h, d, o) => ({ s: 'box', m, x, y, z, w, h, d, ...o });
const cyl = (m, x, y, z, r, h, o) => ({ s: 'cyl', m, x, y, z, r, h, ...o });
const rock = (x, y, z, r, o) => ({ s: 'rock', m: 'rock', x, y, z, r, ...o });
const S = { hit: true };

const crate = (x, z, h = 0.9) => box('wood', x, 0, z, h, h, h, S);
const beam = (m, x, y, z, len, rx, ry, rz, t = 0.2) => box(m, x, y, z, t, t, len, { rx, ry, rz });

const campamento = {
  chest: { x: 2.6, z: -1.8 }, note: { x: -1.2, z: -3.6 },
  pieces: [
    // una tienda en pie y otra hundida
    { s: 'tent', m: 'cloth', x: -3.4, y: 0, z: -1, w: 2.6, h: 1.7, d: 3, hit: true },
    { s: 'tent', m: 'cloth', x: 3.6, y: 0, z: 1.8, w: 2.6, h: 0.55, d: 2.8, ry: 0.5 },
    beam('wood', 3.4, 0.55, 1.9, 2.8, 0.3, 0.7, 0, 0.09),
    // hoguera, apagada hasta que alguien la enciende (el fuego: views/fires-view.js)
    { s: 'cyl', m: 'ash', x: 0, y: 0, z: 0.6, r: 0.5, h: 0.9, hit: 0.5, ghost: true },
    ...Array.from({ length: 8 }, (_, i) => rock(Math.cos(i * 0.785) * 0.75, 0, 0.6 + Math.sin(i * 0.785) * 0.75, 0.2)),
    cyl('ash', 0, 0, 0.6, 0.62, 0.06), beam('char', 0.1, 0.1, 0.6, 0.9, 0.1, 0.6, 0, 0.12), beam('char', -0.1, 0.16, 0.6, 0.8, -0.1, 2.1, 0, 0.12),
    // troncos para sentarse
    { ...cyl('wood', -0.3, 0.24, 2.7, 0.24, 2.2), rz: Math.PI / 2, hit: 0.3, line: 2.2 }, { ...cyl('wood', 1.9, 0.24, 0.7, 0.22, 1.6), rx: Math.PI / 2, hit: 0.28, line: 1.6 },
    crate(-0.2, -2.9, 0.8), crate(4.1, -2.4), box('wood', 3.9, 0.9, -2.5, 0.6, 0.5, 0.6),
    // estaca con un trapo: se ve de lejos
    cyl('wood', -1.6, 0, -3.8, 0.06, 3.4, { hit: 0.12 }), box('cloth', -1.2, 2.6, -3.8, 0.8, 0.6, 0.03),
  ],
};

const cueva = {
  chest: { x: 0, z: -3.6 }, note: { x: 1.5, z: -2 },
  pieces: [
    // muros y techo que chocan, por dentro de las rocas que se ven
    box('rock', -3, 0, -2.2, 1.6, 3.4, 6.4, { ...S, ghost: true }), box('rock', 3, 0, -2.2, 1.6, 3.4, 6.4, { ...S, ghost: true }),
    box('rock', 0, 0, -5.6, 7.6, 3.4, 1.8, { ...S, ghost: true }), box('rock', 0, 2.6, -2.6, 7.6, 1, 6, { ...S, ghost: true }),
    rock(-3.6, -0.6, 0.2, 2, { sy: 1.25 }), rock(-3.9, -0.5, -2.4, 2.2, { sy: 1.3 }), rock(-3.4, -0.4, -5, 2.3, { sy: 1.15 }),
    rock(3.6, -0.6, 0, 2.1, { sy: 1.2 }), rock(3.9, -0.5, -2.6, 2.2, { sy: 1.35 }), rock(3.3, -0.4, -5.2, 2.2, { sy: 1.2 }),
    rock(0, -0.5, -6.8, 2.7, { sy: 1.2 }),
    // techo: losas grandes apoyadas en las paredes
    rock(-0.2, 2.3, -0.9, 3.1, { sy: 0.4 }), rock(0.4, 2.4, -3.8, 3.4, { sy: 0.45 }), rock(-1.6, 3.1, -2.6, 2, { sy: 0.6 }),
    // piedras caídas a la entrada
    rock(-2.1, -0.1, 2.6, 0.7, { hit: 0.6, top: 0.6 }), rock(2.7, -0.1, 2.9, 0.95, { hit: 0.8, top: 0.9 }), rock(3.6, 0, 4.1, 0.45),
    // restos de quien durmió aquí
    cyl('ash', -1.1, 0, -1.4, 0.45, 0.05), beam('char', -1.1, 0.08, -1.4, 0.7, 0, 0.8, 0, 0.1), box('cloth', -1.2, 0, -3.3, 0.8, 0.1, 1.7),
  ],
};

const naufragio = {
  chest: { x: 0.9, z: -0.6 }, note: { x: -2.2, z: 1.5 },
  pieces: [
    // quilla y costillas, con el casco abierto hacia la entrada
    box('wood', 0, 0, -1.9, 11, 0.45, 0.5, S),
    ...[-4.6, -3.1, -1.6, 1.6, 3.1, 4.6].map((x, i) => ({ s: 'rib', m: 'wood', x, y: 0.1, z: -1.9, r: 2.5 - Math.abs(x) * 0.22, cut: [0.95, 0.7, 1, 1, 0.75, 0.9][i] })),
    // tablas del costado que aún aguantan
    ...[0.5, 0.95, 1.4].map((y, i) => box('wood', -0.5 + i * 0.4, y, -3.9 - i * 0.16, 8.4 - i * 1.6, 0.36, 0.1)),
    box('wood', -0.3, 0, -3.95, 8.4, 1.8, 0.3, { ...S, ghost: true }),
    // mástil partido y vela
    { ...cyl('wood', -3.4, 0.2, 2.6, 0.2, 6.5), rz: Math.PI / 2 - 0.06, ry: 0.35, hit: 0.3, line: 6.5 },
    cyl('wood', -4.2, 0, -1.9, 0.24, 3.2, { hit: 0.3 }), box('cloth', -2.6, 0.05, 3.4, 2.6, 0.06, 1.8, { ry: 0.5 }),
    beam('wood', 4.6, 0.12, 1.6, 2.4, 0, 0.9, 0, 0.22), beam('wood', 3.2, 0.08, 3.1, 1.7, 0, -0.4, 0, 0.26), beam('wood', -5.3, 0.1, 1.5, 1.9, 0.05, 1.7, 0, 0.2),
    crate(2.6, -0.8, 0.8), cyl('wood', 3.5, 0, -0.4, 0.38, 0.95, { hit: 0.4 }), { ...cyl('wood', 2.3, 0.36, 2.2, 0.36, 0.9), rx: Math.PI / 2, ry: 0.6, hit: 0.45 },
    { s: 'rib', m: 'iron', x: 5.6, y: 0.2, z: 0.6, r: 0.5, cut: 1 }, cyl('iron', 5.6, 0.1, 0.6, 0.06, 1.5),
  ],
};

const tomb = (x, z, h, rz = 0) => [box('stone', x, 0, z, 0.85, h * 1.25, 0.2, { rz, hit: true }), box('ash', x, 0, z + 1.05, 0.9, 0.12, 1.7)];
const tumbas = {
  chest: { x: 0, z: -4.4 }, note: { x: 1.6, z: -4.2 },
  pieces: [
    ...tomb(-3, -2.4, 1.1, 0.06), ...tomb(-1.3, -2.5, 0.9, -0.09), ...tomb(1.4, -2.4, 1.2, 0.03), ...tomb(3.1, -2.6, 0.8, 0.13),
    ...tomb(-2.9, 1.1, 0.9, -0.05), ...tomb(-1.2, 1, 1.15, 0.1), ...tomb(1.5, 1.2, 0.7, -0.16), ...tomb(3.2, 1, 1, 0.05),
    // tapia baja, rota por delante
    box('stone', 0, 0, -5.6, 10.4, 0.9, 0.45, S), box('stone', -5.2, 0, -1.8, 0.45, 0.8, 7.2, S), box('stone', 5.2, 0, -2.7, 0.45, 0.85, 5.4, S),
    box('stone', -3.8, 0, 4, 2.4, 0.6, 0.45, S), box('stone', 5.1, 0, 2.2, 0.45, 0.4, 1.6, S), box('stone', 3.6, 0.02, 4.3, 0.7, 0.4, 0.5, { ry: 0.7 }),
    // farol apagado
    cyl('iron', -4.6, 0, -4.9, 0.05, 2.3, { hit: 0.12 }), box('iron', -4.6, 2.3, -4.9, 0.3, 0.4, 0.3),
  ],
};

const granja = {
  chest: { x: -2.4, z: -2.7 }, note: { x: 1.2, z: -3.1 },
  pieces: [
    // muros a medio caer, con la puerta al sur
    box('stone', 0, 0, -4.2, 8.4, 2.3, 0.4, S), box('stone', -4, 0, -2.6, 0.4, 1.9, 2.9, S), box('stone', -4, 0, 1, 0.4, 0.9, 2.6, S),
    box('stone', 4, 0, -1.6, 0.4, 1.4, 4.9, S), box('stone', -2.7, 0, 2.6, 3, 1.1, 0.4, S), box('stone', 2.9, 0, 2.6, 2.4, 0.7, 0.4, S),
    // chimenea: lo único entero
    box('stone', 2.6, 0, -3.5, 1.5, 4.6, 1.1, S), box('ash', 2.6, 0.02, -2.75, 1, 0.1, 0.6),
    // vigas quemadas
    beam('char', -1.4, 1.3, -1.7, 5.6, 0.42, 0.25, 0, 0.26), beam('char', 0.9, 0.9, -0.3, 5, 0.3, -0.5, 0, 0.24), beam('char', -2.4, 0.16, 0.7, 3.4, 0, 1.2, 0, 0.24),
    cyl('char', -3.6, 0, 2.6, 0.15, 2.4, { hit: 0.2 }), cyl('char', 1.2, 0, 2.6, 0.15, 1.8, { hit: 0.2 }),
    cyl('ash', -0.4, 0, -0.6, 2.2, 0.04), box('wood', 1.3, 0, -1.2, 1.4, 0.7, 0.8, { ...S }),
    // cerca
    ...[-6.4, -4.4, 4.4, 6.4].map((x) => cyl('wood', x, 0, 5.2, 0.09, 1.2, { hit: 0.12 })), beam('wood', -5.4, 0.8, 5.2, 2.2, 0, Math.PI / 2, 0, 0.1), beam('wood', 5.4, 0.5, 5.2, 2.2, 0, Math.PI / 2, 0.2, 0.1),
  ],
};

const FLOOR = 2.7; // altura del piso de la atalaya: se sube saltando por las cajas
const atalaya = {
  chest: { x: 0, z: -1.7, y: FLOOR }, note: { x: 3.2, z: 0.6 },
  pieces: [
    ...[[-1.9, -2.9], [1.9, -2.9], [-1.9, 0.9], [1.9, 0.9]].map(([x, z]) => cyl('wood', x, 0, z, 0.16, 5.2, { hit: 0.18 })),
    box('wood', 0, FLOOR - 0.22, -1, 4.2, 0.22, 4.2, S),
    box('wood', 0, 5.1, -1, 4.6, 0.14, 4.6, { rx: 0.12 }),
    // barandilla y riostras
    beam('wood', 0, FLOOR + 0.85, -2.95, 3.9, 0, Math.PI / 2, 0, 0.1), beam('wood', -1.95, FLOOR + 0.85, -1, 3.9, 0, 0, 0, 0.1),
    beam('wood', 0, 1.3, -2.9, 4.4, 0.6, Math.PI / 2, 0, 0.12), beam('wood', -1.9, 1.3, -1, 4.4, 0.6, 0, 0, 0.12),
    // escalones de cajas
    box('wood', 3.9, 0, 2.6, 1.5, 0.9, 1.5, S), box('wood', 2.75, 0, 1.55, 1.5, 1.8, 1.5, S),
    box('cloth', -1.98, 3.6, 0.2, 0.04, 1.3, 0.9), rock(-3.3, 0, 1.6, 0.5), rock(-2.8, 0, -3.8, 0.7, { hit: 0.5, top: 0.4 }),
  ],
};

export const KINDS = { campamento, cueva, naufragio, tumbas, granja, atalaya };

// Pasa un punto del lugar a coordenadas de la isla
export function placePoint(p, { x, z }) {
  const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][p.turn];
  return { x: p.x + x * c + z * s, z: p.z - x * s + z * c };
}
export const placeFlag = (p) => `lugar:${p.id}`;         // ya habéis estado allí
export const placeChestFlag = (p) => `cofre:l-${p.id}`;  // el cofre está abierto
export const place = (id) => PLACES.find((p) => p.id === id);
// Enemigos de todos los lugares, en coordenadas de la isla
export const placeFoes = () => PLACES.flatMap((p) => p.foes.map(([type, x, z]) => ({ type, place: p.id, ...placePoint(p, { x, z }) })));
