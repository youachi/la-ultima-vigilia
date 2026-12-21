# Gauntlet — Tavi y los Faros de Nimbra

Objetivo: pasar un enlace a un amigo y jugar juntos la aventura completa, sin errores y con buen
aspecto. Se avanza por puertas; cada una solo se cierra con pruebas.

| Puerta | Estado |
|---|---|
| 1. Base fiable | CERRADA |
| 2. Que vaya bien | en curso |
| 3. Online | pendiente |
| 4. Aventura completa | pendiente |
| 5. Sensación y aspecto | pendiente |
| 6. Publicarlo | pendiente (necesita una cuenta del usuario) |
| 7. Examen final | pendiente |

**Siguiente paso:** corregir la lista de fallos de abajo.

## Cómo se prueba

- `npm test` (en `aventura3d/`): reglas, mapa, combate, aldea y guardado, sin navegador.
- `node tests/navegador/recorrido.mjs <prefijo> <calidad>`: recorre la isla en un Chrome real,
  hace capturas (`tests/salida/`) y mide.
- `node tests/navegador/tirones.mjs`: tiempo por fotograma con sincronización vertical y GPU.

## Puerta 1 — Base fiable

- Repositorio git creado. Las pruebas antiguas estaban en una carpeta temporal que se vació: se han
  reescrito en `aventura3d/tests`.
- `npm test`: 27 de 27. Incluye recorrer a pie los 6 caminos con las teclas y 10 minutos de paseo al azar.
- Partidas antiguas o estropeadas: había dos fallos reales (vida `NaN` y aparecer sobre un tejado).
  Corregidos en `save.js` y `game.js`, con sus pruebas.
- Sombras de montaña: revisadas en pantalla a las 7:12, 12:30 y 17:00. Funcionan.

### Lista de fallos (por prioridad)

1. [ ] Bosque y noche casi negros: falta luz ambiental.
2. [ ] La cámara se mete dentro de árboles y rocas.
3. [ ] La primera descarga son 50 MB (el límite es 25).
4. [ ] El camino a las Ruinas pasa por debajo del agua.
5. [ ] Donde acaba la hierba dibujada, el suelo se ve pardo: parece un desierto.
6. [ ] Ropa con colores chillones (el color se convertía dos veces).
7. [ ] Puntas de los pinos sueltas, flotando sobre la copa.
8. [ ] Borde del mar visible desde lo alto.
9. [ ] Dos avisos en consola: icono de la web que falta y tipo de sombra retirado de Three.js.
10. [ ] En un ordenador modesto la calidad no se ajusta sola.

### Medidas de partida (RTX 5060 Ti, 1920x1080, calidad alta, con sincronización vertical)

| Lugar | mediana | p95 | peor | GPU (mediana) |
|---|---|---|---|---|
| Aldea | 6,1 ms | 8,0 | 20,6 | 6,2 ms |
| Bosque | 7,0 ms | 8,7 | 9,9 | 7,0 ms |
| Meseta | 6,6 ms | 8,5 | 12,7 | 6,6 ms |
| Valle | 6,8 ms | 8,5 | 11,0 | 6,8 ms |

Sin sincronización vertical salen picos de 50-100 ms: los produce la cola de la GPU al ir sin
freno, no el juego.
