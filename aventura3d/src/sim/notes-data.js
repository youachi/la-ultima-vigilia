// Las notas de la cripta, como DATOS. Cuentan qué pasó: quién es El Extinto y qué fue de Joren,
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

export const noteFlag = (id) => `nota:${id}`;
export const notesRead = (s) => NOTES.filter((n) => s.flags.has(noteFlag(n.id))).length;
