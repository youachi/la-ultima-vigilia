// Lo que se dicen los vecinos de los doce últimos caseríos cuando se juntan al caer la tarde. Mismo formato que gossip-data.js:
// son charlas de diario, así que se repiten cuando ya se han oído todas. Las de otros momentos del día y las de los cuatro primeros
// caseríos, en gossip-hamlets-data.js; aquí se juntan todas.

import { FIRST_PAIRS, FAENA, EVENING, TALKS as MOMENTS } from './gossip-hamlets-data.js';

export const PAIRS = {
  ...FIRST_PAIRS,
  portazgo: ['ursula', 'damian'], eras: ['herminia', 'blas'], carboneras: ['toribio', 'engracia'], colmenar: ['benita', 'lucio'], huertas: ['casilda', 'fermin'], salgueros: ['leocadia', 'martin'],
  penalba: ['ramiro', 'consuelo'], boca: ['petra', 'saul'], rompiente: ['macario', 'dolores'], tejos: ['elvira', 'justo'], rambla: ['pura', 'hilario'], salinas: ['gregoria', 'efren'],
};
export const MORE_MEETINGS = Object.fromEntries([
  ...Object.entries(PAIRS).map(([meet, who]) => [meet, { who }]),
  ...Object.entries(FAENA).map(([town, [worker, guest]]) => [`${town}-faena`, { who: [worker, guest] }]),
]);

// Se turnan: la primera frase es de quien va primero en PAIRS, o del otro si la charla empieza por "-"
const TALKS = {
  ...EVENING,
  portazgo: [['¿Cuántos hoy?', 'Uno. Y era Cosme.', 'Cosme vive aquí.', 'Por eso no le cobré.'], ['Se te ha apagado el farol.', 'Lo he apagado. Con él encendido parece que esperamos a alguien.', 'Es que esperamos a alguien.'], ['-Esa sopa huele hasta la barrera.', 'Pues entra a cenar.', 'Estoy de servicio.', 'Hasta las ocho. Como todos los días.']],
  eras: [['¿Has cerrado la panera?', 'Dos veces.', 'Ciérrala tres.'], ['-Mañana aro el bancal de abajo.', 'Ya está arado.', 'Ya. Pero me relaja.'], ['Inés pregunta si quieres aprender la C.', '¿Qué lleva la C?', 'Calabaza.', 'Entonces sí.']],
  carboneras: [['El de la izquierda echa humo azul.', 'Ya lo he visto.', 'Lo has visto porque te lo he dicho yo.'], ['-Toses.', 'Es el humo.', 'El humo estaba también ayer, y ayer tosías menos.'], ['Silvestre ha traído un conejo.', '¿Y qué quiere?', 'Que no preguntemos de dónde.']],
  colmenar: [['He avisado a las colmenas de que cambia el tiempo.', '¿Y qué han dicho?', 'Lo de siempre. Zumban.'], ['-Me falta cera.', 'Les falta sol.', 'Pues estamos todos igual.'], ['Has hecho otra vez diecinueve.', 'He contado mal.', 'No, hijo. Has contado bien.']],
  huertas: [['Ese surco está torcido.', 'Es la tierra, que gira.', 'Gira hacia donde has cenado.'], ['-He visto un zorro sentado entre las coles.', '¿Y qué hacía?', 'Mirarme. Igual que tú ahora.'], ['¿Quién ha regado hoy?', 'Yo.', 'La regadera está seca.', 'Yo, mañana.']],
  salgueros: [['Ese cesto no tiene fondo.', 'Lo sé.', '¿Y para qué sirve?', 'Para pensar.'], ['-Hoy el mar está callado.', 'Mejor.', 'No. No es mejor.'], ['Faltaba una oveja.', '¿Y?', 'Estaba contándolas conmigo. Detrás.']],
  penalba: [['Bruno dice que se ha movido otra vez.', '¿La veta?', 'O Bruno.'], ['-¿Qué pongo en la losa de los pastores?', 'Los nombres.', 'No los sabe nadie.', 'Entonces pon que eran cuatro.'], ['Has cortado de más.', 'He cortado lo que pedía la piedra.', 'La piedra no paga.']],
  boca: [['Te he visto mirar la barca.', 'Mirar no es salir.', 'Así empezó la otra vez.'], ['-¿Oyes eso?', 'El río.', 'No. Debajo del río.'], ['Queda raya.', 'Siempre queda raya.', 'Pues sigue quedando.']],
  rompiente: [['Ha llegado un barril.', '¿Con nombre?', 'Vacío.', 'No te he preguntado eso.'], ['-Nicolás ha partido toda la leña.', 'Había para un mes.', 'Ha tenido mala noche.'], ['¿Cuántos van?', 'Sesenta y dos. Lo sabes.', 'Me gusta oír que no sube.']],
  tejos: [['¿Ha pasado alguien hoy?', 'El agua.', 'Siempre dices lo mismo.', 'Siempre pasa.'], ['-Se oye el telar desde el puente.', '¿Y molesta?', 'Cuando se para, sí.'], ['Baja templada otra vez.', 'He metido el pie.', '¿Y?', 'Lo he sacado.']],
  rambla: [['Has quemado seis.', 'Los has hecho finos.', 'Los he hecho bien. Los has quemado bien.'], ['-Tres dedos más de leña.', 'Son siempre tres dedos.', 'Y siempre hacen falta.'], ['Sabina ha pintado otro pez.', '¿Triste?', 'Todos los peces son tristes.', 'Este más.']],
  salinas: [['¿Has rehecho la raya?', 'Esta mañana.', 'Hay un trozo borrado.', 'Desde dentro.'], ['-Hoy he sacado dos sacos.', 'Eran cuatro.', 'Eran cuatro con sol.'], ['Se ve Poniente.', 'Se ve dónde está.', 'Eso también es verlo.']],
};

// Un turno de frases como charla. "more": cuándo toca (needs, not)
function chat(id, meet, talk, more = {}) {
  const [a, b] = talk[0].startsWith('-') ? [1, 0] : [0, 1];
  const { who } = MORE_MEETINGS[meet];
  return { id, meet, ...more, lines: talk.map((line, k) => [who[k % 2 ? b : a], line.replace(/^-/, '')]) };
}
export const MORE_DAILY = [
  ...Object.entries(TALKS).flatMap(([town, talks]) => talks.map((talk, i) => chat(`d-${town}-${i}`, town, talk))),
  ...Object.entries(MOMENTS).flatMap(([town, { faena, lluvia, luz }]) => [
    ...faena.map((talk, i) => chat(`d-${town}-faena-${i}`, `${town}-faena`, talk)),
    ...lluvia.map((talk, i) => chat(`d-${town}-lluvia-${i}`, town, talk, { needs: [{ rain: true }] })),
    chat(`d-${town}-luz`, town, luz, { needs: [{ flag: 'poniente' }] }),
  ]),
];
