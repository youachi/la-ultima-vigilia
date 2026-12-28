# Gauntlet — Tavi y los Faros de Nimbra

Objetivo: pasar un enlace a un amigo y jugar juntos la aventura completa, sin errores y con buen
aspecto. Se avanza por puertas; cada una solo se cierra con pruebas.

| Puerta | Estado |
|---|---|
| 1. Base fiable | CERRADA |
| 2. Que vaya bien | CERRADA |
| 3. Online | CERRADA |
| 4. Aventura completa | CERRADA |
| 5. Sensación y aspecto | CERRADA |
| 6. Publicarlo | CERRADA: https://la-ultima-vigilia-le3v.onrender.com |
| 7. Examen final | CERRADA |

**Siguiente paso:** que lo jueguen personas de verdad y corregir lo que salga.

## Cómo se prueba

Los comandos están en `aventura3d/README.md`, apartado «Desarrollo».

## Puerta 1 — Base fiable

- Repositorio git creado. Las pruebas antiguas estaban en una carpeta temporal que se vació: se han
  reescrito en `aventura3d/tests`.
- Partidas antiguas o estropeadas: había dos fallos reales (vida `NaN` y aparecer sobre un tejado).
- Sombras de montaña: revisadas en pantalla a las 7:12, 12:30 y 17:00. Funcionan.

### Lista de fallos (por prioridad)

1. [x] Bosque y noche casi negros: falta luz ambiental.
2. [x] La cámara se mete dentro de árboles y rocas.
3. [x] La primera descarga son 50 MB (el límite es 25).
4. [x] El camino a las Ruinas pasa por debajo del agua.
5. [x] Donde acaba la hierba dibujada, el suelo se ve pardo: parece un desierto.
6. [x] Ropa con colores chillones (el color se convertía dos veces).
7. [x] Puntas de los pinos sueltas, flotando sobre la copa.
8. [x] Borde del mar visible desde lo alto.
9. [x] Dos avisos en consola: icono de la web que falta y tipo de sombra retirado de Three.js.
10. [x] En un ordenador modesto la calidad no se ajusta sola.

## Puerta 2 — Que vaya bien

Medido el 22-12-2026, ya con los arreglos del examen final, con una RTX 5060 Ti, calidad alta, 1920×1080 y la ventana visible. En un equipo
más modesto irá más despacio (la calidad baja sola); no se ha probado en ninguno.

| Lugar | media (ms) | 95 % de los fotogramas por debajo de | 99 % | peor |
|---|---|---|---|---|
| aldea, día | 7,7 | 8,9 | 10,0 | 10,8 |
| aldea, noche | 7,3 | 8,2 | 10,0 | 13,5 |
| bosque | 6,4 | 9,7 | 11,9 | 14,1 |
| meseta | 5,8 | 11,5 | 12,7 | 14,0 |
| combate | 6,2 | 8,7 | 9,9 | 13,3 |
| valle (el peor) | 7,1 | 14,1 | 22,7 | 26,3 |

- `aguante.mjs 10 alta`: 10 minutos, 0 errores, memoria estable en 103 MB, p95 máximo de 14,5 ms. Hay
  algún tirón suelto (unos siete en 10 minutos, el mayor de 87 ms), casi siempre al teletransportar
  al robot de un lugar a otro.
- Primera visita: 6 MB descargados y unos 10 s hasta poder jugar (6,6 s son la tarjeta gráfica
  preparándose). Las siguientes, 4,3 s.
- `imprevistos.mjs`: cerrar en pleno salto, partida rota, fallo al dibujar y reinicio de la gráfica.

## Puerta 3 — Online

- La partida (`src/sim`) no usa nada del navegador: es el mismo código en el servidor y en solitario.
- `online-10min.mjs 10`: 4 robots, 150 ms y 2 % de pérdida, historia completa y después
  paseo. Servidor al 100 % de velocidad. Los compañeros se ven a 0,3 cm de su sitio (mediana), 4 cm
  (p99) y 28 cm (peor caso). Al parar, 0,5 cm de diferencia máxima. Sin problemas.
  - Cómo se mide: distancia al recorrido oficial entre las dos fotos que rodean el instante que ve
    el jugador. Respecto al punto exacto, p99 de 12,7 cm.
- Tramposo (`online.test.mjs`): enviar más órdenes, mentir en ellas o inventar mensajes no da
  velocidad, daño, objetos ni marcas. Una partida guardada retocada se rechaza.
- `dos-ventanas.mjs`: dos ventanas reales ganan un combate juntas, se reanima, corte de red, recarga
  y salida.
- Encontrado y corregido después: un enlace a otra sala volvía a la partida anterior; y un intento de
  reconexión que no contestaba podía agotar los 60 s.

## Puerta 4 — Aventura completa

- `historia.test.mjs`: en solitario, de principio a fin, guardando y cargando en cada paso; con 2
  jugadores, incluida una partida a medias recuperada. Los bloques se recuperan, la munición también.
- `encargos.test.mjs`: los tres encargos se piden, se cumplen y se cobran una sola vez.
- Dificultad: la vida de los enemigos sube con el número de jugadores (4 / 6 / 10 para 1 / 2 / 4).

## Puerta 5 — Sensación y aspecto

- Capturas de antes y después en 6 lugares, de día y de noche (`seis-lugares.mjs`; el «antes» se hizo
  con la versión del commit c97e9f6). Lo que cambió al mirarlas con ojo crítico:
  - De noche no se veía nada fuera de la aldea: ahora se distingue el terreno.
  - El cielo junto al sol velaba media pantalla en la costa: el resplandor tiene un tope, y de noche
    las farolas brillan más.
  - Delantales atravesados por el cuerpo, un pelo azul y botas amarillas en la aldea: corregido. Los
    vestidos llevan una blusa suelta y la niña ya no tiene cuerpo de adulta.
  - La bufanda se ponía de pie al atacar y parecía un gorro. Las bolas de bruma eran discos planos.
- `mando.mjs`: menús, movimiento, salto, espada, voltereta, mapa, pausa, volumen y cambio de teclas
  con un mando **simulado**. No se ha probado con uno físico.

## Puerta 6 — Publicarlo

- Elegido **Render** (plan gratuito): admite WebSocket sin límite de duración, HTTPS automático y
  centro de datos en Fráncfort. Límites consultados el 21-12-2026 en su documentación: se duerme tras
  15 min sin nadie, 750 h al mes, 5 GB de salida al mes, 0,1 CPU y 512 MB. Koyeb pide tarjeta.
- `render.yaml` ensayado en una copia limpia del repositorio, con los mismos comandos y en modo
  producción: compila, arranca con 0,5 s de CPU y usa 80 MB.
- Gasto medido aquí: 5 % de un núcleo con 4 jugadores; unos 230 MB de tráfico por hora los cuatro.
- **Publicado el 27-12-2026** en https://la-ultima-vigilia-le3v.onrender.com, plan gratuito. Comprobado allí:
  - `dos-ventanas.mjs` (sin ventanas): crear, invitar por enlace, verse, recargar, salir; 0 errores de consola.
  - `tests/largas/publico.mjs`: con 4 y con 8 jugadores automáticos (2 salas, el máximo), 60 pasos por
    segundo y fotos cada 50 ms (99 %: menos de 80 ms; la peor, 166). 45 segundos, desde una sola conexión.
  - Los archivos internos (`.env`, `.clave-partidas`, `server/`) no se sirven.
  - Sin probar allí: partidas largas y el despertar del servidor dormido.

## Puerta 7 — Examen final

Un probador nuevo, sin contexto y siguiendo solo el README, encontró 21 fallos. Todos corregidos;
casi todos tienen una prueba que impide que vuelvan (los de arranque del servidor se comprobaron a
mano).

Graves:

1. [x] Crear una partida de grupo borraba la anterior. Ahora se guardan hasta 6, y una copia atrasada
   nunca sustituye a la avanzada.
2. [x] Con `npm start`, las partidas de grupo dejaban de valer al reiniciar. La clave se conserva en
   `.clave-partidas`, y el archivo `.env` se lee solo.
3. [x] Si alguien encendía el faro mientras hablabas, te quedabas clavado hasta 2 minutos.
4. [x] Con el almacenamiento del navegador bloqueado, el juego no arrancaba.

Molestos:

5. [x] Al salir de una partida en línea se perdían los últimos 5 segundos de progreso.
6. [x] Una pestaña olvidada borraba lo conseguido en otra.
7. [x] Con conexión lenta, una partida cancelada te sacaba de la partida en solitario.
8. [x] Se podía poner una acción en Ctrl, que no funciona y cierra pestañas.
9. [x] Al salir a mitad de cambiar una tecla, se seguía esperando.
10. [x] `npm test` fallaba a ratos: el robot huía del jefe sin soltar bombas (13 atascos en 40 peleas;
    ahora, 0 en 40). Era el robot, no el juego.
11. [x] Un corte a media charla hacía que no contase.
12. [x] En ventanas bajas no se llegaba a todos los botones.

Menores: 13 pegar el enlace como código, 14 nombres invisibles, 15 Tab no cerraba el mapa, 16 Esc en
Opciones, 17 ratón atrapado en la pausa, 18 daño durante el final, 19 aviso si no se puede guardar,
20 invulnerabilidad al reconectar sin parar, 21 mensajes claros si el puerto está ocupado o no vale.
[x] Todos corregidos.

Repetido desde cero después de corregir: `npm test` (63 de 63, y la historia 8 veces de 8), `menus`,
`dos-ventanas`, `imprevistos`, `mando`, `pantallas`, `recorrido`, `aguante` y `online-10min`.

Sin probar: Firefox, un mando físico, cuatro ventanas de navegador a la vez (sí cuatro jugadores
automáticos), un ordenador modesto y el servidor real de Render.

## Después del examen — Retos de la isla (22-12-2026)

El Templo, la Torre, el Círculo y el Lago tienen reto, enemigo y tesoro propios, en solitario y en línea.

- `npm test`: 85 de 85. Un robot supera cada reto solo con órdenes de jugador y los enemigos sueltos
  (8 a 60 s), también en línea con 150 ms y 2 % de pérdida. `online-10min.mjs 3`: sin problemas.
- En el navegador: `menus`, `imprevistos`, `dos-ventanas` y `pantallas` pasan. `mando.mjs` falla en las
  ventanas de prueba (también con la versión anterior) porque ahí el juego iba a 1 fotograma por
  segundo; no se sabe por qué. Los mismos pasos en el navegador de la app funcionan, a 100-160 fps.
- Rendimiento (p95, 1080p, alta): templo 7,4 · torre 7,1 · círculo 11,6 · lago 7,6 ms.
- Aldea de día: 14-16 ms de p95 frente a 9,5 de la versión anterior medida ese mismo rato. No se ha
  encontrado una causa en los retos (quitarlos no cambia nada). Los enemigos se dejan de dibujar
  ahora a 110 m en vez de 150, que ahorra parte; falta repetir la medida a 1080p.
- Una vez, de unas 40 cargas, los árboles de hoja ancha salieron sin copa. No se pudo repetir. Arreglo
  por la causa más probable: las texturas dibujadas van en memoria normal. Lo vigila `texturas.mjs`.
- `aguante.mjs 10`, repetido el 27-12-2026 con los retos y Poniente: 0 errores, memoria estable en 184 MB, p95 máximo de 8,9 ms.

## Cambio de nombres (22-12-2026)

El juego se llama ahora «La última vigilia» (antes «Tavi y los Faros de Nimbra») y el tono es más serio.
Lo escrito arriba conserva los nombres antiguos. Los identificadores internos no han cambiado, y una
partida guardada con los nombres viejos se traduce al cargarla (`RENAMED` en `save-data.js`, con
prueba). `npm test`: 86 de 86.

## Isla llena, enemigos nuevos, pistas y segundo faro (23-12-2026)

- Historia: un robot que va directo tarda unos 11 min en solitario (antes 6) y unos 8 entre dos.
- `poniente.test.mjs`: puzles, jefa, finales, partida antigua y el pozo en línea. El de los espejos tiene
  una sola solución (comprobadas las 1024 combinaciones).
- `online-10min.mjs 13` (4 robots, 150 ms, 2 % de pérdida): sin problemas, pero se acabó el tiempo al
  empezar la pelea con la Celadora. Esa pelea se probó aparte: ganan grupos de 2, 3 y 4.
  Antes la onda golpeaba a todos a la vez, aunque el anillo tardase en llegar: con retraso era injusto.
- Rendimiento: al llenar la isla, la aldea había pasado de 11 a 16 ms por fotograma y el bosque de 5 a 10.
  Se recalculaba la posición de todo lo oculto. Corregido (`asleep.js`, `compact.js`): 11 y 5 ms
  (media, 1280×720, calidad alta, navegador invisible).
- Sin probar: personas de verdad jugando la segunda parte, cómo suena, y un ordenador modesto.

## Isla más viva: caseríos, vecinos y animales (27-12-2026)

- Cuatro caseríos, tres casas más en Halmar, trece vecinos, unos cien animales de once especies y dos encargos.
- `npm test`: 373 de 373. El formato en línea ha cambiado (`PROTOCOL` 23).
- Rendimiento (media por fotograma, 1080p, alta, navegador invisible, antes y después): aldea 3,7 y 6,5 ms (unos 5 cuando
  acaba de dibujarse el mapa) · campos 4,6 y 4,3 · bosque 4,0 y 4,0 · Los Rediles 3,6 y 5,3 · La Vaguada 3,2 y 3,9.
  En la aldea, los animales cuestan unos 0,3 ms y los vecinos nuevos unos 0,8.
- Sin probar: cómo suenan los animales de oído, y un ordenador modesto.

## Isla más pequeña y mucho más poblada, y mochila (27-12-2026)

- Tierra: de 0,99 a 0,81 km² (un 18 % menos), casi todo de la trasera de la cordillera. Nada de lo que había ha cambiado de sitio.
- Casas: de 20 a 71. Caseríos: de 4 a 16. Vecinos: de 18 a 62. Animales: de 117 a 198.
- La carne va a la mochila (I) y se come con X: medio corazón. `PROTOCOL` 24. Las partidas antiguas cargan.
- `npm test`: 379 de 379.
- Rendimiento (media por fotograma, 1080p, alta, navegador invisible, antes y después, el mismo rato): aldea 8,2 y 7,0 ms ·
  campos 4,2 y 4,7 · bosque 3,9 y 3,7 · Los Rediles 5,1 y 5,1 · La Vaguada 3,7 y 3,9 · Las Eras 3,7 y 5,5 · Los Salgueros
  3,8 y 6,4 · El Portazgo 4,2 y 4,2. Carga: de 6,0 a 5,2 s.
- Sin probar: un ordenador modesto, y personas de verdad jugando con la mochila.

## Animaciones: jefes, combate y apertura (27-12-2026)

- El Extinto y La Celadora tienen escena al despertar y al caer (se saltan con una tecla; en línea no quitan el control).
  La primera vez tardan 3,2 s en levantarse; en los reintentos, 1,6 como antes.
- Cada enemigo cae a su manera (antes desaparecían en una nube) y se tambalea al recibir un golpe. Maren se inclina al correr
  y mete el cuerpo en los espadazos. La apertura pasa a ocho planos, unos 50 s. El formato en línea no cambia.
- Pruebas: 390 (`tests/animaciones.test.mjs`, 8 nuevas). Dos fallan de vez en cuando por azar, también en la versión anterior o
  con código que no se ha tocado: la del perro en `animales` (un 6 %) y la de mensajes tirados en `online` (con el equipo cargado).
  `retos-online` tarda más de un minuto.
- Rendimiento: con el equipo ocupado en otras cosas las medidas del navegador no son fiables. El coste de procesador por
  fotograma, sin dibujar, es el mismo (aldea 0,29 y 0,27 ms · pelea con El Extinto 0,15 y 0,16). Repetir `perfil.mjs` y
  `extinto.mjs` con el equipo libre.
