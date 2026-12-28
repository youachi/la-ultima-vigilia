// Los vecinos de la segunda tanda: cuatro en Halmar, tres en cada caserío nuevo (hamlets-more-data.js) y cuatro caminantes que
// andan los caminos de día. El formato es el de npcs-data.js. Para no repetir, aquí:
//   home: su casa, [id de la casa, sitio (0 o 1, ver house-kinds.js)]. Ahí duerme y ahí se mete si llueve
//   rows: su día. out(hora, x, z, hacia dónde mira, más) es un sitio de fuera; inn(hora, casa, sitio), uno de dentro
//   En los caseríos todo va en metros desde el centro, y todo camino pasa por él

import { HAMLETS } from './hamlets-data.js';
import { HOUSES } from './village-data.js';
import { indoors } from './house-kinds.js';

const N = 0; // hacia dónde mira
const S = Math.PI;
const E = -Math.PI / 2;
const W = Math.PI / 2;

const out = (from, x, z, face, more = {}) => ({ from, at: [x, z], face, open: true, ...more });
const inn = (from, house, i = 0) => ({ from, house, i });
// Al caer la tarde, dos de cada caserío se juntan en el centro a hablar (gossip-data.js)
const left = (meet, from = 17) => out(from, -1.1, 1.7, E, { meet });
const right = (meet, from = 17) => out(from, 1.1, 1.7, W, { meet });

// Aspecto en corto: cuerpo, piel, pelo, peinado, ropa y lo que haga falta
const man = (skin, hair, hairStyle, top, pants, more = {}) => ({ body: 'male', skin, hair, hairStyle, top, pants, boots: '#3b2a1c', sleeves: 'long', ...more });
const woman = (skin, hair, hairStyle, dress, more = {}) => ({ body: 'female', skin, hair, hairStyle, top: dress, dress, boots: '#3b2a1c', sleeves: 'long', ...more });

function person(town, id, name, role, voice, look, home, rows, words, more = {}) {
  const h = HAMLETS.find((q) => q.id === town);
  const lane = town ? [[0, 0]] : [];
  const place = (r) => {
    if (!r.house) return { ...r, at: r.at, via: [...lane, ...(r.via ?? [])] };
    const inside = indoors(HOUSES.find((q) => q.id === r.house), r.i);
    return { ...(r.from !== undefined && { from: r.from }), ...inside, via: [...(h ? [[h.x, h.z]] : r.via ?? more.way ?? []), ...inside.via], world: true };
  };
  const moved = ({ world, open, ...r }) => (h && !world ? { ...r, at: [h.x + r.at[0], h.z + r.at[1]], via: r.via.map(([x, z]) => [h.x + x, h.z + z]) } : r);
  const inHome = moved(place({ house: home[0], i: home[1] ?? 0 }));
  const day = [...rows, inn(more.sleeps ?? 19.4, ...home)].map((r) => ({ ...moved(place(r)), ...(r.open && { wet: inHome }) }));
  const now = day.findLast((r) => r.from <= 9.5);
  const { talk, again, end, daily, rainy, scared } = words;
  return {
    id, name, role, voice, look, wander: 0, ...(more.speed && { speed: more.speed }), ...(town && { town }), x: now.at[0], z: now.at[1], day,
    talk, again: [again], end: [end], daily: daily.map((text) => ({ text })), rainy, scared: [scared],
  };
}

const HALMAR = [
  person(null, 'matilde', 'Matilde', 'costurera', 520, woman('#e0ac69', '#8f8a80', 'bun', '#5d3a4a', { apron: '#b9b09a' }), ['matilde', 0],
    [out(8, 8.4, 56.4, W, { via: [[0, 50], [1.5, 54.4], [7.6, 54.6]] }), inn(14, 'matilde', 1)], {
      talk: ['Matilde. Coso velas. Desde que no salen barcos, coso lo que me traen.', 'La capa que llevas tiene un descosido. No te la voy a arreglar ahora: la próxima vez vendría peor.', 'De todas las velas que hice, la única que no volvió fue la de la Perpetua. Era buena vela. No fue la vela.'],
      again: 'Tengo hilo para un invierno. Paciencia, para menos.', end: 'Han venido del barco con un foque roto. Lo he cosido despacio, para que durara el trabajo.',
      daily: ['Lena me pide retales azules. No pregunto para qué. Luego los veo atados en la baranda del faro.', 'Una costura recta se hace mirando al final, no a la aguja.'],
      rainy: 'Con esta luz no se enhebra. Me siento y escucho el tejado.', scared: 'Si entran, que entren. Tengo tijeras y muy poco que perder.',
    }, { way: [[0, 50], [1.5, 54.2]] }),
  person(null, 'teodoro', 'Teodoro', 'carpintero de ribera', 310, man('#c68642', '#4a3222', 'short', '#6a5a3e', '#3f3a32', { beard: '#4a3222', sleeves: 'short', bracers: '#4a3322' }), ['teodoro', 0],
    [out(8, -18.9, 45, W, { via: [[-2.5, 37], [-17.6, 36.9], [-17.9, 41.4]] }), inn(13.5, 'teodoro', 1)], {
      talk: ['Teodoro. Hago barcas. Hacía.', 'Esa de ahí es de Baltasar. Le he ofrecido las tres tablas que le faltan. Dice que ya las pondrá él.', 'La madera no se enfada si la dejas esperar. La gente sí. Por eso trabajo con madera.'],
      again: 'Mide dos veces. Con la niebla, tres.', end: 'He puesto una quilla. Pequeña. Pero una quilla.',
      daily: ['El puente del río alto lo hicimos entre cuatro. Quedamos dos para contarlo.', 'En los caseríos hay más casas que gente para llenarlas. Empieza por ahí si buscas madera seca.'],
      rainy: 'Agua dulce. Pudre más que la salada. Al revés de lo que cree todo el mundo.', scared: 'La puerta la hice yo. Aguantará más que el que está detrás.',
    }, { way: [[-2.5, 37], [-17.6, 36.9], [-17.9, 41.4]] }),
  person(null, 'leandro', 'Leandro', 'enterrador', 260, man('#ffdbac', '#c9c6be', 'bald', '#3a3f4e', '#2f2f33', { hunch: 0.12, beard: '#c9c6be' }), ['leandro', 0],
    [out(7.5, -3.4, 57.4, E, { via: [[-1.8, 40], [-0.8, 50], [-1, 57.2]] }), inn(16, 'leandro', 0)], {
      talk: ['Leandro. Mi oficio lo conoce todo el mundo y nadie lo dice.', 'En la Perpetua iban diecinueve. Yo cavé diecinueve, y siguen vacías. El mar no devuelve lo que se le pide.', 'No te conozco de nada y ya me caes bien: vienes andando.'],
      again: 'Cuida la tuya. Yo no tengo prisa.', end: 'He plantado manzanos donde los diecinueve. A alguien se le tenía que ocurrir.',
      daily: ['Adela dice que hablo solo. Le digo que no: hablo con los de abajo, que escuchan mejor.', 'La tierra de aquí es buena. Es una lástima en qué la usamos.'],
      rainy: 'Buen día para no cavar.', scared: 'Hoy no. Os lo pido por favor: hoy no.',
    }, { way: [[-1.8, 40], [-0.8, 50], [-1, 59.8]], speed: 1.1 }),
  person(null, 'adela', 'Adela', 'lavandera', 570, woman('#ffdbac', '#8a4b26', 'bun', '#48616b', { apron: '#cfc6ae', sleeves: 'short' }), ['leandro', 1],
    [out(8.5, -4.6, 36.8, N, { via: [[-2.5, 36.8]] }), inn(15, 'leandro', 1)], {
      talk: ['Adela. Lavo la ropa de media aldea. La otra media dice que no hace falta.', 'Mi marido es Leandro, el de las palas. En casa no se habla del trabajo. De ninguno.', 'Por la ropa se sabe todo. La de Bram, chispas. La de Edda, cera. La tuya, no quiero saberlo.'],
      again: 'El agua del pozo está más fría desde lo del faro. Nadie me cree.', end: 'Hoy he tendido sin mirar al cielo. Me he dado cuenta después.',
      daily: ['He tendido la capa de mi hijo. No está. Pero una capa guardada huele a cerrado.', 'La gente viene a la plaza a por agua y se queda a por compañía. El pozo tiene de las dos.'],
      rainy: 'Todo el mundo corre a recoger la ropa. Yo la dejo: ya que estaba mojada…', scared: '¡A casa, a casa! ¡Dejad los cubos!',
    }, { way: [[-1.8, 40], [-0.8, 50], [-1, 59.8]] }),
];

const FOLK = [
  // ---------------- El Portazgo ----------------
  person('portazgo', 'ursula', 'Úrsula', 'posadera', 470, woman('#e0ac69', '#7a4a2c', 'bun', '#7a4438', { apron: '#cfc6ae', bulk: 1.15 }), ['portazgo-posada', 0],
    [inn(6, 'portazgo-posada', 0), out(9, -2.4, -6.6, S), inn(13, 'portazgo-posada', 0), left('portazgo')], {
      talk: ['Posada del Portazgo. Seis camas, y las seis hechas. Puedes elegir.', 'Aquí paraban los que iban a embarcar en Poniente. Dejaban el nombre en la viga. Ya no cabe ninguno, y ya no viene nadie.', 'Come. Paga cuando vuelvas. Así tienes un motivo.'],
      again: 'Sigo haciendo sopa para doce. No sé hacerla para menos.', end: 'Anoche hubo dos huéspedes. Discutieron por la ventana. Qué gusto.',
      daily: ['Damián sigue cobrando el paso. Pone él la moneda y la vuelve a sacar por la noche.', 'Si oyes ruido arriba, es el viento. Eso les digo. A veces es el viento.'],
      rainy: 'Entra y sécate. El suelo ya ha visto cosas peores que tus botas.', scared: 'Las yeguas están coceando la puerta. Algo han olido.',
    }),
  person('portazgo', 'damian', 'Damián', 'portazguero', 330, man('#c68642', '#6f6a62', 'short', '#3d4a3a', '#3a3a3a', { beard: '#6f6a62', hat: { type: 'wide', color: '#4a4236' } }), ['portazgo-damian', 0],
    [out(7, 9.8, -3, W), out(14, 11.4, -6.8, W, { via: [[7, -6]] }), right('portazgo')], {
      talk: ['Alto. Portazgo de Halmar: una moneda por persona, dos por carro.', 'Pasa, pasa. Si te la cobro, tendría que apuntarla, y el libro se acabó en otoño.', 'Hacia el oeste está el Faro de Poniente. Apagado también. El que lo cuidaba pasó por aquí. De vuelta, no.'],
      again: 'Vas. Vienes. Lo apunto en la cabeza.', end: 'Ha pasado un carro con sal y otro con cebollas. He tenido que levantarme dos veces.',
      daily: ['En veinte años dejé pasar gratis a uno. Era el que iba a encender el faro.', 'Cosme dice que su mula sabe el camino. Yo creo que lo que sabe es volver.'],
      rainy: 'La lluvia pasa sin pagar. Todo el mundo la deja.', scared: 'Barrera abajo. Al que no lleve sombra, no se le abre.',
    }),
  person('portazgo', 'cosme', 'Cosme', 'carretero', 290, man('#8d5524', '#2a2622', 'short', '#6e3b30', '#4a3c2c', { sleeves: 'short', bulk: 1.12 }), ['portazgo-cosme', 0],
    [out(7.5, -11.6, 6.6, W, { via: [[-6, 4.6]] }), inn(13, 'portazgo-cuadra', 0), out(16.5, -11.8, -4.6, W)], {
      talk: ['Cosme. Llevo lo que haya de donde sobra a donde falta. Hoy no sobra en ningún sitio.', 'El carro está bien. Lo que está mal es el camino después del cruce. Por ahí andan cosas que no son lobos.', 'Si vas a Las Salinas, di que la próxima semana. Llevo diciéndolo un mes.'],
      again: 'Un eje, dos ruedas y ganas. Me falta lo tercero.', end: 'He ido y he vuelto. De noche. Cantando.',
      daily: ['De aquí a Las Salinas hay medio día de carro. Con miedo, un día entero.', 'La mula se llama Condesa. No tira más por eso, pero tira más digna.'],
      rainy: 'Barro hasta los cubos. Hoy no sale ni el correo, y el correo era yo.', scared: 'Condesa tiene las orejas hacia el camino. No te pongas delante de la puerta.',
    }),
  // ---------------- Las Eras ----------------
  person('eras', 'herminia', 'Herminia', 'labradora', 490, woman('#c68642', '#4a3222', 'bun', '#8a6a3c', { apron: '#c2b8a2', scarf: '#6a5a3e' }), ['eras-herminia', 0],
    [out(7, -5.6, -7.6, N, { via: [[-2.6, -3.4]] }), inn(13, 'eras-panera', 1), left('eras')], {
      talk: ['Herminia. Estas eran las eras de toda la isla. En agosto no se veía el suelo.', 'Este año he trillado en una mañana. Me sobró tarde. Es lo peor que le puede pasar a una labradora.', 'El camino sigue hasta la Meseta. Sube con agua y baja con luz.'],
      again: 'Lo sembrado está sembrado. Ahora le toca al cielo, y el cielo no se ve.', end: 'Ha salido el sol de verdad. Las espigas se han vuelto todas a mirar, como en misa.',
      daily: ['El espantapájaros lleva la chaqueta de mi padre. Los pájaros lo respetan más que a él.', 'Blas ara de noche. Dice que así no ve lo que le falta.'],
      rainy: 'Llueve cuando ya da igual. Pero gracias.', scared: 'No enciendas nada. Con la paja, el fuego llega antes que ellos.',
    }),
  person('eras', 'blas', 'Blas', 'gañán', 300, man('#e0ac69', '#5c3a21', 'short', '#56703a', '#5a4a38', { sleeves: 'short', hat: { type: 'wide', color: '#a58a5c' } }), ['eras-blas', 0],
    [out(7.5, 7.6, 12.4, E, { via: [[4.6, 5.6]] }), out(14, -7.6, 9.8, S, { via: [[-5, 5]] }), right('eras')], {
      talk: ['Blas. Hombros tengo. Lo demás se lo pregunto a Herminia.', 'He visto uno de esos con túnica cruzar el rastrojo sin doblar una espiga. No tengo estudios, pero eso no está bien.', 'Las calabazas sí están bien. Míralas. Eso anima.'],
      again: 'Quien madruga, tiene más día para preocuparse.', end: 'He contado los sacos y he vuelto a contarlos. Hay de más. No sabía que se podía.',
      daily: ['La noche que se apagó el faro yo estaba arando. Acabé el surco. ¿Qué iba a hacer?', 'Inés lee. De verdad. Libros. Los tiene en la mesa, a la vista.'],
      rainy: 'Me mojo igual que las calabazas. Ellas crecen y yo no.', scared: 'Coge la horca. No, esa no: la otra, la que pincha.',
    }),
  person('eras', 'ines', 'Inés', 'maestra', 600, woman('#ffdbac', '#2a1d14', 'ponytail', '#4d4058', { satchel: true }), ['eras-ines', 0],
    [out(9, -7.4, -2, E, { wander: 1 }), inn(14, 'eras-ines', 0), out(17.4, 5.8, -1.2, W)], {
      talk: ['Inés. Fui maestra en la costa. Tuve once alumnos. Ahora tengo once sillas.', 'Los libros antiguos dicen que las luces se encendieron para que algo no viera la isla. No para que la vieran los barcos.', 'Si encuentras papeles en las ruinas, léelos enteros. La gente deja lo importante para el final.'],
      again: 'Enseño a Blas a firmar. Va por la B.', end: 'Han venido dos niños de Los Salgueros a preguntar si hay clase. He dicho que sí antes de que acabaran.',
      daily: ['Halmar viene de una palabra vieja: «la que aguarda». Podían haberle puesto otra.', 'Lena sabe más que yo del faro. Se lo he dicho, y se ha quedado callada una semana.'],
      rainy: 'La tinta se corre con esta humedad. Hasta las palabras se quieren ir.', scared: 'Entra y cierra. Y no me digas que no pasa nada: sé contar.',
    }),
  // ---------------- Carboneras ----------------
  person('carboneras', 'toribio', 'Toribio', 'carbonero', 270, man('#6b4423', '#1a1410', 'short', '#3a3632', '#2f2b28', { beard: '#1a1410', bulk: 1.15, sleeves: 'short' }), ['carboneras-toribio', 0],
    [out(6, -8.8, 6.6, W, { via: [[-4.6, 3.6]] }), out(13, 6.4, 10.6, S, { via: [[4, 6]] }), left('carboneras')], {
      talk: ['Toribio. No me des la mano, que no te la quitas de encima en tres días.', 'La leña arde tapada, sin llama. Diez días. Si le entra aire, adiós. Por eso duermo poco.', 'El bosque se cierra detrás de ti si no lo miras. No es una forma de hablar.'],
      again: 'Humo blanco, agua. Humo azul, carbón. Humo negro, corre.', end: 'Bram ha pedido doble carga. Va a haber hierro nuevo. Va a haber clavos.',
      daily: ['Un montón encendido parece una luz pequeña vista desde el monte. Pienso mucho en eso.', 'Silvestre conoce los senderos que no están. Yo prefiero los que están.'],
      rainy: 'Agua, no. Agua, no. Agua, no.', scared: 'Pégate al humo. A esas cosas no les gusta, y a mí ya me da igual.',
    }),
  person('carboneras', 'engracia', 'Engracia', 'carbonera', 510, woman('#8d5524', '#2a1d14', 'bun', '#5a4632', { apron: '#6a5f4e', sleeves: 'short', scarf: '#8c3b2f' }), ['carboneras-engracia', 0],
    [out(7, -5.6, -7.4, N, { via: [[-2.4, -3.8]] }), inn(12.5, 'carboneras-lenera', 0), right('carboneras')], {
      talk: ['Engracia. Llevas la cara limpia, así que no eres de aquí.', 'De este carbón vive la fragua de Halmar. Sin nosotros, Bram golpearía piedras.', 'Los jabalíes se arriman por el calor. Les dejamos. Mejor ellos que lo otro.'],
      again: 'He barrido la puerta. Dura limpia lo que tardo en decirlo.', end: 'He lavado las cortinas. Eran amarillas. Ni me acordaba.',
      daily: ['Toribio tose. Dice que es el humo. Ya sé que es el humo. Eso es lo que me preocupa.', 'Vega nos manda miel y nosotros carbón. Nadie sabe quién le debe a quién.'],
      rainy: 'Me siento con él a mirar la carbonera, como quien vela a un enfermo.', scared: '¿Has oído las ramas? No era viento. El viento no pisa.',
    }),
  person('carboneras', 'silvestre', 'Silvestre', 'trampero', 360, man('#c68642', '#7a4a2c', 'short', '#4a4a34', '#3a3128', { satchel: true, bracers: '#4a3322', scarf: '#6a4a2c' }), ['carboneras-silvestre', 0],
    [out(6.5, 8.4, 3, E, { wander: 1.4 }), out(15, 6.8, -9.6, N, { via: [[4.6, -4.8]] })], {
      talk: ['Silvestre. Baja la voz.', 'En Umbría hay un sendero que solo se ve de reojo. Si lo miras de frente, no está. Yo lo ando mirando al suelo.', 'La carne guárdala. Un trozo a tiempo vale más que una espada buena.'],
      again: 'Pisas fuerte. Se te oye desde el río.', end: 'Los ciervos han vuelto al claro grande. Beben con la cabeza agachada. Hacía mucho que no.',
      daily: ['El conejo da para uno. El ciervo, para dos. El jabalí da para tres o te quita del medio.', 'Quieto, el bosque se olvida de ti. Es lo mejor que tiene.'],
      rainy: 'Ahora. Ahora es cuando se puede andar sin que te oigan.', scared: 'Al suelo. Despacio. Y no respires tan alto.',
    }),
  // ---------------- El Colmenar ----------------
  person('colmenar', 'benita', 'Benita', 'colmenera', 540, woman('#e0ac69', '#c9c6be', 'bun', '#a07a2c', { hat: { type: 'wide', color: '#b8a878' }, hunch: 0.1 }), ['colmenar-benita', 0],
    [out(7, -5.2, -12.4, W, { via: [[-3.4, -6]] }), inn(13.5, 'colmenar-cera', 0), left('colmenar')], {
      talk: ['Benita. Muévete despacio, que hoy están nerviosas.', 'Las abejas no salen con niebla. Llevan once días en casa, como nosotros, y también se pelean.', 'Con la cera se hacen las velas de Halmar. Edda me encarga siempre una de más. Nunca le he preguntado para quién.'],
      again: 'Si se te posa una, no hagas nada. Está pensando.', end: 'Han salido todas a la vez. Se ha oscurecido el patio, y era alegría.',
      daily: ['Cuando murió mi marido, se lo dije a las colmenas. Hay que decírselo. Si no, se van.', 'Aguantan todo menos el olor a azufre. Cuando el volcán respira, cierro.'],
      rainy: 'Escucha la colmena: ese zumbido bajo es que están contentas de estar dentro.', scared: 'Si se acercan, tiro una colmena abajo. Que se apañen con ellas.',
    }, { speed: 1.05 }),
  person('colmenar', 'lucio', 'Lucio', 'cerero', 340, man('#ffdbac', '#a5703a', 'short', '#6a5a3e', '#4a4438', { apron: '#b8a878', sleeves: 'short' }), ['colmenar-lucio', 0],
    [inn(8, 'colmenar-cera', 0), out(12, 6.6, 11.6, S, { via: [[4.8, 6]] }), right('colmenar')], {
      talk: ['Lucio. Hago velas. Es mal momento para no tener quien las compre y buen momento para tenerlas.', 'Una buena vela dura una noche. Con dos se pasa el invierno, si te acuestas pronto.', 'He pensado hacer una grande, para el faro. Me saldría de cuatro metros. Todavía no lo he descartado.'],
      again: 'Cera, mecha y no hablarle mientras cuaja.', end: 'Ya no me piden velas por miedo. Me piden para cenar. Se vende menos, y es mejor.',
      daily: ['Paloma canta mientras trabaja y las abejas se callan. Que alguien me lo explique.', 'Hice diecinueve velas iguales una vez. No me las encargó nadie.'],
      rainy: 'Con lluvia la cera sale mate. La gente cree que lo hago a propósito.', scared: 'Apaga eso. No, enciéndelo. No sé. Haz algo.',
    }),
  person('colmenar', 'paloma', 'Paloma', 'melera', 620, woman('#8d5524', '#1a1410', 'ponytail', '#5d3a4a', { sleeves: 'short', apron: '#cfc6ae' }), ['colmenar-paloma', 0],
    [out(8, 5.6, -9.4, N, { via: [[3.6, -4.6]] }), out(14, 6.8, 1, W, { wander: 1.2 })], {
      talk: ['Paloma. Pruébala. No, con el dedo.', 'La de aquí sabe a romero. La de cerca del volcán sabe a cerilla. Hay a quien le gusta.', 'Entre los dos lagos no llega el viento. Mi abuela decía que tampoco las malas noticias. Mi abuela se equivocaba mucho.'],
      again: 'No te lamas los dedos delante de una abeja. Es por educación.', end: 'He vendido un tarro a uno del barco. Se lo ha comido allí mismo, de pie.',
      daily: ['Benita habla con las colmenas de usted.', 'De noche, el Lago de los Ahogados se queda sin ranas. De golpe. Entonces me meto en casa.'],
      rainy: 'Deja que caiga. Mañana hay flores.', scared: '¿Por qué se han callado? Las abejas. ¿Por qué se han callado?',
    }),
  // ---------------- Huertas Viejas ----------------
  person('huertas', 'casilda', 'Casilda', 'hortelana', 500, woman('#c68642', '#6f6a62', 'bun', '#4a5a48', { apron: '#b9b09a', sleeves: 'short', bulk: 1.1 }), ['huertas-casilda', 0],
    [out(6.5, 8.4, 5, E, { via: [[4, 2.6]] }), inn(13, 'huertas-aperos', 0), left('huertas')], {
      talk: ['Casilda. No pises lo de la izquierda, que son nabos. Lo de la derecha también son nabos.', 'Esta tierra da de comer desde antes que el Círculo. Lo que pasara allí, aquí se siguió regando.', 'A los del Círculo les llevaban ofrendas. Yo les llevaría un azadón.'],
      again: 'La col no sabe que hay niebla. Es una ventaja que tiene.', end: 'Me han pedido cien coles para el barco. Cien. He tenido que sentarme en el surco.',
      daily: ['Fermín planta torcido. Dice que la tierra es redonda.', 'Aurora baja al Círculo a dejar flores. Yo hago como que no la veo, y ella hace como que no lo sabe.'],
      rainy: 'Esto es dinero cayendo del cielo. En esta casa no se corre por la lluvia.', scared: 'Que pisen lo que quieran menos los semilleros.',
    }),
  person('huertas', 'fermin', 'Fermín', 'hortelano', 310, man('#ffdbac', '#8c8272', 'short', '#6b3b35', '#5a4a38', { hat: { type: 'wide', color: '#8f7a52' }, beard: '#8c8272' }), ['huertas-fermin', 0],
    [out(7, 8, 9.4, S, { via: [[4.8, 4], [6.4, 8.4]] }), out(14, -5.6, 12.4, W, { via: [[-3.6, 5]] }), right('huertas')], {
      talk: ['Fermín. Marido de la tierra. Casilda dice que de la siesta.', 'El espantapájaros lo hice yo. Se parece a mi cuñado. No ha sido queriendo.', 'Si subes al Círculo, no cuentes las piedras. Yo las conté dos veces y me salieron distintas.'],
      again: 'Un surco, un descanso. Un surco, un descanso. Así llego a viejo.', end: 'He plantado cerezos. Tardan siete años. Me ha parecido buena idea hacer planes.',
      daily: ['Los zorros no comen coles. Vienen a mirar. Les gusta vernos trabajar.', 'La calabaza grande la guardo para cuando vuelva un barco. Está ya que no cabe por la puerta.'],
      rainy: 'Ya riego yo, ya riego yo… Pues no riego.', scared: 'Detrás del carro. No, detrás de Casilda. Es más seguro.',
    }),
  person('huertas', 'aurora', 'Aurora', 'herbolaria', 580, woman('#e0ac69', '#d2cdc2', 'ponytail', '#5b4a6b', { satchel: true, scarf: '#2f6a6a' }), ['huertas-aurora', 0],
    [out(8, 5.8, -9.8, N, { via: [[3.8, -5]] }), out(14.5, -6.6, 1, E, { wander: 1.2 })], {
      talk: ['Aurora. Recojo lo que nadie siembra.', 'En el Círculo juraron no contar lo que hicieron. Una piedra por cada uno que juró. Las flores las pongo por el que no quiso.', 'Beleño, no. Ruda, poca. Romero, siempre. Con eso se llega a los noventa.'],
      again: 'Lo amargo cura. Lo dulce acompaña.', end: 'Entre las piedras ha salido una flor que no conozco. La he dejado estar.',
      daily: ['Vega y yo nos carteamos con hierbas. La última quería decir «ven». Iré cuando el camino esté mejor.', 'La niebla deja las hojas blancas. Si las hierves, el agua no se calienta. No lo he vuelto a hacer.'],
      rainy: 'Huele. Eso es lo que pierde una casa con buen tejado.', scared: 'He echado ruda en el umbral. Es una costumbre. Hoy espero que sea algo más.',
    }),
  // ---------------- Los Salgueros ----------------
  person('salgueros', 'leocadia', 'Leocadia', 'pastora', 480, woman('#8d5524', '#8f8a80', 'bun', '#48616b', { scarf: '#c9c2b0' }), ['salgueros-leocadia', 0],
    [out(7, 5.2, 8.6, E, { via: [[3, 4.4]] }), out(14, -6, 9.4, S, { via: [[-3.4, 4]] }), left('salgueros')], {
      talk: ['Leocadia. Aquí se acaba el camino del sur. Después solo hay hierba y agua.', 'Las ovejas de Jacinta y las mías son primas. Se saludan si las juntas. Nosotras también, pero menos.', 'De noche se oye el mar decir algo. No escuches mucho rato.'],
      again: 'Has andado mucho para tan poca cosa. Se agradece.', end: 'He bajado a la playa. Con las ovejas y todo. Ellas no entendían nada.',
      daily: ['Martín era marinero. Ahora hace cestos. Los hace sin fondo cuando piensa en otra cosa.', 'Olalla tiene buena vista. Ve las velas antes de que salgan. Este mes no ha visto ninguna.'],
      rainy: 'Las ovejas apretadas parecen una sola, muy grande y muy triste.', scared: 'El perro no quiere salir. Y ese perro sale siempre.',
    }),
  person('salgueros', 'martin', 'Martín', 'cestero', 320, man('#c68642', '#3b2a1c', 'short', '#3f5560', '#4a4a48', { beard: '#3b2a1c' }), ['salgueros-martin', 0],
    [inn(8, 'salgueros-mimbre', 0), out(13, -4.4, 5.4, S), right('salgueros')], {
      talk: ['Martín. Cestos, nasas y cunas. De lo último, ninguna este año.', 'Navegué nueve años. En tierra me mareo menos y duermo peor.', 'Si ves una nasa flotando, es mía. Déjala. Le debo algo a ese mar, y se lo pago así.'],
      again: 'El mimbre se dobla en mojado. Como todos.', end: 'Me han ofrecido plaza en el barco. He dicho que lo pienso. Llevo pensándolo desde los veinte.',
      daily: ['Un cesto bien hecho aguanta agua un rato. Una promesa, lo mismo.', 'Desde el acantilado se veía pasar la luz de Halmar, contando hasta nueve. Todavía cuento.'],
      rainy: 'Buen tiempo para el mimbre.', scared: '¿De dónde viene? ¿Del mar? Si viene del mar, no abras.',
    }),
  person('salgueros', 'olalla', 'Olalla', 'vigía', 560, woman('#ffdbac', '#a5703a', 'ponytail', '#5d3a4a', { satchel: true, bracers: '#4a3322' }), ['salgueros-olalla', 0],
    [out(6, 7.6, 3.6, S, { wander: 1.4 }), out(15, 5.4, -10.8, N, { via: [[3.6, -5]] })], {
      talk: ['Olalla. Miro el mar. Alguien lo tiene que hacer aunque no venga nadie.', 'La última luz que vi en el agua no se movía como un barco. Se movía como alguien con un candil, andando.', 'No se lo he dicho a Leocadia. Ahora ya sois dos los que lo sabéis, contándome a mí.'],
      again: 'Nada por el sur.', end: 'Vela por el oeste. La he visto yo primero. Que conste.',
      daily: ['Apunto cada día lo que veo. Llevo once hojas con la misma palabra.', 'La Perpetua pasó por aquí con las dos velas arriba. Iba bien. Eso es lo que no entiendo.'],
      rainy: 'Con lluvia el horizonte se me echa encima. Pero miro igual.', scared: 'Lo he visto venir. Lo he visto y no he gritado. No me salía.',
    }),
  // ---------------- Peñalba ----------------
  person('penalba', 'ramiro', 'Ramiro', 'cantero', 260, man('#e0ac69', '#8f8a80', 'bald', '#6a665e', '#3a3a3a', { beard: '#8f8a80', bulk: 1.2, sleeves: 'short', bracers: '#4a3322' }), ['penalba-ramiro', 0],
    [out(6.5, -4.6, 9.8, S, { via: [[-2.4, 4.6]] }), inn(13, 'penalba-taller', 0), left('penalba')], {
      talk: ['Ramiro. De aquí salió la piedra de los dos faros. Mi bisabuelo eligió el corte.', 'La piedra buena suena. Dale un golpe a esa. ¿Ves? Dice que sí.', 'Arriba hay lobos y algo que los lobos no pisan. No subas por la canal si hay nieve suelta.'],
      again: 'Golpe corto. El largo es para lucirse.', end: 'Me han pedido una losa con un nombre. De un vivo: es para la puerta de su casa.',
      daily: ['Gaspar, el de Las Albarradas, pone la piedra como viene. Yo la corto. No nos hablamos, y nos admiramos.', 'El volcán se oye por debajo. Pones la mano en la roca y late.'],
      rainy: 'La piedra mojada se corta mejor y te corta mejor.', scared: 'El mazo, aquí. Tú, detrás. Y que pase el primero.',
    }),
  person('penalba', 'consuelo', 'Consuelo', 'cantera', 490, woman('#8d5524', '#2a1d14', 'bun', '#6b3b35', { apron: '#8a8478', sleeves: 'short', bracers: '#4a3322' }), ['penalba-consuelo', 0],
    [out(8, 10.6, 3.6, E, { via: [[6, 2.6]] }), out(14, -4.8, -7.6, W, { via: [[-2.4, -3.8]] }), right('penalba')], {
      talk: ['Consuelo. El nombre me lo puso mi madre sin conocerme.', 'Yo hago las letras. Las rectas son fáciles. Lo difícil es la fecha de la derecha.', 'Bruno busca una veta que solo ha visto él. Si te pide que bajes a mirar, di que tienes prisa.'],
      again: 'Las letras se hacen de abajo arriba. Así no ves la palabra hasta que está.', end: 'He grabado una fecha sola, sin raya detrás. La del día que volvió la luz.',
      daily: ['Diecinueve nombres en una losa. Ramiro no pudo. Los hice yo en dos noches.', 'El polvo de aquí se queda en el pan. Ya no nos sabe el pan sin él.'],
      rainy: 'Me gusta. Se ven las vetas.', scared: 'Se oyen piedras cayendo, y no hemos sido nosotros.',
    }),
  person('penalba', 'bruno', 'Bruno', 'buscador de vetas', 350, man('#c68642', '#7a4a2c', 'short', '#48616b', '#4a3c2c', { satchel: true, hunch: 0.08, scale: 0.97 }), ['penalba-bruno', 0],
    [out(7, 7.6, 8.4, S, { wander: 1.2 }), out(14.5, 6.6, -10.4, N, { via: [[4.4, -5]] })], {
      talk: ['Bruno. ¿Has visto brillar algo por el camino? ¿No? Mejor. Es mío.', 'Hay una veta que se mueve. Hoy está aquí y mañana, tres palmos más allá. Se ríen, pero nadie ha venido a medirla.', 'En las cumbres hay cristales que cantan. No los toques si cantan todos a la vez.'],
      again: 'Tres palmos. Lo he medido.', end: 'Se ha parado. La veta. Desde que hay luz, no se mueve. Ahora me da pena picarla.',
      daily: ['Encontré un guante de piedra. Un guante. Con las costuras hechas. Lo volví a dejar.', 'Consuelo me guarda la cena. Ramiro me guarda la pala.'],
      rainy: 'El agua baja y te enseña por dónde va la roca. Hay que seguir el agua.', scared: 'Conozco un agujero donde cabemos dos. Tres no.',
    }),
  // ---------------- Boca del Arlan ----------------
  person('boca', 'petra', 'Petra', 'pescadera', 460, woman('#c68642', '#4a3222', 'bun', '#2f6070', { apron: '#a8a89c', sleeves: 'short', bulk: 1.12 }), ['boca-petra', 0],
    [out(6, 7.6, -7.4, N, { via: [[4, -3]] }), inn(13, 'boca-secadero', 0), left('boca')], {
      talk: ['Petra. ¡Pescado de hoy! Bueno. De ayer. Seco.', 'Aquí el río se junta con el mar y ninguno de los dos quiere. Por eso hace ese ruido.', 'De Halmar salía el barco por el río y pasaba por delante de esta puerta. Yo le daba los buenos días.'],
      again: 'La raya no se come con prisa. Tú tienes cara de prisa.', end: 'Ha vuelto a pasar. Por delante de la puerta. Me ha dado los buenos días él.',
      daily: ['Irene repara redes que nadie echa. Yo seco pescado que nadie pide. Nos hacemos compañía.', 'La marea trajo una puerta. Una puerta entera, con su llave puesta. La hemos dejado cerrada.'],
      rainy: 'El pescado estaba casi seco. Casi.', scared: 'Al secadero. Huele tan mal que ni eso entra.',
    }),
  person('boca', 'saul', 'Saúl', 'pescador', 300, man('#8d5524', '#2a2622', 'short', '#3f5560', '#3a3f4e', { beard: '#2a2622', scarf: '#8c3b2f' }), ['boca-saul', 0],
    [out(7, 9.6, -3.4, E, { via: [[5, -0.6]] }), out(14, -4.8, 10.6, S, { via: [[-3, 5]] }), right('boca')], {
      talk: ['Saúl. Con niebla no se sale. Lo dice todo el mundo. Yo salí.', 'Oí una campana donde no hay boya. Remé hacia el otro lado hasta que me sangraron las manos.', 'No fue valor. No le digas a Petra que fue valor.'],
      again: 'La barca está seca. Yo también. Vamos a esperar.', end: 'He salido y he vuelto con la barca llena. Se me había olvidado lo que pesa.',
      daily: ['Hay un sitio, a media milla, donde no se hunde el plomo. Baja y sube solo.', 'Osric, el de Halmar, me enseñó a pescar. A callarme aprendí solo.'],
      rainy: 'Esta lluvia es de tierra. Se nota en que cae recta.', scared: 'Otra vez la campana. ¿La oyes? Dime que no la oyes.',
    }),
  person('boca', 'irene', 'Irene', 'redera', 550, woman('#ffdbac', '#c9c6be', 'bun', '#6b3b35', { hunch: 0.14, scale: 0.96, scarf: '#48616b' }), ['boca-irene', 0],
    [out(8, 8.4, 9.4, S, { via: [[5, 4.6]] }), inn(15, 'boca-irene', 1)], {
      talk: ['Irene. Siéntate, que con los ojos levantados no trabajo.', 'Cada nudo de esta red lo he hecho pensando en alguien. Es una red grande.', 'Mi nieto iba en la Perpetua. Me dijeron que no sufrió. ¿Quién se lo dijo a ellos?'],
      again: 'Nudo, vuelta, nudo. No te vayas: vete despacio.', end: 'He acabado la red. Ahora empiezo otra. Por gusto, esta vez.',
      daily: ['Una red es casi toda agujeros. Y sirve por los agujeros. Dale una vuelta a eso.', 'Saúl no duerme. Le oigo andar. Le dejo la luz puesta, para que sepa que somos dos.'],
      rainy: 'Los dedos lo saben el día antes.', scared: 'No, si yo no me muevo. A mi edad, que se muevan ellos.',
    }, { speed: 1 }),
  // ---------------- El Rompiente ----------------
  person('rompiente', 'macario', 'Macario', 'raquero', 280, man('#e0ac69', '#6b5a48', 'short', '#2f4a5a', '#4a4438', { beard: '#6b5a48', bulk: 1.1, hat: { type: 'wide', color: '#4a4236' } }), ['rompiente-macario', 0],
    [out(6.5, -10.4, -4.6, W, { via: [[-6, -2.6]] }), inn(13, 'rompiente-almacen', 0), left('rompiente')], {
      talk: ['Macario. Lo que trae el mar es de quien lo saca. Es ley. Bueno, es costumbre.', 'Todas estas casas son barcos. Mira las vigas: esa era la quilla de uno que se llamaba Buenaventura.', 'De la Perpetua no llegó nada. Ni una tabla. En cuarenta años no he visto eso.'],
      again: 'No preguntes de dónde ha salido. Pregunta si te sirve.', end: 'Hoy no ha llegado nada a la playa. Nada. Es la mejor noticia que puede tener un raquero.',
      daily: ['Dolores apunta los nombres de los barcos en la pared. Yo solo aprovecho la madera.', 'Encontré una botella con un papel. Decía «no vengáis». La fecha era de este mes.'],
      rainy: 'La lluvia lava la sal de las tablas. Déjala trabajar.', scared: 'Viene de la playa. Y hoy no había marea.',
    }),
  person('rompiente', 'dolores', 'Dolores', 'guardiana de nombres', 510, woman('#8d5524', '#6f6a62', 'ponytail', '#5b4a6b', { scarf: '#c9c2b0' }), ['rompiente-dolores', 0],
    [out(8, 5.8, -9.2, N, { via: [[3.8, -4.4]] }), inn(13.5, 'rompiente-dolores', 1), right('rompiente')], {
      talk: ['Dolores. En mi pared hay sesenta y dos barcos. Todos rompieron ahí delante.', 'Cuando se apaga una luz, no pasa nada la primera noche. Ni la segunda. Por eso la gente se confía.', 'Si algún día oyes que me llaman desde el agua, no contestes por mí.'],
      again: 'Sesenta y dos. Ni uno más, si los de arriba hacéis lo vuestro.', end: 'He borrado el hueco que tenía preparado para el siguiente.',
      daily: ['Nicolás era de un barco. El sesenta y uno. No habla de los otros.', 'Los nombres de los barcos son casi siempre de mujer. A mí me iban a poner Buenaventura.'],
      rainy: 'Contra el cristal parece que llaman. Son muchos dedos.', scared: 'Di tu nombre en voz alta. Que quede dicho.',
    }),
  person('rompiente', 'nicolas', 'Nicolás', 'náufrago', 370, man('#ffdbac', '#a5703a', 'short', '#56503f', '#3a3f4e', { hunch: 0.1 }), ['rompiente-nicolas', 0],
    [out(8, -5.2, 5.6, W, { via: [[-2.6, 2.4]] }), out(14, 7, 0.6, W, { wander: 1.4 })], {
      talk: ['Nicolás. Llegué nadando. Hace tres inviernos.', 'Me preguntan por qué no me voy. ¿En qué? ¿En barco?', 'Aquella noche el faro sí estaba encendido. Lo vimos. Lo vimos donde no era.'],
      again: 'Duermo de espaldas al mar. Es lo único que le pido.', end: 'Anoche miré la luz un rato largo. Está donde tiene que estar. Vine a decírselo a alguien.',
      daily: ['Éramos siete. No me pidas los nombres: se los di a Dolores para no llevarlos yo.', 'Corto leña. Es un trabajo que se queda quieto.'],
      rainy: 'No. Hoy no hablo.', scared: 'Esa luz del agua… No la mires. Es así como empieza.',
    }),
  // ---------------- Los Tejos ----------------
  person('tejos', 'elvira', 'Elvira', 'tejedora', 530, woman('#e0ac69', '#d2cdc2', 'bun', '#5d3a4a', { hunch: 0.1 }), ['tejos-elvira', 0],
    [inn(7.5, 'tejos-telar', 0), out(11, 6.2, 10.4, S, { via: [[3.4, 5]] }), left('tejos')], {
      talk: ['Elvira. Has cruzado el puente. Entonces aguanta. Me alegro por los dos.', 'Tejemos con la lana de Los Rediles. Cuando no llega, destejemos lo viejo y volvemos a empezar.', 'Los tejos son árboles de cementerio. Aquí llevan más que las casas. Nadie sabe a quién guardan.'],
      again: 'Un hilo solo no abriga. Tres mil, sí.', end: 'He tejido una manta blanca. Con niebla no se me habría ocurrido.',
      daily: ['Marta tiene la trama y yo la urdimbre. Si una se pone mala, la otra aplaude.', 'Hay un dibujo que me enseñó mi madre. Lo hago siempre igual. Este invierno me ha salido un barco.'],
      rainy: 'La lana lo nota y se encoge. Como yo.', scared: 'Deja el telar. Deja el telar, Marta. ¡Que lo dejes!',
    }, { speed: 1.1 }),
  person('tejos', 'justo', 'Justo', 'barquero del río', 290, man('#6b4423', '#c9c6be', 'short', '#3d4a3a', '#3a3a3a', { beard: '#c9c6be', scarf: '#8a7a55' }), ['tejos-justo', 0],
    [out(7, 2.6, 11.4, S, { wander: 1 }), out(14, -10, -7.6, N, { via: [[-5.6, -5.4]] }), right('tejos')], {
      talk: ['Justo. Pasaba gente en barca, hasta que hicieron el puente. No les guardo rencor. Un poco.', 'El río alto baja del volcán. Unos días viene templado. No te bañes esos días.', 'Hacia el oeste, por el camino, se llega a Boca del Arlan. Es largo. Come antes.'],
      again: 'El río va y tú vienes. Os cruzáis todos los días.', end: 'Han pasado tantos por el puente que he puesto un banco. Me siento y les cuento mentiras.',
      daily: ['Un muchacho me pagó una vez con una piedra que flotaba. Todavía flota.', 'Desde el puente, de noche, a veces se ve una luz debajo del agua. Yo miro para arriba.'],
      rainy: 'Sube medio palmo cada hora. Si llega al tercer poste, avisa.', scared: 'Si hay que cortar el puente, el hacha está detrás de mi puerta.',
    }),
  person('tejos', 'marta', 'Marta', 'tintorera', 590, woman('#c68642', '#8a4b26', 'ponytail', '#48616b', { apron: '#6a7a8a', sleeves: 'short' }), ['tejos-marta', 0],
    [out(8, 3.6, 13.6, N, { via: [[2.4, 6]] }), inn(12, 'tejos-telar', 1), out(16.6, -6.2, 6.6, E, { via: [[-3, 3]] })], {
      talk: ['Marta. Las manos azules son de la hierba pastel. No es ninguna enfermedad.', 'Azul para los de mar, pardo para los de tierra, negro para casi todos últimamente.', 'Tu capa es de un tinte que ya no se hace. El que lo hacía vivía donde ahora están las ruinas.'],
      again: 'Si metes la mano, no te quejes del color.', end: 'Me han pedido amarillo. ¡Amarillo! He tenido que buscar la receta.',
      daily: ['Elvira canta la cuenta de los hilos. Si te la aprendes, no se te va en tres días.', 'La niebla destiñe. Dejé un paño fuera una noche y amaneció gris.'],
      rainy: 'El patio está azul otra vez. Alguien ha dejado un cubo al raso, y he sido yo.', scared: 'Coge la tina. Lo que haya dentro mancha para siempre. Que se lo lleven puesto.',
    }),
  // ---------------- La Rambla ----------------
  person('rambla', 'pura', 'Pura', 'alfarera', 500, woman('#8d5524', '#4a3222', 'bun', '#8a4b26', { apron: '#a08468', sleeves: 'short' }), ['rambla-pura', 0],
    [out(7, 6.2, -7.8, N, { via: [[3.2, -3.4]] }), inn(13, 'rambla-alfar', 0), left('rambla')], {
      talk: ['Pura. No toques ese, que está crudo. Ese tampoco.', 'El barro de la rambla es rojo porque aquí hubo una batalla. O porque tiene hierro. Depende de a quién preguntes.', 'Hago cántaros con el cuello estrecho. Mi abuela decía que así no se cuela nada de noche.'],
      again: 'Un cacharro roto no es una desgracia. Es un cacharro.', end: 'Me ha salido uno perfecto. Lo he roto para que no se me suba a la cabeza.',
      daily: ['Hilario cuece y yo doy forma. Si sale mal, es del horno. Si sale bien, también dice que es del horno.', 'Sabina les pinta peces por dentro. Solo los ves cuando te acabas la sopa.'],
      rainy: '¡Los pucheros! ¡Tapad los pucheros!', scared: 'Tengo cuarenta cacharros y buena puntería.',
    }),
  person('rambla', 'hilario', 'Hilario', 'hornero', 280, man('#c68642', '#2a2622', 'bald', '#5a3b30', '#3f3a32', { beard: '#2a2622', apron: '#6a5444', sleeves: 'short', bulk: 1.15 }), ['rambla-hilario', 0],
    [out(6, 5, 10.4, S, { via: [[3.4, 5.4]] }), out(14, -9.6, 7.2, W, { via: [[-5, 3.8]] }), right('rambla')], {
      talk: ['Hilario. El horno no se apaga desde que lo encendió mi padre. Ni el día que lo enterramos.', 'La gente ve humo y viene. Bien. La niebla ve humo y se aparta. Mejor.', 'Si te hace falta calor, siéntate. No cobro por sentarse.'],
      again: 'Tres dedos más de leña y ya está. Siempre son tres dedos más.', end: 'Dicen que ya puedo apagarlo una noche. ¿Y para qué?',
      daily: ['Se cuece de noche, que se ve el color. Naranja, bien. Blanco, tarde.', 'Una vez salió del horno un plato que nadie había metido. Pura lo usa los domingos.'],
      rainy: 'Oye cómo silba. Le cae una gota y se enfada.', scared: 'Todos junto al horno. Que vengan a por nosotros con esa luz en la cara.',
    }),
  person('rambla', 'sabina', 'Sabina', 'pintora de loza', 610, woman('#ffdbac', '#1a1410', 'ponytail', '#4a5a48', { satchel: true }), ['rambla-sabina', 0],
    [out(8.5, -6.6, 9.8, W, { via: [[-3.6, 4.6]] }), inn(13, 'rambla-sabina', 1), out(16.4, 7, 1.4, W, { wander: 1 })], {
      talk: ['Sabina. Pinto platos. Peces, sobre todo. No sé hacer barcos.', 'Sí sé. No quiero.', 'He pintado un plato con la isla entera. Me falta la parte de la Meseta. Si vas, cuéntame de qué color es.'],
      again: '¿Has ido ya? ¿De qué color era?', end: 'He pintado un barco. Pequeño, en el borde. Hay que girar el plato para verlo.',
      daily: ['El azul lo compro a Marta, la de Los Tejos. El rojo lo piso.', 'Pinté la cara de mi hermana para no olvidarla. Ahora solo me acuerdo del plato.'],
      rainy: 'Hoy el gris me sale solo.', scared: 'No quiero verlo. Luego lo pinto sin querer.',
    }),
  // ---------------- Las Salinas ----------------
  person('salinas', 'gregoria', 'Gregoria', 'salinera', 450, woman('#c68642', '#6b5a48', 'bun', '#2f6070', { apron: '#d0cdc4', hat: { type: 'wide', color: '#b8a878' }, sleeves: 'short' }), ['salinas-gregoria', 0],
    [out(6.5, 4.4, -10.4, N, { via: [[2.6, -4.6]] }), inn(13, 'salinas-alfoli', 0), left('salinas')], {
      talk: ['Gregoria. Aquí se cría sal. El sol pone el trabajo, y lleva once días sin venir.', 'Con sal se guarda la carne, se cura el pescado y se cierra una puerta. Lo último no lo pone en ningún libro.', 'Una raya de sal en el umbral. Ríete, pero mira el suelo de todas las casas de la isla.'],
      again: 'La sal no caduca. Es lo único honrado que conozco.', end: 'Tres días de sol seguidos. Las balsas están blancas. Duele mirarlas. Míralas.',
      daily: ['Cosme tenía que venir a por seis sacos. Lleva un mes viniendo la semana que viene.', 'Tomasa echa sal por encima del hombro. Le da siempre a Efrén.'],
      rainy: 'Una semana de trabajo, disuelta. Qué le vas a hacer. Vuelve a ser mar.', scared: 'No cruces la raya. Ni borres la raya. ¿Ves la raya?',
    }),
  person('salinas', 'efren', 'Efrén', 'salinero', 330, man('#8d5524', '#1a1410', 'short', '#8a8478', '#4a4a48', { sleeves: 'short', scarf: '#8c3b2f' }), ['salinas-efren', 0],
    [out(7, -9.4, 9.6, W, { via: [[-5, 5.4]] }), out(14, 4.6, 10.6, E, { via: [[3, 5]] }), right('salinas')], {
      talk: ['Efrén. Perdona que no pare. Si paro, noto las manos.', 'Un hombre vino a comprar sal, toda la que hubiera. Dijo que era para el faro. No la llevó al faro.', 'Las grietas de los dedos se curan en primavera. Todo se cura en primavera. Es lo que se dice.'],
      again: 'Un saco, y otro saco, y otro saco.', end: 'Ha venido el barco a por sal. Hemos cargado cantando, y yo no sé cantar.',
      daily: ['Desde aquí se ve Poniente. Antes, para mí, era un reloj: tres vueltas, un saco.', 'Encontré huellas en la balsa. Entraban. Solo entraban.'],
      rainy: 'Hoy descanso. No por gusto.', scared: 'Coge un puñado y no lo sueltes. No me preguntes. Cógelo.',
    }),
  person('salinas', 'tomasa', 'Tomasa', 'cocinera', 560, woman('#ffdbac', '#8f8a80', 'bun', '#5b4a6b', { apron: '#cfc6ae', bulk: 1.1, scale: 0.96 }), ['salinas-tomasa', 0],
    [out(8, -4.6, 7.8, S, { via: [[-2.6, 4]] }), inn(12, 'salinas-tomasa', 1), out(16.6, 6.6, -1.4, W)], {
      talk: ['Tomasa. ¿Has comido? No me mientas, que tengo hijos.', 'Tenía. Dos se fueron a la aldea y uno al mar. Pongo cinco platos y como de todos.', 'Si traes carne, te la salo. Dura meses. Yo también, por lo visto.'],
      again: '¿Y ahora? ¿Has comido ahora?', end: 'Ha vuelto el mediano. Flaco. Lo he sentado y no le he dejado hablar hasta el segundo plato.',
      daily: ['La carne asada, con un poco de sal, levanta a un muerto. A un muerto, no. A uno que casi.', 'Gregoria cree en la raya de sal. Yo creo en una puerta gorda. Tenemos las dos.'],
      rainy: 'Caldo. No es una pregunta.', scared: 'Debajo de la mesa. Ahora. Y llévate el pan.',
    }),
];

// Caminantes: de día van y vienen por un camino ("path", en metros de la isla). Si llueve se vuelven a casa, donde duermen
const walker = (town, id, name, role, voice, look, home, path, words, more = {}) => {
  const h = HAMLETS.find((q) => q.id === town);
  return person(town, id, name, role, voice, look, home, [out(7, path[0][0] - h.x, path[0][1] - h.z, undefined, { path })], words, { sleeps: 19, ...more });
};
const WALKERS = [
  walker('eras', 'zacarias', 'Zacarías', 'buhonero', 350, man('#8d5524', '#4a4a48', 'short', '#7a5a3c', '#3f3a32', { satchel: true, hat: { type: 'wide', color: '#5c4a32' }, beard: '#4a4a48', hunch: 0.1 }), ['eras-ines', 1],
    [[124, 146], [170, 175], [205, 187], [246, 200]], {
      talk: ['Zacarías. Agujas, botones, cuchillas y noticias. Las noticias son gratis: no son buenas.', 'He estado en los dieciséis caseríos. En todos me preguntan por los otros quince.', 'Bram no es el único que compra, pero es el único que paga.'],
      again: 'Ando de día y despacio. Los que corren llaman la atención.', end: 'He vendido un espejo. La gente vuelve a querer mirarse. Es buena señal.',
      daily: ['En La Rambla hacen un cántaro que canta cuando se llena. Pide uno. Dirán que no.', 'En Los Tejos, al otro lado del puente, las mantas valen lo que pesan. Y pesan.'],
      rainy: 'Mojado vendo más: doy lástima. Pero los botones se oxidan, y ellos no la dan.', scared: 'Hoy se acaba antes el camino.',
    }),
  walker('portazgo', 'obdulia', 'Obdulia', 'peregrina', 480, woman('#c68642', '#c9c6be', 'bun', '#4c4a42', { hunch: 0.14, satchel: true, scarf: '#8a8069' }), ['portazgo-posada', 1],
    [[-352, 198], [-380, 202], [-402, 207], [-422, 229], [-440, 250]], {
      talk: ['Obdulia. Voy al Faro de Poniente. Vuelvo. Voy otra vez.', 'Prometí hacer el camino hasta que se encendiera. No pregunté cuántas veces eran.', 'Llevo trescientas doce. Las cuento con piedras. Pesan ya más que yo.'],
      again: 'Trescientas doce. Con esta, trece.', end: 'Está encendido. He llegado, me he sentado, y no sabía qué hacer con los pies. Así que sigo andando.',
      daily: ['Un camino andado muchas veces te acaba conociendo.', 'Úrsula me deja la cama de la ventana. No me cobra. Se lo apunto igual.'],
      rainy: 'La promesa no decía nada del tiempo. Úrsula, sí: que me quiere seca.', scared: 'Si no llego, cuenta tú las que faltan.',
    }, { speed: 1.05 }),
  walker('salgueros', 'candela', 'Candela', 'lechera', 600, woman('#ffdbac', '#8a4b26', 'ponytail', '#6b4a33', { apron: '#cfc6ae', sleeves: 'short' }), ['salgueros-olalla', 1],
    [[16, 404], [4, 362], [16, 338], [16, 302], [4, 276], [-4, 262], [-4, 248], [-2, 236]], {
      talk: ['Candela. No me entretengas, que la leche se corta y yo también.', 'Bajo a Los Rediles y subo a Los Salgueros. Alguien tiene que mirar que los dos sigan ahí.', 'A mitad de camino no hay nada. Por eso canto. Por si la nada escucha.'],
      again: 'Voy tarde. Voy siempre tarde.', end: 'Ayer me crucé con cuatro personas. ¡Cuatro! Tuve que aprender otra vez a saludar.',
      daily: ['Jacinta me da recuerdos para Leocadia. Leocadia me da queso para Jacinta. Yo me quedo con las migas.', 'El perro de abajo me acompaña hasta la piedra. De la piedra no pasa. Él sabrá.'],
      rainy: 'Leche aguada. Nadie se va a quejar.', scared: '¡Aparta, aparta! Hoy no canto.',
    }, { speed: 1.6 }),
  walker('huertas', 'gines', 'Ginés', 'recadero', 430, man('#e0ac69', '#5c3a21', 'short', '#2f6a6a', '#4a4436', { satchel: true }), ['huertas-fermin', 1],
    [[-177, 208], [-182, 190], [-196, 166]], {
      talk: ['Ginés. Recados, cartas y chismes. Por ese orden, cuando me ven.', 'Llevo una carta para uno de la Perpetua. Nadie me la quiere coger, y yo no la quiero tirar.', 'Si ves a Elías, el de Tala Honda, dile que su hermano está bien. O no se lo digas. No lo sé seguro.'],
      again: '¿Algo para Halmar? ¿No? Nunca hay nada para Halmar.', end: 'He entregado la carta. A su madre. La hemos leído los dos.',
      daily: ['Casilda me paga en coles. Tengo una fortuna.', 'Corro porque me gusta. Bueno. Corro por ese trozo de allí.'],
      rainy: 'Las cartas, debajo de la camisa. Y yo, debajo de un techo.', scared: 'He corrido todo lo que sé. No me pidas más.',
    }, { speed: 1.9 }),
];

export const MORE_NEIGHBORS = [...HALMAR, ...FOLK, ...WALKERS];
