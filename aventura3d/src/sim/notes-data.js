// Las notas de la cripta y de la isla, como DATOS. Las de la cripta cuentan qué pasó: quién es El Extinto y qué fue de Joren,
// el farero, el padre de Lena. Leerlas no es obligatorio.
//
//   id:     la marca que queda en la partida al leerla es "nota:<id>" (no lo cambies)
//   x, z:   dónde está (coordenadas de la cripta; ver dungeon-data.js)   facing: hacia dónde mira
//   wall:   está grabada en la pared (sin atril ni papel)
//   need:   marca necesaria para poder leerla
//   by:     quién la escribió (sale como título del cuadro de texto)
//   lines:  una frase por cuadro

export const NOTES = [
  {
    id: 'apagon', x: 2008.8, z: 3, facing: -Math.PI / 2, by: 'Nota de Joren, farero',
    lines: [
      'Alguien subió al faro durante mi guardia. Llevaba un capote de farero, de los que ya no se cosen.',
      'Cogió el ascua con las manos desnudas y no se quemó. Lo he seguido hasta aquí abajo.',
      'Si lees esto y yo no he vuelto, no bajes sin un arma.',
    ],
  },
  {
    id: 'llave', x: 1988.8, z: -28.6, facing: Math.PI / 2, need: 'limpio:nido', by: 'Nota de Joren, farero',
    lines: [
      'Las criaturas de la niebla no lo atacan. Se apartan cuando pasa, como si lo conocieran.',
      'He dejado la llave de hierro en su nido. Mientras la guarden ellas, nadie llegará hasta él por descuido.',
    ],
  },
  {
    id: 'cuaderno', x: 2014, z: -48.8, facing: Math.PI, by: 'Cuaderno viejo. Firma Halvard, farero',
    lines: [
      'Tercera noche de niebla. El ascua se muere. El Vigía dejó escrito cómo mantenerla: hace falta alguien que arda con ella.',
      'No lo he contado en casa. Edda tiene nueve años y cree que los faros no se apagan.',
    ],
  },
  {
    id: 'cuenta', x: 1991.2, z: -43.6, facing: Math.PI / 2, by: 'Cuaderno viejo. Última página',
    lines: [
      'Está hecho. El faro arde otra vez, y lo que arde soy yo. Aquí abajo no hay frío, ni sueño, ni días.',
      'Si la cuenta del Vigía es buena, tengo sesenta años de luz. Después me apagaré y olvidaré por qué vine.',
      'Cuando eso pase, que nadie me deje subir a buscar más.',
    ],
  },
  {
    id: 'tapiado', x: 1971.2, z: -43.4, facing: Math.PI / 2, by: 'Última nota de Joren',
    lines: [
      'Es Halvard, el padre de Edda. Se apagó, y ha ido a buscar lo único que recuerda: la luz.',
      'No puedo con él. He cerrado el portón y me he tapiado aquí con la llave. La pólvora queda al otro lado, para quien venga a terminarlo.',
      'Para Lena. Llegué hasta el final del camino, como te prometí. No me perdí. Esta noche enciende tú la lámpara de casa.',
    ],
  },
  {
    id: 'nombre', x: 2010.4, z: -77.2, facing: 0, wall: true, need: 'jefe-vencido', by: 'Arañazos en la piedra',
    lines: [
      'Hay cientos de marcas, unas encima de otras. Siempre la misma palabra: Edda.',
      'Las últimas apenas se leen. Olvidó su propio nombre mucho antes que este.',
    ],
  },
];

// Las notas de la isla. "place" es el lugar donde están (places-data.js). Hablan de los barcos, de
// quienes buscaron a Joren y del otro faro, el de Poniente, que en la aldea nadie nombra.
export const ISLAND_NOTES = [
  {
    id: 'perpetua', place: 'perpetua', by: 'Diario de a bordo. La Perpetua',
    lines: [
      'Vemos una luz. El piloto jura que es Halmar. Con una sola no puede saberlo: puede ser cualquier costa.',
      'Dos luces dicen dónde estás. Una sola solo dice que hay tierra, y casi siempre lo dice tarde.',
    ],
  },
  {
    id: 'golondrina', place: 'golondrina', by: 'Cuaderno de un grumete',
    lines: [
      'Lo primero que me enseñaron: pon los dos faros en línea y el paso está limpio.',
      'Le he preguntado al contramaestre cuál es el segundo. Dice que el de Poniente lleva apagado desde antes de que él navegara.',
    ],
  },
  {
    id: 'brava', place: 'brava', by: 'Carta mojada, sin firma',
    lines: [
      'Mi abuela lavaba la ropa de la farera de Poniente. Contaba que no se marchó en ningún barco.',
      'Una noche bajó al pozo que hay debajo de la torre y echó el cierre por dentro. Desde entonces el pozo está lleno de agua.',
    ],
  },
  {
    id: 'joren-poniente', place: 'campo-joren', by: 'Nota de Joren, farero',
    lines: [
      'He mirado primero en Poniente. La torre está vacía y el pozo, inundado hasta el borde. Ahí no hay ladrón que valga.',
      'Pero he visto luz debajo del agua. Muy abajo, y quieta. Volveré cuando tenga el ascua.',
    ],
  },
  {
    id: 'buscadores', place: 'campo-norte', by: 'Cuaderno de los buscadores',
    lines: [
      'Sexta noche. De cinco quedamos dos. Los cangrejos bajan al río en cuanto oscurece.',
      'Si alguien encuentra esto, que se lo lleve a Bram, el herrero. Que sepa que la espada aguantó más que yo.',
    ],
  },
  {
    id: 'perro', place: 'campo-este', by: 'Tabla de un pastor',
    lines: ['Conté noventa ovejas al entrar la niebla y noventa al salir. Ninguna hacía sombra.', 'No las he llevado a casa.'],
  },
  {
    id: 'diecinueve', place: 'tumbas-perpetua', by: 'Losa sin pulir',
    lines: ['Aquí están los de la Perpetua. No supimos sus nombres.', 'Pusimos diecinueve piedras y a la mañana siguiente había veinte.'],
  },
  {
    id: 'sira', place: 'tumba-sira', by: 'Lápida',
    lines: [
      'Sira, farera de Poniente. Mujer de Halvard, madre de Edda.',
      'Debajo, a mano y con otra letra: «No está aquí. El mar no la ha devuelto. No se lo digáis a la niña».',
    ],
  },
  {
    id: 'arce', place: 'granja-niebla', by: 'Papel clavado en la puerta',
    lines: ['Nos vamos a la aldea. La niebla ya llega al pajar.', 'He soltado a los animales. No han querido irse.'],
  },
  {
    id: 'vela', place: 'granja-vela', by: 'Página arrancada',
    lines: [
      'Padre salió a por el ganado con niebla y ha vuelto esta noche. Está de pie en el patio. Mira la casa y no entra.',
      'Madre ha puesto una vela en la ventana para que no se acerque. Queda media vela.',
    ],
  },
  {
    id: 'dos-fuegos', place: 'cueva-vigia', by: 'Grabado en la roca. Mano del Vigía',
    lines: [
      'Dos fuegos encendí, uno en cada orilla, y les di el mismo aliento.',
      'Juntos no necesitan a nadie. Un fuego solo se come a quien lo cuida.',
    ],
  },
  {
    id: 'carta', place: 'cueva-raiz', by: 'Borrador de Aldren, cartógrafo',
    lines: [
      'En mi carta hay dos faros. La aldea me pidió que borrara uno: decían que a Edda le hacía daño verlo.',
      'Lo borré. Está en la costa de poniente, pasado el Círculo. Un mapa que calla también miente.',
    ],
  },
  {
    id: 'guardia', place: 'atalaya-norte', by: 'Libro de guardia',
    lines: ['Desde aquí se veían las dos luces, y nadie subía armado.', 'Hoy no se ve ninguna. He pedido el relevo. Creo que no queda quien venga.'],
  },
  {
    id: 'verde', place: 'atalaya-sur', by: 'Aviso clavado en la madera',
    lines: ['Si ves una luz verde entre los árboles, no bajes. No es nadie que conozcas.', 'Aunque te llame.'],
  },
];

export const noteFlag = (id) => `nota:${id}`;
export const findNote = (id) => NOTES.find((n) => n.id === id) ?? ISLAND_NOTES.find((n) => n.id === id);
export const notesRead = (s, list = NOTES) => list.filter((n) => s.flags.has(noteFlag(n.id))).length;
