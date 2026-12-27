// El mapa que dibuja Maren (tecla M): la isla en papel, los sitios que ya habéis visitado, el
// objetivo y los compañeros. En la cripta enseña el plano de las salas descubiertas.

import { WORLD } from './sim/world-data.js';
import { NPCS } from './sim/npcs-data.js';
import { NOTES, ISLAND_NOTES, notesRead } from './sim/notes-data.js';
import { PLACES, placeFlag, placeChestFlag } from './sim/places-data.js';
import { placesFound, cachesOpen } from './sim/places.js';
import { terrainHeight, slopeAt, regionAt } from './sim/terrain.js';
import { DUNGEON as D, inDungeon, cryptAt } from './sim/dungeon-data.js';
import { mainStep, SIDE_QUESTS, sideState, sideProgress } from './sim/quests-data.js';
import { CHALLENGES, chestFlag } from './sim/challenges-data.js';
import { LOOKS } from './looks.js';
import { CAMPFIRES, isLit } from './sim/campfires.js';

const RES = 360;        // puntos por lado del dibujo del relieve
const SPAN = 1320;      // metros que abarca el mapa
const $ = (id) => document.getElementById(id);
let paper = null;       // el relieve se dibuja una sola vez, la primera vez que se abre

function drawPaper() {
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
        if (h > 80) [r, g, b] = [206, 204, 198];           // nieve
        else if (WORLD.forests.some((f) => Math.hypot(x - f.x, z - f.z) < f.r)) [r, g, b] = [124, 126, 98];
        r *= light; g *= light; b *= light;
      }
      const n = ((i * 7919 + j * 104729) % 13) - 6;        // grano del papel
      const k = (j * RES + i) * 4;
      img.data[k] = r + n; img.data[k + 1] = g + n; img.data[k + 2] = b + n; img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

const INK = '#2a2019';

function label(ctx, text, x, y, size = 15, color = INK) {
  ctx.font = `italic ${size}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(188, 176, 150, 0.85)';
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
  if (!me) label(ctx, p.name, x, y + 32, 20);
}

function star(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.4, 1.4);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 5 : 12;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#d9713f';
  ctx.strokeStyle = '#fff4dc';
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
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
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.fillStyle = s.flags.has(placeChestFlag(p)) ? 'rgba(188, 176, 150, 0.9)' : '#c98a2b';
    ctx.fillRect(x - 5, y - 5, 10, 10);
    ctx.strokeRect(x - 5, y - 5, 10, 10);
  }
  ctx.globalAlpha = 1;
}

// Hogueras: con llama las encendidas (se puede viajar a ellas); en gris, las que habéis visto apagadas
let pointed = null; // la elegida con el ratón o con los botones: se escribe su nombre
export const pointFire = (id) => { pointed = id; };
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
    const k = lit && f.id === pointed ? 1.7 : 1.15;
    flame(ctx, x, y - 4, k * 1.25, lit ? '#fff4dc' : INK);
    flame(ctx, x, y - 4, k, lit ? '#d8531f' : '#8f8673');
    if (lit) flame(ctx, x, y - 1, k * 0.5, '#ffc861');
  }
  const f = CAMPFIRES.find((q) => q.id === pointed);
  if (f) { const [x, y] = onMap(f.x, f.z, size); label(ctx, f.name, x, y + 34, 22); }
}

// Hoguera encendida que hay bajo el ratón en el mapa (o null)
export function fireAtPoint(game, e) {
  const { session, player } = game;
  if (inDungeon(player.pos.x)) return null;
  const c = $('map-canvas');
  const r = c.getBoundingClientRect();
  const k = c.width / c.clientWidth;
  const mx = (e.clientX - r.left - c.clientLeft) * k;
  const my = (e.clientY - r.top - c.clientTop) * k;
  let best = null;
  let bestD = 24;
  for (const f of CAMPFIRES) {
    if (!isLit(f, session.flags)) continue;
    const [x, y] = onMap(f.x, f.z, c.width);
    const d = Math.hypot(mx - x, my - y);
    if (d < bestD) { best = f.id; bestD = d; }
  }
  return best;
}

// Los nombres de los sitios. Si dos se pisan, el segundo se aparta hacia arriba o hacia abajo; los
// sitios pequeños eligen primero. Los que tienen una prueba llevan su cofre al lado del nombre.
const SHIFTS = [0, 22, -22, 44, -44, 66, -66, 88, -88];
function drawNames(ctx, at, s) {
  const taken = [];
  const free = (b) => taken.every((o) => b.x1 < o.x0 || b.x0 > o.x1 || b.y1 < o.y0 || b.y0 > o.y1);
  for (const r of [...WORLD.regions].sort((a, b) => a.r - b.r)) {
    const [x, y] = at(r.x, r.z);
    if (!s.flags.has(`visto:${r.name}`) && r.name !== 'Aldea de Halmar') {
      if (r.r < 100 && (!r.hidden || s.flags.has(r.hidden))) label(ctx, '?', x, y + 8, 26, '#5c4934');
      continue;
    }
    const size = r.r > 100 ? 23 : 19;
    ctx.font = `italic ${size}px Georgia, serif`;
    const c = CHALLENGES.find((q) => q.place === r.name);
    const half = ctx.measureText(r.name).width / 2 + 3;
    const box = (dy) => ({ x0: x - half - (c ? 30 : 0), x1: x + half, y0: y - 12 + dy - size * 0.8, y1: y - 12 + dy + size * 0.2 });
    const dy = SHIFTS.find((d) => free(box(d))) ?? 0;
    taken.push(box(dy));
    label(ctx, r.name, x, y - 12 + dy, size);
    if (c) chestMark(ctx, x - half - 15, y - 18 + dy, s.flags.has(chestFlag(c)));
  }
}

function drawIsland(ctx, size, s, goal) {
  paper ??= drawPaper();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(paper, 0, 0, size, size);
  const at = (x, z) => onMap(x, z, size);
  ctx.strokeStyle = 'rgba(110, 74, 42, 0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  for (const road of WORLD.roads) {
    ctx.beginPath();
    for (const [x, z] of road) ctx.lineTo(...at(x, z));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  if (s.flags.has('catalejo')) drawTreasures(ctx, at, s);
  drawPlaces(ctx, at, s);
  drawNames(ctx, at, s);
  ctx.fillStyle = INK;
  for (const n of s.npcs) { const [x, y] = at(n.pos.x, n.pos.z); ctx.fillRect(x - 1.5, y - 1.5, 3, 3); }
  drawFireMarks(ctx, size, s);
  if (goal && !inDungeon(goal.x)) star(ctx, ...at(goal.x, goal.z));
  for (const p of s.players.values()) {
    const pos = inDungeon(p.pos.x) ? cryptAt(p.pos.z).entrance : p.pos;
    person(ctx, p, ...at(pos.x, pos.z), p.id === s.me.id);
  }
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
    label(ctx, seen ? r.name : '?', x + ((r.x1 - r.x0) * k) / 2, y + 30, 19);
  }
  for (const d of D.doors.filter(mine)) {
    const [x, y] = at(d.x, d.z);
    ctx.fillStyle = !d.flag || s.flags.has(d.flag) ? '#c2b596' : d.key ? '#b5652f' : '#5f5c60';
    const [w, h] = d.dir === 'ns' ? [3 * k, 8] : [8, 3 * k];
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
  }
  for (const c of D.chests.filter(mine)) {
    if (s.flags.has(`cofre:${c.id}`) || (c.need && !s.flags.has(c.need)) || !D.rooms.some((r) => s.flags.has(`visto:${r.name}`) && c.x > r.x0 && c.x < r.x1 && c.z > r.z0 && c.z < r.z1)) continue;
    const [x, y] = at(c.x, c.z);
    ctx.fillStyle = '#c98a2b';
    ctx.fillRect(x - 7, y - 5, 14, 10);
  }
  if (goal && mine(goal)) star(ctx, ...at(goal.x, goal.z));
  for (const p of s.players.values()) if (mine(p.pos)) person(ctx, p, ...at(p.pos.x, p.pos.z), p.id === s.me.id);
}

// Lista de misiones, a la derecha del mapa
function writeQuests(s, hints) {
  const list = $('quest-list');
  list.replaceChildren();
  const add = (title, body, state = '') => {
    const el = document.createElement('div');
    el.className = `quest-item ${state}`;
    const h = document.createElement('b');
    h.textContent = title;
    const t = document.createElement('p');
    t.textContent = body;
    el.append(h, t);
    list.append(el);
  };
  const step = mainStep(s);
  add('Los faros apagados', step ? `${step.text}.${hints.helping ? ` ${step.help}.` : ''}` : 'Terminada: los dos faros arden.', step ? 'main' : 'done');
  for (const q of SIDE_QUESTS) {
    const st = sideState(q, s);
    if (st === 'oculto') continue;
    const giver = NPCS.find((n) => n.id === q.giver).name;
    if (st === 'hecho') add(q.name, `Hecho. ${q.rewardText}`, 'done');
    else if (st === 'listo') add(q.name, `Cumplido. Vuelve a hablar con ${giver}.`, 'ready');
    else add(q.name, `${q.text}. ${sideProgress(q, s)}`);
  }
  const read = notesRead(s);
  if (read) add('Notas de las criptas', `Has leído ${read} de ${NOTES.length}.`, read === NOTES.length ? 'done' : '');
  const heard = notesRead(s, ISLAND_NOTES);
  if (heard) add('Notas de la isla', `Has leído ${heard} de ${ISLAND_NOTES.length}.`, heard === ISLAND_NOTES.length ? 'done' : '');
  const found = placesFound(s);
  if (found) add('Lugares de la isla', `Has encontrado ${found} de ${PLACES.length} y abierto ${cachesOpen(s)} cofres.`, cachesOpen(s) === PLACES.length ? 'done' : '');
  const mine = CHALLENGES.filter((c) => s.flags.has(chestFlag(c))).map((c) => c.prize.name);
  if (mine.length) add('Reliquias', mine.join(' · '));
}

export function drawMap(game) {
  const canvas = $('map-canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { session, player } = game;
  const goal = mainStep(session) ? game.hints.goal ?? mainStep(session).at : null;
  (inDungeon(player.pos.x) ? drawCrypt : drawIsland)(ctx, canvas.width, session, goal);
  $('map-place').textContent = inDungeon(player.pos.x) ? cryptAt(player.pos.z).name : regionAt(player.pos.x, player.pos.z);
  writeQuests(session, game.hints);
}
