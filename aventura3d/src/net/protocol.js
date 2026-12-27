// El "idioma" entre el navegador y el servidor. Lo usan los dos lados.
//
// Todo va en JSON, pero lo que se envía muchas veces por segundo (órdenes y fotos de la partida)
// va como listas de números, sin nombres, para gastar poca red.

import { BTN } from '../sim/player.js';

export const PROTOCOL = 23;         // si cambia el formato, sube este número
export const MAX_PLAYERS = 4;
export const SNAPSHOT_EVERY = 3;    // una foto cada 3 pasos = 20 por segundo
export const SEND_EVERY = 2;        // el cliente envía órdenes 30 veces por segundo
export const RESUME_SECONDS = 60;   // tiempo para volver a la misma partida tras un corte
export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin letras confusas (I, O, 0, 1)
export const CODE_LENGTH = 5;

const ALL_BUTTONS = Object.values(BTN).reduce((a, b) => a | b, 0);
const r = (v, k) => Math.round(v * k) / k;

// ---------------- Órdenes del jugador ----------------

// Redondea una orden como viajará por la red. El cliente predice con la orden YA redondeada:
// así el servidor, al repetirla, obtiene exactamente lo mismo.
export function encodeCmd(seq, cmd) {
  const aim = Math.atan2(Math.sin(cmd.aim), Math.cos(cmd.aim)); // entre -pi y pi
  return [seq, Math.round(cmd.mx * 100), Math.round(cmd.mz * 100), Math.round(aim * 1000), Math.round(cmd.pitch * 1000), cmd.b & ALL_BUTTONS];
}

// Nunca nos fiamos del cliente: si algo no tiene la forma esperada, null
export function decodeCmd(a) {
  if (!Array.isArray(a) || a.length !== 6) return null;
  for (const v of a) if (!Number.isInteger(v)) return null;
  const [seq, x, z, aim, pitch, b] = a;
  if (seq < 0 || seq > 2 ** 40 || Math.abs(aim) > 3200 || Math.abs(pitch) > 1600 || b < 0 || b > ALL_BUTTONS) return null;
  let mx = x / 100;
  let mz = z / 100;
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; } // nadie empuja más fuerte que el máximo
  return { seq, mx, mz, aim: aim / 1000, pitch: pitch / 1000, b };
}

// ---------------- Jugadores ----------------

const bit = (...v) => v.reduce((n, on, i) => n | (on ? 1 << i : 0), 0);

// Lo que se ve de un jugador
export function encodePlayer(p) {
  const { x, y, z } = p.pos;
  return [
    p.id, r(x, 100), r(y, 100), r(z, 100), r(p.facing, 100), r(p.vy, 10), r(p.speed, 10),
    bit(p.onGround, p.swimming, p.dead, p.away, !!p.talkingTo, p.invuln > 0, p.tired),
    p.hp, p.maxHp, r(p.attackT, 100), p.combo, r(p.rollT, 100), r(p.down, 10), r(p.revive, 100), p.item, r(p.useT, 100),
  ];
}

export function decodePlayer(a) {
  const f = a[7];
  return {
    id: a[0], pos: { x: a[1], y: a[2], z: a[3] }, facing: a[4], vy: a[5], speed: a[6],
    onGround: !!(f & 1), swimming: !!(f & 2), dead: !!(f & 4), away: !!(f & 8), talking: !!(f & 16), blinking: !!(f & 32), tired: !!(f & 64),
    hp: a[8], maxHp: a[9], attackT: a[10], combo: a[11], rollT: a[12], down: a[13], revive: a[14], item: a[15], useT: a[16],
  };
}

// El estado completo del jugador propio, para corregir la predicción
const NUM = ['facing', 'stamina', 'regenWait', 'attackT', 'comboT', 'rollT', 'rollX', 'rollZ', 'useT', 'invuln', 'kbX', 'kbZ', 'down', 'revive'];
const INT = ['hp', 'maxHp', 'combo', 'item', 'arrows', 'bombs'];
const BOOL = ['tired', 'queued', 'dead', 'airJumped'];

export function encodeSelf(p) {
  const { x, y, z } = p.pos;
  return [
    r(x, 1e4), r(y, 1e4), r(z, 1e4), r(p.vy, 1e4), bit(p.onGround, p.swimming),
    ...NUM.map((k) => r(p[k], 1e4)), ...INT.map((k) => p[k]), bit(...BOOL.map((k) => p[k])), p.talkingTo ?? 0,
  ];
}

export function applySelf(p, a) {
  Object.assign(p.body.pos, { x: a[0], y: a[1], z: a[2] });
  p.body.vy = a[3];
  p.body.onGround = !!(a[4] & 1);
  p.body.swimming = !!(a[4] & 2);
  let i = 5;
  for (const k of NUM) p[k] = a[i++];
  for (const k of INT) p[k] = a[i++];
  const f = a[i++];
  BOOL.forEach((k, n) => { p[k] = !!(f & (1 << n)); });
  p.talkingTo = a[i] || null;
}

// ---------------- Lo demás de la partida ----------------

const TYPES = ['slime', 'crab', 'spitter', 'boss', 'vilano', 'rodapiedra', 'candelilla', 'carpa', 'lobo', 'ahogado', 'losero', 'loba', 'enlosador', 'yunque', 'luzverde', 'capitan', 'sira'];
const MODES = ['wander', 'chase', 'windup', 'pinch', 'idle', 'sleep', 'roar', 'slam', 'hover', 'aim', 'charge', 'dazed', 'blink', 'fallen'];
const KINDS = ['coin', 'heart', 'light', 'meat'];
const SHOTS = ['arrow', 'mist', 'bomb'];

export const encodeEnemy = (e) => [
  e.id, TYPES.indexOf(e.type), r(e.pos.x, 100), r(e.pos.y, 100), r(e.pos.z, 100), r(e.facing, 100), MODES.indexOf(e.mode), r(e.modeT, 20),
  bit(e.body.onGround, e.flash > 0) + (e.mantle << 2), r(e.body.vy, 10), r(e.speed, 10), Math.ceil(e.hp), e.maxHp, e.phase ?? 0,
];
export const decodeEnemy = (a) => ({
  id: a[0], type: TYPES[a[1]], pos: { x: a[2], y: a[3], z: a[4] }, facing: a[5], mode: MODES[a[6]], modeT: a[7],
  onGround: !!(a[8] & 1), flash: a[8] & 2 ? 0.2 : 0, mantle: a[8] >> 2, vy: a[9], speed: a[10], hp: a[11], maxHp: a[12], phase: a[13],
});

export const encodeNpc = (n) => [r(n.pos.x, 100), r(n.pos.y, 100), r(n.pos.z, 100), r(n.facing, 100), r(n.speed, 10), n.talking || n.speaking ? 1 : 0];

export const encodeShot = (s) => [s.id, SHOTS.indexOf(s.kind), r(s.pos.x, 100), r(s.pos.y, 100), r(s.pos.z, 100), r(s.v.x, 10), r(s.v.y, 10), r(s.v.z, 10), s.fire ? 1 : 0, r(s.life, 10)];
export const decodeShot = (a) => ({ id: a[0], kind: SHOTS[a[1]], pos: { x: a[2], y: a[3], z: a[4] }, v: { x: a[5], y: a[6], z: a[7] }, fire: !!a[8], life: a[9] });

export const encodePickup = (i) => [i.id, KINDS.indexOf(i.kind), r(i.pos.x, 100), r(i.pos.y, 100), r(i.pos.z, 100), i.life < 3 ? 1 : 0];
export const decodePickup = (a) => ({ id: a[0], kind: KINDS[a[1]], pos: { x: a[2], y: a[3], z: a[4] }, ending: !!a[5] });

// Código de sala a partir de lo que se escriba o se pegue: " ab3de", "AB3DE" o el enlace entero
export function parseCode(text) {
  const t = String(text ?? '');
  return (/[?&]sala=([^&#]*)/i.exec(t)?.[1] ?? t).replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, CODE_LENGTH);
}

// Nombre de jugador: sin caracteres raros, invisibles ni etiquetas, 16 letras como mucho
export function cleanName(name) {
  const n = typeof name === 'string' ? [...name.slice(0, 200).normalize('NFC').replace(/[^\p{L}\p{N} ._-]|\p{Default_Ignorable_Code_Point}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim() : '';
  return n || 'Viajera';
}
