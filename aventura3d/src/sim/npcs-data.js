// Habitantes de la Aldea de Halmar: aspecto, dónde están y qué dicen.
// Para añadir un personaje, copia uno y cambia sus datos. El "id" va en las partidas guardadas: no lo
// cambies, aunque cambies el nombre.
//
//  look:   aspecto (ver character.js: colores, peinado, barba, sombrero, vestido...)
//  wander: radio en metros por el que pasea (0 = se queda quieto)
//  day:    su día. Cada fila dice desde qué hora está en un sitio (y ahí sigue hasta la siguiente fila):
//          from: hora · at: [x, z] · via: por dónde va desde la plaza · face: hacia dónde mira allí
//          (radianes, 0 = norte) · wander. La fila de las 9:30 tiene que ser su sitio de siempre (x, z)
//  talk:   lo que dice la PRIMERA vez que hablas con él (una frase por cuadro)
//  again:  lo que dice las siguientes veces
//  light:  lo que dice cuando ya tenéis el ascua
//  half:   con un faro encendido (si no hay, dice "end")     end: con los dos
//  news:   noticias (una o una lista): se dan una vez, cuando el grupo tiene todas las marcas de
//          "needs" (por ejemplo, haber leído una nota de la cripta). Dejan la marca "flag", y desde
//          entonces sus "again", "half" y "end" sustituyen a los de siempre

export const NPCS = [
  {
    id: 'ilen',
    name: 'Aldren',
    role: 'cartógrafo',
    x: 8, z: 41,
    day: [
      { from: 8.5, at: [8, 41], via: [[4, 36]] },
      { from: 14.5, at: [14.4, 42.3], via: [[4, 36], [7.6, 42], [10.7, 42]], face: 0 }, // dentro, con sus cartas
    ],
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
    half: [
      'Una luz dice que hay tierra, Maren. Hacen falta dos para decir cuál. Hay un faro que borré de mis cartas porque la aldea me lo pidió.',
      'No me toca a mí contártelo. Habla con Edda.',
    ],
    end: [
      'He trazado los dos faros en la carta con tinta negra, como los que siguen en pie. Hacía años que no usaba esa tinta.',
    ],
  },
  {
    id: 'mirta',
    name: 'Edda',
    role: 'la más anciana',
    x: -7.5, z: 21,
    day: [
      { from: 8, at: [-7.5, 21], via: [[-3, 26]] },
      { from: 15, at: [-20, 21.6], via: [[-3, 26], [-10, 24.8], [-20, 24.4]], face: 0 }, // en el huerto
      { from: 19, at: [-13.4, 19], via: [[-3, 26], [-7.6, 20], [-10, 20]], face: 0 },    // junto al fuego
    ],
    look: {
      body: 'female', skin: '#f0c8a0', hair: '#f4f4f4', hairStyle: 'bun', top: '#5d275d', dress: '#7a4b8f', sleeves: 'long',
      apron: '#e8dcc4', boots: '#3b2a20', hunch: 0.22, scale: 0.93,
    },
    wander: 0,
    talk: [
      'La niebla ya vino una vez, hace sesenta años. Mi padre era el farero.',
      'Subió a hacer la última vigilia. Al amanecer el faro ardía otra vez, pero él no estaba. Yo tenía nueve años.',
      'Decía que un faro no se apaga solo: que algo se lleva su luz.',
      'Si subes a la Colina del Faro, pon la mano en la linterna. Si está fría, le han arrancado el ascua.',
      'Hay algo más. El Vigía dejó cuatro reliquias en la isla, cada una tras una prueba: en el Santuario, en la Torre, en el Círculo y en el Lago. Quien las buscó no volvió para contarlo.',
    ],
    again: [
      'Un faro no se apaga solo, Maren. Recuérdalo cuando estés ahí abajo.',
      'Las reliquias del Vigía siguen donde las dejó: el Santuario de las Campanas, la Torre de los Caídos, el Círculo de los Juramentos y el Lago de los Ahogados.',
    ],
    light: [
      'Está caliente. Es el ascua del faro... Mi padre lo dio todo por ella. Súbela a la colina, por él.',
    ],
    half: ['Poniente está al oeste, pasado el Círculo de los Juramentos, donde se acaba la tierra. No mires el pozo mucho rato. Baja.'],
    end: [
      'Anoche vi las dos luces desde mi cama. La de mi padre y la de mi madre. Ya puedo descansar.',
    ],
    news: [{
      needs: ['faro'], flag: 'dicho:poniente',
      lines: [
        'Está encendido. Mi padre estaría orgulloso... Siéntate, Maren. Hay algo que esta aldea calla por mí.',
        'Hubo dos faros. El otro era Poniente, y mi madre era su farera. Se llamaba Sira.',
        'Cuando mi padre no volvió, ella bajó al pozo que hay bajo su torre y echó el cierre por dentro. Con el ascua. Nadie ha vuelto a encenderlo.',
        'Los viejos decían que un fuego solo se come a quien lo cuida, y que los dos juntos no necesitan a nadie. Si Halmar arde solo, dentro de unos años hará falta otro Halvard.',
        'Ve a Poniente. Sigue el camino del Círculo hasta el mar. Desde que arde este faro, dicen que el agua del pozo ha bajado.',
      ],
    }, {
      needs: ['jefe-vencido', 'nota:tapiado'], flag: 'dicho:mirta',
      lines: [
        '¿Halvard? Hace sesenta años que nadie dice ese nombre en voz alta.',
        'Así que era él. Sesenta años ardiendo ahí abajo para que yo durmiera con luz.',
        'No bajes la mirada, Maren. Lo has dejado descansar. Es más de lo que pude hacer yo.',
      ],
      again: ['Sesenta años creyendo que nos había dejado. Y estaba bajo nuestros pies.'],
      end: ['Anoche vi las dos luces desde mi cama. La de mi padre y la de mi madre. Ya puedo descansar. Y ellos también.'],
    }, {
      needs: ['jefa-vencida', 'nota:sira-ultima'], flag: 'dicho:sira',
      lines: [
        '¿Escribió eso? Léemelo otra vez. Despacio.',
        '«Que Edda no sepa cuidar un fuego»... Aprendí de todas formas, madre. El de la cocina. Nunca se me ha apagado.',
        'Los dos quisieron que yo no tuviera que elegir. Y me dejaron sola las dos veces.',
        'No los perdono del todo. Pero esta noche voy a dormir.',
      ],
      again: ['Tengo su letra bajo la almohada. A mi edad.'],
      half: ['Tengo su letra bajo la almohada. A mi edad. Enciende su faro, Maren.'],
      end: ['Las dos luces se cruzan justo encima de esta casa. Lo he mirado bien. Se cruzan aquí.'],
    }],
  },
  {
    id: 'odon',
    name: 'Bram',
    role: 'herrero',
    x: 7, z: 19.5,
    day: [
      { from: 7, at: [7, 19.5], via: [[3, 25]] },
      { from: 21, at: [14, 18.6], via: [[3, 25], [7.2, 19], [9.7, 19]], face: -Math.PI / 2 },
    ],
    look: {
      body: 'male', sleeves: 'short', skin: '#c68642', hair: '#1a1c2c', hairStyle: 'bald', beard: '#1a1c2c',
      top: '#a39a80', apron: '#5c3a21', pants: '#333c57', boots: '#1a1c2c', scale: 1.06, bulk: 1.2,
    },
    wander: 0,
    talk: [
      'Esa espada la forjé yo, para tu abuelo. Está mellada, pero no se partirá.',
      'Escucha. El cangrejo acorazado alza las pinzas antes de cerrar. Apártate en ese momento y golpea después. Mi hermano no se apartó.',
      'No pelees sin aliento. Correr cansa, y al que se cansa lo alcanzan.',
      'Acaba con cinco de esos animales y te templaré la hoja como es debido. Por eso no quiero dinero.',
      'Lo del banco sí se paga. El hierro no llega desde que no hay barcos. Echa un vistazo.',
    ],
    again: [
      'Pinzas en alto, apártate. Pinzas en el suelo, golpea. Y si traes monedas, mira en el banco.',
    ],
    half: [
      'Anoche pasó un barco. Vio la luz, dio dos vueltas y no se atrevió a entrar. Un faro solo no le dice a nadie dónde está.',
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
    day: [
      { from: 7.5, at: [-8.5, 42], via: [[-3, 35]], wander: 2 },
      { from: 15, at: [-43.4, -13.6], via: [[-3, 26], [-6, 26.8], [-20, 25], [-38, 2], [-43.5, -10]], face: Math.PI / 2 }, // en el embarcadero
      { from: 19.5, at: [-14.8, 42], via: [[-3, 35], [-8.6, 42], [-11.2, 42]], face: Math.PI / 2 },
    ],
    look: {
      body: 'male', skin: '#8d5524', hair: '#2c1b10', hairStyle: 'short', top: '#44618a', pants: '#6b6250', sleeves: 'long', trim: '#d9c9a0',
      boots: '#7a5a38', hat: { type: 'wide', color: '#d9b27c' },
    },
    wander: 2,
    talk: [
      'Si vas al Lago Hondo, mide tus fuerzas. El agua está helada y la orilla engaña.',
      'Cuando el aliento se te acabe, el lago no te dará otra oportunidad. He sacado del agua a tres vecinos este invierno.',
      'Y cuidado al caer la tarde. Los limos salen con la niebla. Parecen lentos, hasta que los tienes encima.',
      'Los limos son lo de menos. Hay cinco criaturas que mandan en la isla: en Umbría, en la Meseta, bajo la Cordillera, en las Colinas y en la costa. Si algún día caen, ven a contármelo.',
    ],
    again: [
      'El agua no perdona, Maren. Tampoco a los que vivimos de ella.',
    ],
    half: [
      'Salí a probar la luz nueva. Es buena, pero engaña: dos veces creí que volvía a casa, y eran los Riscos.',
      'Mi abuelo ponía dos luces en línea. Nunca me dijo cuál era la segunda.',
    ],
    end: [
      'Anoche salí a faenar con las dos luces en línea. Volvimos todos. Hacía mucho que no podía decir eso.',
    ],
  },
  {
    id: 'brisa',
    name: 'Lena',
    role: 'hija del farero',
    x: 3, z: 28,
    day: [
      { from: 8, at: [3, 28], via: [], wander: 5 },
      { from: 19.5, at: [-19.3, 33.3], via: [[-3, 33], [-15.4, 33], [-18, 33]], face: -Math.PI / 2 }, // en casa, junto a la ventana
    ],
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
    half: [
      'El faro está encendido, pero mi padre no ha vuelto. Bajó a la cripta. ¿No dejó nada escrito?',
    ],
    end: [
      'Los faros están encendidos, pero mi padre no ha vuelto. Bajó a la cripta. ¿No dejó nada escrito?',
    ],
    news: {
      needs: ['nota:tapiado'], flag: 'dicho:brisa',
      lines: [
        '¿Es su letra?',
        '«Llegué hasta el final del camino. No me perdí»... Entonces no va a volver.',
        'Gracias por decírmelo. Los demás bajan la voz cuando paso.',
        'Esta noche encenderé yo la lámpara.',
      ],
      again: ['La lámpara de casa está encendida. Él la veía desde el faro.'],
      half: ['Aldren dice que un faro necesita a alguien que lo cuide. Cuando sea mayor, la guardia será mía.'],
      end: ['Edda dice que los dos faros ya no necesitan a nadie. Subiré igual, a verlos. Eso no quema.'],
    },
  },
];
