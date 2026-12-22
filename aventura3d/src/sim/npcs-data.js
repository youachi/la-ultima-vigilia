// Habitantes de la Aldea de Nimbra: aspecto, dónde están y qué dicen.
// Para añadir un personaje, copia uno y cambia sus datos.
//
//  look:   aspecto (ver character.js: colores, peinado, barba, sombrero, vestido...)
//  wander: radio en metros por el que pasea (0 = se queda quieto)
//  talk:   lo que dice la PRIMERA vez que hablas con él (una frase por cuadro)
//  again:  lo que dice las siguientes veces
//  light:  lo que dice cuando ya tenéis el corazón de luz     end: tras encender el faro

export const NPCS = [
  {
    id: 'ilen',
    name: 'Maese Ilen',
    role: 'cartógrafo',
    x: 8, z: 41,
    look: {
      body: 'male', skin: '#e0ac69', hair: '#a9a9a4', hairStyle: 'short', beard: '#a9a9a4',
      top: '#2c5a62', pants: '#3a3f4e', boots: '#5c3a21', satchel: true, hunch: 0.08, sleeves: 'long', trim: '#c9a25a',
    },
    wander: 0,
    talk: [
      '¡Tavi! Por fin te levantas. Anoche volvió a pasar: la niebla cubrió el mar y ningún faro se encendió.',
      'Sin faros, los barcos no encuentran el puerto. Y sin barcos, la aldea se queda sin harina y sin noticias.',
      'Quiero que hagas lo que mejor sabe hacer una cartógrafa: ir, mirar y apuntarlo todo.',
      'Empieza por las Ruinas del Vigía. Sigue el camino hacia el norte; entre los muros hay una escalera que baja a una cripta.',
      'Y si tus pasos te llevan lejos, visita el Templo de los Vientos, la Torre del Sur, el Círculo de Piedras y el Lago del Ciervo. ¡Me faltan en el mapa!',
      'Y llévate la espada vieja de tu abuelo. Ahí fuera hay más cangrejos que mapas.',
    ],
    again: [
      'Las Ruinas del Vigía están al norte, siguiendo el camino. Apúntalo todo, Tavi.',
    ],
    light: ['¿Eso que brilla es...? ¡Corre al faro, al sureste! ¡No te pares ni a dibujarlo!'],
    end: ['He dibujado un sol pequeñito en el mapa, justo encima del faro. Lleva tu nombre.'],
  },
  {
    id: 'mirta',
    name: 'Abuela Mirta',
    role: 'la más anciana',
    x: -7.5, z: 21,
    look: {
      body: 'female', skin: '#f0c8a0', hair: '#f4f4f4', hairStyle: 'bun', top: '#5d275d', dress: '#7a4b8f', sleeves: 'long',
      apron: '#e8dcc4', boots: '#3b2a20', hunch: 0.22, scale: 0.93,
    },
    wander: 0,
    talk: [
      'Hace sesenta años la niebla también llegó. Mi padre era farero, ¿sabes?',
      'Decía que los faros no se apagan solos: que algo les roba la luz.',
      'Si alguna vez subes a la Colina del Faro, toca la linterna. Si está fría, es que alguien se ha llevado su corazón.',
      'Y otra cosa: el viejo Vigía escondió cuatro tesoros por la isla, cada uno detrás de un reto. En el Templo, en la Torre, en el Círculo y en el Lago.',
    ],
    again: [
      'Los faros no se apagan solos, Tavi. Acuérdate de lo que te dije.',
      'Y no te olvides de los tesoros del Vigía: el Templo de los Vientos, la Torre del Sur, el Círculo de Piedras y el Lago del Ciervo.',
    ],
    light: ['Está caliente... Es el corazón del faro. Mi padre lloraría de verlo. Llévalo a la colina, anda.'],
    end: ['Anoche vi la luz desde la cama, como cuando era niña. Gracias, Tavi.'],
  },
  {
    id: 'odon',
    name: 'Odón',
    role: 'herrero',
    x: 7, z: 19.5,
    look: {
      body: 'male', sleeves: 'short', skin: '#c68642', hair: '#1a1c2c', hairStyle: 'bald', beard: '#1a1c2c',
      top: '#a39a80', apron: '#5c3a21', pants: '#333c57', boots: '#1a1c2c', scale: 1.06, bulk: 1.2,
    },
    wander: 0,
    talk: [
      '¿Esa espada? La forjé yo para tu abuelo. No corta mucho, pero no se rompe.',
      'Un consejo: el cangrejo pinzarroja levanta las pinzas antes de pellizcar. En ese momento apártate... y luego atacas tú.',
      'Y no pelees agotada. Si se te acaba el aliento de tanto correr, te alcanzarán.',
      'Hagamos un trato: acaba con cinco pinzarrojas y te templo esa espada como es debido.',
    ],
    again: [
      'Pinzas arriba: apártate. Pinzas abajo: ¡a por él!',
    ],
    end: ['¿Has visto cuántos barcos? No voy a dar abasto con las anclas.'],
  },
  {
    id: 'nilo',
    name: 'Nilo',
    role: 'pescador',
    x: -8.5, z: 42,
    look: {
      body: 'male', skin: '#8d5524', hair: '#2c1b10', hairStyle: 'short', top: '#44618a', pants: '#6b6250', sleeves: 'long', trim: '#d9c9a0',
      boots: '#7a5a38', hat: { type: 'wide', color: '#d9b27c' },
    },
    wander: 2,
    talk: [
      '¿Vas al Lago Espejo? Nada si quieres, pero vigila tu aliento.',
      'Cuando la rueda de aliento se pone roja, el agua no perdona. He visto a más de uno volver a la orilla tosiendo.',
      'Ah, y las babosas de niebla salen del agua cuando refresca. Son blanditas, pero pegan.',
    ],
    again: [
      'El agua no perdona, Tavi. Ni siquiera a los pescadores.',
    ],
    end: ['Con el faro encendido vuelvo a pescar de noche. ¡Esta semana invito a sopa!'],
  },
  {
    id: 'brisa',
    name: 'Brisa',
    role: 'niña curiosa',
    x: 3, z: 28,
    look: {
      body: 'female', skin: '#ffdbac', hair: '#b5894f', hairStyle: 'pigtails', top: '#2f7a86', dress: '#2f7a86', sleeves: 'long', apron: '#efe4cc',
      boots: '#6b3f2a', scale: 0.68, child: true,
    },
    wander: 5,
    speed: 2.6,
    talk: [
      '¡Tavi, Tavi! ¿Es verdad que vas a ir a las ruinas?',
      '¡Yo escondí una moneda encima de una columna de allí! Si llegas, es tuya.',
      'Pista: hay que saltar. ¡Y no se lo digas a nadie!',
    ],
    again: [
      '¿Ya encontraste mi moneda? ¡Está encima de la columna más bajita!',
    ],
    end: ['¡De mayor quiero ser cartógrafa! ¡O faro!'],
  },
];
