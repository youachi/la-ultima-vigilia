// Los corrillos: a ciertas horas unos vecinos se juntan y hablan ENTRE ELLOS, casi siempre de lo que
// ha hecho el grupo. Quien pasa cerca los oye, sin pulsar nada. Las reglas están en gossip.js.
//
// MEETINGS: quiénes se juntan. El sitio y la hora de cada uno son la fila de su día con ese "meet"
// (npcs-data.js).
//
// CHATS: de qué hablan. Se cuenta la primera que toque y que nadie haya oído, así que lo más
// importante va arriba. Cada una se oye una sola vez.
//   id:    va en las partidas guardadas ("oido:" + id): no lo cambies
//   needs: condiciones que tienen que cumplirse (las mismas de quests-data.js)
//   not:   condiciones que NO pueden cumplirse
//   lines: [quién, frase]
//
// DAILY: de qué hablan cuando ya no hay nada nuevo que contar, para que la aldea no se quede muda. Tienen la misma
// forma, pero se repiten: siempre toca una de las que hace más que no se oyen. No se guardan.

import { MORE_MEETINGS, MORE_DAILY } from './gossip-more-data.js'; // las de los caseríos nuevos
import { ELITES } from './elites-data.js';

export const MEETINGS = {
  camino: { who: ['mirta', 'odon'] },           // a la salida norte, por donde se va a las Ruinas
  lumbre: { who: ['nilo', 'ilen', 'brisa'] },   // junto a la hoguera de la plaza, al caer la tarde
  ...MORE_MEETINGS,
};

const fallen = (id) => [{ flag: ELITES[id].flag }];

export const CHATS = [
  // ---- Cuando ya no queda nada por hacer ----
  {
    id: 'firma', meet: 'lumbre', needs: [{ flag: 'carta-completa' }],
    lines: [
      ['brisa', 'Aldren, en la carta nueva no está tu nombre.'],
      ['ilen', 'Porque no la he andado yo.'],
      ['nilo', 'Treinta años quejándote de esa carta. ¿Y ahora qué harás?'],
      ['ilen', 'Mirarla.'],
    ],
  },
  // ---- Mientras llueve, a cubierto (en la fragua y en el granero) ----
  {
    id: 'lluvia-fragua', meet: 'camino', needs: [{ rain: true }],
    lines: [
      ['mirta', 'Llueve dentro de tu fragua, Bram.'],
      ['odon', 'Una gota. Cae siempre en el mismo sitio.'],
      ['mirta', 'Sí. En el sitio donde me has puesto.'],
    ],
  },
  {
    id: 'lluvia-harina', meet: 'lumbre', needs: [{ rain: true }], not: [{ flag: 'barco:hablado' }],
    lines: [
      ['brisa', '¿Por qué venimos siempre aquí cuando llueve?'],
      ['ilen', 'Porque este es el techo que hay que vigilar. Si entra agua, se pierde la harina.'],
      ['nilo', 'Y porque así la contamos otra vez.'],
    ],
  },
  {
    id: 'lluvia-lleno', meet: 'lumbre', needs: [{ rain: true }, { flag: 'barco:hablado' }],
    lines: [
      ['nilo', 'Antes, cuando llovía, aquí sobraba sitio.'],
      ['brisa', 'Ahora no sé dónde poner los pies.'],
      ['ilen', 'Encima de un saco, Lena. Los hay de sobra.'],
    ],
  },
  // ---- Edda y Bram ----
  {
    id: 'harina-nueva', meet: 'camino', needs: [{ flag: 'barco:hablado' }],
    lines: [
      ['odon', '¿Cuánta harina queda, Edda?'],
      ['mirta', 'No la he contado.'],
      ['odon', '¿Tú? ¿Sin contar la harina?'],
      ['mirta', 'Mañana viene el barco, Bram. No hace falta.'],
    ],
  },
  {
    id: 'dos-velas', meet: 'camino', needs: [{ flag: 'dicho:sira' }],
    lines: [
      ['mirta', 'He bajado dos velas. Una a la cripta y otra al pozo, donde cayeron.'],
      ['odon', '¿Tú sola? ¿Ahí abajo?'],
      ['mirta', 'Ya no queda nada, Bram. Solo lo que se recuerda.'],
      ['odon', 'Hay cosas que, recordadas, pegan igual.'],
    ],
  },
  {
    id: 'recordado', meet: 'camino', needs: [{ flag: 'dicho:sira' }, { flag: 'recuerdo:boss' }],
    lines: [
      ['odon', 'Maren ha vuelto a pelear con lo de la cripta.'],
      ['mirta', 'No era él. Era lo que queda cuando alguien se acuerda.'],
      ['odon', '¿Y no te importa?'],
      ['mirta', 'Me importaba más cuando no se acordaba nadie.'],
    ],
  },
  {
    id: 'anclas', meet: 'camino', needs: [{ flag: 'poniente' }],
    lines: [
      ['odon', 'Doce anclas me piden, y no tengo hierro ni para seis.'],
      ['mirta', 'Hace un mes te quejabas de que no te pedían nada.'],
      ['odon', 'Y con razón. Quejarse de esto da más gusto.'],
    ],
  },
  {
    id: 'bota', meet: 'camino', needs: [{ flag: 'sereno:norte' }],
    lines: [
      ['mirta', 'Hay un farol encendido más allá de las ruinas. No lo ha puesto nadie de aquí.'],
      ['odon', 'Debajo había una bota de niña, dice Maren.'],
      ['mirta', 'La de Inés. La buscamos tres noches. Él, por lo visto, siguió.'],
    ],
  },
  {
    id: 'sin-rebato', meet: 'camino', needs: [{ flag: 'poniente' }, { flag: 'aldea:defendida' }],
    lines: [
      ['mirta', 'Hace noches que no te oigo tocar a rebato.'],
      ['odon', 'Con las dos luces no baja nada. Ahora el yunque solo sirve para trabajar.'],
      ['mirta', 'Pues ya era hora de que trabajaras.'],
    ],
  },
  {
    id: 'zarza', meet: 'camino', needs: [{ flag: 'cabra:zarza' }],
    lines: [
      ['mirta', 'Esa cabra es de los Arce. Le guardaba yo las mondas.'],
      ['odon', 'Pues hoy se ha comido una cuerda. Entera.'],
      ['mirta', 'Dejaron la granja con lo puesto. Bien está que vuelva algo.'],
    ],
  },
  {
    id: 'rebato', meet: 'camino', needs: [{ flag: 'aldea:defendida' }], not: [{ flag: 'poniente' }],
    lines: [
      ['mirta', 'La otra tarde no abrí hasta que dejaste de golpear.'],
      ['odon', 'Dejé de golpear porque Maren ya había terminado.'],
      ['mirta', 'Entonces no me escondí del todo mal. Me escondí lo justo.'],
    ],
  },
  {
    id: 'saco', meet: 'camino', needs: [{ flag: 'aldea:saqueada' }], not: [{ flag: 'aldea:defendida' }, { flag: 'poniente' }],
    lines: [
      ['odon', 'Bajaron de la niebla y falta un saco de harina. Toqué hasta que me dolió el brazo.'],
      ['mirta', '¿Y Maren?'],
      ['odon', 'Lejos. No se puede estar en todas partes, Edda.'],
      ['mirta', 'No. Pero se puede volver antes de las siete.'],
    ],
  },
  {
    id: 'yunque-iluminado', meet: 'camino', needs: [{ flag: 'faro' }], not: [{ flag: 'poniente' }],
    lines: [
      ['mirta', 'Anoche volví a ver el faro desde la cama.'],
      ['odon', 'Yo, desde la fragua. Da en el yunque, justo donde golpeo.'],
      ['mirta', '¿Y te estorba?'],
      ['odon', 'No. Por eso estuve golpeando hasta tarde.'],
    ],
  },
  {
    id: 'mella', meet: 'camino', needs: [{ flag: 'jefe-vencido' }], not: [{ flag: 'dicho:mirta' }],
    lines: [
      ['odon', 'Lo que había en la cripta ya no se mueve.'],
      ['mirta', '¿Quién lo dice?'],
      ['odon', 'La espada de Maren. Esa mella no la hace un cangrejo.'],
      ['mirta', 'No preguntes más, Bram. Todavía no.'],
    ],
  },
  {
    id: 'martillo', meet: 'camino', needs: [{ flag: 'espada-templada' }],
    lines: [
      ['odon', 'He dormido de un tirón. No me pasaba desde lo de mi hermano.'],
      ['mirta', 'Pues antes del alba ya te oí con el martillo.'],
      ['odon', 'He dicho que dormí. No que durmiera mucho.'],
    ],
  },
  {
    id: 'cinco-cangrejos', meet: 'camino', needs: [{ flag: 'cripta' }, { talked: 'odon' }], not: [{ kills: ['crab', 5] }, { flag: 'espada-templada' }],
    lines: [
      ['odon', 'Le pedí a Maren cinco cangrejos. No ha vuelto a hablarme de ello.'],
      ['mirta', 'Tendrá la cabeza en otra parte.'],
      ['odon', 'Mi hermano también la tenía.'],
    ],
  },
  {
    id: 'harina', meet: 'camino', not: [{ flag: 'faro' }],
    lines: [
      ['odon', '¿Cuánta harina queda, Edda?'],
      ['mirta', 'Para dos semanas, si nadie repite.'],
      ['odon', 'Repetir. Ya ni me acordaba de esa palabra.'],
    ],
  },
  // ---- Osric, Aldren y Lena ----
  {
    id: 'campanilla', meet: 'lumbre', needs: [{ flag: 'sereno:sur' }],
    lines: [
      ['ilen', 'Esta noche no ha sonado la campanilla.'],
      ['brisa', '¿El sereno se ha perdido?'],
      ['ilen', 'No, Lena. Creo que ha llegado.'],
    ],
  },
  {
    id: 'amarras', meet: 'lumbre', needs: [{ flag: 'barco:hablado' }],
    lines: [
      ['brisa', 'Runa me ha enseñado el nudo de la amarra. Ya sé hacerlo sin mirar.'],
      ['nilo', '¿Y para qué quieres tú ese nudo?'],
      ['brisa', 'Para que no se vaya nadie más sin avisar.'],
    ],
  },
  {
    id: 'tinta-negra', meet: 'lumbre', needs: [{ flag: 'poniente' }],
    lines: [
      ['nilo', 'Dos luces en línea, y se acabaron los Riscos.'],
      ['brisa', '¿Y si se apagan otra vez?'],
      ['ilen', 'Entonces subirá alguien, Lena. Siempre ha subido alguien.'],
    ],
  },
  {
    id: 'lampara', meet: 'lumbre', needs: [{ flag: 'dicho:brisa' }],
    lines: [
      ['nilo', 'Anoche vi luz en tu ventana desde la barca.'],
      ['brisa', 'Es la lámpara. Ahora la enciendo yo.'],
      ['nilo', 'Se ve bien, Lena. Se ve desde muy lejos.'],
    ],
  },
  {
    id: 'bocina', meet: 'lumbre', needs: [{ flag: 'faro' }, { flag: 'dicho:poniente' }], not: [{ flag: 'poniente' }],
    lines: [
      ['nilo', 'De noche ronda un barco frente a la costa de poniente. Da dos vueltas y toca la bocina.'],
      ['brisa', '¿Por qué no entra?'],
      ['ilen', 'Porque ve una luz, Lena. Y para entrar hacen falta dos.'],
    ],
  },
  {
    id: 'vueltas', meet: 'lumbre', needs: [{ flag: 'faro' }], not: [{ flag: 'poniente' }],
    lines: [
      ['ilen', 'La luz del faro vuelve a pasar por la pared de mi taller.'],
      ['brisa', 'He contado las vueltas. Tarda lo mismo que antes.'],
      ['nilo', 'Eso es todo lo que se le pide a una luz.'],
    ],
  },
  {
    id: 'loba', meet: 'lumbre', needs: fallen('loba'),
    lines: [
      ['nilo', 'Anoche no se oyó nada en Umbría.'],
      ['brisa', '¿Nada de nada?'],
      ['nilo', 'La Loba ya no llama. Mi abuela se habría quedado despierta solo para escucharlo.'],
    ],
  },
  {
    id: 'timon', meet: 'lumbre', needs: fallen('capitan'),
    lines: [
      ['nilo', 'La Perpetua ya no tiene a nadie al timón.'],
      ['ilen', 'Ese barco lleva años encallado, Osric.'],
      ['nilo', 'El barco, sí. A él no se lo había dicho nadie.'],
    ],
  },
  {
    id: 'roca', meet: 'lumbre', needs: fallen('yunque'),
    lines: [
      ['ilen', 'Tengo que corregir la carta. Falta una roca en la Cordillera.'],
      ['nilo', '¿Se ha caído?'],
      ['ilen', 'La encontró Maren. Respiraba.'],
    ],
  },
  {
    id: 'luz-verde', meet: 'lumbre', needs: fallen('luzverde'),
    lines: [
      ['ilen', 'Ya no se ve la luz verde de las Colinas.'],
      ['nilo', 'Mejor. Quien la seguía no volvía.'],
      ['brisa', '¿Y si solo quería que fuera alguien?'],
    ],
  },
  {
    id: 'losa', meet: 'lumbre', needs: fallen('enlosador'),
    lines: [
      ['ilen', 'En la Meseta ya no se oye arrastrar piedra.'],
      ['brisa', '¿Qué hacía allí?'],
      ['nilo', 'Buscaba dónde dejar la losa, decía mi abuela. Y nunca le gustaba el sitio.'],
    ],
  },
  {
    id: 'abuela', meet: 'lumbre', needs: [{ flag: 'cabra:abuela' }],
    lines: [
      ['brisa', 'Ya están las tres. La vieja no deja que las otras coman primero.'],
      ['ilen', 'Los Arce dijeron que sus animales no quisieron irse.'],
      ['nilo', 'Y no se fueron. Esperaban a que alguien subiera a buscarlos.'],
    ],
  },
  {
    id: 'embiste', meet: 'camino', needs: [{ flag: 'abuela:embiste' }],
    lines: [
      ['odon', 'Yo tocaba a rebato y la cabra vieja salía. Me ha dejado en mal lugar.'],
      ['mirta', 'Desde la ventana la vi escarbar. Luego oí el golpe.'],
      ['odon', 'Perdió medio cuerno en su día. Ahora entiendo cómo.'],
    ],
  },
  {
    id: 'manto', meet: 'camino', needs: [{ flag: 'faro' }],
    lines: [
      ['odon', 'El faro echa a la niebla de la aldea. ¿Y adónde va?'],
      ['mirta', 'A donde todavía la quieran.'],
      ['odon', 'Maren dice que la llevan puesta, como un abrigo. Que la espada se hunde y no llega.'],
      ['mirta', 'Pues que se lo quite primero. A tirones, o con pólvora.'],
    ],
  },
  {
    id: 'cuervos', meet: 'lumbre', needs: [{ flag: 'cripta' }], not: [{ flag: 'cabra:zarza' }],
    lines: [
      ['brisa', 'Esta mañana había cuervos dando vueltas sobre la ladera del Pico.'],
      ['ilen', 'Algo se habrá muerto.'],
      ['nilo', 'No. Cuando dan vueltas, lo de abajo sigue vivo. Si no, ya habrían bajado.'],
    ],
  },
  {
    id: 'sereno', meet: 'lumbre', needs: [{ flag: 'cripta' }], not: [{ flag: 'sereno:norte' }],
    lines: [
      ['nilo', 'Anoche andaba un farol por la ladera de las ruinas. Despacio, con su campanilla.'],
      ['brisa', '¿Quién lo llevaba?'],
      ['nilo', 'El sereno. Mi abuela decía: síguelo de lejos. Si corres a alcanzarlo, se apaga.'],
    ],
  },
  {
    id: 'columnas', meet: 'lumbre', needs: [{ flag: 'cripta' }, { talked: 'brisa' }], not: [{ item: 'item4' }, { flag: 'corazon:brisa' }, { flag: 'dicho:brisa' }],
    lines: [
      ['brisa', 'Maren ya ha estado en las ruinas. ¿Habrá mirado en las columnas?'],
      ['ilen', 'Pregúntaselo cuando pase.'],
      ['brisa', 'No. Si la hubiera encontrado, me lo habría dicho.'],
    ],
  },
  {
    id: 'nos-ven', meet: 'lumbre', not: [{ flag: 'faro' }],
    lines: [
      ['brisa', '¿Los barcos saben que estamos aquí?'],
      ['nilo', 'Con esta niebla no nos ven ni a un remo de distancia.'],
      ['ilen', 'Lo saben, Lena. Por eso dan la vuelta.'],
    ],
  },
];

export const DAILY = [
  ...MORE_DAILY,
  // ---- Edda y Bram ----
  { id: 'd-clavos', meet: 'camino', not: [{ flag: 'faro' }], lines: [['odon', 'He contado los clavos que me quedan.'], ['mirta', '¿Y?'], ['odon', 'Más que puertas. Menos que noches.']] },
  { id: 'd-rodilla', meet: 'camino', not: [{ flag: 'poniente' }], lines: [['mirta', 'Me duele la rodilla. Mañana, más niebla.'], ['odon', 'Ayer te dolía la otra.'], ['mirta', 'Y hoy ha habido niebla.']] },
  { id: 'd-fuelle', meet: 'camino', lines: [['mirta', 'Ese fuelle silba.'], ['odon', 'Lleva silbando veinte años.'], ['mirta', 'Los mismos que llevo yo diciéndotelo.']] },
  { id: 'd-sopa', meet: 'camino', lines: [['mirta', 'Anoche no viniste a por tu sopa.'], ['odon', 'Se me fue la hora en la fragua.'], ['mirta', 'La sopa no se tira. Hoy te la comes fría.']] },
  { id: 'd-cangrejos', meet: 'camino', needs: [{ kills: ['crab', 15] }], lines: [['odon', 'He dejado de contar los cangrejos que lleva Maren.'], ['mirta', 'Tú no dejas de contar nada.'], ['odon', 'Quince. Por lo menos quince.']] },
  { id: 'd-filo', meet: 'camino', needs: [{ flag: 'mejora:filo' }], lines: [['mirta', 'Dicen que la hoja de Maren ya corta hasta la niebla.'], ['odon', 'La niebla, no. Lo que viene dentro, sí.']] },
  { id: 'd-buscadores', meet: 'camino', needs: [{ flag: 'nota:buscadores' }], lines: [['odon', 'Maren encontró el cuaderno de los buscadores.'], ['mirta', '¿Qué decía?'], ['odon', 'Que mi espada aguantó más que quien la llevaba. No sé qué hacer con eso.'], ['mirta', 'Nada. Se lleva encima.']] },
  { id: 'd-telaranas', meet: 'camino', needs: [{ flag: 'faro' }], lines: [['mirta', 'Con esta luz se ven las telarañas.'], ['odon', 'Siempre estuvieron ahí.'], ['mirta', 'Sí. Pero ahora tengo que quitarlas.']] },
  { id: 'd-tres-anclas', meet: 'camino', needs: [{ flag: 'poniente' }], lines: [['mirta', '¿Cuántas anclas llevas?'], ['odon', 'Las que llevo.'], ['mirta', 'Eso son dos.'], ['odon', 'Tres. La tercera está casi.']] },
  { id: 'd-tranca', meet: 'camino', needs: [{ flag: 'poniente' }], lines: [['odon', 'Anoche dejé la fragua abierta. Sin tranca.'], ['mirta', '¿Y entró alguien?'], ['odon', 'El viento. Hacía mucho que no traía nada dentro.']] },
  { id: 'd-cocina', meet: 'camino', needs: [{ flag: 'dicho:sira' }], lines: [['mirta', 'Hoy he encendido la cocina a la primera.'], ['odon', 'Siempre la enciendes a la primera.'], ['mirta', 'Sí. Pero hoy me he acordado de quién no quiso enseñarme.']] },
  { id: 'd-candelero', meet: 'camino', not: [{ flag: 'aldea:candelero' }], lines: [['mirta', '¿Y ese candelero del banco? Nadie tiene tantas velas.'], ['odon', 'Diecinueve. Es para la plaza.'], ['mirta', 'Ah.'], ['odon', 'El hierro lo pongo yo. Falta quien pague el resto.']] },
  { id: 'd-velas', meet: 'camino', needs: [{ flag: 'corazon:vigilia' }], lines: [['odon', 'Esta mañana había cera en el suelo, delante del candelero.'], ['mirta', 'Se habrá caído una vela.'], ['odon', 'Las diecinueve estaban en su sitio.']] },
  { id: 'd-queso', meet: 'camino', needs: [{ flag: 'cabra:abuela' }], lines: [['odon', 'Este queso está duro.'], ['mirta', 'Tiene tres días.'], ['odon', 'No me quejo. Lo he usado de cuña y aguanta.']] },
  { id: 'd-lluvia-niebla', meet: 'camino', needs: [{ rain: true }], lines: [['odon', 'Con esta lluvia no veo ni el pozo.'], ['mirta', 'Pero lo oyes. Con la niebla, ni eso.']] },
  { id: 'd-lluvia-pasos', meet: 'camino', needs: [{ rain: true }], lines: [['odon', 'Con este ruido, lo que ronda ahí fuera no oye venir a nadie.'], ['mirta', '¿Y eso es bueno?'], ['odon', 'Según quién venga.']] },
  // ---- Osric, Aldren y Lena ----
  { id: 'd-lluvia-mar', meet: 'lumbre', needs: [{ rain: true }], lines: [['brisa', '¿En el mar también llueve?'], ['nilo', 'También.'], ['brisa', '¿Y para qué?'], ['ilen', 'Eso, Lena, no viene en ninguna carta.']] },
  { id: 'd-peces', meet: 'lumbre', lines: [['brisa', '¿Los peces duermen?'], ['nilo', 'Con los ojos abiertos.'], ['brisa', 'Entonces, ¿cómo sabes que duermen?'], ['nilo', 'Porque es cuando los pesco.']] },
  { id: 'd-pizca', meet: 'lumbre', needs: [{ flag: 'cabra:pizca' }], lines: [['brisa', 'Pizca me sigue hasta la puerta de casa.'], ['ilen', 'Seguirá a quien lleve pan.'], ['brisa', 'No llevo pan.'], ['nilo', 'Entonces te sigue a ti.']] },
  { id: 'd-tinta', meet: 'lumbre', lines: [['ilen', 'Se me ha acabado la tinta buena.'], ['nilo', 'Usa la mala.'], ['ilen', 'Con la mala, los lagos parecen montes.']] },
  { id: 'd-cincuenta', meet: 'lumbre', lines: [['brisa', 'He aguantado la respiración hasta cincuenta.'], ['ilen', 'Contarías deprisa.'], ['brisa', 'Conté como cuenta Osric los peces.']] },
  { id: 'd-ayer', meet: 'lumbre', not: [{ flag: 'faro' }], lines: [['brisa', '¿Cuánto falta para que se vaya la niebla?'], ['nilo', 'Menos que ayer.'], ['brisa', 'Eso dijiste ayer.'], ['nilo', 'Y ayer era verdad.']] },
  { id: 'd-me-ven', meet: 'lumbre', needs: [{ flag: 'faro' }], not: [{ flag: 'poniente' }], lines: [['nilo', 'Hoy he pescado con la luz del faro.'], ['ilen', '¿Y qué tal?'], ['nilo', 'Ahora los peces me ven venir.']] },
  { id: 'd-ojos', meet: 'lumbre', needs: [{ flag: 'poniente' }], lines: [['brisa', 'Cuando pasa la luz, cierro los ojos y la sigo viendo.'], ['ilen', 'Eso les pasa también a los barcos.'], ['nilo', 'Por eso vuelven.']] },
  { id: 'd-costa', meet: 'lumbre', needs: [{ flag: 'poniente' }], lines: [['ilen', 'He vuelto a medir la costa. Estaba donde la dejé.'], ['brisa', '¿Y dónde iba a estar?'], ['ilen', 'Con la niebla, Lena, uno empieza a dudar.']] },
  { id: 'd-lobos', meet: 'lumbre', needs: [{ kills: ['lobo', 10] }], lines: [['nilo', 'De noche ya casi no aúllan.'], ['ilen', 'Maren pasa mucho por donde ellos.'], ['nilo', 'Se nota. Contaba lobos para dormirme, y ahora se me acaban.']] },
  { id: 'd-pico', meet: 'lumbre', needs: [{ visited: 'Pico Velado' }], lines: [['nilo', 'Maren ha estado en el Pico Velado. ¿Qué se ve desde allí?'], ['ilen', 'Según mi carta, todo.'], ['brisa', '¿Y según Maren?'], ['ilen', 'Niebla.']] },
  { id: 'd-humo', meet: 'lumbre', needs: [{ flag: 'hoguera:campo-joren' }], lines: [['brisa', 'La hoguera de mi padre vuelve a arder, en Umbría.'], ['ilen', '¿Quién te lo ha dicho?'], ['nilo', 'Yo. Se ve un hilo de humo desde el lago.']] },
  { id: 'd-veinte', meet: 'lumbre', needs: [{ flag: 'nota:diecinueve' }], lines: [['nilo', '¿Cuántas piedras hay en las tumbas de la Perpetua?'], ['ilen', 'Diecinueve.'], ['brisa', 'Maren contó veinte.'], ['nilo', 'Pues no las contéis más.']] },
  { id: 'd-dulces', meet: 'lumbre', needs: [{ flag: 'barco:hablado' }], lines: [['brisa', 'Runa dice que en su puerto hay tres tiendas de dulces.'], ['ilen', 'Runa exagera.'], ['brisa', 'Me avisó de que dirías eso.']] },
  { id: 'd-aceite', meet: 'lumbre', needs: [{ flag: 'dicho:brisa' }], lines: [['ilen', 'La lámpara gasta más aceite desde que la cuidas tú, Lena.'], ['brisa', 'La dejo alta.'], ['nilo', 'Déjala alta. El aceite lo pongo yo.']] },
];

// Lo que se gritan cuando algo baja a la aldea (raid.js). No se guardan: se oyen cada vez
export const SHOUTS = [
  { id: 'este', lines: [['brisa', '¡Hay algo junto al granero!'], ['ilen', 'A casa, Lena. No corras... Sí, corre.'], ['odon', '¡Cerrad las puertas! ¡Yo aviso!']] },
  { id: 'oeste', lines: [['nilo', '¡Por el huerto de Edda! ¡Bajan por el huerto!'], ['ilen', 'Adentro todos. Lena, conmigo.'], ['odon', '¡Cerrad las puertas! ¡Yo aviso!']] },
  { id: 'calma', lines: [['odon', 'Ya está. Podéis abrir.']] },
];

// Lo que dicen junto a las velas de los diecinueve (vigil.js). La primera es la de la primera noche; después, una de las otras
export const VIGILS = [
  {
    id: 'vela-primera',
    lines: [
      ['mirta', 'He visto la luz desde la cama. Creía que era fuego.'],
      ['odon', 'Diecinueve puntas. Las conté dos veces al hacerlas.'],
      ['nilo', 'No supimos cómo se llamaban. Pusimos las piedras sin nombre.'],
      ['brisa', '¿Y saben que son para ellos?'],
      ['ilen', 'Las ven, Lena. Para eso son las luces.'],
      ['mirta', 'Quedaos un poco más. Que no digan que en Halmar no velamos a nadie.'],
    ],
  },
  {
    id: 'vela-cuenta',
    lines: [
      ['brisa', 'Dieciocho, diecinueve... Están todas.'],
      ['ilen', 'Anoche conté veinte al volver a casa.'],
      ['nilo', 'Te dije que no las contaras.'],
      ['mirta', 'Callad un poco. Es lo menos.'],
    ],
  },
  {
    id: 'vela-mar',
    lines: [
      ['nilo', 'Esta noche el lago no suena.'],
      ['odon', 'Tampoco sopla nada, y se mueven todas las llamas.'],
      ['brisa', 'Se mueven hacia el mismo lado.'],
      ['mirta', 'Hacia el mar. Dejadlas.'],
    ],
  },
  {
    id: 'vela-sopa',
    lines: [
      ['mirta', 'He dejado un plato en la ventana.'],
      ['brisa', '¿Para quién?'],
      ['mirta', 'Para el que llegue tarde.'],
      ['odon', 'La otra mañana estaba vacío. No fui yo.'],
    ],
  },
];
export const overheard = (id, line) => [CHATS, DAILY, SHOUTS, VIGILS].flat().find((c) => c.id === id).lines[line];

export const heardFlag = (chat) => `oido:${chat.id}`;
// Segundos que se queda una frase: lo que se tarda en leerla sin prisa
export const lineSeconds = (text) => 1.6 + text.length / 17;
export const EARSHOT = 13; // a esta distancia (m) se entiende lo que dicen
