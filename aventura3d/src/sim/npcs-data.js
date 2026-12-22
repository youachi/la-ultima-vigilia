// Habitantes de la Aldea de Halmar: aspecto, dónde están y qué dicen.
// Para añadir un personaje, copia uno y cambia sus datos. El "id" va en las partidas guardadas: no lo
// cambies, aunque cambies el nombre.
//
//  look:   aspecto (ver character.js: colores, peinado, barba, sombrero, vestido...)
//  wander: radio en metros por el que pasea (0 = se queda quieto)
//  talk:   lo que dice la PRIMERA vez que hablas con él (una frase por cuadro)
//  again:  lo que dice las siguientes veces
//  light:  lo que dice cuando ya tenéis el ascua     end: tras encender el faro

export const NPCS = [
  {
    id: 'ilen',
    name: 'Aldren',
    role: 'cartógrafo',
    x: 8, z: 41,
    look: {
      body: 'male', skin: '#e0ac69', hair: '#a9a9a4', hairStyle: 'short', beard: '#a9a9a4',
      top: '#2c5a62', pants: '#3a3f4e', boots: '#5c3a21', satchel: true, hunch: 0.08, sleeves: 'long', trim: '#c9a25a',
    },
    wander: 0,
    talk: [
      'Llegas a tiempo, Maren. Anoche la niebla volvió a cubrir el mar, y no se encendió ningún faro.',
      'Hace once días que no entra un barco. Queda harina para dos semanas. Después, no sé qué les diré a los de la aldea.',
      'Necesito que hagas aquello para lo que te formé: ir, observar y volver con la verdad, aunque no guste.',
      'Empieza por las Ruinas del Vigía. Sigue el camino hacia el norte. Entre los muros hay una escalera que baja a una cripta.',
      'Mis cartas de la isla están incompletas. Si llegas al Santuario de las Campanas, a la Torre de los Caídos, al Círculo de los Juramentos o al Lago de los Ahogados, toma nota de lo que veas.',
      'Llévate la espada de tu abuelo. De los que salieron sin arma no ha vuelto ninguno.',
    ],
    again: [
      'Las ruinas están al norte, siguiendo el camino. Vuelve con vida, Maren. Las notas son lo de menos.',
    ],
    light: [
      'Esa luz... Entonces era cierto. Llévala al faro, al sureste. No te detengas por nada.',
    ],
    end: [
      'He trazado el faro en la carta con tinta negra, como los que siguen en pie. Hacía años que no usaba esa tinta.',
    ],
  },
  {
    id: 'mirta',
    name: 'Edda',
    role: 'la más anciana',
    x: -7.5, z: 21,
    look: {
      body: 'female', skin: '#f0c8a0', hair: '#f4f4f4', hairStyle: 'bun', top: '#5d275d', dress: '#7a4b8f', sleeves: 'long',
      apron: '#e8dcc4', boots: '#3b2a20', hunch: 0.22, scale: 0.93,
    },
    wander: 0,
    talk: [
      'La niebla ya vino una vez, hace sesenta años. Mi padre era el farero.',
      'Subió a hacer la última vigilia y no bajó. Decía que un faro no se apaga solo: que algo se lleva su luz.',
      'Si subes a la Colina del Faro, pon la mano en la linterna. Si está fría, le han arrancado el ascua.',
      'Hay algo más. El Vigía dejó cuatro reliquias en la isla, cada una tras una prueba: en el Santuario, en la Torre, en el Círculo y en el Lago. Quien las buscó no volvió para contarlo.',
    ],
    again: [
      'Un faro no se apaga solo, Maren. Recuérdalo cuando estés ahí abajo.',
      'Las reliquias del Vigía siguen donde las dejó: el Santuario de las Campanas, la Torre de los Caídos, el Círculo de los Juramentos y el Lago de los Ahogados.',
    ],
    light: [
      'Está caliente. Es el ascua del faro... Mi padre murió por no tenerla. Súbela a la colina, por él.',
    ],
    end: [
      'Anoche vi la luz desde mi cama, igual que cuando era niña. Ya puedo descansar. Y él también.',
    ],
  },
  {
    id: 'odon',
    name: 'Bram',
    role: 'herrero',
    x: 7, z: 19.5,
    look: {
      body: 'male', sleeves: 'short', skin: '#c68642', hair: '#1a1c2c', hairStyle: 'bald', beard: '#1a1c2c',
      top: '#a39a80', apron: '#5c3a21', pants: '#333c57', boots: '#1a1c2c', scale: 1.06, bulk: 1.2,
    },
    wander: 0,
    talk: [
      'Esa espada la forjé yo, para tu abuelo. Está mellada, pero no se partirá.',
      'Escucha. El cangrejo acorazado alza las pinzas antes de cerrar. Apártate en ese momento y golpea después. Mi hermano no se apartó.',
      'No pelees sin aliento. Correr cansa, y al que se cansa lo alcanzan.',
      'Acaba con cinco de esos animales y te templaré la hoja como es debido. No quiero dinero.',
    ],
    again: [
      'Pinzas en alto, apártate. Pinzas en el suelo, golpea.',
    ],
    end: [
      'Vuelven los barcos. Me han encargado doce anclas. Nunca me había alegrado tanto de no dormir.',
    ],
  },
  {
    id: 'nilo',
    name: 'Osric',
    role: 'pescador',
    x: -8.5, z: 42,
    look: {
      body: 'male', skin: '#8d5524', hair: '#2c1b10', hairStyle: 'short', top: '#44618a', pants: '#6b6250', sleeves: 'long', trim: '#d9c9a0',
      boots: '#7a5a38', hat: { type: 'wide', color: '#d9b27c' },
    },
    wander: 2,
    talk: [
      'Si vas al Lago Hondo, mide tus fuerzas. El agua está helada y la orilla engaña.',
      'Cuando el aliento se te acabe, el lago no te dará otra oportunidad. He sacado del agua a tres vecinos este invierno.',
      'Y cuidado al caer la tarde. Los limos salen con la niebla. Parecen lentos, hasta que los tienes encima.',
    ],
    again: [
      'El agua no perdona, Maren. Tampoco a los que vivimos de ella.',
    ],
    end: [
      'Anoche salí a faenar guiándome por el faro. Volvimos todos. Hacía mucho que no podía decir eso.',
    ],
  },
  {
    id: 'brisa',
    name: 'Lena',
    role: 'hija del farero',
    x: 3, z: 28,
    look: {
      body: 'female', skin: '#ffdbac', hair: '#b5894f', hairStyle: 'pigtails', top: '#2f7a86', dress: '#2f7a86', sleeves: 'long', apron: '#efe4cc',
      boots: '#6b3f2a', scale: 0.68, child: true,
    },
    wander: 5,
    speed: 2.6,
    talk: [
      '¿Vas a las ruinas? Mi padre fue hacia allí cuando se apagó el faro.',
      'Me dijo que dejaría una moneda en lo alto de una columna, para que supiera que había llegado.',
      'Yo no alcanzo. Si está allí, ¿me lo dirás?',
    ],
    again: [
      '¿Has mirado en las columnas? Es la más baja de todas.',
    ],
    end: [
      'El faro está encendido. Si mi padre está ahí fuera, ahora podrá encontrar el camino.',
    ],
  },
];
