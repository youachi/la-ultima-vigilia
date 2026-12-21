# Tavi y los Faros de Nimbra (3D)

Aventura de acción en mundo abierto 3D, inspirada en la jugabilidad de las aventuras de
exploración modernas. Todo es original: protagonista, isla, enemigos, arte (generado por código)
y sonidos (sintetizados con Web Audio). Hecha con **Three.js + Vite**, sin servidor.

## Cómo jugar en local

Necesitas [Node.js](https://nodejs.org) 20 o superior.

```powershell
cd aventura3d
npm install
npm run dev
```

Abre http://localhost:5175 y pulsa **Enter**.

## Controles

| Acción | Tecla |
|---|---|
| Moverse (relativo a la cámara) | WASD o flechas |
| Correr (gasta resistencia) | Shift |
| Saltar | Espacio |
| Espadazo | Clic izquierdo o J |
| Hablar / pasar el texto | E (también Espacio, Enter o clic) |
| Girar la cámara | Mover el ratón (tras hacer clic) o arrastrar |
| Acercar / alejar la cámara | Rueda del ratón |
| Empezar o continuar / reintentar | Enter |
| Partida nueva (en el título) | N |
| Calidad gráfica (alta / media / baja) | G |
| Acelerar el paso del tiempo (día/noche) x60 | T |

La partida se **guarda sola** en el navegador (localStorage): al terminar una conversación,
al recoger un objeto del mapa, al entrar en otra zona y cada 20 segundos. Se guarda dónde
está Tavi, su vida, sus monedas, lo recogido y con quién ha hablado.

## Qué hay en la fase 1

- Isla de 460 m con pradera, bosques, lagos, montaña nevada, ruinas y un faro apagado.
- Correr con **rueda de resistencia**: si se vacía, Tavi va lenta hasta recuperarla entera.
- **Nadar** gasta resistencia; si se agota, vuelves a la orilla con un corazón menos.
- **Daño por caída** desde mucha altura.
- **Babosa de niebla** (deambula a saltos) y **cangrejo pinzarroja** (persigue, avisa levantando
  las pinzas y pellizca). Retroceso y destello al recibir golpes.
- **Corazones** (HUD arriba a la izquierda), **monedas**, corazones que curan, botín al derrotar enemigos.
- Nombre de la **zona** al entrar en ella. Muerte y reinicio con Enter.

## Qué hay en la fase 2

- **Aldea de Nimbra**: cuatro casas con tejado, puerta y ventanas, pozo, farolas, cartel,
  herrería con yunque, cajas y barriles. **Caminos de tierra** hacia las ruinas, el faro y el lago.
- **Cinco habitantes** con aspecto propio: Maese Ilen (cartógrafo y maestro de Tavi), la Abuela
  Mirta, Odón el herrero, Nilo el pescador y Brisa, una niña que corretea por la plaza.
  Te miran al acercarte, gesticulan al hablar y dicen otra cosa la segunda vez.
- **Diálogos** con efecto de máquina de escribir y sonido; el mundo se detiene mientras hablas.
- **Guardado automático** y pantalla de título con «Continuar» o «Partida nueva».

## Gráficos y mundo

- **Isla de 1,2 km**: Cordillera Albina nevada al norte, Meseta de los Vientos con su templo,
  Río Sereno, Colinas Doradas con la Torre del Sur, Bosque de Umbría con el Círculo de Piedras,
  lagos, costas de playa y acantilado, e islas lejanas en el horizonte.
- **Cielo vivo con día y noche** (24 min por día; T acelera): nubes que se mueven, amaneceres y
  atardeceres dorados, luna, estrellas y farolas y ventanas que se encienden de noche.
- **Bruma atmosférica**: las montañas lejanas se vuelven azuladas y la bruma brilla hacia el sol.
- **Sombras de montaña**: un trabajador en segundo plano calcula qué valles quedan a la sombra de
  las cumbres según la hora; además, el relieve oscurece los valles (oclusión).
- **Hierba densa** (hasta 700.000 briznas alrededor de la cámara) con ráfagas de viento, flores
  y que se aparta al pasar Tavi. Calculada en la GPU (ver src/grass.js).
- **Árboles** con copas de tarjetas de hojas, sombreado interior y translucidez a contraluz;
  **rocas** con musgo. Repartidos por zonas para dibujar solo lo visible.
- **Texturas fotográficas PBR** (Poly Haven, CC0), **agua** con reflejos, olas y espuma, y
  **personas con esqueleto** y animaciones de captura de movimiento (Quaternius, CC0).
- **Efectos de cámara**: oclusión ambiental (GTAO), resplandor del sol y antialiasing.
- Tecla **G** para bajar la calidad si el ordenador va justo.
## Estructura

```
aventura3d/
├── index.html          ← HUD, título y pantalla de derrota (HTML/CSS)
└── src/
    ├── main.js         ← renderizador y bucle principal
    ├── config.js       ← números de jugabilidad (velocidades, resistencia, daño…)
    ├── world-data.js   ← LA ISLA COMO DATOS: relieve, zonas, caminos, aldea, ruinas, enemigos, objetos
    ├── npcs-data.js    ← LOS HABITANTES COMO DATOS: aspecto, posición y frases
    ├── village.js      ← dibuja la aldea (casas, pozo, farolas...) y los caminos
    ├── npc.js          ← comportamiento de los habitantes
    ├── dialogue.js     ← conversaciones con efecto de máquina de escribir
    ├── save.js         ← guardar y cargar la partida (localStorage)
    ├── terrain.js      ← altura del terreno en cada punto (ruido + montañas + lagos)
    ├── world-gen.js    ← coloca árboles y rocas y lista todo lo sólido
    ├── physics.js      ← suelo, pendientes, colisiones, saltos, caídas y agua
    ├── world.js        ← monta la isla: terreno, agua, vegetación, ruinas, faro, aldea
    ├── assets.js       ← carga las texturas PBR y los personajes (public/res/)
    ├── terrain-grid.js ← texturas de altura y de vegetación del terreno
    ├── sky.js          ← cielo, día y noche, sol, luna, estrellas, sombras
    ├── atmosphere.js   ← bruma atmosférica y sombras de montaña en todos los materiales
    ├── shadow-worker.js← calcula en segundo plano las sombras del relieve
    ├── grass.js        ← hierba densa y flores con viento (GPU)
    ├── horizon.js      ← islas lejanas
    ├── terrain-material.js ← mezcla de texturas del terreno (shader)
    ├── water.js        ← agua con reflejos, olas, profundidad y espuma
    ├── vegetation.js   ← árboles, hierba y rocas, con viento
    ├── postfx.js       ← efectos de cámara y niveles de calidad
    ├── textures.js     ← texturas con transparencia dibujadas por código (hojas, hierba)
    ├── humans.js       ← personas realistas: esqueleto, ropa, accesorios y animaciones
    ├── character.js    ← elige persona realista (o figura sencilla si no hay modelos)
    ├── player.js       ← control de Tavi: correr, saltar, nadar, espada, daño
    ├── enemies.js      ← babosa y cangrejo (modelos 3D + comportamiento)
    ├── items.js        ← monedas y corazones
    ├── effects.js      ← partículas (humo, chispas, salpicaduras)
    ├── camera.js       ← cámara en tercera persona
    ├── input.js        ← teclado y ratón
    ├── audio.js        ← efectos de sonido sintetizados
    ├── ui.js           ← HUD (corazones, monedas, resistencia, zona)
    └── game.js         ← reglas y estados del juego
```

Para cambiar la isla, edita `src/world-data.js`: mover una montaña, añadir un enemigo o
colocar una moneda es cambiar unos números. Para añadir un habitante o cambiar lo que dice,
edita `src/npcs-data.js`.
