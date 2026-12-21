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
| 6. Publicarlo | preparado y ensayado en local; falta la cuenta y publicar (lo tiene que hacer el dueño) |
| 7. Examen final | en curso |

**Siguiente paso:** corregir lo que encuentre el examinador y repetir todas las pruebas.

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

Medido el 21-12-2026 con una RTX 5060 Ti, calidad alta, 1920×1080 y la ventana visible. En un equipo
más modesto irá más despacio (la calidad baja sola); no se ha probado en ninguno.

| Lugar | media (ms) | 95 % de los fotogramas por debajo de | 99 % | peor |
|---|---|---|---|---|
| aldea, día | 7,5 | 8,7 | 9,8 | 12,1 |
| aldea, noche | 7,2 | 8,1 | 8,9 | 9,5 |
| bosque | 6,5 | 10,1 | 12,9 | 17,3 |
| meseta | 6,1 | 12,0 | 14,1 | 16,4 |
| combate | 6,3 | 8,3 | 9,3 | 12,5 |
| valle (el peor) | 6,9 | 13,4 | 24,1 | 28,6 |

- `aguante.mjs 10 alta`: 10 minutos, 0 errores, memoria de 103 a 105 MB, p95 máximo de 14,5 ms. Hay
  algún tirón suelto (unos siete en 10 minutos, el mayor de 87 ms), casi siempre al teletransportar
  al robot de un lugar a otro.
- Primera visita: 6 MB descargados y unos 10 s hasta poder jugar (6,6 s son la tarjeta gráfica
  preparándose). Las siguientes, 4,3 s.
- `imprevistos.mjs`: cerrar en pleno salto, partida rota, fallo al dibujar y reinicio de la gráfica.

## Puerta 3 — Online

- La partida (`src/sim`) no usa nada del navegador: es el mismo código en el servidor y en solitario.
- `online-10min.mjs 10`: 4 robots, 150 ms y 2 % de pérdida, historia completa en 5,3 min y después
  paseo. Servidor al 100 % de velocidad. Los compañeros se ven a 0,3 cm de su sitio (mediana), 4 cm
  (p99) y 20 cm (peor caso). Al parar, 0,7 cm de diferencia máxima. Sin problemas.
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
- **Falta** (necesita al dueño): cuenta, publicar y la prueba con dos navegadores en la URL pública:
  `node tests/navegador/dos-ventanas.mjs https://...`
