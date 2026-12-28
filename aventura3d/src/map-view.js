// El mapa que dibuja Maren (tecla M): la isla en papel, los sitios que ya habéis visitado, el
// objetivo y los compañeros. En la cripta enseña el plano de las salas descubiertas.

import { WORLD } from './sim/world-data.js';
import { NPCS } from './sim/npcs-data.js';
import { NOTES, ISLAND_NOTES, notesRead } from './sim/notes-data.js';
import { PLACES, placeFlag, placeChestFlag } from './sim/places-data.js';
import { placesFound, cachesOpen } from './sim/places.js';
import { terrainHeight, slopeAt, regionAt } from './sim/terrain.js';
import { VOLCANO, craterDistance } from './sim/volcano.js';
import { LANES, HAMLETS } from './sim/hamlets-data.js';
import { DUNGEON as D, inDungeon, cryptAt } from './sim/dungeon-data.js';
import { MEMORIES, MEMORY_IDS, MEMORY_NEEDS, bestMark } from './sim/memory.js';
import { mainStep, lastStep, ALL_QUESTS, sideState, sideProgress, sideSpots } from './sim/quests-data.js';
import { CHALLENGES, chestFlag } from './sim/challenges-data.js';
import { LOOKS } from './looks.js';
import { CAMPFIRES, isLit } from './sim/campfires.js';
import { usingPad, actionName, named } from './pad.js';
import { settings } from './settings.js';
import { placeLabels } from './map-labels.js';

const RES = 360;        // puntos por lado del dibujo del relieve
const SPAN = 1320;      // metros que abarca el mapa
const SIZE = 900;       // lado del dibujo en sus unidades: el lienzo se ajusta a los puntos que ocupa en pantalla
const $ = (id) => document.getElementById(id);
let paper = null;       // el relieve se dibuja una sola vez, a ratos mientras se está en el título (preparePaper)
let drawing = null;     // el dibujo a medias

// Dibuja el relieve por filas: cada next() es una
function* paperRows() {
  const c = document.createElement('canvas');
  c.width = c.height = RES;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(RES, RES);
  const step = SPAN / RES;
  for (let j = 0; j < RES; j++) {
    for (let i = 0; i < RES; i++) {
      const x = (i + 0.5) * step - SPAN / 2;
      const z = (j + 0.5) * step - SPAN / 2;
      const h = terrainHeight(x, z);
      let r = 172, g = 160, b = 134;                       // papel viejo
      if (h < 0) {
        const k = Math.min(1, -h / 6);                     // agua: más oscura cuanto más honda
        [r, g, b] = [98 - 32 * k, 110 - 32 * k, 112 - 26 * k];
      } else {
        const s = slopeAt(x, z);
        const light = 1 + Math.max(-0.45, Math.min(0.35, (s.dx * -0.6 + s.dz * -0.6) * 0.45)); // luz desde el noroeste
        const crater = craterDistance(x, z);
        if (crater < VOLCANO.lavaR + 2) [r, g, b] = [206, 84, 34]; // la lava
        else if (crater < 70) [r, g, b] = [118, 106, 96];  // roca quemada
        else if (h > 80) [r, g, b] = [206, 204, 198];      // nieve
        else if (WORLD.forests.some((f) => Math.hypot(x - f.x, z - f.z) < f.r)) [r, g, b] = [124, 126, 98];
        r *= light; g *= light; b *= light;
      }
      const n = ((i * 7919 + j * 104729) % 13) - 6;        // grano del papel
      const k = (j * RES + i) * 4;
      img.data[k] = r + n; img.data[k + 1] = g + n; img.data[k + 2] = b + n; img.data[k + 3] = 255;
    }
    yield;
  }
  ctx.putImageData(img, 0, 0);
  paper = c;
}

// Un trozo que dure como mucho esos milisegundos. Devuelve true cuando está entero
function drawPaper(ms = Infinity) {
  drawing ??= paperRows();
  const end = performance.now() + ms;
  while (!paper && performance.now() < end) drawing.next();
  return !!paper;
}

// De golpe son unos 300 ms (más de un segundo en un equipo modesto) con el juego parado al abrir el mapa. Si se abre
// antes de acabar, se termina en ese momento
export function preparePaper() {
  if (!drawPaper(2)) setTimeout(preparePaper, 30);
}

export const paperReady = () => !!paper;

const INK = '#2a2019';

let unit = 1; // unidades del dibujo que hacen un punto de pantalla: las letras no encogen con la ventana

function label(ctx, text, x, y, size = 15, color = INK, style = 'italic') {
  ctx.font = `${style} ${size}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.26;
  ctx.strokeStyle = 'rgba(206, 194, 166, 0.92)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function person(ctx, p, x, y, me) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-p.facing);
  ctx.scale(1.5, 1.5);
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(8, 8);
  ctx.lineTo(0, 3);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fillStyle = LOOKS[p.look ?? 0].color;
  ctx.strokeStyle = me ? '#fff' : INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
  if (!me) label(ctx, p.name, x, y + 18 + 14 * unit, 14 * unit, INK, 'bold');
}

// El objetivo: el mismo rombo dorado que se ve jugando, en alto para que no lo tape quien esté en el sitio
const PIN = 40;
function goalPin(ctx, x, y) {
  ctx.lineCap = 'round';
  for (const [w, color] of [[7, '#fff4dc'], [3, INK]]) {
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x, y - PIN + 12);
    ctx.lineWidth = w; ctx.strokeStyle = color;
    ctx.stroke();
  }
  rhomb(ctx, x, y - PIN);
}
function rhomb(ctx, x, y) {
  for (const [r, color] of [[18, '#fff4dc'], [15, INK], [11, '#e8b04a']]) {
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
}

// Marca de un jugador: un banderín del color de su ropa, clavado en el sitio
function pennant(ctx, x, y, color, name) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 30);
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#fff4dc';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 31); ctx.lineTo(x + 24, y - 23); ctx.lineTo(x, y - 14);
  ctx.closePath();
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y + 1); ctx.lineTo(x, y - 31);
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  if (name) label(ctx, name, x, y + 4 + 13 * unit, 13 * unit, INK, 'bold');
}

// Un caserío: una casita, hueca mientras no lo habéis pisado
function house(ctx, x, y, known) {
  ctx.beginPath();
  ctx.moveTo(x, y - 11); ctx.lineTo(x + 11, y - 1); ctx.lineTo(x + 7, y - 1); ctx.lineTo(x + 7, y + 8);
  ctx.lineTo(x - 7, y + 8); ctx.lineTo(x - 7, y - 1); ctx.lineTo(x - 11, y - 1);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = known ? '#fff4dc' : INK;
  ctx.lineWidth = known ? 4 : 2;
  ctx.fillStyle = known ? '#5e3420' : 'rgba(206, 194, 166, 0.75)';
  ctx.stroke();
  ctx.fill();
}

// Un sitio con nombre: un punto de tinta
function dot(ctx, x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.strokeStyle = '#fff4dc';
  ctx.lineWidth = 2.5;
  ctx.fill();
  ctx.stroke();
}

// Cofre de un reto pendiente (o una marca de "hecho")
function chestMark(ctx, x, y, done) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = done ? '#4f7a3a' : INK;
  if (done) {
    ctx.beginPath();
    ctx.moveTo(-8, 0); ctx.lineTo(-2, 7); ctx.lineTo(9, -8);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#c98a2b';
    ctx.fillRect(-11, -8, 22, 16);
    ctx.strokeRect(-11, -8, 22, 16);
    ctx.beginPath();
    ctx.moveTo(-11, -1); ctx.lineTo(11, -1);
    ctx.stroke();
  }
  ctx.restore();
}

// Con el Catalejo del Vigía: monedas y corazones que faltan por recoger
function drawTreasures(ctx, at, s) {
  WORLD.items.forEach(([kind, x, z], i) => {
    if (s.collected.has(`item${i}`)) return;
    ctx.beginPath();
    ctx.arc(...at(x, z), 5.5, 0, Math.PI * 2);
    ctx.fillStyle = kind === 'coin' ? '#f2b632' : '#d8364f';
    ctx.strokeStyle = '#fff4dc';
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
  });
}

// Los lugares pequeños ya descubiertos: un cuadradito, relleno si aún queda el cofre. Con el
// Catalejo se ven también los que faltan, muy tenues.
function drawPlaces(ctx, at, s) {
  const scope = s.flags.has('catalejo');
  for (const p of PLACES) {
    const found = s.flags.has(placeFlag(p));
    if (!found && !scope) continue;
    const [x, y] = at(p.x, p.z);
    ctx.globalAlpha = found ? 1 : 0.4;
    cache(ctx, x, y, s.flags.has(placeChestFlag(p)));
  }
  ctx.globalAlpha = 1;
}
function cache(ctx, x, y, open) {
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.fillStyle = open ? 'rgba(188, 176, 150, 0.9)' : '#c98a2b';
  ctx.fillRect(x - 5, y - 5, 10, 10);
  ctx.strokeRect(x - 5, y - 5, 10, 10);
}

// Hogueras: con llama las encendidas (se puede viajar a ellas); en gris, las que habéis visto apagadas
let pointed = null; // lo elegido con el ratón, la mira o los botones: se escribe su nombre
export const pointFire = (id) => { const f = CAMPFIRES.find((q) => q.id === id); pointed = f ? { id, name: f.name, x: f.x, z: f.z } : null; };
export const pointThing = (thing) => { pointed = thing; };
const onMap = (x, z, size) => [((x + SPAN / 2) / SPAN) * size, ((z + SPAN / 2) / SPAN) * size];

function flame(ctx, x, y, k, fill) {
  ctx.beginPath();
  ctx.moveTo(x, y - 15 * k);
  ctx.bezierCurveTo(x + 3 * k, y - 7 * k, x + 10 * k, y - 3 * k, x + 8 * k, y + 4 * k);
  ctx.bezierCurveTo(x + 7 * k, y + 11 * k, x - 7 * k, y + 11 * k, x - 8 * k, y + 4 * k);
  ctx.bezierCurveTo(x - 9 * k, y - 1 * k, x - 3 * k, y - 3 * k, x, y - 15 * k);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawFireMarks(ctx, size, s) {
  for (const f of CAMPFIRES) {
    const lit = isLit(f, s.flags);
    if (!lit && !s.flags.has(placeFlag(f.place))) continue;
    const [x, y] = onMap(f.x, f.z, size);
    const k = lit && f.id === pointed?.id ? 1.7 : 1.15;
    flame(ctx, x, y - 4, k * 1.25, lit ? '#fff4dc' : INK);
    flame(ctx, x, y - 4, k, lit ? '#d8531f' : '#8f8673');
    if (lit) flame(ctx, x, y - 1, k * 0.5, '#ffc861');
  }
}

// Rótulo de lo que se está señalando, por encima de todo lo demás
function drawPointed(ctx, size) {
  if (!pointed?.name) return;
  const [x, y] = onMap(pointed.x, pointed.z, size);
  const h = 14 * unit;
  ctx.font = `bold ${h}px Georgia, serif`;
  const w = ctx.measureText(pointed.name).width + 16 * unit;
  const left = Math.max(6, Math.min(size - w - 6, x - w / 2));
  const top = y + 24 + h * 1.9 > size ? y - 30 - h * 1.8 : y + 24;
  ctx.fillStyle = 'rgba(24, 19, 15, 0.94)';
  ctx.fillRect(left, top, w, h * 1.8);
  ctx.fillStyle = '#f3e6c6';
  ctx.textAlign = 'center';
  ctx.fillText(pointed.name, left + w / 2, top + h * 1.24);
}

// Dónde está Maren en el mapa, de 0 a 1 (null bajo tierra): de ahí sale la mira del mando
export function meOnMap({ player }) {
  return inDungeon(player.pos.x) ? null : onMap(player.pos.x, player.pos.z, 1);
}

// Punto del dibujo que hay bajo el ratón (o bajo la mira del mando)
function mouseOn(c, e) {
  const r = c.getBoundingClientRect();
  const k = SIZE / c.clientWidth;
  return [(e.clientX - r.left - c.clientLeft) * k, (e.clientY - r.top - c.clientTop) * k];
}

// Sitio de la isla que hay bajo el ratón, para marcarlo. Cerca de un lugar que sale en el mapa, ese lugar
const SNAP = 13;
export function spotAtPoint(game, e) {
  const { flags } = game.session;
  if (inDungeon(game.player.pos.x)) return null;
  const c = $('map-canvas');
  const [mx, my] = mouseOn(c, e);
  const x = (mx / SIZE) * SPAN - SPAN / 2;
  const z = (my / SIZE) * SPAN - SPAN / 2;
  const near = thingAt(flags, mx, my, SNAP);
  return near ? { x: near.x, z: near.z } : { x, z };
}

// Lo que sale dibujado en el mapa cerca de ese punto: { id, name, x, z, fire }. Lo que falta por pisar no dice su nombre
function thingAt(flags, mx, my, reach) {
  const things = [
    ...PLACES.filter((p) => flags.has(placeFlag(p)) || flags.has('catalejo')).map((p) => ({ id: p.id, name: flags.has(placeFlag(p)) ? p.name : 'Sin explorar', x: p.x, z: p.z })),
    ...sites(flags).map((r) => ({ id: r.name, name: r.seen ? '' /* ya se lee al lado */ : r.home ? 'Un caserío sin visitar' : 'Sin explorar', x: r.x, z: r.z })),
  ];
  let best = null;
  for (const t of things) {
    const [x, y] = onMap(t.x, t.z, SIZE);
    const d = Math.hypot(mx - x, my - y);
    if (d < reach) { best = t; reach = d; }
  }
  return best;
}
export function thingAtPoint(game, e) {
  if (inDungeon(game.player.pos.x)) return null;
  const id = fireAtPoint(game, e);
  if (id) { const f = CAMPFIRES.find((q) => q.id === id); return { id, name: `Viajar a: ${f.name}`, x: f.x, z: f.z, fire: true }; }
  return thingAt(game.session.flags, ...mouseOn($('map-canvas'), e), 17);
}

// ¿Se ha pinchado en la marca propia? (se quita)
export function onMyMark(game, e) {
  const at = game.marks.mine;
  if (!at || inDungeon(game.player.pos.x)) return false;
  const c = $('map-canvas');
  const [mx, my] = mouseOn(c, e);
  const [x, y] = onMap(at.x, at.z, SIZE);
  return Math.hypot(mx - x, my - (y - 12)) < 20;
}

// Hoguera encendida que hay bajo el ratón en el mapa (o null)
export function fireAtPoint(game, e) {
  const { session, player } = game;
  if (inDungeon(player.pos.x)) return null;
  const c = $('map-canvas');
  const [mx, my] = mouseOn(c, e);
  let best = null;
  let bestD = 24;
  for (const f of CAMPFIRES) {
    if (!isLit(f, session.flags)) continue;
    const [x, y] = onMap(f.x, f.z, SIZE);
    const d = Math.hypot(mx - x, my - y);
    if (d < bestD) { best = f.id; bestD = d; }
  }
  return best;
}

// Los sitios con nombre que salen en el mapa. home: caserío · area: zona ancha (sin dibujo: solo el nombre)
const HOMES = new Set(HAMLETS.map((h) => h.name));
const VILLAGE = 'Aldea de Halmar';
function sites(flags, all = false) {
  return WORLD.regions.filter((r) => !r.area).map((r) => ({
    ...r, home: HOMES.has(r.name), seen: all || r.name === VILLAGE || flags.has(`visto:${r.name}`), trial: CHALLENGES.find((c) => c.place === r.name),
  })).filter((r) => r.seen || !r.hidden || flags.has(r.hidden));
}
const around = (x, y, r, up = r) => ({ x0: x - r, x1: x + r, y0: y - up, y1: y + r });

// Los dibujos de los sitios y, encima, sus nombres donde no estorben. blocked: lo demás que no hay que tapar
function drawNames(ctx, at, s, blocked, all = false, goal = null) {
  const points = [];
  const measure = (text, px, style = 'italic') => { ctx.font = `${style} ${px}px Georgia, serif`; return { w: ctx.measureText(text).width + 6, h: px * 1.12 }; };
  const small = all ? 18 : 14 * unit;
  for (const r of sites(s.flags, all)) {
    const [x, y] = at(r.x, r.z);
    const main = r.name === VILLAGE;
    if (r.home) house(ctx, x, y, r.seen);
    else if (!r.seen && goal && Math.hypot(goal.x - r.x, goal.z - r.z) < 12) { /* ya lo señala el objetivo */ }
    else if (!r.seen) label(ctx, '?', x, y + 6 * unit, 18 * unit, '#5c4934', 'bold');
    else if (r.trial) chestMark(ctx, x, y, s.flags.has(chestFlag(r.trial)));
    else if (!main && !all) dot(ctx, x, y);
    blocked.push(around(x, y, 12));
    if (r.seen) points.push({ text: r.name, x, y, gap: 13, px: main ? small * 1.15 : small, style: main ? 'bold italic' : 'italic', ...measure(r.name, main ? small * 1.15 : small, main ? 'bold italic' : 'italic') });
  }
  const areas = WORLD.regions.filter((r) => r.area && (all || s.flags.has(`visto:${r.name}`))).sort((a, b) => b.r - a.r).map((r) => {
    const [x, y] = at(r.x, r.z);
    const px = r.r > 100 ? small * 1.2 : small;
    return { text: r.name, x, y, px, reach: (r.r / SPAN) * SIZE, wide: true, ...measure(r.name, px) };
  });
  for (const l of placeLabels(points, areas, blocked, SIZE)) label(ctx, l.text, l.x, l.y + l.px * 0.32, l.px, l.wide ? '#6b4d33' : INK, l.style);
}

// Leyenda, en el mar del noroeste: solo lo que ya sale en el mapa
function drawLegend(ctx, s, goal) {
  const { flags } = s;
  const all = sites(flags);
  const rows = [
    [goal, 'Tu objetivo', (x, y) => { ctx.save(); ctx.translate(x, y); ctx.scale(0.6, 0.6); rhomb(ctx, 0, 0); ctx.restore(); }],
    [true, 'Caserío', (x, y) => house(ctx, x, y, true)],
    [all.some((r) => r.home && !r.seen), 'Caserío sin visitar', (x, y) => house(ctx, x, y, false)],
    [all.some((r) => !r.home && !r.seen), 'Sin explorar', (x, y) => label(ctx, '?', x, y + 6 * unit, 18 * unit, '#5c4934', 'bold')],
    [true, 'Hoguera: se viaja a ella', (x, y) => { flame(ctx, x, y + 1, 1.15, '#fff4dc'); flame(ctx, x, y + 1, 0.9, '#d8531f'); }],
    [all.some((r) => r.trial && r.seen && !flags.has(chestFlag(r.trial))), 'Prueba pendiente', (x, y) => chestMark(ctx, x, y, false)],
    [PLACES.some((p) => flags.has(placeFlag(p)) && !flags.has(placeChestFlag(p))), 'Cofre sin abrir', (x, y) => cache(ctx, x, y, false)],
  ].filter(([on]) => on);
  const step = Math.max(31, 20 * unit);
  ctx.fillStyle = 'rgba(206, 194, 166, 0.88)';
  ctx.fillRect(14, 14, 42 + 158 * unit, rows.length * step + 14);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(14, 14, 42 + 158 * unit, rows.length * step + 14);
  rows.forEach(([, text, draw], i) => {
    const y = 21 + step * (i + 0.5);
    draw(36, y);
    ctx.font = `${13 * unit}px Georgia, serif`;
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.fillText(text, 56, y + 4.5 * unit);
  });
}

// El norte, arriba a la derecha: las pistas hablan de norte y de oeste
function drawNorth(ctx) {
  const [x, y] = [SIZE - 48, 74];
  for (const [side, color] of [[-1, INK], [1, '#cec2a6']]) {
    ctx.beginPath();
    ctx.moveTo(x, y - 26); ctx.lineTo(x + side * 11, y + 16); ctx.lineTo(x, y + 8);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  label(ctx, 'N', x, y - 32, 15 * unit, INK, 'bold');
}

// El papel con los caminos, en un cuadrado de ese tamaño. Devuelve dónde cae cada punto de la isla
function drawLand(ctx, size) {
  drawPaper();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(paper, 0, 0, size, size);
  const at = (x, z) => onMap(x, z, size);
  ctx.strokeStyle = 'rgba(110, 74, 42, 0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  for (const road of [...WORLD.roads, ...LANES, VOLCANO.trail]) {
    ctx.beginPath();
    for (const [x, z] of road) ctx.lineTo(...at(x, z));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  return at;
}

// La isla sin nadie en ella y con todos los nombres: para la carta terminada (chart.js).
// under(at): lo que se dibuja debajo de los nombres
export function drawWholeIsland(ctx, size, s, under) {
  const at = drawLand(ctx, size);
  drawPlaces(ctx, at, s);
  under(at);
  drawNames(ctx, at, s, PLACES.map((p) => around(...at(p.x, p.z), 6)), true);
}

function drawIsland(ctx, size, s, goal) {
  const at = drawLand(ctx, size);
  if (s.flags.has('catalejo')) drawTreasures(ctx, at, s);
  drawPlaces(ctx, at, s);
  const people = [...s.players.values()].map((p) => [p, inDungeon(p.pos.x) ? cryptAt(p.pos.z).entrance : p.pos]);
  const flags = [...s.marks].map(([id, m]) => [s.players.get(id), m]).filter(([who]) => who);
  // lo que no debe quedar debajo de un nombre
  const blocked = [
    ...PLACES.filter((p) => s.flags.has(placeFlag(p)) || s.flags.has('catalejo')).map((p) => around(...at(p.x, p.z), 7)),
    ...CAMPFIRES.filter((f) => isLit(f, s.flags) || s.flags.has(placeFlag(f.place))).map((f) => around(...at(f.x, f.z), 13, 22)),
    ...people.map(([p, pos]) => around(...at(pos.x, pos.z), 17)),
    ...flags.map(([, m]) => { const [x, y] = at(m.x, m.z); return { x0: x - 3, x1: x + 25, y0: y - 34, y1: y + 2 }; }),
  ];
  if (goal) { const [x, y] = at(goal.x, goal.z); blocked.push({ x0: x - 18, x1: x + 18, y0: y - PIN - 18, y1: y + 2 }); }
  drawNames(ctx, at, s, blocked, false, goal);
  drawFireMarks(ctx, size, s);
  for (const [who, m] of flags) pennant(ctx, ...at(m.x, m.z), LOOKS[who.look ?? 0].color, who.id === s.me.id ? '' : who.name);
  for (const [p, pos] of people) person(ctx, p, ...at(pos.x, pos.z), p.id === s.me.id);
  if (goal) goalPin(ctx, ...at(goal.x, goal.z));
  drawLegend(ctx, s, goal);
  drawNorth(ctx);
  drawPointed(ctx, size);
}

function drawCrypt(ctx, size, s, goal) {
  const crypt = cryptAt(s.me.pos.z);
  const mine = (o) => inDungeon(o.x) && cryptAt(o.z) === crypt;
  ctx.fillStyle = '#9d9078';
  ctx.fillRect(0, 0, size, size);
  const x0 = 1965;
  const z0 = Math.min(...crypt.rooms.map((r) => r.z0)) - 4;
  const k = size / 95;
  const at = (x, z) => [(x - x0) * k + 60, (z - z0) * k];
  for (const r of crypt.rooms) {
    const seen = s.flags.has(`visto:${r.name}`);
    const [x, y] = at(r.x0, r.z0);
    ctx.fillStyle = seen ? '#c2b596' : 'rgba(60, 48, 36, 0.2)';
    ctx.fillRect(x, y, (r.x1 - r.x0) * k, (r.z1 - r.z0) * k);
    ctx.strokeStyle = seen ? INK : 'rgba(74, 53, 36, 0.3)';
    ctx.lineWidth = 4;
    ctx.strokeRect(x, y, (r.x1 - r.x0) * k, (r.z1 - r.z0) * k);
    label(ctx, seen ? r.name : '?', x + ((r.x1 - r.x0) * k) / 2, y + 10 + 15 * unit, 14 * unit);
  }
  for (const d of D.doors.filter(mine)) {
    const [x, y] = at(d.x, d.z);
    ctx.fillStyle = !d.flag || s.flags.has(d.flag) ? '#c2b596' : d.key ? '#b5652f' : '#5f5c60';
    const [w, h] = d.dir === 'ns' ? [3 * k, 8] : [8, 3 * k];
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    if (!d.flag || s.flags.has(d.flag)) continue;
    // cerrada: un aspa; con llave, su cerradura. Que no lo diga solo el color
    ctx.beginPath();
    if (d.key) { ctx.arc(x, y - 3, 7, 0, Math.PI * 2); ctx.rect(x - 3, y, 6, 12); ctx.fillStyle = INK; ctx.fill(); } else {
      ctx.moveTo(x - 7, y - 7); ctx.lineTo(x + 7, y + 7); ctx.moveTo(x + 7, y - 7); ctx.lineTo(x - 7, y + 7);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    }
  }
  for (const c of D.chests.filter(mine)) {
    if (s.flags.has(`cofre:${c.id}`) || (c.need && !s.flags.has(c.need)) || !D.rooms.some((r) => s.flags.has(`visto:${r.name}`) && c.x > r.x0 && c.x < r.x1 && c.z > r.z0 && c.z < r.z1)) continue;
    const [x, y] = at(c.x, c.z);
    ctx.fillStyle = '#c98a2b';
    ctx.fillRect(x - 7, y - 5, 14, 10);
  }
  if (goal && mine(goal)) goalPin(ctx, ...at(goal.x, goal.z));
  for (const p of s.players.values()) if (mine(p.pos)) person(ctx, p, ...at(p.pos.x, p.pos.z), p.id === s.me.id);
}

// Lista de misiones, a la derecha del mapa. Solo se rehace si cambia algo: si no, se perdería el botón elegido
let written = '';
function writeQuests(game, goal) {
  const { marks } = game;
  const rows = [];
  listQuests(game, goal, (...row) => rows.push(row));
  const key = JSON.stringify([rows, marks.quest?.id]);
  if (key === written) return;
  written = key;
  const list = $('quest-list');
  const chosen = document.activeElement?.dataset?.quest;
  list.replaceChildren();
  for (const [title, body, state = '', quest = null, where = ''] of rows) {
    const el = document.createElement('div');
    el.className = `quest-item ${state}`;
    const h = document.createElement('b');
    h.textContent = title;
    const t = document.createElement('p');
    t.textContent = body;
    el.append(h, t);
    if (where) { const w = document.createElement('small'); w.textContent = where; el.append(w); }
    if (quest) {
      const on = marks.quest?.id === quest;
      const b = document.createElement('button');
      b.textContent = on ? 'Dejar de señalar' : 'Señalar';
      b.dataset.quest = quest;
      b.setAttribute('aria-label', `${b.textContent}: ${title}`);
      if (on) el.classList.add('followed');
      el.append(b);
    }
    list.append(el);
  }
  if (chosen) list.querySelector(`[data-quest="${chosen}"]`)?.focus();
}

// «a 110 m, al norte». Bajo tierra manda el plano: no se dice
const WINDS = ['al norte', 'al noreste', 'al este', 'al sureste', 'al sur', 'al suroeste', 'al oeste', 'al noroeste'];
export function whereabouts(from, to) {
  if (!to || inDungeon(from.x) || inDungeon(to.x)) return '';
  const d = Math.hypot(to.x - from.x, to.z - from.z);
  if (d < 15) return 'Aquí al lado';
  const turn = Math.round(Math.atan2(to.x - from.x, from.z - to.z) / (Math.PI / 4));
  return `A ${Math.round(d / 10) * 10} m, ${WINDS[(turn + 8) % 8]}`;
}

// Cada fila: título, texto, estado, qué encargo es (si se puede señalar) y hacia dónde queda.
// Primero la historia, luego lo que ya se puede cobrar, lo que está a medias y, al final, lo hecho
function listQuests(game, goal, add) {
  const { session: s, hints, player: { pos } } = game;
  const step = mainStep(s);
  const last = lastStep(s);
  add('Los faros apagados', step ? `${step.text}.${hints.helping ? ` ${named(step.help)}.` : ''}` : 'Terminada: los dos faros arden.', step ? 'main' : 'done', null, step ? whereabouts(pos, goal) : '');
  if (last) add('La carta de Halmar', `${last.text}.`, 'main', null, whereabouts(pos, goal));
  const open = ALL_QUESTS.map((q) => ({ q, st: sideState(q, s) })).filter(({ st }) => st === 'listo' || st === 'activo').sort((a, b) => (a.st === 'activo') - (b.st === 'activo'));
  for (const { q, st } of open) {
    const spots = game.marks.quest === q ? [game.marks.target] : sideSpots(q, s);
    const near = spots.map((t) => game.marks.whereIs(t)).filter(Boolean).sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z))[0];
    const where = whereabouts(pos, near);
    if (st === 'listo') add(q.name, `Cumplido. Vuelve a hablar con ${NPCS.find((n) => n.id === q.giver).name}.`, 'ready', q.id, where);
    else add(q.name, `${q.text}. ${sideProgress(q, s)}`, '', q.id, where);
  }
  const read = notesRead(s);
  if (read) add('Notas de las criptas', `Has leído ${read} de ${NOTES.length}.`, read === NOTES.length ? 'done' : '');
  const heard = notesRead(s, ISLAND_NOTES);
  if (heard) add('Notas de la isla', `Has leído ${heard} de ${ISLAND_NOTES.length}.`, heard === ISLAND_NOTES.length ? 'done' : '');
  const found = placesFound(s);
  const rest = found === PLACES.length ? '' : s.flags.has('catalejo') ? ' Los que faltan salen en el mapa, más tenues.'
    : s.flags.has('poniente') ? ' El catalejo de la Torre de los Caídos enseña dónde están los demás.' : '';
  if (found) add('Lugares de la isla', `Has encontrado ${found} de ${PLACES.length} y abierto ${cachesOpen(s)} cofres.${rest}`, cachesOpen(s) === PLACES.length ? 'done' : '');
  const mine = CHALLENGES.filter((c) => s.flags.has(chestFlag(c))).map((c) => c.prize.name);
  if (mine.length) add('Reliquias', mine.join(' · '));
  if (s.flags.has(MEMORY_NEEDS)) {
    const best = MEMORY_IDS.filter((id) => s.memory.best[id]).map((id) => `${MEMORIES[id].name}: ${bestMark(s.memory, id)}`);
    add('Los recuerdos', `Arde una vela en la cámara de cada jefe: ante ella se le vuelve a plantar cara.${best.length ? ` Mejores marcas · ${best.join(' · ')}` : ''}`, best.length === MEMORY_IDS.length ? 'done' : '');
  }
  const done = ALL_QUESTS.filter((q) => sideState(q, s) === 'hecho').map((q) => q.name);
  if (done.length) add('Encargos hechos', done.join(' · '), 'done');
}

export function drawMap(game) {
  const canvas = $('map-canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { session, player } = game;
  const goal = game.whereNext();
  const shown = canvas.clientWidth || SIZE;
  const sharp = Math.min(1800, Math.round(shown * (globalThis.devicePixelRatio || 1)));
  if (canvas.width !== sharp) canvas.width = canvas.height = sharp;
  ctx.setTransform(sharp / SIZE, 0, 0, sharp / SIZE, 0, 0);
  unit = (SIZE / shown) * Math.max(1, Math.min(1.25, shown / 780)) * (1 + (settings.text - 1) * 0.7); // en pantallas grandes, algo mayores. Más grandes no caben los nombres
  const below = inDungeon(player.pos.x);
  (below ? drawCrypt : drawIsland)(ctx, SIZE, session, goal);
  $('map-place').textContent = below ? cryptAt(player.pos.z).name : regionAt(player.pos.x, player.pos.z);
  canvas.classList.toggle('crypt', below);
  const how = usingPad() ? `Lleva la mira con el stick y pulsa ${actionName('jump')}` : 'Pincha en el mapa';
  $('mark-note').textContent = below ? '' : `${how} para poner una marca${session.online ? ': la ve todo el grupo' : ''}. Otra vez en ella, para quitarla.`;
  writeQuests(game, goal);
}
