// Lo que se dicen los vecinos de los caseríos según la hora, el tiempo y el oficio. Mismo formato que gossip-data.js: son charlas
// de diario, así que se repiten cuando ya se han oído todas. Cada caserío tiene cuatro momentos:
//   faena   a media mañana, en el trabajo del primero: el segundo se acerca a verlo (FAENA)
//   tarde   al caer el sol, en el centro (PAIRS; las de los doce últimos, en gossip-more-data.js)
//   lluvia  la misma pareja, a cubierto (SHELTER)
//   luz     por la tarde, con los dos faros encendidos

// Quiénes se juntan por la tarde en los cuatro primeros caseríos
export const FIRST_PAIRS = { rediles: ['jacinta', 'tome'], tala: ['anselmo', 'rufina'], albarradas: ['remedios', 'gaspar'], vaguada: ['celso', 'amparo'] };

// A media mañana: [quién está trabajando, quién se acerca, y a cuántos metros de él se pone]
export const FAENA_HOURS = [10.5, 12];
export const FAENA = {
  rediles: ['nerea', 'tome', -1.3, -1.2], tala: ['elias', 'rufina', 0.4, -1.8], albarradas: ['gaspar', 'remedios', 1.8, -0.2], vaguada: ['celso', 'amparo', -1.8, -0.4],
  portazgo: ['cosme', 'damian', 1.7, -0.6], eras: ['ines', 'blas', 1.8, 0.4], carboneras: ['silvestre', 'engracia', -1.8, 0.2], colmenar: ['paloma', 'benita', -1.7, 0.6],
  huertas: ['aurora', 'fermin', -1.6, 0.8], salgueros: ['olalla', 'leocadia', -1.8, 0.2], penalba: ['bruno', 'consuelo', -1.5, -1], boca: ['irene', 'saul', -1.5, -1],
  rompiente: ['nicolas', 'dolores', 1.7, -0.6], tejos: ['marta', 'justo', -1.8, -0.2], rambla: ['sabina', 'hilario', 1.6, -0.8], salinas: ['tomasa', 'efren', 1.7, -0.6],
};

// Dónde se mete la pareja de la tarde si llueve: [casa, sitio del primero, sitio del segundo], en metros desde el centro de la casa
export const SHELTER = {
  rediles: ['rediles-esquileo', [1.2, -0.7], [-0.5, 0]], tala: ['tala-caza', [1.6, 0.9], [0.3, -0.6]], albarradas: ['albarradas-queso', [0, 0], [-1.4, 1]], vaguada: ['vaguada-establo', [-1.8, 0.3], [0, 0]],
  portazgo: ['portazgo-posada', [0, -0.6], [-1.9, -0.8]], eras: ['eras-panera'], carboneras: ['carboneras-lenera'], colmenar: ['colmenar-cera'], huertas: ['huertas-aperos'], salgueros: ['salgueros-mimbre'],
  penalba: ['penalba-taller'], boca: ['boca-secadero'], rompiente: ['rompiente-almacen'], tejos: ['tejos-elvira'], rambla: ['rambla-alfar'], salinas: ['salinas-alfoli'],
};

// Se turnan: la primera frase es de quien va primero, o del otro si la charla empieza por "-"
export const EVENING = {
  rediles: [
    ['¿Las has contado?', 'Tres veces.', '¿Y?', 'Depende de si cuento al perro.'],
    ['-Esta noche las meto dentro.', 'Dentro no caben.', 'Pues duermo yo fuera.', 'Pues ponte la manta gorda.'],
    ['Antes silbaba mi padre y venían solas.', 'Yo silbo y viene Nerea.', 'Porque silbas mal.'],
  ],
  tala: [
    ['He dejado el roble del claro.', 'Estaba para cortar.', 'Me miraba.', 'Anselmo, los robles no miran.', 'Ese sí.'],
    ['-Huellas junto a la leñera. Cuatro dedos.', '¿Lobo?', 'Lobo son cuatro. Estas llevaban zapatos.'],
    ['¿Has visto a mi hermano?', 'Afilando.', 'Lleva afilando desde ayer.', 'Pues ya cortará.'],
  ],
  albarradas: [
    ['Se ha caído un trozo del muro.', 'Lo levanto mañana.', 'Eso dijiste del otro.', 'Y mañana lo levanto también.'],
    ['-Hoy el viento viene del mar.', '¿Y qué trae?', 'Nada. Eso es lo raro.'],
    ['He abierto un queso de dos inviernos.', '¿Cuál celebramos?', 'Que era el último.'],
  ],
  vaguada: [
    ['¿Has cerrado el corral?', 'He cerrado el corral.', '¿Y la puerta de atrás?', 'Celso. No hay puerta de atrás.'],
    ['-Ventura no ha puesto hoy.', 'Estará disgustada.', '¿Sabes cuál es Ventura?', 'No. ¿Cuál es?'],
    ['Desde aquí se veía la luz de Halmar.', 'Y se verá.', 'Lo dices para que cene.', 'Lo digo y además cenas.'],
  ],
};

export const TALKS = {
  rediles: {
    faena: [
      ['-¿Esa cojea?', 'Esa se hace la coja. Así la llevo en brazos.', '¿Y la llevas?', 'Claro. Lo hace muy bien.'],
      ['Hoy he llegado hasta la piedra.', '¿Y el perro?', 'En la piedra se ha sentado.', 'Pues tú también te sientas en la piedra.'],
    ],
    lluvia: [
      ['Lana mojada. Pesa el doble.', '¿Y se paga el doble?', 'Se seca el doble.'],
      ['-¿Las oyes balar?', 'Oigo el tejado.', 'Entonces están callando. Eso es que están todas juntas.'],
    ],
    luz: ['Anoche no las encerré.', 'Ya lo sé. Se comieron las coles.', 'Pero volvieron todas.'],
  },
  tala: {
    faena: [
      ['-Ese hacha ya corta.', 'Corta leña. Quiero que corte niebla.', 'Para eso no hay piedra que valga.'],
      ['¿Has cazado algo?', 'He seguido a un ciervo hasta el arroyo.', '¿Y?', 'Me esperaba. No me ha parecido bien.'],
    ],
    lluvia: [
      ['Con agua, el bosque no cruje.', 'Eso me gusta.', 'A mí no. Así no se les oye llegar.'],
      ['-Quítate las botas, que es piel de zorro.', 'El zorro no se quitaba las suyas.', 'Y mira cómo ha acabado.'],
    ],
    luz: ['Ha entrado el sol hasta el suelo.', 'En lo hondo también. Hay flores.', 'Elías ha cogido una. Dice que para la mesa.'],
  },
  albarradas: {
    faena: [
      ['-¿Cuántas piedras llevas?', 'Las que ves.', 'Veo tres.', 'Son grandes.'],
      ['Las cabras se han puesto todas de cara al muro.', 'Tendrán frío.', 'O no quieren ver lo que hay al otro lado.'],
    ],
    lluvia: [
      ['No toques ese, que está sudando.', 'Yo también sudo y nadie me da la vuelta.', 'A ti no te vende nadie, Gaspar.'],
      ['-El muro aguanta el agua.', '¿Y el tejado?', 'El tejado lo hizo tu primo.', 'Pon el cubo.'],
    ],
    luz: ['Hoy no ha hecho falta el muro.', 'Lo sigo levantando.', '¿Para qué?', 'Para apoyarme.'],
  },
  vaguada: {
    faena: [
      ['-Ese surco va derecho a la casa.', 'Es para que las coles sepan volver.', 'Las coles no andan, Celso.', 'Pues mira qué bien educadas.'],
      ['Falta una gallina.', 'Está en la cocina.', '¿Muerta?', 'Sentada.'],
    ],
    lluvia: [
      ['Huele a establo.', 'Estamos en el establo.', 'Por eso lo digo. Huele bien.'],
      ['-Muévete, que ahí se pone la parda.', '¿Y yo dónde me pongo?', 'Donde te deje la parda.'],
    ],
    luz: ['Se ve Halmar desde la cerca.', 'Te lo dije.', 'Lo decías para que cenara.', 'Y cenaste.'],
  },
  portazgo: {
    faena: [
      ['-¿Sales hoy con el carro?', 'Mañana.', 'Una moneda, entonces. Por aparcar.', 'Apúntala con las otras.'],
      ['Condesa no quiere pasar la barrera.', 'Es la primera que la respeta.', 'No la respeta. Le da miedo lo de detrás.'],
    ],
    lluvia: [
      ['Límpiate los pies.', 'Si solo he cruzado el camino.', 'Pues has traído medio.'],
      ['-¿Y si viene alguien, con la que cae?', 'Lo verás desde aquí.', 'No, desde aquí veo la sopa.', 'Pues siéntate y vigílala.'],
    ],
    luz: ['Seis camas, y las seis deshechas.', 'Cobré a once.', '¿Les cobraste?', 'A la entrada. A la salida se lo devolví.'],
  },
  eras: {
    faena: [
      ['A ver, ¿qué pone aquí?', 'Bla.', '¿Y qué más?', 'Con «Bla» ya me conoce todo el mundo.'],
      ['-¿Hay un libro de calabazas?', 'Hay uno de reyes.', '¿Alguno plantaba?', 'Ninguno. Por eso acabó mal.'],
    ],
    lluvia: [
      ['Toca ese saco. ¿Está seco?', 'Seco.', 'Tócalo otra vez.', 'Herminia. Está seco.'],
      ['-Hay una gotera en el rincón.', 'Pon un cubo.', 'El cubo tiene otra.'],
    ],
    luz: ['Hay que ensanchar la era.', '¿Para qué?', 'Para lo que viene.', 'No sé contar tanto.', 'Que te enseñe Inés.'],
  },
  carboneras: {
    faena: [
      ['-Ese lazo está al revés.', 'Es para los que vienen de vuelta.', '¿Y cae alguno?', 'Ayer caí yo.'],
      ['El conejo de ayer...', 'No me lo cuentes.', 'No era un gato, te lo juro.', 'Silvestre. Que no me lo cuentes.'],
    ],
    lluvia: [
      ['Si le entra agua, diez días perdidos.', 'Lo has tapado bien.', '¿Y si no?', 'Pues otros diez. No tenemos otra cosa que hacer.'],
      ['-Ven aquí, que te lavo la cara con la gotera.', 'Esta cara es de mi padre.', 'El hollín también.'],
    ],
    luz: ['Hoy el humo ha subido recto.', '¿Y eso qué quiere decir?', 'Que arriba hay sitio.'],
  },
  colmenar: {
    faena: [
      ['-¿Ya estás probando?', 'Estoy comprobando.', 'Llevas comprobado medio tarro.', 'Es que tengo dudas.'],
      ['Esta miel sabe a humo.', 'Las flores de este año también.', 'Pues la vendo como miel de invierno.'],
    ],
    lluvia: [
      ['Se han metido todas. Ni una fuera.', '¿Cómo lo sabes?', 'Porque estoy tranquila.'],
      ['-No te apoyes ahí, que son las velas de Halmar.', '¿Cuántas?', 'Diecinueve.', 'Ya. Me voy a poner aquí.'],
    ],
    luz: ['Han ido hasta el lago y han vuelto.', '¿Las has seguido?', 'Traían las patas amarillas. Eso es que hay flores.'],
  },
  huertas: {
    faena: [
      ['-¿Esto se come?', 'Una vez.', '¿Y lo de al lado?', 'Lo de al lado es tu col, Fermín.'],
      ['Me hacen falta tres hojas de esa.', 'Coge cuatro.', 'Con cuatro duermes hasta el jueves.', 'Coge cinco.'],
    ],
    lluvia: [
      ['Mira. Regado.', 'Ya te dije que regaba yo.', 'Ha sido el cielo.', 'Se lo pedí yo.'],
      ['-Esa azada es la mía.', 'Tiene mi nombre.', 'Porque se lo pusiste.', 'Y bien puesto está.'],
    ],
    luz: ['Han engordado en una noche.', 'Es el sol.', 'Es que las miro.', 'Pues mírame el nabo, que va flojo.'],
  },
  salgueros: {
    faena: [
      ['-¿Se ve algo?', 'Agua.', '¿Y detrás?', 'Más agua, pero peor.'],
      ['Anoche hubo una luz en el mar.', '¿Un barco?', 'Se apagó cuando la miré.', 'Entonces no la mires.'],
    ],
    lluvia: [
      ['-El mimbre mojado se dobla mejor.', 'Entonces hoy trabajas.', 'Hoy se dobla solo. Yo miro.'],
      ['-¿Has dejado el rebaño fuera?', 'Llevan abrigo.', 'Tú no.', 'Por eso estoy dentro.'],
    ],
    luz: ['Olalla ha visto una vela.', '¿Y se ha apagado?', 'No de esas, hombre. De las de barco.'],
  },
  penalba: {
    faena: [
      ['-¿Y la veta?', 'Ayer estaba aquí.', 'Bruno, las piedras no se mueven.', 'Díselo a esta.'],
      ['Pon la oreja en el suelo.', 'Está frío.', '¿Y qué más?', 'Que alguien pica. Y Ramiro está sentado.'],
    ],
    lluvia: [
      ['Con agua se le ve el dibujo a la piedra.', 'Ahí pone un nombre.', 'Es una grieta.', 'Pues es una grieta que se llama Tomás.'],
      ['-Deja el mazo, que retumba.', 'Es un trueno.', 'Los truenos no paran a beber.'],
    ],
    luz: ['Han encargado una puerta.', '¿De piedra?', 'De casa. Con su escalón. Para gente viva.'],
  },
  boca: {
    faena: [
      ['-Ese nudo no lo conozco.', 'Es de los de no soltar.', '¿Y si hay que soltar?', 'Entonces no lo pidas aquí.'],
      ['Esta red ha venido rota desde dentro.', 'Un pez grande.', 'Los peces no desatan, Saúl.'],
    ],
    lluvia: [
      ['Hoy no se seca nada.', 'El pescado ya venía mojado.', 'Mira, como tú.'],
      ['-El río baja gordo.', '¿Has atado la barca?', 'Dos veces.', 'Átate tú también.'],
    ],
    luz: ['Has salido.', 'Hasta la boya.', '¿Y?', 'He vuelto. Era lo que quería probar.'],
  },
  rompiente: {
    faena: [
      ['-¿Has dormido?', 'He estado tumbado.', '¿Y el nombre de tu barco?', 'Sigue sin venir. Déjame en la lista de los que esperan.'],
      ['¿Qué llevas apuntado hoy?', 'Un zapato. Izquierdo.', '¿De quién?', 'De alguien que va descalzo de uno. Es buena noticia.'],
    ],
    lluvia: [
      ['Con esta mar, mañana hay madera.', 'No le pidas nada al mar.', 'No se lo pido. Se lo recojo.'],
      ['-Ese cofre no estaba ayer.', 'Está vacío.', '¿Has mirado?', 'He escuchado.'],
    ],
    luz: ['¿Cuántos van?', 'Sesenta y uno.', 'Eran sesenta y dos.', 'Uno ha llamado a la puerta esta mañana.'],
  },
  tejos: {
    faena: [
      ['-¿De qué color va a ser?', 'Azul.', 'Sale marrón.', 'Es un azul que aún no lo sabe.'],
      ['Necesito agua del río.', 'Toma la que quieras. Hay mucha.', 'De la fría.', 'Esa habrá que esperarla.'],
    ],
    lluvia: [
      ['Hoy la lana no corre.', 'Descansa.', 'Si paro, oigo el río.', 'Pues hablo yo.'],
      ['-El puente está resbaladizo.', '¿Ha cruzado alguien?', 'Yo. Sentado.'],
    ],
    luz: ['Han cruzado siete.', '¿El agua?', 'Personas, Elvira. He tenido que peinarme.'],
  },
  rambla: {
    faena: [
      ['-¿Otro pez?', 'Es un caballo.', 'Tiene escamas.', 'Es un caballo de por aquí.'],
      ['Este plato es para ti.', 'Está roto.', 'Lo rompiste tú. Por eso es para ti.'],
    ],
    lluvia: [
      ['No abras, que el barro se hiela.', 'Si dejo el horno solo, se apaga.', 'Y si sales, te apagas tú.'],
      ['-Ese cántaro está cantando.', 'Es la gotera, que le cae dentro.', 'Pues afina.'],
    ],
    luz: ['Han pedido cuarenta platos en Halmar.', '¿Cuarenta? ¿Quién come tanto?', 'Es que se sientan todos a la vez.'],
  },
  salinas: {
    faena: [
      ['-Huele bien eso.', 'Es sal hirviendo.', 'Pues tengo hambre.', 'Siéntate. Algo le echaremos.'],
      ['Te he guardado plato.', 'Ya he comido.', 'No te he preguntado.', 'Gracias, Tomasa.'],
    ],
    lluvia: [
      ['Se nos deshace el trabajo.', 'Vuelve al mar. De ahí salió.', 'Y de ahí la vuelvo a sacar yo.'],
      ['-La raya se está borrando.', 'Por eso me he traído un saco.', '¿Y piensas salir?', 'En cuanto te calles.'],
    ],
    luz: ['Hoy no he rehecho la raya.', '¿Se te ha olvidado?', 'No.', 'Me alegro.'],
  },
};
