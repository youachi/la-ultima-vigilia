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
  - Se puede entrar con la partida empezada: apareces junto a un compañero (a la entrada de su cripta, o en la hoguera
    encendida más cercana si están peleando), una tarjeta cuenta qué ha pasado y una señal lleva hasta el grupo. Son
    `joinPoint` en [src/sim/campfires.js](src/sim/campfires.js) y [src/recap.js](src/recap.js).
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
| Avisar al grupo (en línea) | V | cruceta arriba |
| Mapa y misiones | M o Tab | Select |
| Pausa | Esc o P | Start |
| Acercar la cámara / calidad gráfica | rueda / G | |

Los rótulos del juego enseñan la tecla o el botón según lo último que hayas usado (`src/pad.js`). En los menús, con mando: cruceta o
stick para moverse, A acepta y B vuelve. Sobre el nombre o el código de la partida en línea, A abre unas letras en pantalla
(`src/pad-keyboard.js`): se puede jugar en grupo sin teclado.

El mando vibra con todo lo que hace temblar la cámara (`jolt` en `src/game.js`) y con la esquiva perfecta; se puede quitar.
Jugando, la cruceta avisa al grupo (↑), come (↓) y abre la mochila (→). «Fijar» sirve también para cazar: sin enemigos cerca, fija un
animal del monte, y la flecha va adonde estará.
Las teclas, el volumen, la sensibilidad y la calidad se cambian en **Opciones**. Al cambiar una tecla que ya se usaba, las dos se
intercambian; Esc abre siempre la pausa. Las frases de la partida dicen `{interact}` o `{use}` donde va la tecla o el botón (`named` en
`src/pad.js`): no se escriben a mano. También hay tamaño del texto (`--text` en `src/style.css`), cuánto tiembla la cámara y destellos suaves
(clase `calm`); quien ha pedido menos movimiento en su sistema empieza con los dos últimos rebajados.

**Más o menos sombrío:** la niebla, el sol, las nubes y la fuerza de los colores se ajustan en
[src/mood.js](src/mood.js). Hay un ambiente con los faros apagados y otro con los dos encendidos; con uno solo se queda a medias.
La luz de la noche es `NIGHT`, en el mismo archivo.

**La apertura** (los ocho planos al empezar una partida nueva) son los `SHOTS` de [src/intro.js](src/intro.js): el texto, los
segundos, por dónde va la cámara y quién sale. **La esquiva perfecta** se ajusta en [src/sim/config.js](src/sim/config.js)
(`perfectTime`, `counterTime`), y la estela de la espada en [src/views/sword-trail.js](src/views/sword-trail.js).

**Las escenas de los jefes** (al despertar y al caer: planos, rótulos y segundos) son datos de [src/boss-scenes.js](src/boss-scenes.js).
Cómo se mueve El Extinto está en [src/views/boss-view.js](src/views/boss-view.js), y La Celadora en [src/views/enemy-view-sira.js](src/views/enemy-view-sira.js).
**Cómo cae cada enemigo**: [src/views/deaths.js](src/views/deaths.js); su polvo y sus chispas, [src/creature-fx.js](src/creature-fx.js).
Prueba: `tests/animaciones.test.mjs`.

**El volcán** (El Fogón, al norte): su forma, su sendero y su lava son datos de [src/sim/volcano.js](src/sim/volcano.js); el humo, las brasas y el
resplandor, [src/views/volcano-view.js](src/views/volcano-view.js). Prueba: `tests/volcan.test.mjs`. Fotos de noche: `HORA=23` delante de `isla.mjs`.

**El menú de trucos** (F2, solo en solitario) está en [src/cheats.js](src/cheats.js): volar, viajar por los sitios, quitar la niebla.
Con trucos la partida deja de guardarse hasta volver al título. Prueba: `node tests/navegador/trucos.mjs`.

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

**Corrillos.** A ciertas horas los vecinos se juntan (de 11 a 13 a la salida norte, de 18 a 19:30 junto al fuego) y
hablan entre ellos de lo que habéis hecho; se les oye al pasar. Cada noticia se cuenta una vez; cuando no hay ninguna,
hablan de lo de diario, que rota sin repetirse seguido. Si se le sigue hablando a un vecino, también cuenta algo más
(`daily` en [src/sim/npcs-data.js](src/sim/npcs-data.js)). Las charlas están en [src/sim/gossip-data.js](src/sim/gossip-data.js).

**Marcas en el mapa.** En el mapa (M), «Señalar» sigue un encargo: la marca va a lo más cercano que falta y luego a quien lo
pidió. Pinchando en cualquier punto se marca ese sitio, y en línea lo ve todo el grupo; con
mando, el stick izquierdo lleva una mira por el mapa y A hace de clic. Lo señalado se recuerda en cada navegador y se
recupera al seguir la partida otro día. Es [src/marks.js](src/marks.js).

**Los avisos del grupo.** En línea, V señala a los demás lo que se mira: un enemigo («¡Cuidado, un lobo de ceniza!»; la señal lo
sigue), un cofre cerrado o un sitio. Apuntando a la señal de otro se contesta «¡Voy!»; a un compañero, se le saluda; en el suelo, se
pide ayuda. Qué vale lo decide el servidor ([src/sim/call.js](src/sim/call.js)); a qué se apunta y cuánto dura cada señal, [src/calls.js](src/calls.js).

**La carta terminada.** Cuando no queda nada por hacer (encargos, pruebas, criaturas y lugares), Aldren termina la carta: una
lámina con la isla, lo que ha hecho el grupo y su firma, que se guarda como imagen y se vuelve a abrir desde el mapa. Queda
colgada en su taller, en lugar de la que tenía a medias, y con E se mira de cerca. En línea la firman todos los que estaban
cuando el grupo consiguió algo, aunque ya no jueguen: sus nombres (`names`, hasta 12) van en la partida guardada. Es [src/chart.js](src/chart.js); la de la
pared, [src/views/wall-chart.js](src/views/wall-chart.js).

**El sereno.** De nueve de la noche a cinco de la mañana, un farol con campanilla ronda cerca de la aldea. Si alguien se
acerca, echa a andar: seguido de lejos, lleva hasta algo que se perdió allí y deja su farol encendido para siempre.
Quien corre a alcanzarlo lo apaga hasta la noche siguiente. Mientras vas a su luz sin sacar la espada, los enemigos no
te atacan. Son cuatro caminos, uno por noche: datos y reglas en [src/sim/sereno.js](src/sim/sereno.js).

**La lluvia.** De vez en cuando suena un trueno lejano, se cierra el cielo y llueve unos minutos en toda la isla (con los dos
faros, menos). Los vecinos corren a cubierto (las filas `wet` de su día en `npcs-data.js`), los corrillos siguen en la fragua y
en el granero, y hablan de ella. Descansar en una hoguera la deja atrás; no se guarda. Reglas en
[src/sim/weather.js](src/sim/weather.js); dibujo en `src/views/rain-view.js`. El granero enseña lo que queda de harina: un saco
menos si lo robaron, lleno desde que se habla con la patrona del barco. Mientras llueve, los enemigos te notan a la mitad de distancia (`notices`, en `src/sim/enemies.js`), salvo los que ya están heridos y los de bajo tierra.

**Las cabras de los Arce.** De nueve a cuatro y media, después de pisar la cripta, los lobos acorralan a una cabra sobre una peña
y los cuervos giran encima. Si los vences y te acercas, te sigue: llévala andando a la aldea. No pasa junto a enemigos ni viaja por
las hogueras. Son tres; en la aldea, cada una cura del todo una vez al día. Datos y reglas en [src/sim/flock.js](src/sim/flock.js).

**Los caseríos.** Dieciséis grupos de casas fuera de Halmar, con su camino, su oficio, sus animales y su gente. Los cuatro
primeros (Los Rediles, Tala Honda, Las Albarradas y La Vaguada) están en [src/sim/hamlets-data.js](src/sim/hamlets-data.js) y
[src/sim/neighbors-data.js](src/sim/neighbors-data.js). Los otros doce, en [src/sim/hamlets-more-data.js](src/sim/hamlets-more-data.js),
con casas hechas a partir de unos pocos modelos ([src/sim/house-kinds.js](src/sim/house-kinds.js)); sus vecinos, en
[src/sim/neighbors-more-data.js](src/sim/neighbors-more-data.js). A media mañana alguien se acerca a ver
trabajar a otro, al caer la tarde dos se juntan en el centro y, si llueve, esos dos se resguardan juntos; en cada momento hablan de lo
suyo ([src/sim/gossip-hamlets-data.js](src/sim/gossip-hamlets-data.js) y [src/sim/gossip-more-data.js](src/sim/gossip-more-data.js);
las horas las añade [src/sim/hamlet-days.js](src/sim/hamlet-days.js)). Las ventanas se encienden solo donde hay alguien y se apagan
cuando se acuesta, y donde se trabaja de día la puerta queda abierta ([src/village-homes.js](src/village-homes.js)). Hay cuatro caminantes que van y
vienen por los caminos (`path` en su día) y vuelven a casa si llueve. Para añadir otro caserío, copia uno de los que hay y dale sus
charlas (`FAENA`, `SHELTER`, `TALKS`).

**La costa.** La isla era mayor: se le quitaron las zonas vacías sin mover nada de lo demás. Hasta dónde llega la tierra en cada
dirección es la tabla `REACH` de [src/sim/coast-data.js](src/sim/coast-data.js); `tests/costa.test.mjs` avisa si algo se queda sin suelo.

**La mochila.** I (o B) la abre: carne, monedas y lo que lleva Maren. La carne de los animales se guarda, hasta 99 piezas, y se come
con X o desde la mochila: medio corazón cada una. La lleva todo el grupo y va en la partida guardada. Reglas en [src/sim/bag.js](src/sim/bag.js).

**Los animales.** Con E se acarician; con la espada, el arco o las bombas se cazan, y dejan carne para la mochila. Los del monte (ciervo,
conejo, zorro, pato) huyen: corriendo te notan de lejos, andando de más cerca y con lluvia menos. Si te quedas quieta un rato, se
fían y vienen ellos. El jabalí rasca el suelo y embiste recto. Los de granja tienen dueño: matarlos se paga. A los perros y gatos
no se les puede hacer daño, y un perro acariciado te sigue. Dos vecinas dan encargos: Rufina (tres jabalíes) y Nerea (acariciar
seis animales distintos). Cómo es cada uno y dónde vive, en [src/sim/wildlife-data.js](src/sim/wildlife-data.js); cómo se
porta, en [src/sim/wildlife.js](src/sim/wildlife.js); su forma, en `src/views/wildlife-models.js`.

**Las velas.** Bram vende un candelero para la plaza. De noche, cada vela cuesta una moneda; con las diecinueve encendidas, los
vecinos salen a velarlas con vosotros. La primera vez da un corazón y las demás cura. Se apagan al amanecer; las de esa noche
van en la partida guardada. Reglas en [src/sim/vigil.js](src/sim/vigil.js), frases en `gossip-data.js` (`VIGILS`).

**Los recuerdos.** Con los dos faros encendidos arde una vela en la cámara de cada jefe. Ante ella (E) se le vuelve a plantar cara:
aguanta y pega según lo fuerte que esté el grupo, y golpea el suelo dos veces seguidas. Se cuenta el tiempo, y la mejor marca del
grupo se guarda, con cuántos erais (los que llegaron a estar a la vez en la cámara), y sale en la vela, en el mapa y en la carta. Cada victoria da 10 monedas, y vencer a los dos, un corazón. Si la cámara se queda
vacía, se deshace. Reglas en [src/sim/memory.js](src/sim/memory.js).

**El manto de niebla.** Encendido el primer faro, la niebla se agarra a un cangrejo, lobo o ahogado de cada lugar perdido; con
los dos faros, a todos ellos. Envueltos pegan más fuerte y no notan flechas ni espadazos. La pólvora o devolver una esquiva
perfecta se lo quitan de una vez; la espada, en tres golpes; la onda del Anillo, a todos los que alcanza. Quien lo lleva deja
siempre una moneda. No se guarda. Reglas en [src/sim/mantle.js](src/sim/mantle.js), dibujo en `src/views/mantle-view.js`.

**Las criaturas fuertes y las flechas.** Cada una se libra de ellas a su manera y deja un hueco (`enemies-dark.js`): la Loba las
esquiva, el capitán las para con el timón, la Luz Verde las quema encendida, el Yunque se cierra antes y el Enlosador tiene su losa.
La primera que falla enseña el aviso `arrows` de `elites-data.js`.

**El asalto.** Tras entrar en la cripta y hasta encender Poniente, una tarde sí y otra no, a las siete baja algo de la
niebla a la aldea (con el primer faro encendido, solo lobos). Bram toca a rebato en el yunque y los demás corren a casa.
Si las vencéis hay 5 monedas; si no, se llevan un saco de harina. En los dos casos los vecinos lo comentan. Pasa aunque no
haya nadie: reglas en [src/sim/raid.js](src/sim/raid.js). Si la Abuela (la tercera cabra) ya vive en la aldea, sale a embestirlos: los
tumba un momento, pero no los remata ([src/sim/ram.js](src/sim/ram.js)).

**El barco.** Con un faro encendido, un barco se acerca de noche por poniente, da dos vueltas, toca la bocina y se va. Con
los dos, entra cada mañana por el Río Arlan, amarra en Lago Hondo de 12 a 17 y se puede hablar con su patrona. Dónde está
depende solo de la hora y de los faros, así que no viaja por la red ni se guarda: [src/sim/ship.js](src/sim/ship.js). De día,
las gaviotas rondan los faros encendidos y siguen al barco.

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

**Los consejos** que salen la primera vez que algo te hiere, y al caer, están en [src/lessons.js](src/lessons.js).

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
| `node tests/navegador/mando-caza.mjs` | cazar, comer, la mochila y acariciar solo con mando, en solitario y con dos en línea |
| `node tests/navegador/controles.mjs` | opciones, mapa, menús y rótulos con cada tamaño de letra, a 720 y a 1080, y destellos suaves en línea |
| `node tests/navegador/orientacion.mjs` | el mapa, los encargos y los avisos, a 720 y a 1080 |
| `node tests/navegador/mando-en-linea.mjs` | dos personas entran en la misma partida solo con mando |
| `node tests/navegador/seis-lugares.mjs` | seis sitios de la isla, de día y de noche |
| `node tests/navegador/retos.mjs` | los cuatro retos, sus enemigos y el mapa: fotos y rendimiento |
| `node tests/navegador/ambiente.mjs` | luz, niebla y enemigos de cerca (con `medir`, también la fluidez); navegador invisible |
| `node tests/navegador/textos.mjs` | título, diálogos, mapa y final; navegador invisible, no abre ventanas |
| `node tests/navegador/fragua-y-notas.mjs` | la tienda, las notas de la cripta y el final; navegador invisible |
| `node tests/navegador/lugares.mjs`, `enemigos.mjs`, `poniente.mjs` | fotos de los lugares, los enemigos y el segundo faro; navegador invisible |
| `node tests/navegador/primeros.mjs` | los primeros minutos de una partida nueva, con teclas de verdad y una foto cada 10 s; navegador invisible con `INVISIBLE=1` |
| `node tests/navegador/lecciones.mjs` | el consejo al recibir un golpe y la pantalla de derrota |
| `node tests/navegador/corrillos.mjs` | los vecinos hablando entre ellos, con la frase en pantalla |
| `node tests/navegador/marcas.mjs` | señalar encargos y sitios en el mapa, a solas y entre dos |
| `node tests/navegador/avisos.mjs` | los avisos del grupo entre dos: enemigo, cofre, sitio, contestar, saludar y pedir ayuda |
| `node tests/navegador/carta.mjs` | la carta terminada: la charla, la lámina, guardarla, verla en ventanas pequeñas y colgada en el taller |
| `node tests/navegador/asalto.mjs` | el asalto a la aldea: la alarma, el yunque, las criaturas por cada lado, la Abuela embistiendo y lo que cuesta dibujarlo |
| `node tests/navegador/manto.mjs` | los enemigos envueltos en niebla, de día y de noche, cómo se deshace el manto y lo que cuesta dibujarlo (`alta fotos`: sin medir) |
| `node tests/navegador/flechas.mjs` | la Loba, el capitán y la Luz Verde ante una flecha de verdad: no les hiere y sale el aviso |
| `node tests/navegador/recuerdos.mjs` | los recuerdos de los jefes: la vela, el cronómetro, la tarjeta al vencer y que despertarlos no pare la imagen |
| `node tests/navegador/lluvia.mjs` | la lluvia de día, de noche y a cubierto, el granero en cada caso y lo que cuesta dibujarla (`alta fotos`, `alta noche`, `alta aviso` o `baja medir`: solo una parte) |
| `node tests/navegador/velas.mjs` | el candelero de la plaza: de día, a medias, con la aldea velando y lo que cuesta dibujarlo |
| `node tests/navegador/barco.mjs` | el barco de noche ante la costa, en el río, amarrado y zarpando; su patrona, las gaviotas y lo que cuesta dibujarlo |
| `node tests/navegador/cabras.mjs` | las cabras: los cuervos de lejos, cercadas, siguiendo a Maren y en la aldea, y lo que cuesta dibujarlas (`fotos`: sin medir) |
| `node tests/navegador/animales.mjs` | cada animal de cerca y en cada postura |
| `node tests/navegador/gallinas.mjs` | las gallinas a cubierto cuando llueve, y el mando vibrando con un golpe |
| `node tests/navegador/sereno.mjs` | el sereno de lejos, guiando y al llegar, y lo que cuesta dibujarlo (`lejos`: solo las fotos desde la aldea) |
| `node tests/navegador/texturas.mjs` | que hojas y pinos llegan enteros a la tarjeta gráfica |
| `node tests/navegador/gente.mjs` y `detalle.mjs` | retratos de los habitantes; personajes, enemigos y agua de cerca |
| `node tests/navegador/primera-visita.mjs` | cuánto descarga y cuánto tarda en abrirse |
| `node tests/navegador/recorrido.mjs` | capturas y rendimiento en 9 lugares y en combate |
| `node tests/navegador/modesto.mjs` | con el procesador 4 y 6 veces más lento: cuándo baja sola la calidad (`niveles`: tiempo en cada calidad; `perfil 4 baja`: en qué se va; `dibujos alta eras`: cuántos dibujos por imagen y de qué); navegador invisible |
| `node tests/navegador/isla.mjs aire` (o `suelo`) | fotos de toda la isla para repasarla; también de sitios sueltos; navegador invisible |
| `node tests/navegador/aguante.mjs 10` | 10 minutos de juego: errores, memoria, tiempos y tirones, y cuáles son del juego y cuáles de tener el equipo ocupado |
| `node tests/navegador/geometrias.mjs` | cuatro vueltas iguales por la isla: que la tarjeta gráfica no acumule geometrías |
| `node tests/largas/online-10min.mjs 10` | 4 jugadores automáticos con mala red |
| `node tests/navegador/onda.mjs` | la onda de los golpes en el suelo duele cuando llega el anillo dibujado; navegador invisible |
| `node tests/navegador/rotulos.mjs` | que ningún rótulo, pantalla ni cambio de calidad pare la imagen la primera vez; con `INVISIBLE=1`, un minuto |
| `node tests/navegador/extinto.mjs` | que la primera pelea con El Extinto no pare la imagen; con `INVISIBLE=1`, medio minuto. Con `traza`, graba qué hacía el navegador |
| `node tests/navegador/horas.mjs 30 alta 4` | un robot juega la historia y luego vive en la isla dentro del navegador: si crece la memoria y qué causa cada tirón. Aquí, dos horas de partida en media hora; con `INVISIBLE=1` |
| `node tests/largas/jefes.mjs sira 1,4` | la pelea con un jefe (`sira` o `boss`) repetida con grupos de robots: tiempos, caídas y reinicios |
| `node tests/largas/peleas.mjs 8 final` | cada pelea de la isla con cuatro maneras de luchar (espada, esquiva, arco y pólvora): cuánto dura y cuánta vida cuesta. Con `acecho`, el arco esperando el hueco. Medio minuto, sin navegador |
| `node tests/largas/recuerdos.mjs 10` | un robot repite los recuerdos, recién terminada la historia y con todo: cuánto duran y cuánta vida cuestan (`red`: en línea, uno y cuatro con mala red) |
| `node tests/largas/dos-horas.mjs` | dos horas de partida con todo hecho, en medio minuto y sin navegador: qué crece, qué se repite y qué se calla |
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
│   │   ├── gossip-data.js    LAS CHARLAS ENTRE VECINOS: quiénes, cuándo y de qué (reglas en gossip.js)
│   │   ├── sereno.js         EL FAROL QUE GUÍA DE NOCHE: sus caminos, lo que se encuentra y sus reglas
│   │   ├── weather.js        LA LLUVIA: cada cuánto, cuánto dura y cómo se ve venir
│   │   ├── raid.js           EL ASALTO A LA ALDEA: cuándo, por dónde bajan y cómo acaba
│   │   ├── flock.js          LAS CABRAS DE LOS ARCE: sus peñas, los lobos, cómo siguen y la leche
│   │   ├── ram.js            LA ABUELA EN EL ASALTO: dónde se planta, cómo embiste y cuánto los tumba
│   │   ├── vigil.js          LAS VELAS DE LA PLAZA: lo que cuestan, dónde se pone cada vecino y cómo acaba
│   │   ├── memory.js         LOS RECUERDOS DE LOS JEFES: dónde están las velas, cuánto aprietan y las marcas
│   │   ├── call.js           LOS AVISOS DEL GRUPO: qué se puede señalar, contestar y cada cuánto
│   │   ├── ship.js           EL BARCO QUE VUELVE: rutas, horario, bocina y lo que dice su patrona
│   │   ├── hamlets-data.js   LOS CASERÍOS COMO DATOS: casas, corrales y caminos de los cuatro
│   │   ├── neighbors-data.js LOS VECINOS DE LOS CASERÍOS, y tres más de Halmar
│   │   ├── wildlife-data.js  LOS ANIMALES COMO DATOS: cómo es cada uno y dónde vive
│   │   ├── wildlife.js       cómo huyen, se fían, embisten, se acarician y se cazan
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
│   ├── marks.js              marcas del mapa: sitios y encargos que se siguen
│   ├── calls.js              avisos del grupo: a qué se apunta y las señales que se ven
│   ├── chart.js              la carta terminada, que se guarda como imagen
│   ├── rehearse.js           enseña los rótulos tras la pantalla de carga, para que no den tirones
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
