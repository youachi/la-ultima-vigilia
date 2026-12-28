// La carta de Halmar, terminada: la lámina que se ve cuando no queda nada por hacer en la isla y que se
// puede guardar como imagen. Se dibuja con el mapa de siempre (map-view.js), más los faros y la firma.

import { ANIMALS } from './sim/wildlife-data.js';
import { drawWholeIsland } from './map-view.js';
import { WORLD } from './sim/world-data.js';
import { PLACES } from './sim/places-data.js';
import { placesFound, cachesOpen } from './sim/places.js';
import { CHALLENGES } from './sim/challenges-data.js';
import { ELITES } from './sim/elites-data.js';
import { MEMORIES, MEMORY_IDS, bestMark } from './sim/memory.js';
import { NOTES, ISLAND_NOTES, notesRead } from './sim/notes-data.js';

const $ = (id) => document.getElementById(id);
const INK = '#2a2019';
const FADED = '#6b5842';
const MAP = 900;   // lado del mapa
const EDGE = 50;   // margen de la lámina

// «Ana, Luis y Marta»
export const together = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0] ?? '');
// Firman quienes la anduvieron, aunque hoy no estén. En solitario, o si se terminó antes de que se apuntaran, quien esté
const signers = (s) => (s.names?.length ? s.names : [...s.players.values()].map((p) => p.name).filter(Boolean));

export const signature = (s) => together(signers(s)) || 'Maren';

// Las firmas, en renglones de largo parecido: los justos para que la letra salga lo más grande posible
export function signatureLines(s) {
  const names = signers(s);
  const length = signature(s).length;
  const rows = length > 120 ? 4 : length > 66 ? 3 : length > 36 ? 2 : 1;
  if (rows === 1 || names.length < 3) return [signature(s)];
  const pieces = names.map((n, i) => (i === names.length - 1 ? `y ${n}` : i === names.length - 2 ? n : `${n},`));
  const total = pieces.join(' ').length;
  const lines = [];
  let used = 0;
  for (const piece of pieces) {
    const row = Math.min(rows - 1, Math.floor(((used + piece.length / 2) / total) * rows));
    lines[row] = lines[row] ? `${lines[row]} ${piece}` : piece;
    used += piece.length + 1;
  }
  return lines.filter(Boolean);
}

// Lo que cuenta la carta: solo lo que ha hecho este grupo
export function deeds(s) {
  const fallen = Object.entries(s.kills).reduce((a, [type, n]) => a + (type in ANIMALS ? 0 : n), 0); // los animales no son de la niebla
  const open = cachesOpen(s);
  const read = notesRead(s) + notesRead(s, ISLAND_NOTES);
  const notes = NOTES.length + ISLAND_NOTES.length;
  const best = MEMORY_IDS.filter((id) => s.memory?.best[id]).map((id) => `${MEMORIES[id].name}, en ${bestMark(s.memory, id)}`);
  return [
    'Dos faros encendidos',
    `${placesFound(s)} lugares perdidos, encontrados`,
    open === PLACES.length ? 'Ni un cofre sin abrir' : `${open} de ${PLACES.length} cofres abiertos`,
    `${CHALLENGES.length} reliquias del Vigía`,
    `${Object.keys(ELITES).length} criaturas con nombre, vencidas`,
    ...(fallen ? [`${fallen} ${fallen === 1 ? 'criatura' : 'criaturas'} de la niebla, en total`] : []),
    ...(read ? [read === notes ? 'Todas las notas leídas' : `${read} de ${notes} notas leídas`] : []),
    ...best.map((mark, i) => (i ? `y ${mark}` : `Recordados: ${mark}`)),
  ];
}

// Un faro encendido: el resplandor y sus rayos, en tinta dorada
function beacon(ctx, x, y) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 70);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
  glow.addColorStop(0.35, 'rgba(255, 196, 92, 0.45)');
  glow.addColorStop(1, 'rgba(255, 196, 92, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 70, y - 70, 140, 140);
  ctx.strokeStyle = '#a8651c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = i % 2 ? 22 : 30;
    ctx.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#fff4dc';
  ctx.fill();
  ctx.stroke();
}

// Rosa de los vientos
function rose(ctx, x, y, r) {
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = FADED;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 7; i >= 0; i--) {
    const a = ((i * 5) % 8) * (Math.PI / 4);
    const long = ((i * 5) % 8) % 2 ? r * 0.55 : r;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.sin(a + side * 0.4) * r * 0.2, y - Math.cos(a + side * 0.4) * r * 0.2);
      ctx.lineTo(x + Math.sin(a) * long, y - Math.cos(a) * long);
      ctx.closePath();
      ctx.fillStyle = side > 0 ? INK : '#d9cba8';
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.fillStyle = INK;
  ctx.font = '22px Georgia, serif';
  ctx.fillText('N', x, y - r - 10);
}

// Escribe con la letra más grande que quepa en ese ancho
function fit(ctx, text, x, y, size, width, style = '') {
  do ctx.font = `${style} ${size}px Georgia, serif`; while (ctx.measureText(text).width > width && --size > 12);
  ctx.fillText(text, x, y);
}

// Lo que distingue una lámina de otra: si no cambia, no hace falta volver a pintarla
export const chartKey = (s) => [...deeds(s), signature(s)].join('|');

export const drawChart = (s) => paintChart($('chart-canvas'), s);

// Se dibuja siempre a 1600 x 1000 y se ajusta al lienzo
export function paintChart(canvas, s) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const [w, h] = [1600, 1000];
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  const paper = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.62);
  paper.addColorStop(0, '#cfc0a0');
  paper.addColorStop(1, '#ac9a76');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(EDGE, EDGE);
  ctx.beginPath();
  ctx.rect(0, 0, MAP, MAP);
  ctx.clip();
  drawWholeIsland(ctx, MAP, s, (at) => { for (const L of WORLD.lighthouses) beacon(ctx, ...at(L.x, L.z)); });
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.strokeRect(EDGE, EDGE, MAP, MAP);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(EDGE - 10, EDGE - 10, MAP + 20, MAP + 20);
  ctx.strokeRect(20, 20, w - 40, h - 40);

  const left = EDGE + MAP + 40;
  const x = (left + w - EDGE) / 2;
  const room = w - EDGE - left;
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  fit(ctx, 'Carta de Halmar', x, 130, 66, room);
  ctx.fillStyle = FADED;
  fit(ctx, 'completa, con sus dos luces', x, 174, 27, room, 'italic');
  rose(ctx, x, 320, 82);
  ctx.fillStyle = INK;
  const lines = deeds(s);
  const step = Math.min(41, 288 / (lines.length - 1)); // con todo conseguido son nueve: se aprietan un poco
  lines.forEach((line, i) => fit(ctx, line, x, 480 + i * step, 26, room));
  ctx.beginPath();
  ctx.moveTo(x - 90, 790); ctx.lineTo(x + 90, 790);
  ctx.strokeStyle = FADED;
  ctx.stroke();
  ctx.fillStyle = FADED;
  fit(ctx, signers(s).length > 1 ? 'La anduvieron y la firman' : 'La anduvo y la firma', x, 832, 24, room, 'italic');
  ctx.fillStyle = '#7c2f1c';
  const signed = signatureLines(s);
  const [size, first, gap] = [[50, 888, 0], [32, 866, 37], [27, 861, 29], [21, 857, 23]][signed.length - 1];
  signed.forEach((line, i) => fit(ctx, line, x, first + i * gap, size, room, 'italic'));
  ctx.fillStyle = FADED;
  fit(ctx, 'La última vigilia', x, 953, 22, room);
}

export function saveChart() {
  $('chart-canvas').toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'carta-de-halmar.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }, 'image/png');
}
