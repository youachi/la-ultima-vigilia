# Arena de cubos: juego 3D multijugador en el navegador

Cliente con **Three.js + Vite** y servidor **autoritativo** con **Node.js + Socket.io**.

## Estructura

```
.
├── package.json          ← atajos para instalar y arrancar todo
├── shared/               ← código que usan CLIENTE y SERVIDOR (¡la misma física!)
│   ├── constants.js      ← velocidades, gravedad, ritmo de red…
│   ├── map.js            ← cajas del mapa y puntos de aparición
│   └── simulation.js     ← movimiento + colisiones de un jugador (determinista)
├── server/
│   ├── package.json
│   └── src/
│       ├── index.js      ← servidor HTTP + Socket.io, salas y bucle de juego a 60 Hz
│       └── Room.js       ← una partida: jugadores, cola de entradas, anti‑trampas, snapshots
└── client/
    ├── package.json
    ├── vite.config.js
    ├── index.html        ← lobby, HUD y aviso de desconexión
    └── src/
        ├── main.js       ← une lobby + red + juego
        ├── net.js        ← conexión Socket.io, peticiones y ping
        ├── input.js      ← teclado y ratón (capturar, arrastrar, rueda, Q/E)
        ├── camera.js     ← cámara en tercera persona con zoom y choque con paredes/árboles
        ├── scene.js      ← renderizador, cielo físico, sol, mapa, árboles, hierba y rocas
        ├── textures.js   ← texturas dibujadas por código (hierba, piedra, ladrillo, madera…)
        ├── players.js    ← personaje humano articulado y sus animaciones
        ├── game.js       ← predicción, reconciliación e interpolación
        ├── hud.js        ← código de sala, lista de jugadores, ping
        └── style.css
```

## Cómo funciona la red (resumen)

1. El cliente **no envía su posición**, envía sus **teclas** (60 por segundo, numeradas).
2. El servidor aplica esas teclas con `shared/simulation.js` y decide la posición oficial.
   Cada jugador solo puede gastar 1 entrada por tick, así que mandar más no le hace ir más rápido.
3. 20 veces por segundo el servidor envía una "foto" (snapshot) con todos los jugadores.
4. Tu cubo se mueve al instante (**predicción**). Cuando llega la foto, el cliente parte de la
   posición oficial y re‑aplica las teclas que el servidor aún no ha visto (**reconciliación**).
5. A los demás se les pinta 100 ms en el pasado, deslizándolos entre fotos (**interpolación**).

## Ejecutar en local

Necesitas [Node.js](https://nodejs.org) 20 o superior.

```powershell
npm run install:all
```

Terminal 1 (servidor, se reinicia solo al guardar):

```powershell
npm run dev:server
```

Terminal 2 (cliente):

```powershell
npm run dev:client
```

Abre http://localhost:5173 en **dos ventanas** (no dos pestañas: el navegador pausa las pestañas
ocultas). En una pulsa *Crear partida*; en la otra escribe el código de 4 letras y pulsa *Unirse*.
Para jugar desde otro PC/móvil de tu red, abre `http://IP-DE-TU-PC:5173`.

**Controles:**

| Acción | Tecla / ratón |
|---|---|
| Girar la cámara | Clic para capturar el ratón y moverlo, **o** mantener un botón y arrastrar, **o** Q / E |
| Acercar / alejar cámara | Rueda del ratón |
| Moverse | WASD o flechas (relativo a la cámara) |
| Saltar | Espacio |
| Soltar el ratón | Esc |
