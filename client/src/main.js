// Punto de entrada del cliente: conecta el lobby (HTML) con la red y el juego.

import { socket, request, measurePing } from './net.js';
import { createView } from './scene.js';
import { Game } from './game.js';
import { showHud, updatePlayerList, updatePing } from './hud.js';

const $ = (id) => document.getElementById(id);

// La escena se crea desde el principio: detrás del lobby la cámara gira despacio alrededor del mapa
const view = createView($('game'));
let game = null;

function lobbyOrbit(now) {
  if (game) return; // al empezar la partida, la cámara pasa a seguir al personaje
  const a = now / 12000;
  view.camera.position.set(Math.cos(a) * 34, 16, Math.sin(a) * 34);
  view.camera.lookAt(0, 1, 0);
  view.render(now / 1000);
  requestAnimationFrame(lobbyOrbit);
}
requestAnimationFrame(lobbyOrbit);

let myId = null;
let latestPlayers = []; // última lista de jugadores recibida

// Si la URL trae ?sala=ABCD (enlace de invitación), rellenamos el código
const params = new URLSearchParams(location.search);
if (params.get('sala')) $('code').value = params.get('sala').toUpperCase();
$('name').value = localStorage.getItem('playerName') || '';

// --- Estado de la conexión ---
const setButtons = (enabled) => {
  $('create-btn').disabled = !enabled;
  $('join-btn').disabled = !enabled;
};
setButtons(false);

socket.on('connect', () => {
  $('conn-status').textContent = 'Conectado ✔';
  setButtons(true);
});
socket.on('connect_error', () => {
  $('conn-status').textContent = 'No se puede conectar con el servidor. ¿Está arrancado?';
  setButtons(false);
});
socket.on('disconnect', () => {
  if (game) $('disconnected').hidden = false; // en la fase 4 añadiremos reconexión automática
  setButtons(false);
});

// --- Mensajes del servidor ---
socket.on('room:players', (list) => {
  latestPlayers = list;
  if (game) {
    game.setPlayers(list);
    updatePlayerList(list, myId);
  }
});
socket.on('snapshot', (snap) => game?.onSnapshot(snap));

// --- Botones del lobby ---
async function enterRoom(event, payload) {
  $('lobby-error').textContent = '';
  setButtons(false);
  localStorage.setItem('playerName', payload.name);
  const res = await request(event, payload);
  if (!res?.ok) {
    $('lobby-error').textContent = res?.error || 'Error desconocido';
    setButtons(socket.connected);
    return;
  }
  startGame(res.id, res.code);
}

$('create-btn').onclick = () => enterRoom('room:create', { name: $('name').value });
$('join-btn').onclick = () => {
  const code = $('code').value.trim().toUpperCase();
  if (code.length !== 4) {
    $('lobby-error').textContent = 'El código tiene 4 caracteres';
    return;
  }
  enterRoom('room:join', { name: $('name').value, code });
};
$('code').addEventListener('keydown', (e) => e.key === 'Enter' && $('join-btn').click());

function startGame(id, code) {
  myId = id;
  $('lobby').hidden = true;
  history.replaceState(null, '', `?sala=${code}`); // la URL ya sirve como invitación
  showHud(code);
  game = new Game({ socket, myId, view });
  game.setPlayers(latestPlayers);
  updatePlayerList(latestPlayers, myId);

  // Ping cada 2 segundos
  const tick = async () => updatePing(await measurePing());
  tick();
  setInterval(tick, 2000);
}
