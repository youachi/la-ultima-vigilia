// Habitantes de la Aldea de Halmar: aspecto, dónde están y qué dicen.
// Para añadir un personaje, copia uno y cambia sus datos. El "id" va en las partidas guardadas: no lo
// cambies, aunque cambies el nombre.
//
//  look:   aspecto (ver character.js: colores, peinado, barba, sombrero, vestido...)
//  wander: radio en metros por el que pasea (0 = se queda quieto)
//  day:    su día. Cada fila dice desde qué hora está en un sitio (y ahí sigue hasta la siguiente fila):
//          from: hora · at: [x, z] · via: por dónde va desde la plaza · face: hacia dónde mira allí
//          (radianes, 0 = norte) · wander · meet: corrillo al que se une (gossip-data.js) ·
//          path: un camino [[x, z], ...] que anda de ida y vuelta (los caminantes; empieza en "at") ·
//          wet: dónde se pone a cubierto si llueve a esa hora (como una fila, sin "from"; si no lo tiene, sigue donde estaba). La fila de las 9:30 tiene que ser su sitio de siempre (x, z)
//  voice:  tono de su murmullo cuando habla con otro vecino (Hz)
//  talk:   lo que dice la PRIMERA vez que hablas con él (una frase por cuadro)
//  again:  lo que dice las siguientes veces
//  light:  lo que dice cuando ya tenéis el ascua
//  scared: lo que dice mientras hay enemigos en la aldea (raid.js)
//  alarm:  adónde va entonces, si no es a su casa (como una fila de "day")
//  rainy:  lo que dice si se le vuelve a hablar mientras llueve (una vez por chubasco)
//  half:   con un faro encendido (si no hay, dice "end")     end: con los dos
//  daily:  lo que va contando si se le vuelve a hablar, después de lo de siempre: { text, needs, not }, con las condiciones
//          de quests-data.js
//  news:   noticias (una o una lista): se dan una vez, cuando el grupo tiene todas las marcas de
//          "needs" (por ejemplo, haber leído una nota de la cripta). Dejan la marca "flag", y desde
//          entonces sus "again", "half" y "end" sustituyen a los de siempre. Con allDone, además no
//          puede quedar nada por hacer en la isla

import { NEIGHBORS } from './neighbors-data.js';

// Techos que comparten. Al granero se llega rodeando el carro; a la fragua, por su puerta
const barn = (via, at, face) => ({ at, via: [...via, [17.2, 29.6], [17.4, 26.5], [19.3, 26.5]], face, meet: 'lumbre' });
const FORGE = [[3, 25], [7.2, 19], [9.7, 19]];
const PORCH = { at: [-8.45, 21], via: [[-3, 26]], face: -Math.PI / 2 }; // Edda, bajo su tejadillo

export const NPCS = [
  {
    id: 'ilen',
    name: 'Aldren',
    role: 'cartógrafo',
    x: 8, z: 41, voice: 430,
    day: [
      { from: 8.5, at: [8, 41], via: [[4, 36]], wet: { at: [14.4, 42.3], via: [[4, 36], [7.6, 42], [10.7, 42]], face: 0 } },
      { from: 14.5, at: [14.4, 42.3], via: [[4, 36], [7.6, 42], [10.7, 42]], face: 0 }, // dentro, con sus cartas
      { from: 17.7, at: [9.9, 33.5], via: [[4, 36]], face: 0.2, meet: 'lumbre', wet: barn([[4, 36], [12.2, 33.4]], [21.4, 27.7], 0.46) },
      { from: 19.5, at: [14.4, 42.3], via: [[4, 36], [7.6, 42], [10.7, 42]], face: 0 },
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
    daily: [
      { text: 'Cuando dudes entre dos caminos, toma el que menos te apetezca. Suele ser el que falta en mi carta.', not: [{ flag: 'carta-completa' }] },
      { text: 'De noche trabajo sin vela, con lo que entra del faro. Cuatro trazos, espero la vuelta, y otros cuatro.', needs: [{ flag: 'faro' }] },
      { text: 'La Meseta la dibujé de oídas. Me daba miedo subir. Ahora que has estado tú, ya puedo decirlo.', needs: [{ visited: 'Meseta Yerma' }] },
      { text: 'Lena me ha pedido papel. Dibuja la isla con la aldea en medio y todo lo demás muy pequeño. No la he corregido.', needs: [{ flag: 'poniente' }] },
      { text: 'Ayer se me fue la mañana mirando la carta. No le busqué ni un error.', needs: [{ flag: 'carta-completa' }] },
    ],
    again: [
      'Las ruinas están al norte, siguiendo el camino. Vuelve con vida, Maren. Las notas son lo de menos.',
    ],
    rainy: 'Con lluvia no se dibuja al aire libre. La tinta se corre, y los ríos acaban donde les da la gana.',
    scared: ['Entra o sal, Maren, pero no dejes la puerta abierta.'],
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
    news: {
      needs: ['poniente'], allDone: true, flag: 'carta-completa',
      lines: [
        'Déjame ver tus notas... Los naufragios, las tumbas, las cuevas. Hasta los campamentos de los que no volvieron.',
        'Treinta años dibujando esta isla, y dejé en blanco todo lo que me daba miedo. Tú has ido a mirarlo.',
        'Siéntate. Tú me dictas y yo paso a tinta. Esto lo terminamos hoy.',
        'Ya está. Aquí abajo va una firma, y no es la mía. Las cartas las firma quien las anda.',
      ],
      end: ['La he colgado donde le da la luz por la mañana. Cuando entre un barco y pregunte quién hizo la carta, diré tu nombre.'],
    },
  },
  {
    id: 'mirta',
    name: 'Edda',
    role: 'la más anciana',
    x: -7.5, z: 21, voice: 640,
    day: [
      { from: 8, at: [-7.5, 21], via: [[-3, 26]], wet: PORCH },
      { from: 10.8, at: [2.9, 22.6], via: [[-3, 26]], face: -Math.PI / 2, meet: 'camino', wet: { at: [12.3, 19.5], via: FORGE, face: -1.08, meet: 'camino' } }, // de charla con Bram
      { from: 13, at: [-7.5, 21], via: [[-3, 26]], wet: PORCH },
      { from: 15, at: [-20, 21.6], via: [[-3, 26], [-10, 24.8], [-20, 24.4]], face: 0, wet: PORCH }, // en el huerto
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
    daily: [
      { text: 'Come algo antes de irte. Nadie ha encontrado nunca nada bueno con el estómago vacío.' },
      { text: 'Por la noche dejo el fuego bajo, no apagado. Un fuego apagado hay que ir a pedirlo. Uno bajo solo hay que cuidarlo.' },
      { text: 'Los ahogados no tienen maldad. Solo se les ha olvidado por dónde se salía.', needs: [{ kills: ['ahogado', 5] }] },
      { text: 'He sacado las sábanas al sol. A mi edad, una celebra las cosas así.', needs: [{ flag: 'poniente' }] },
      { text: 'Sesenta años durmiendo con la ventana cerrada. Ahora entra frío, y me da igual.', needs: [{ flag: 'poniente' }] },
    ],
    again: [
      'Un faro no se apaga solo, Maren. Recuérdalo cuando estés ahí abajo.',
      'Las reliquias del Vigía siguen donde las dejó: el Santuario de las Campanas, la Torre de los Caídos, el Círculo de los Juramentos y el Lago de los Ahogados.',
    ],
    rainy: 'Ponte aquí, que te mojas. La lluvia no es como la niebla, Maren. La lluvia se cansa.',
    scared: ['He atrancado puertas peores noches que esta. Ve con cuidado.'],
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
    x: 7, z: 19.5, voice: 330,
    day: [
      { from: 7, at: [7, 19.5], via: [[3, 25]], wet: { at: [14, 18.6], via: FORGE, face: -Math.PI / 2 } },
      { from: 10.8, at: [4.4, 22.6], via: [[3, 25]], face: Math.PI / 2, meet: 'camino', wet: { at: [14, 18.6], via: FORGE, face: 2.06, meet: 'camino' } }, // de charla con Edda
      { from: 13, at: [7, 19.5], via: [[3, 25]], wet: { at: [14, 18.6], via: FORGE, face: -Math.PI / 2 } },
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
    daily: [
      { text: 'Si la hoja te tiembla en la mano, no es la hoja.' },
      { text: 'El limo se come el filo. Límpiala antes de envainar, que luego el que la oye quejarse soy yo.', needs: [{ kills: ['slime', 5] }] },
      { text: 'Ese segundo temple no se lo he hecho a nadie más. No lo vayas contando.', needs: [{ flag: 'mejora:filo' }] },
      { text: 'A aquello de la Cordillera lo llamaban el Yunque. Yo, por las noches, al mío le echo un trapo por encima.', needs: [{ flag: 'vencido:yunque' }] },
      { text: 'El hierro de Runa es bueno. Huele a otro sitio.', needs: [{ flag: 'barco:hablado' }] },
      { text: 'Doce anclas. Se me había olvidado cuánto pesa el trabajo de verdad.', needs: [{ flag: 'poniente' }] },
    ],
    again: [
      'Pinzas en alto, apártate. Pinzas en el suelo, golpea. Y si traes monedas, mira en el banco.',
    ],
    rainy: 'Con lluvia, el hierro se enfría antes de que lo mires. Espera aquí, si quieres. El fuego es gratis.',
    scared: ['Yo hago ruido. Tú haz lo otro.'],
    alarm: { at: [6, 21.4], via: [[3, 25]], face: Math.PI }, // al yunque, a dar la alarma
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
    x: -8.5, z: 42, voice: 390,
    day: [
      { from: 7.5, at: [-8.5, 42], via: [[-3, 35]], wander: 2 },
      { from: 15, at: [-43.4, -13.6], via: [[-3, 26], [-6, 26.8], [-20, 25], [-38, 2], [-43.5, -10]], face: Math.PI / 2 }, // en el embarcadero
      { from: 17.2, at: [11.3, 32.4], via: [[-3, 26], [6, 28], [12.2, 29.2]], face: 1.1, meet: 'lumbre', wet: barn([[-3, 26], [6, 28], [12.2, 29.2]], [22, 26.1], 1.3) },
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
    daily: [
      { text: 'Hoy el lago está liso. No te fíes de lo liso.' },
      { text: 'Si sacas un pez con los ojos blancos, suéltalo. Y no le digas nada.' },
      { text: 'Con esa escama nadas como si el agua te debiera algo. Ten cuidado igual: el lago lleva las cuentas.', needs: [{ flag: 'escama' }] },
      { text: 'He pasado con la barca junto a la Perpetua. Por primera vez no he remado más deprisa.', needs: [{ flag: 'vencido:capitan' }] },
      { text: 'Runa y yo hablamos poco. Nos entendemos: los dos miramos primero el cielo.', needs: [{ flag: 'barco:hablado' }] },
      { text: 'Vuelvo a salir de noche. Hacía tanto que no, que se me había olvidado que hay estrellas.', needs: [{ flag: 'poniente' }] },
    ],
    again: [
      'El agua no perdona, Maren. Tampoco a los que vivimos de ella.',
    ],
    rainy: 'Llevo cuarenta años mojado, un rato más no se nota. Y con lluvia los peces suben a mirar.',
    scared: ['Vienen por la harina. Huelen el hambre, como los peces.'],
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
    x: 3, z: 28, voice: 900,
    day: [
      { from: 8, at: [3, 28], via: [], wander: 5, wet: { at: [12.8, 23.6], via: [[6, 25.6], [11.5, 25.4]], face: Math.PI } }, // bajo el cobertizo de la fragua
      { from: 17.7, at: [11.4, 30.9], via: [[6, 28], [12.2, 29.2]], face: 1.9, meet: 'lumbre', wet: barn([[6, 28], [12.2, 29.2]], [19.8, 27.5], -0.49) },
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
    daily: [
      { text: 'Bram dice que no salga de la plaza. No ha dicho nada de mirar.', not: [{ flag: 'faro' }] },
      { text: 'Doy la vuelta al pozo en once pasos. Osric, en seis, pero él no salta.' },
      { text: '¿Es verdad que con esa pluma saltas dos veces? Hazlo. Otra vez.', needs: [{ flag: 'pluma' }] },
      { text: 'Me sé las vueltas del faro. Si un día tarda más, seré la primera en darme cuenta.', needs: [{ flag: 'faro' }] },
      { text: 'Anoche dejé la lámpara alta. Por si alguien más la necesitaba.', needs: [{ flag: 'dicho:brisa' }] },
      { text: 'Ya sé hacer tres nudos. El cuarto me sale, pero no sé deshacerlo.', needs: [{ flag: 'barco:hablado' }] },
    ],
    again: [
      '¿Has mirado en las columnas? Es la más baja de todas.',
    ],
    rainy: 'El cobertizo de Bram tiene siete goteras. Él dice que seis, pero no cuenta la que le cae a él.',
    scared: ['No tengo miedo. Estoy contando los golpes del yunque.'],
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
  ...NEIGHBORS, // los que llegaron después (neighbors-data.js): siempre al final
];
