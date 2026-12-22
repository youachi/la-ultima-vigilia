// Efectos de sonido sintetizados con la Web Audio API: no hay archivos de audio.
// Cada sonido se construye con osciladores (tonos) y ruido filtrado.
//
// Todos los de "sfx" aceptan un volumen de 0 a 1: el juego lo baja con la distancia.
// El recorrido del sonido es:  sonido -> efectos o música -> general -> limitador -> altavoces

import { onSettings } from './settings.js';

let ctx = null;
let noiseBuffer = null;
const bus = { master: null, effects: null, music: null };
let volumes = null;
const readyCallbacks = [];

function applyVolumes() {
  if (!ctx || !volumes) return;
  const t = ctx.currentTime;
  bus.master.gain.setTargetAtTime(volumes.volume * 0.7, t, 0.03);
  bus.effects.gain.setTargetAtTime(volumes.effects, t, 0.03);
  bus.music.gain.setTargetAtTime(volumes.music, t, 0.03);
}
onSettings((s) => { volumes = s; applyVolumes(); });

// El navegador no deja reproducir sonido hasta que el jugador pulsa algo
export function initAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    const limiter = ctx.createDynamicsCompressor(); // evita que muchos golpes juntos saturen
    limiter.threshold.value = -12;
    limiter.connect(ctx.destination);
    for (const k of Object.keys(bus)) {
      bus[k] = ctx.createGain();
      bus[k].gain.value = 0;
      bus[k].connect(k === 'master' ? limiter : bus.master);
    }
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    applyVolumes();
    for (const fn of readyCallbacks) fn({ ctx, out: bus.music, noise: noiseBuffer });
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export const onAudioReady = (fn) => readyCallbacks.push(fn);

function tone({ freq, to = freq, dur = 0.1, type = 'square', vol = 0.15, delay = 0, attack = 0 }) {
  if (!ctx || vol < 0.002) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t0 + dur);
  if (attack) {
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  } else gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(bus.effects);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.1, vol = 0.2, freq = 1500, to = freq, delay = 0, type = 'bandpass', q = 1 }) {
  if (!ctx || vol < 0.002) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freq, t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t0 + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(gain).connect(bus.effects);
  src.start(t0, Math.random());
  src.stop(t0 + dur + 0.02);
}

// varias notas seguidas
const notes = (list, step, opts) => list.forEach((f, i) => tone({ freq: f, delay: i * step, ...opts }));
// un poco distinto cada vez: así los golpes repetidos no suenan a máquina
const vary = (f) => f * (0.93 + Math.random() * 0.14);

export const sfx = {
  // ---- jugador ----
  sword: (v = 1) => noise({ dur: 0.16, vol: 0.35 * v, freq: vary(3500), to: 900 }),
  jump: (v = 1) => tone({ freq: 220, to: 420, dur: 0.1, type: 'triangle', vol: 0.08 * v }),
  roll: (v = 1) => noise({ dur: 0.3, vol: 0.22 * v, freq: 500, to: 1400 }),
  step: (v = 1) => noise({ dur: 0.07, vol: 0.09 * v, freq: vary(700), to: 250, type: 'lowpass' }),
  flap: (v = 1) => {
    noise({ dur: 0.2, vol: 0.2 * v, freq: 900, to: 2600 });
    tone({ freq: 420, to: 760, dur: 0.14, type: 'triangle', vol: 0.09 * v });
  },
  splash: (v = 1) => noise({ dur: 0.4, vol: 0.3 * v, freq: 900, to: 300, type: 'lowpass' }),
  tired: (v = 1) => notes([330, 262], 0.12, { dur: 0.15, type: 'triangle', vol: 0.12 * v }),
  bow: (v = 1) => {
    tone({ freq: 320, to: 90, dur: 0.12, type: 'triangle', vol: 0.22 * v });
    noise({ dur: 0.18, vol: 0.2 * v, freq: 4200, to: 1400 });
  },
  bomb: (v = 1) => noise({ dur: 0.5, vol: 0.08 * v, freq: 6000, to: 5000, q: 3 }),
  empty: (v = 1) => tone({ freq: 160, to: 120, dur: 0.09, vol: 0.08 * v }),
  hurt: (v = 1) => {
    tone({ freq: 380, to: 90, dur: 0.25, type: 'sawtooth', vol: 0.14 * v });
    tone({ freq: 190, to: 60, dur: 0.25, type: 'square', vol: 0.07 * v });
  },
  down: (v = 1) => notes([392, 330, 262], 0.14, { dur: 0.2, type: 'triangle', vol: 0.18 * v }),
  revived: (v = 1) => notes([392, 523, 659, 784], 0.08, { dur: 0.16, type: 'triangle', vol: 0.18 * v }),
  death: () => [523, 440, 349, 262].forEach((f, i) => tone({ freq: f, to: f * 0.95, dur: 0.22, type: 'triangle', vol: 0.2, delay: i * 0.18 })),

  // ---- combate ----
  hit: (v = 1) => {
    tone({ freq: vary(240), to: 110, dur: 0.1, type: 'square', vol: 0.16 * v });
    noise({ dur: 0.07, vol: 0.3 * v, freq: 2200 });
  },
  heavy: (v = 1) => {
    tone({ freq: 150, to: 45, dur: 0.22, type: 'square', vol: 0.2 * v });
    noise({ dur: 0.14, vol: 0.4 * v, freq: 1400, to: 300 });
  },
  clink: (v = 1) => {
    tone({ freq: vary(2300), to: 2100, dur: 0.16, type: 'triangle', vol: 0.14 * v });
    tone({ freq: 3450, dur: 0.1, type: 'sine', vol: 0.08 * v });
  },
  enemyDie: (v = 1) => {
    noise({ dur: 0.35, vol: 0.3 * v, freq: 1200, to: 180 });
    tone({ freq: 480, to: 60, dur: 0.3, type: 'triangle', vol: 0.15 * v });
  },
  spit: (v = 1) => tone({ freq: 180, to: 520, dur: 0.14, type: 'sine', vol: 0.2 * v }),
  pop: (v = 1) => noise({ dur: 0.12, vol: 0.18 * v, freq: 1800, to: 600 }),
  thud: (v = 1) => tone({ freq: 210, to: 90, dur: 0.07, type: 'square', vol: 0.1 * v }),
  boom: (v = 1) => {
    noise({ dur: 0.9, vol: 0.9 * v, freq: 900, to: 60, type: 'lowpass' });
    tone({ freq: 110, to: 28, dur: 0.6, type: 'sine', vol: 0.6 * v });
  },
  roar: (v = 1) => {
    tone({ freq: 95, to: 48, dur: 1.3, type: 'sawtooth', vol: 0.3 * v, attack: 0.15 });
    tone({ freq: 142, to: 61, dur: 1.2, type: 'sawtooth', vol: 0.18 * v, attack: 0.2 });
    noise({ dur: 1.3, vol: 0.35 * v, freq: 500, to: 160, type: 'lowpass' });
  },
  charge: (v = 1) => noise({ dur: 0.8, vol: 0.4 * v, freq: 250, to: 900, type: 'lowpass' }),

  // ---- retos de la isla ----
  // campana: varios tonos que no son múltiplos exactos, y por eso suena a metal
  bell: (i = 0, v = 1) => {
    const f = [392, 440, 523, 587][i % 4];
    [[1, 1.8, 0.16], [2.01, 1.3, 0.1], [2.76, 0.9, 0.07], [5.4, 0.4, 0.04]].forEach(([k, dur, vol]) => tone({ freq: f * k, dur, type: 'sine', vol: vol * v }));
    noise({ dur: 0.05, vol: 0.12 * v, freq: 3200 });
  },
  // cada piedra, su nota (escala de cinco notas: nunca suena mal)
  stone: (i = 0, v = 1) => {
    const f = [196, 220, 262, 294, 349, 392, 440, 523][i % 8];
    tone({ freq: f, dur: 0.75, type: 'triangle', vol: 0.24 * v, attack: 0.01 });
    tone({ freq: f * 2, dur: 0.5, type: 'sine', vol: 0.1 * v, attack: 0.01 });
  },
  wrong: (v = 1) => notes([207, 196, 139], 0.13, { dur: 0.22, type: 'sawtooth', vol: 0.12 * v }),
  solved: (v = 1) => notes([392, 523, 659, 784, 1046, 1318], 0.09, { dur: 0.4, type: 'triangle', vol: 0.17 * v, attack: 0.01 }),
  echo: (v = 1) => {
    tone({ freq: 660, to: 330, dur: 0.5, type: 'sine', vol: 0.2 * v });
    tone({ freq: 990, to: 495, dur: 0.4, type: 'sine', vol: 0.1 * v, delay: 0.05 });
  },
  bubbles: (v = 1) => [0, 0.1, 0.19, 0.3].forEach((d, i) => tone({ freq: 260 + i * 70, to: 520 + i * 90, dur: 0.07, type: 'sine', vol: 0.12 * v, delay: d })),

  // ---- cosas ----
  coin: (v = 1) => {
    tone({ freq: 1046, dur: 0.06, type: 'square', vol: 0.09 * v });
    tone({ freq: 1568, dur: 0.18, type: 'square', vol: 0.09 * v, delay: 0.06 });
  },
  heart: (v = 1) => notes([523, 659, 784], 0.07, { dur: 0.1, type: 'triangle', vol: 0.2 * v }),
  light: () => notes([523, 659, 784, 988, 1175, 1568], 0.11, { dur: 0.5, type: 'sine', vol: 0.16, attack: 0.02 }),
  chest: () => {
    noise({ dur: 0.3, vol: 0.2, freq: 400, to: 900 });
    notes([392, 494, 587, 784, 988], 0.11, { dur: 0.24, type: 'triangle', vol: 0.18, attack: 0.01 });
  },
  open: (v = 1) => {
    noise({ dur: 0.9, vol: 0.35 * v, freq: 180, to: 320, type: 'lowpass' });
    notes([587, 784], 0.12, { dur: 0.2, type: 'triangle', vol: 0.1 * v });
  },
  locked: () => notes([180, 150], 0.09, { dur: 0.08, vol: 0.12 }),
  lever: (v = 1) => notes([240, 320], 0.07, { dur: 0.06, vol: 0.12 * v }),
  push: (v = 1) => noise({ dur: 0.45, vol: 0.4 * v, freq: 260, to: 180, type: 'lowpass' }),
  torch: (v = 1) => noise({ dur: 0.5, vol: 0.3 * v, freq: 700, to: 2200 }),
  stairs: () => [0, 0.16, 0.32].forEach((d) => noise({ dur: 0.12, vol: 0.22, freq: 420, to: 160, type: 'lowpass', delay: d })),
  quest: () => notes([659, 784, 1046], 0.09, { dur: 0.3, type: 'sine', vol: 0.12, attack: 0.01 }),

  // ---- interfaz ----
  talkOpen: () => notes([660, 880], 0.06, { dur: 0.08, type: 'triangle', vol: 0.1 }),
  talkBlip: () => tone({ freq: 520 + Math.random() * 120, dur: 0.035, type: 'square', vol: 0.025 }),
  talkNext: () => tone({ freq: 740, dur: 0.05, type: 'triangle', vol: 0.08 }),
  select: () => tone({ freq: 620, to: 700, dur: 0.05, type: 'triangle', vol: 0.1 }),
  lock: () => tone({ freq: 900, to: 1300, dur: 0.07, type: 'sine', vol: 0.1 }),
  saved: () => notes([784, 1046], 0.08, { dur: 0.1, type: 'sine', vol: 0.06 }),
  start: () => notes([392, 523, 659, 784], 0.09, { dur: 0.14, type: 'square', vol: 0.08 }),
};
