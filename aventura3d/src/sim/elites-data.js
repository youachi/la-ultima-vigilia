// Las cinco criaturas que mandan en cada zona de la isla, como DATOS. Son enemigos más grandes y
// fuertes que los demás. Cada una se derrota una sola vez y deja una buena bolsa de monedas.
// Lo que hacen está en enemies-dark.js; su aspecto, en views/enemy-view-dark.js.
//
//   scale: cuánto más grande que el enemigo normal del que sale (solo para el dibujo)
//   flag:  marca que queda en la partida (no la cambies)

export const ELITES = {
  loba: {
    name: 'La Loba Cenicienta', zone: 'Bosque de Umbría', x: -372, z: 142, scale: 1.75, coins: 15, flag: 'vencido:loba',
    text: 'El bosque se ha quedado callado. Las demás ya no tienen a quién seguir.',
  },
  enlosador: {
    name: 'El Enlosador', zone: 'Meseta Yerma', x: 372, z: -22, scale: 1.7, coins: 15, flag: 'vencido:enlosador',
    text: 'La losa que cargaba tiene un nombre tallado por dentro. Está borrado a golpes.',
  },
  yunque: {
    name: 'El Yunque', zone: 'Cordillera Blanca', x: 132, z: -232, scale: 1.9, coins: 15, flag: 'vencido:yunque',
    text: 'No era una roca. Llevaba tanto tiempo quieto que le habían crecido raíces encima.',
  },
  luzverde: {
    name: 'La Luz Verde', zone: 'Colinas Pardas', x: 322, z: 372, scale: 1.8, coins: 15, flag: 'vencido:luzverde',
    text: 'Se apaga despacio. Durante un momento parece que ha dicho un nombre.',
  },
  capitan: {
    name: 'El capitán de la Perpetua', zone: 'Costa de Halmar', x: -36, z: 540, scale: 1.45, coins: 15, flag: 'vencido:capitan',
    text: 'Suelta el timón que llevaba agarrado. Por fin da el barco por perdido.',
  },
};

export const isElite = (type) => type in ELITES;
// Los jefes de las dos criptas
export const BOSSES = { boss: 'El Extinto', sira: 'La Celadora' };
export const isBoss = (type) => type in BOSSES;
// Nombre que sale en la barra de vida grande
export const BIG_NAMES = { ...BOSSES, ...Object.fromEntries(Object.entries(ELITES).map(([k, e]) => [k, e.name])) };
// Tamaño aproximado, para apuntar al centro y poner la marca de "fijado" encima
export const sizeOf = (type) => (type === 'boss' ? 2.6 : type === 'sira' ? 2 : ELITES[type]?.scale ?? 1);
