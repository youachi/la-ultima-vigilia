// Los vecinos que llegaron después: tres en Halmar y los de los caseríos (hamlets-data.js). La segunda tanda, más larga, está en
// neighbors-more-data.js.
// El formato es el de npcs-data.js, que explica cada campo. Además:
//   late: no reserva sitio al repartir los árboles (movería todos los de la isla)
//   town: su caserío. Los de fuera de Halmar ni se esconden en los asaltos ni salen a velar
// En los caseríos los sitios van en metros desde el centro: at(x, z). Todo camino pasa por el centro.

import { MORE_NEIGHBORS } from './neighbors-more-data.js';
import { hamlet } from './hamlets-data.js';
import { hamletDays } from './hamlet-days.js';

const N = 0; // hacia dónde mira
const S = Math.PI;
const E = -Math.PI / 2;
const W = Math.PI / 2;

const VEGA = { at: [-10.1, 11.5], via: [[-1.6, 24], [-2.6, 13], [-5.2, 11.4], [-7.4, 11.4]], face: W };
const HORNO = { at: [10.4, 10.4], via: [[1.6, 24], [3.2, 14.6], [4.9, 10.5], [7.6, 10.4]], face: E };
const BALTASAR = { at: [-7.1, 52.7], via: [[-2, 40], [-2.2, 52.6], [-4.6, 52.6]], face: W };

const HALMAR = [
  {
    id: 'vega', name: 'Vega', role: 'curandera', x: -4.6, z: 14, voice: 560,
    day: [
      { from: 8, at: [-4.6, 14], via: [[-1.6, 24], [-2.6, 15]], face: E, wet: VEGA },
      { from: 14, at: [-21.3, 26.4], via: [[-3, 26], [-18, 26.6]], face: W, wet: VEGA }, // con las colmenas
      { from: 18, ...VEGA },
    ],
    look: { body: 'female', skin: '#c68642', hair: '#5b4a42', hairStyle: 'bun', top: '#5b4a6b', dress: '#5b4a6b', sleeves: 'long', apron: '#b9b09a', boots: '#4a3222', satchel: true },
    wander: 0,
    talk: [
      'Vega. Curo lo que se puede curar. Lo demás, lo acompaño.',
      'Si vienes con frío del lago, caldo. Si vienes con un tajo, aguja. La niebla no la sé tratar.',
      'Los que viven fuera de la aldea también enferman. Quedan dieciséis caseríos con gente, y yo tengo dos piernas. Si pasas por alguno, mira si siguen bien.',
    ],
    again: ['¿Has pasado por los caseríos? No pido noticias buenas. Pido noticias.'],
    end: ['Esta semana solo he cosido una red. Me ha temblado la mano de no estar acostumbrada.'],
    daily: [
      { text: 'La miel cierra una herida mejor que el fuego. Bram no me cree, y así tiene los brazos.' },
      { text: 'Edda duerme cuatro horas. Dice que le sobran tres.' },
      { text: 'La carne del monte alimenta el doble que la harina. Si cazas, llévatela en la mochila y come antes de caerte, no después.' },
    ],
    rainy: 'Con lluvia bajan menos cosas del monte. Y se me llena la casa de toses.',
    scared: ['Entra o corre, pero no te quedes en la puerta. Vendas tengo. Tiempo, no.'],
  },
  {
    id: 'marcial', name: 'Marcial', role: 'panadero', x: 4.8, z: 13, voice: 340,
    day: [
      { from: 4.5, ...HORNO },
      { from: 9, at: [4.8, 13], via: [[1.6, 24], [3.2, 14.6]], face: W, wet: HORNO },
      { from: 14, ...HORNO },
    ],
    look: { body: 'male', skin: '#e0ac69', hair: '#6b5a48', hairStyle: 'short', beard: '#6b5a48', top: '#c2b8a2', apron: '#d8cfb8', pants: '#4c4438', boots: '#3b2a1c', sleeves: 'short', bulk: 1.18 },
    wander: 0,
    talk: [
      'Marcial. El horno es mío. La harina, de todos, y cada día es de menos.',
      'Mezclo bellota y castaña para que dure. No lo digas en la plaza. Creen que es una receta.',
      'Si vas al monte y traes carne, aquí nadie te preguntará de dónde. Los ciervos bajan al claro a primera hora. De cerca solo llega quien no corre.',
    ],
    again: ['Pan hay hasta que no haya. Mientras tanto, se come y no se cuenta.'],
    end: ['He vuelto a hacer pan blanco. El primero lo he puesto en la plaza, sin decir para quién era.'],
    daily: [
      { text: 'Enciendo a las cuatro y media. A esa hora el humo sube recto, y se ve si queda alguien despierto.' },
      { text: 'Lena viene a por la corteza quemada. Dice que sabe a faro.' },
      { text: 'Aldren me pide que le guarde el papel de los sacos. Media isla está dibujada en papel de harina.' },
    ],
    rainy: 'La masa nota la lluvia antes que yo. Hoy no sube.',
    scared: ['Cierra. El horno aguanta. La puerta, ya veremos.'],
  },
  {
    id: 'baltasar', name: 'Baltasar', role: 'marinero retirado', x: -1.9, z: 54.4, voice: 300,
    day: [
      { from: 7.5, at: [-1.9, 54.4], via: [[-2, 40], [-2.2, 52.6]], face: S, wet: BALTASAR },
      { from: 14.5, at: [-18.6, 47.6], via: [[-2, 40], [-2.4, 48.9], [-10, 48.9], [-17.6, 49.4]], face: W, wet: BALTASAR }, // arreglando la barca
      { from: 18.5, ...BALTASAR },
    ],
    look: { body: 'male', skin: '#8d5524', hair: '#c9c6be', hairStyle: 'short', beard: '#c9c6be', top: '#3f5560', pants: '#4a4a48', boots: '#2f2a26', scarf: '#8c3b2f', hunch: 0.2, sleeves: 'long' },
    wander: 0,
    speed: 1.1,
    talk: [
      'Baltasar. Cuarenta años en la mar y aquí me tienes, mirando un camino.',
      'La barca del revés es mía. Le faltan tres tablas. A mí me faltan más y nadie me ha puesto boca abajo.',
      'Cuando salgas al sur, sigue el camino. En Los Rediles hay un perro que ladra a los barcos. Hace tiempo que no ladra.',
    ],
    again: ['Hacia el sur se va a Los Rediles. Hacia el norte, a donde vas tú.'],
    end: ['Anoche ladró un perro, muy lejos. Me he puesto las botas buenas por si acaso.'],
    daily: [
      { text: 'Tres tablas. Todos los días digo que mañana. Es lo único que me queda por hacer, y no quiero acabarlo.' },
      { text: 'Conocí a uno de la Perpetua. Me debía dos monedas. Ojalá me las siguiera debiendo.' },
      { text: 'De noche no miro al mar. El mar tampoco me mira a mí. Así nos llevamos.' },
    ],
    rainy: 'Esto no es llover. Llover es cuando no sabes si el agua viene de arriba.',
    scared: ['He estado en peores. No en muchas.'],
  },
];

// Coloca a un vecino en su caserío: pasa de metros desde el centro a metros de la isla
function living(town, def) {
  const h = hamlet(town);
  const spot = (r) => ({ ...r, at: [h.x + r.at[0], h.z + r.at[1]], via: [[0, 0], ...(r.via ?? [])].map(([x, z]) => [h.x + x, h.z + z]) });
  const day = def.day.map((r) => ({ ...spot(r), ...(r.wet && { wet: spot(r.wet) }) }));
  const now = day.findLast((r) => r.from <= 9.5);
  return { wander: 0, ...def, town, day, x: now.at[0], z: now.at[1] };
}

const JACINTA = { at: [-11.5, -5.1], via: [[-6.6, -4], [-9.4, -4]], face: N };
const TOME = { at: [-10, 11], via: [[-4.6, 11], [-7.4, 11]], face: W };
const NEREA = { at: [-13.7, -3.8], via: [[-6.6, -4], [-9.4, -4]], face: E };
const ANSELMO = { at: [-12.9, -3], via: [[-6.8, -3], [-9.6, -3]], face: W };
const RUFINA = { at: [2.3, -13.6], via: [[2, -8.4], [2, -11]], face: N };
const ELIAS = { at: [-11.2, -2.2], via: [[-6.8, -3], [-9.6, -3]], face: W };
const REMEDIOS = { at: [-1, -13.6], via: [[-1, -8.4], [-1, -10.8]], face: N };
const GASPAR = { at: [12.8, -4], via: [[6.8, -4], [9.6, -4]], face: E };
const CELSO = { at: [12.8, -6.7], via: [[6.4, -7], [9.4, -7]], face: E };
const AMPARO = { at: [11.3, -7.6], via: [[6.4, -7], [9.4, -7]], face: S };

const HAMLET_FOLK = [
  // ---------------- Los Rediles ----------------
  living('rediles', {
    id: 'jacinta', name: 'Jacinta', role: 'pastora vieja', voice: 480,
    day: [
      { from: 7, at: [2.8, 5.4], face: E, wet: JACINTA },
      { from: 14, at: [-9.4, 3.7], face: W, wet: JACINTA },
      { from: 18.5, ...JACINTA },
    ],
    look: { body: 'female', skin: '#e0ac69', hair: '#d2cdc2', hairStyle: 'bun', top: '#4c4a42', dress: '#4c4a42', sleeves: 'long', scarf: '#6a5a3e', boots: '#3b2a1c', hunch: 0.16, scale: 0.95 },
    speed: 1.1,
    talk: [
      'Pasa, pasa. Aquí no viene nadie desde la vendimia, y viña no tenemos.',
      'Somos tres y las ovejas. Los de la granja de arriba se fueron. Nosotros no teníamos adónde.',
      'Puedes tocar a las ovejas, si vas despacio. Si matas una, me la pagas. No es mala idea ni buena: es la cuenta que hay.',
    ],
    again: ['Cuento ovejas para no dormirme. Al revés que todo el mundo.'],
    end: ['Desde el cerro se ven las dos luces. He subido una vez. A mi edad, una basta.'],
    daily: [
      { text: 'La más vieja se llama Domingo. Ya sé que es oveja. Nació en domingo.' },
      { text: 'Los Arce eran buenos vecinos. Dejaron la puerta abierta, para que no se rompiera cuando la forzaran.' },
      { text: 'Tomé cree que no le oigo cuando habla con el perro. Le cuenta más que a mí.' },
    ],
    rainy: 'La lana mojada pesa el triple. Pobres animales, y pobres de nosotros mañana.',
    scared: ['¿Oyes eso, hacia el norte? Es el yunque de Halmar. Aquí no tenemos yunque.'],
  }),
  living('rediles', {
    id: 'tome', name: 'Tomé', role: 'esquilador', voice: 350,
    day: [
      { from: 7.5, at: [1.4, -7], via: [], wander: 2, wet: { at: [11, -9], via: [[1.2, -7.5], [6.6, -9], [9.2, -9]], face: E } },
      { from: 13, at: [11, -9], via: [[1.2, -7.5], [6.6, -9], [9.2, -9]], face: E },
      { from: 18.5, ...TOME },
    ],
    look: { body: 'male', skin: '#c68642', hair: '#3b2a1c', hairStyle: 'short', beard: '#3b2a1c', top: '#6a5a3e', pants: '#3f3a32', boots: '#4a3222', sleeves: 'short', hat: { type: 'wide', color: '#a58a5c' } },
    talk: [
      'Tomé. Esquilo, curo pezuñas y entierro lo que no se cura.',
      'Las sacas de lana llevan aquí desde que dejaron de entrar barcos. Con esto se vestía media costa.',
      'Si llevas prisa, no cruces por en medio del rebaño. Corren todas, y luego soy yo quien las junta.',
    ],
    again: ['Despacio con los animales. Con todos. También con los que tienen dientes.'],
    end: ['Ha venido uno del barco a preguntar por la lana. Le he dicho un precio. No ha discutido. Tenía que haber dicho más.'],
    daily: [
      { text: 'Una oveja asustada no come. Una que no come no da lana. Todo empieza por no correr.' },
      { text: 'Los lobos de ahora no cazan para comer. Los de antes, sí. Los echo de menos.' },
      { text: 'El perro se va con quien le hace caso. Si te sigue, ya volverá. Siempre vuelve a la hora de cenar.' },
    ],
    rainy: 'Dentro no caben todas. Las echo a suertes, y siempre pierde la misma.',
    scared: ['Si oyes golpes de hierro, es la aldea. Que Bram tenga buen brazo.'],
  }),
  living('rediles', {
    id: 'nerea', name: 'Nerea', role: 'zagala', voice: 640,
    day: [
      { from: 8, at: [2.4, 17.4], via: [[0.6, 10]], wander: 2.2, wet: NEREA },
      { from: 18, ...NEREA },
    ],
    look: { body: 'female', skin: '#ffdbac', hair: '#8a4b26', hairStyle: 'ponytail', top: '#7a5a3c', pants: '#4a4436', boots: '#5c3a21', scarf: '#2f6a6a', satchel: true, sleeves: 'long' },
    speed: 1.6,
    talk: [
      'Tú vienes de la aldea. Se te nota en que miras el camino y no el campo.',
      'Mi abuela dice que los animales saben quién eres antes que tú. Yo los apunto en un cuaderno: cuáles se dejan tocar y cuáles no.',
      'Los mansos son fáciles. Con los del monte hay que quedarse quieta, muy quieta, hasta que vengan ellos. Me faltan casi todos.',
      'Acércate a los que puedas, sin hacerles daño, y ven a contármelo. Con seis distintos termino la página.',
    ],
    again: ['Para que venga uno del monte: te paras, no lo miras de frente y esperas. Lo difícil es esperar.'],
    end: ['He empezado otro cuaderno. En la primera página he puesto barcos.'],
    daily: [
      { text: 'El zorro es el que más se acerca. También es el que antes se va.' },
      { text: 'Un ciervo me olió la mano. No dije nada en dos días, para que no se gastara.' },
      { text: 'Las gallinas no cuentan. Bueno, sí. Pero no presumo.' },
    ],
    rainy: 'Lloviendo no te oyen. Es el mejor momento para llegar cerca. Yo voy y vuelvo empapada, y contenta.',
    scared: ['El perro mira al norte y no ladra. Eso es peor que si ladrara.'],
  }),
  // ---------------- Tala Honda ----------------
  living('tala', {
    id: 'anselmo', name: 'Anselmo', role: 'leñador', voice: 290,
    day: [
      { from: 7, at: [5.3, 1.4], face: E, wet: ANSELMO },
      { from: 13, at: [10.2, 6.8], via: [[4.4, 4.4], [8.2, 7]], face: N, wet: ANSELMO },
      { from: 19, ...ANSELMO },
    ],
    look: { body: 'male', skin: '#e0ac69', hair: '#7a4a2c', hairStyle: 'short', beard: '#7a4a2c', top: '#6e3b30', pants: '#3a3f38', boots: '#3b2a1c', sleeves: 'short', bulk: 1.2, scale: 1.05, bracers: '#4a3322' },
    talk: [
      'Anselmo. Si has venido por leña, coge. Si has venido por compañía, coge también leña.',
      'Este claro lo abrió mi padre. El bosque lleva veinte años queriendo cerrarlo.',
      'No te metas en Umbría de noche. De día tampoco, pero de día por lo menos ves lo que te equivocas.',
    ],
    again: ['El camino al Círculo pasa ahí mismo. Yo lo oigo de noche. No el camino: lo que anda por él.'],
    end: ['He bajado madera para el barco. Es la primera vez que corto algo que se va a ir más lejos que yo.'],
    daily: [
      { text: 'Un árbol avisa antes de caer. La gente, no siempre.' },
      { text: 'Elías cuenta los anillos de los troncos. Uno era más viejo que el faro. Se quedó un rato callado.' },
      { text: 'Rufina caza y no presume. Los que presumen no traen nada.' },
    ],
    rainy: 'Con la madera mojada no se trabaja. Se afila, se come y se piensa. Lo último, poco.',
    scared: ['El hierro se oye hasta aquí cuando el viento viene del este. Hoy viene.'],
  }),
  living('tala', {
    id: 'rufina', name: 'Rufina', role: 'cazadora', voice: 450,
    day: [
      { from: 6, at: [-3.6, -7.8], via: [[-1, -5]], face: N, wet: RUFINA },
      { from: 13, at: [12, 10.4], via: [[3, 7.6], [8.8, 9]], wander: 1.2, wet: RUFINA },
      { from: 18.5, ...RUFINA },
    ],
    look: { body: 'female', skin: '#8d5524', hair: '#1a1410', hairStyle: 'ponytail', top: '#4a4a34', pants: '#3a3128', boots: '#2f2219', scarf: '#6a4a2c', satchel: true, sleeves: 'long', bracers: '#4a3322' },
    talk: [
      'Rufina. Cazo para los de aquí y para Halmar, cuando alguien viene a buscarlo.',
      'Al ciervo se le llega contra el ruido de la lluvia, o quieta. Al conejo no se le llega: se le espera. Y al jabalí se le deja sitio.',
      'Este invierno los jabalíes han bajado en grupo. Levantan los huertos y no se apartan de nadie. Uno le abrió la pierna a Elías.',
      'Tumba tres y te daré algo que no se compra. Cuando rasque el suelo, no te quedes delante.',
    ],
    again: ['El jabalí avisa: rasca y agacha la cabeza. Después viene recto. Hazte a un lado y dale cuando pase.'],
    end: ['He visto huellas de lobo de los de antes. Andaban despacio. He dado la vuelta para no molestar.'],
    daily: [
      { text: 'No mates lo que no vayas a comer. No es bondad, es contabilidad.' },
      { text: 'La flecha, al pecho y un poco alta. Y si fallas, no corras detrás: ya sabe quién eres.' },
      { text: 'Hay un zorro que me roba de las trampas. Lleva tres inviernos. Le tengo respeto.' },
    ],
    rainy: 'Buen día para cazar. No te oyen, no te huelen y nadie te pregunta.',
    scared: ['Eso es un yunque. Si llego, llego tarde. Si vas tú, corre.'],
  }),
  living('tala', {
    id: 'elias', name: 'Elías', role: 'aprendiz', voice: 420,
    day: [
      { from: 7.5, at: [-2.6, 12.4], via: [[-2.6, 4], [-2.6, 10]], face: S, wet: { at: [12, -4], via: [[6, -3.4], [8.4, -4], [10.4, -4]], face: E } },
      { from: 14, at: [12, -4], via: [[6, -3.4], [8.4, -4], [10.4, -4]], face: E },
      { from: 19.5, ...ELIAS },
    ],
    look: { body: 'male', skin: '#ffdbac', hair: '#a5703a', hairStyle: 'short', top: '#56703a', pants: '#4a3c2c', boots: '#4a3222', sleeves: 'long', scale: 0.97 },
    speed: 1.2,
    talk: [
      'Elías. Aprendo con Anselmo. De momento he aprendido a apilar.',
      'La pierna va bien, gracias. Fue un jabalí. Lo oí rascar y pensé que era el viento.',
      'Mi hermano se fue a la aldea antes de lo del faro. Si ves a uno que se me parece, dile que aquí queda sitio.',
    ],
    again: ['Cuarenta troncos en cada montón. Los cuento por si alguno se marcha.'],
    end: ['Anselmo me ha dejado elegir un árbol. He elegido uno que aún no hay que cortar.'],
    daily: [
      { text: 'Este tronco tiene ciento doce años. Vio pasar todos los barcos. Ahora sujeta los míos.' },
      { text: 'De noche se ve la luz de Rufina hasta tarde. Afila, aunque ya esté afilado.' },
      { text: 'Cojeo menos si nadie me mira. Prueba a mirar para otro lado.' },
    ],
    rainy: 'En la leñera se oye la lluvia más fuerte que fuera. Es como estar dentro del tambor.',
    scared: ['Suena hierro. ¿Tú también lo oyes? Bien. Pensé que era cosa mía.'],
  }),
  // ---------------- Las Albarradas ----------------
  living('albarradas', {
    id: 'remedios', name: 'Remedios', role: 'quesera', voice: 500,
    day: [
      { from: 8, at: [15, 3.4], via: [[6.6, 3.4]], face: E, wet: REMEDIOS },
      { from: 13, at: [11, 10.5], via: [[5.2, 9.4], [6.8, 10.5], [9, 10.5]], face: E },
      { from: 18.5, ...REMEDIOS },
    ],
    look: { body: 'female', skin: '#c68642', hair: '#8f8a80', hairStyle: 'bun', top: '#48616b', dress: '#48616b', apron: '#d0c7b0', sleeves: 'long', boots: '#3b2a1c', bulk: 1.12 },
    speed: 1.15,
    talk: [
      'Remedios. Has venido andando desde Halmar, ¿verdad? Se te ve en las botas. Siéntate.',
      'Aquí el viento se lleva lo que no pese. Por eso los muros. Los levantó Gaspar, piedra a piedra y sin barro.',
      'Los cerdos son mansos si no traes hambre en la cara. Las abejas, según el día.',
    ],
    again: ['Más allá no hay más casas. Solo costa, y lo que la costa trae.'],
    end: ['Desde aquí el faro se ve como una vela en la mesa de otro. Pero se ve.'],
    daily: [
      { text: 'El queso necesita sal, oscuridad y que nadie lo toque. Yo también, algunos días.' },
      { text: 'Gaspar no habla mucho. Lo que dice, lo dice con piedras.' },
      { text: 'A los pastores del campamento les llevaba pan. Un día el pan se quedó allí.' },
    ],
    rainy: 'Las abejas no salen. Las listas son ellas.',
    scared: ['¿Hierro? A esta distancia no puede oírse. Y, sin embargo, Gaspar se ha levantado.'],
  }),
  living('albarradas', {
    id: 'gaspar', name: 'Gaspar', role: 'pedrero', voice: 280,
    day: [
      { from: 7, at: [-6.4, 4.4], face: S, wet: GASPAR },
      { from: 14, at: [-8.8, -8], face: W, wet: GASPAR },
      { from: 18.5, ...GASPAR },
    ],
    look: { body: 'male', skin: '#6b4423', hair: '#2a2622', hairStyle: 'bald', beard: '#6f6a62', top: '#5a564c', pants: '#3a3a3a', boots: '#2a2523', sleeves: 'short', bracers: '#4a3322', bulk: 1.12 },
    talk: [
      'Gaspar.',
      'Los muros paran el viento. No paran lo otro.',
      'Si vas a la Meseta, mira las losas del suelo. Las que estén puestas no las puse yo.',
    ],
    again: ['El camino, por donde has venido.'],
    end: ['Falta un muro por el lado del mar. Lo dejaré sin hacer. Para que se vea la luz.'],
    daily: [
      { text: 'Una piedra bien puesta no se cae. Dos, a veces.' },
      { text: 'Remedios habla por los dos. Sale bien.' },
      { text: 'Tuve un ayudante. Subió a la Meseta. Ahora hay una losa más.' },
    ],
    rainy: 'Llueve.',
    scared: ['Algo pasa en Halmar. Lo noto en el suelo.'],
  }),
  // ---------------- La Vaguada ----------------
  living('vaguada', {
    id: 'celso', name: 'Celso', role: 'vaquero', voice: 320,
    day: [
      { from: 6.5, at: [3.6, 5.2], face: S, wet: CELSO },
      { from: 13, at: [9.2, 2.6], face: E, wet: CELSO },
      { from: 18.5, ...CELSO },
    ],
    look: { body: 'male', skin: '#ffdbac', hair: '#8c8272', hairStyle: 'short', top: '#5b6b4a', pants: '#5a4a38', boots: '#3b2a1c', sleeves: 'long', hat: { type: 'wide', color: '#8f7a52' } },
    talk: [
      'Celso, y esas son las vacas. Tenía once. No preguntes.',
      'La leche va a Halmar cada mañana, si el camino está limpio. Llevo un palo. Con el palo no se hace nada, pero se anda mejor.',
      'Puedes acariciarlas. A la parda le gusta detrás de la oreja. Si les haces daño, hablamos de otra manera.',
    ],
    again: ['Halmar está al oeste, a un paseo. Al este hay riscos. Las vacas lo saben y no van.'],
    end: ['Esta mañana he llevado la leche sin palo. Me lo he dejado, y no he vuelto a por él.'],
    daily: [
      { text: 'Una vaca oye venir la niebla media hora antes. Se juntan todas y miran al mismo sitio.' },
      { text: 'Amparo les pone nombre. Yo, no. Luego pasa lo que pasa.' },
      { text: 'Los patos de la laguna no son de nadie. Si te acercas, van al agua y desde allí se ríen.' },
    ],
    rainy: 'Las vacas ni se inmutan. Ojalá tuviera yo esa espalda.',
    scared: ['El yunque. Amparo, dentro. Tú, si vas para allá, ve ya.'],
  }),
  living('vaguada', {
    id: 'amparo', name: 'Amparo', role: 'granjera', voice: 530,
    day: [
      { from: 6, at: [-5, -13], via: [[-4.6, -7.6], [-5, -11]], face: N },
      { from: 9, at: [-5, 1.6], wander: 1.8, wet: { at: [-5, -13], via: [[-4.6, -7.6], [-5, -11]], face: N } },
      { from: 18.5, ...AMPARO },
    ],
    look: { body: 'female', skin: '#e0ac69', hair: '#5c3a21', hairStyle: 'bun', top: '#8a5a44', dress: '#8a5a44', apron: '#cfc6ae', sleeves: 'short', boots: '#4a3222' },
    speed: 1.2,
    talk: [
      'Cuidado con las gallinas, que se te meten entre los pies y luego la culpa es tuya.',
      'Soy Amparo. En la aldea nos dicen que nos mudemos allí. ¿Y quién cierra el corral?',
      'Si te cruzas con un gato gris, es de aquí. Va y viene. Nunca trae nada, ni siquiera ratones.',
    ],
    again: ['Come algo antes de seguir. Nadie ha salvado un faro en ayunas.'],
    end: ['Ayer dejé la puerta del corral abierta toda la noche. Estaban todas por la mañana. Las conté dos veces.'],
    daily: [
      { text: 'La parda se llama Ventura. Celso dice que no lo sabe, pero la llama así cuando cree que no estoy.' },
      { text: 'Vega nos trajo un ungüento para las ubres. Celso se lo pone en las manos y jura que no.' },
      { text: 'De noche dejo una luz. No por nosotros. Por si alguien se ha perdido.' },
    ],
    rainy: 'Con lluvia, al establo. Todos los que quepan, y los que no, también.',
    scared: ['Ay, ese hierro. Que no sea nadie. Que no sea nadie.'],
  }),
];

export const NEIGHBORS = [...HALMAR, ...hamletDays([...HAMLET_FOLK, ...MORE_NEIGHBORS])].map((n) => ({ ...n, late: true }));
