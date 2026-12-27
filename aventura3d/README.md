# La última vigilia

Aventura de acción en una isla abierta en 3D, para **1 a 4 personas**, en el navegador. La niebla
cerca la isla de Halmar, los faros se han apagado y ningún barco vuelve. Maren, cartógrafa, parte en
busca de la luz que les falta.

Historia, personajes, isla, música y sonidos son originales. Las texturas y los cuerpos animados
son recursos libres (CC0): ver [public/res/CREDITS.md](public/res/CREDITS.md).

## Jugar en tu ordenador

Necesitas [Node.js](https://nodejs.org) 20.12 o superior.

```powershell
cd aventura3d
npm install
npm run build
npm start
```

Abre http://localhost:3000. Hace falta un navegador reciente (Chrome, Edge o Firefox) con la
aceleración gráfica encendida.

- **En solitario:** «Nueva partida». Se guarda sola en tu navegador. Si la abres en dos pestañas,
  sigue la última y la otra se aparta.
- **En línea:** «Partida en línea» → «Crear una partida nueva» → «Copiar el enlace para invitar».
  Quien lo abra solo tiene que elegir nombre y ropa. También vale el código de 5 letras.
  - Con `npm start`, el servidor solo se ve desde tu propio ordenador (puedes probarlo con dos
    ventanas). Para jugar con alguien de fuera, usad la versión publicada: https://la-ultima-vigilia-le3v.onrender.com
  - Si a alguien se le corta la conexión, vuelve solo a su sitio. Tiene 60 segundos, aunque recargue.
  - El progreso del grupo se guarda en el navegador de cada persona. Otro día, cualquiera puede
    abrirlo con «Seguir la partida de grupo». Se recuerdan hasta 6 partidas distintas: empezar una
    nueva no borra las demás.
  - Esas partidas solo valen en el servidor que las creó: van firmadas para que nadie haga trampas.
    En tu ordenador la clave está en el archivo `.clave-partidas`; si lo borras, dejan de valer.

## Controles

| Acción | Teclado y ratón | Mando |
|---|---|---|
| Moverse / cámara | WASD o flechas / ratón | sticks |
| Correr (gasta resistencia) | Mayús | RT |
| Saltar | Espacio | A |
| Espada (tres golpes seguidos: combo) | Clic izquierdo o J | X |
| Voltereta (esquiva golpes; justo a tiempo, el siguiente espadazo pega el doble) | C | B |
| Usar objeto: mantener y soltar el arco; pulsar para una bomba | F o clic derecho | RB |
| Cambiar de objeto | Q | LB |
| Fijar un enemigo | R o botón central | LT |
| Hablar, abrir, reanimar (mantener) | E | Y |
| Mapa y misiones | M o Tab | Select |
| Pausa | Esc o P | Start |
| Acercar la cámara / calidad gráfica | rueda / G | |

Las teclas, el volumen, la sensibilidad y la calidad se cambian en **Opciones**.

**Más o menos sombrío:** la niebla, el sol, las nubes y la fuerza de los colores se ajustan en
[src/mood.js](src/mood.js). Hay un ambiente con los faros apagados y otro con los dos encendidos; con uno solo se queda a medias.
La luz de la noche es `NIGHT`, en el mismo archivo.

**La apertura** (los tres planos al empezar una partida nueva) son los `SHOTS` de [src/intro.js](src/intro.js): el texto, los
segundos y por dónde va la cámara. **La esquiva perfecta** se ajusta en [src/sim/config.js](src/sim/config.js)
(`perfectTime`, `counterTime`), y la estela de la espada en [src/views/sword-trail.js](src/views/sword-trail.js).

## Cómo se juega

1. Habla con Aldren, en la aldea. El objetivo da una pista, no la solución; si pasas cuatro minutos sin
   avanzar, sale debajo una explicación clara. La marca amarilla señala la zona.
2. Baja a la **Cripta del Vigía**: llaves, bloques que se empujan, antorchas que se encienden con
   flechas, un muro agrietado... Si un bloque se queda mal, la palanca de la pared lo devuelve.
3. Vence al **Extinto**. Tiene tres fases: esquiva su golpe y ataca cuando se maree; derríbalo con
   el arco; y déjale bombas en su camino.
4. Lleva el ascua al faro de la colina. Edda te contará por qué no basta con uno.
5. Cruza la isla hasta el **Faro de Poniente** y baja a su pozo: válvulas que se cierran en un orden,
   espejos que llevan la luz y una guardiana, la **Celadora**, a la que solo se hiere con la lente.
6. Enciende el segundo faro.

Un jugador automático que va directo tarda unos 11 minutos en toda la historia (unos 8 entre dos). Una
persona, que explora, lee y piensa los puzles, tardará bastante más.

Por el camino hay **44 lugares** (campamentos, cuevas, naufragios, tumbas, granjas y atalayas) con cofres
y notas, y una **criatura fuerte** en cada una de cinco zonas: Osric las conoce por su nombre.

Fuera de la historia hay **cuatro retos**, cada uno con enemigos propios y un cofre con un tesoro:

| Sitio | Reto | Enemigo | Tesoro |
|---|---|---|---|
| Santuario de las Campanas | hacer sonar las cuatro campanas antes de que se apague la primera | vilano: cae en picado | Pluma de azor: un segundo salto en el aire |
| Torre de los Caídos | subir de losa en losa | rodapiedra: parece una roca y embiste | Catalejo: el mapa enseña monedas y corazones |
| Círculo de los Juramentos | repetir el canto de las piedras | candelilla: dispara y desaparece | Anillo del juramento: el tercer golpe suelta una onda |
| Lago de los Ahogados | encender tres faroles saltando por los nenúfares | carpa: salta del agua | Escama negra: nadar más deprisa y cansarse la mitad |

Hay además encargos en la aldea con recompensa; el de Edda pide las cuatro reliquias. Las flechas y las bombas se recuperan solas.

Se puede entrar en todas las casas de la aldea (la puerta se abre sola). Los vecinos tienen horario: por la
noche están en casa, y la marca del objetivo te lleva hasta donde estén. Los planos de las conversaciones
están en [src/talk-camera.js](src/talk-camera.js).

**Hogueras.** La de la plaza arde siempre; las de los diez campamentos hay que encenderlas (sin enemigos cerca).
Junto a una puedes descansar: cura, repone flechas y bombas y deja pasar el tiempo. Desde el mapa (M) se viaja
a cualquiera encendida, si no hay enemigos cerca, y al caer vuelves a la última que usaste. En línea, el tiempo
solo pasa si estáis todos junto al fuego. Las reglas están en [src/sim/campfires.js](src/sim/campfires.js).

**Las monedas** se gastan en el banco de la fragua, junto a Bram: más resistencia, más flechas, más
pólvora y un corazón. Precios y efectos en [src/sim/shop-data.js](src/sim/shop-data.js).

**Las notas de las criptas** cuentan quién es El Extinto, qué fue del padre de Lena y quién era Sira. No son
obligatorias, pero cambian lo que dicen Lena y Edda. Textos en [src/sim/notes-data.js](src/sim/notes-data.js).

**La música** se ajusta en `MOODS`, al principio de [src/music.js](src/music.js), y los efectos en
[src/audio.js](src/audio.js).

En grupo los enemigos aguantan más, y quien cae puede ser reanimado durante 30 segundos.

## Publicarlo en internet (gratis)

**Ya está publicado: https://la-ultima-vigilia-le3v.onrender.com** (en [Render](https://render.com), plan gratuito).

Para publicar cambios: `git push` y, en el panel de Render, **Manual Deploy → Deploy latest commit**. Tarda
alrededor de un minuto y cierra las partidas en línea abiertas (el progreso queda guardado), así que mejor
cuando no juegue nadie. Con solo el `git push` no cambia nada: Render lee el repositorio como público y
GitHub no le avisa. Para que fuera automático habría que conectar la cuenta de GitHub en Render.

Para publicarlo desde cero en otra cuenta, con el archivo `render.yaml` de la raíz:

1. Crea una cuenta en GitHub y otra en Render.
2. Sube este proyecto a un repositorio de GitHub.
3. En Render: **New → Blueprint**, elige el repositorio y acepta. Render lo compila, crea la clave
   secreta de las partidas y te da una dirección `https://...onrender.com`.
4. Compruébalo con `node tests/navegador/dos-ventanas.mjs https://tu-direccion.onrender.com` (dos
   navegadores; con la variable `INVISIBLE=1` no abre ventanas) y con
   `node tests/largas/publico.mjs https://tu-direccion.onrender.com 2` (ocho jugadores automáticos).

Límites del plan gratuito (documentación de Render, consultada el 21-12-2026):

- Se duerme tras 15 minutos sin nadie; la primera visita después tarda alrededor de un minuto.
  Mientras alguien juega no se duerme.
- 0,1 CPU y 512 MB: por eso `render.yaml` limita a 2 salas a la vez. Un grupo de cuatro gasta alrededor del 5 % de
  un procesador rápido de sobremesa. Medido en el servidor publicado el 27-12-2026: con las dos salas llenas
  (ocho jugadores automáticos, 45 segundos) la partida va a su velocidad, sin cortes.
- 5 GB de salida al mes. La primera visita descarga unos 9 MB, que quedan en el navegador. Jugar gasta
  unos 60 MB por persona y hora, así que dan para unas 20 horas al mes de un grupo de cuatro.
- Render puede reiniciarlo en cualquier momento. La partida se cierra, pero el progreso está guardado.

Los ajustes del servidor (puerto, límites, clave) son variables de entorno: ver `.env.example`. En tu
ordenador puedes ponerlos en un archivo `.env`.

## Desarrollo

```powershell
npm run dev        # http://localhost:5175, se actualiza al guardar (incluye el servidor en línea)
npm test           # todas las pruebas sin navegador (alrededor de un minuto)
npm run recursos   # vuelve a optimizar texturas y personajes (necesita recursos-originales/)
```

Con `npm run dev`, si cambias algo de `server/` o de `src/sim/`, reinicia para que el servidor lo note.

Pruebas en un navegador real (abren una ventana de Chrome o Edge con un perfil vacío; las capturas
quedan en `tests/salida/`):

| Comando | Qué hace |
|---|---|
| `node tests/navegador/dos-ventanas.mjs` | dos personas juegan juntas: sala, combate, reanimar, reconectar |
| `node tests/navegador/pantallas.mjs` | una captura de cada pantalla, sala y fase del jefe |
| `node tests/navegador/menus.mjs` | menús, teclas, dos pestañas y partidas de grupo guardadas |
| `node tests/navegador/imprevistos.mjs` | cerrar en pleno salto, partida guardada rota, reinicio de la tarjeta gráfica |
| `node tests/navegador/mando.mjs` | menús y juego con un mando simulado, opciones y teclas |
| `node tests/navegador/seis-lugares.mjs` | seis sitios de la isla, de día y de noche |
| `node tests/navegador/retos.mjs` | los cuatro retos, sus enemigos y el mapa: fotos y rendimiento |
| `node tests/navegador/ambiente.mjs` | luz, niebla y enemigos de cerca (con `medir`, también la fluidez); navegador invisible |
| `node tests/navegador/textos.mjs` | título, diálogos, mapa y final; navegador invisible, no abre ventanas |
| `node tests/navegador/fragua-y-notas.mjs` | la tienda, las notas de la cripta y el final; navegador invisible |
| `node tests/navegador/lugares.mjs`, `enemigos.mjs`, `poniente.mjs` | fotos de los lugares, los enemigos y el segundo faro; navegador invisible |
| `node tests/navegador/texturas.mjs` | que hojas y pinos llegan enteros a la tarjeta gráfica |
| `node tests/navegador/gente.mjs` y `detalle.mjs` | retratos de los habitantes; personajes, enemigos y agua de cerca |
| `node tests/navegador/primera-visita.mjs` | cuánto descarga y cuánto tarda en abrirse |
| `node tests/navegador/recorrido.mjs` | capturas y rendimiento en 9 lugares y en combate |
| `node tests/navegador/aguante.mjs 10` | 10 minutos de juego: errores, memoria y tiempos |
| `node tests/largas/online-10min.mjs 10` | 4 jugadores automáticos con mala red |
| `node tests/largas/carga.mjs` | cuánta CPU y tráfico gasta una sala en el servidor |

## Cómo está hecho

La **simulación** (`src/sim/`) es la partida entera sin dibujo ni navegador. En solitario se ejecuta
en tu navegador y en línea se ejecuta en el servidor: es el mismo código. El resto del juego solo
mira el estado de la partida y lo dibuja.

```
aventura3d/
├── index.html, src/style.css   pantallas y marcadores (HTML y CSS)
├── src/
│   ├── sim/            LA PARTIDA (sin dibujo; la usan el navegador y el servidor)
│   │   ├── config.js         números de jugabilidad: velocidades, daño, arco, bombas...
│   │   ├── world-data.js     LA ISLA COMO DATOS: relieve, zonas, caminos, enemigos, objetos
│   │   ├── dungeon-data.js   LA CRIPTA COMO DATOS: salas, puertas, cofres, bloques
│   │   ├── poniente-data.js  EL POZO DE PONIENTE COMO DATOS (reglas de sus puzles en poniente.js)
│   │   ├── elites-data.js    LAS CRIATURAS FUERTES COMO DATOS: nombre, sitio y premio
│   │   ├── npcs-data.js      LOS HABITANTES COMO DATOS: aspecto, frases y horario del día
│   │   ├── village-data.js   LA ALDEA COMO DATOS: casas, muebles, huertos y embarcadero
│   │   ├── quests-data.js    LAS MISIONES COMO DATOS: historia y encargos
│   │   ├── shop-data.js      LO QUE VENDE BRAM: precios y mejoras
│   │   ├── notes-data.js     LAS NOTAS DE LA CRIPTA: textos y sitio
│   │   ├── challenges-data.js LOS RETOS COMO DATOS: piezas, enemigos, tiempos y tesoros
│   │   ├── challenges.js, enemies-island.js   reglas de los retos y sus enemigos
│   │   ├── simulation.js     une todo: golpes, flechas, bombas, puzles, objetos
│   │   ├── player.js, enemies.js, boss.js, boss-sira.js, npc.js, dungeon.js, interactions.js
│   │   ├── physics.js, terrain.js, world-gen.js   suelo, choques, relieve, árboles
│   │   └── save-data.js      qué se guarda y cómo se revisa al cargarlo
│   ├── local-session.js      partida en solitario
│   ├── net/                  partida en línea: conexión, mensajes, predicción e interpolación
│   ├── views/                dibujan jugadores, enemigos, objetos, habitantes y la cripta
│   ├── hints.js              cuándo pasa una pista a explicación clara
│   ├── game.js               estados del juego, órdenes, cámara, sonidos y avisos
│   ├── menus.js, ui.js, map-view.js, dialogue.js    pantallas
│   ├── settings.js, looks.js opciones y teclas; aspectos que se pueden elegir
│   ├── audio.js, music.js    sonidos y música, generados por código
│   └── world.js, sky.js, grass.js, water.js, humans.js...   el mundo en 3D
├── server/             servidor: web y partidas en línea en el mismo puerto
└── tests/              pruebas
```

**En línea, el servidor manda.** El navegador solo envía órdenes («quiero ir hacia allí», «ataco»);
las posiciones, la vida, los enemigos, los objetos y los puzles los decide el servidor. Para que no
se note la distancia, tu personaje se mueve al instante y se corrige si hace falta (*predicción*), y
a los demás se les ve con una décima de retraso para que se muevan suaves (*interpolación*).
