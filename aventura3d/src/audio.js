// Efectos de sonido sintetizados con la Web Audio API: no hay archivos de audio.
// Cada sonido se construye con osciladores (tonos) y ruido filtrado.
//
// Todos los de "sfx" aceptan un volumen de 0 a 1: el juego lo baja con la distancia.
// El recorrido del sonido es:  sonido -> efectos o música -> general -> limitador -> altavoces

import { onSettings } from './settings.js';

let ctx = null;
let noiseBuffer = null;
let rainLoop = null; // la lluvia no para: un solo ruido que sube y baja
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

// Abrir el sonido del ordenador para la página entre 40 y 100 ms: se hace durante la carga. ctx sigue vacío hasta que se
// pulsa algo; si no, lo que sonara antes saldría todo junto al empezar
let opened = null;
export function prepareAudio() { opened ??= new AudioContext(); }

// El navegador no deja reproducir sonido hasta que el jugador pulsa algo
export function initAudio() {
  if (!ctx) {
    prepareAudio();
    ctx = opened;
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

function tone({ freq, to = freq, dur = 0.1, type = 'sine', vol = 0.15, delay = 0, attack = 0 }) {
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

// golpe grave y apagado, como madera o piedra
const knock = (freq, vol, delay = 0) => {
  tone({ freq, to: freq * 0.6, dur: 0.12, type: 'sine', vol, delay });
  noise({ dur: 0.05, vol: vol * 0.7, freq: freq * 5, type: 'lowpass', delay });
};
// campana lejana: notas largas de seno con un armónico que no cuadra del todo
const toll = (list, step, vol, dur = 1.6) => list.forEach((f, i) => {
  tone({ freq: f, dur, type: 'sine', vol, delay: i * step, attack: 0.02 });
  tone({ freq: f * 2.76, dur: dur * 0.4, type: 'sine', vol: vol * 0.22, delay: i * step });
});
// un poco distinto cada vez: así los golpes repetidos no suenan a máquina
const vary = (f) => f * (0.93 + Math.random() * 0.14);

export const sfx = {
  // ---- jugador ----
  sword: (v = 1) => noise({ dur: 0.16, vol: 0.35 * v, freq: vary(3500), to: 900 }),
  jump: (v = 1) => noise({ dur: 0.12, vol: 0.12 * v, freq: 500, to: 900, type: 'lowpass' }),
  roll: (v = 1) => noise({ dur: 0.3, vol: 0.22 * v, freq: 500, to: 1400 }),
  step: (v = 1) => noise({ dur: 0.07, vol: 0.09 * v, freq: vary(700), to: 250, type: 'lowpass' }),
  flap: (v = 1) => {
    noise({ dur: 0.2, vol: 0.2 * v, freq: 900, to: 2600 });
    tone({ freq: 420, to: 760, dur: 0.14, type: 'triangle', vol: 0.09 * v });
  },
  splash: (v = 1) => noise({ dur: 0.4, vol: 0.3 * v, freq: 900, to: 300, type: 'lowpass' }),
  tired: (v = 1) => [0, 0.34].forEach((d) => noise({ dur: 0.26, vol: 0.14 * v, freq: 900, to: 420, delay: d })),
  bow: (v = 1) => {
    tone({ freq: 320, to: 90, dur: 0.12, type: 'triangle', vol: 0.22 * v });
    noise({ dur: 0.18, vol: 0.2 * v, freq: 4200, to: 1400 });
  },
  bomb: (v = 1) => noise({ dur: 0.5, vol: 0.08 * v, freq: 6000, to: 5000, q: 3 }),
  empty: (v = 1) => knock(150, 0.12 * v),
  hurt: (v = 1) => {
    tone({ freq: 170, to: 60, dur: 0.22, type: 'sine', vol: 0.32 * v });
    noise({ dur: 0.16, vol: 0.3 * v, freq: 700, to: 200, type: 'lowpass' });
  },
  down: (v = 1) => toll([220, 174.6], 0.35, 0.16 * v),
  revived: (v = 1) => toll([220, 293.7], 0.22, 0.14 * v),
  death: () => toll([146.8, 138.6, 110], 0.7, 0.2, 2.4),

  // ---- combate ----
  // esquiva perfecta: el aire se corta y queda una nota de metal
  perfect: (v = 1) => {
    noise({ dur: 0.35, vol: 0.2 * v, freq: 5200, to: 700 });
    tone({ freq: 1174.7, dur: 0.7, type: 'sine', vol: 0.13 * v, attack: 0.01 });
    tone({ freq: 1760, dur: 0.45, type: 'sine', vol: 0.06 * v, delay: 0.05 });
  },
  counter: (v = 1) => {
    tone({ freq: 90, to: 30, dur: 0.35, type: 'sine', vol: 0.5 * v });
    noise({ dur: 0.22, vol: 0.42 * v, freq: 2600, to: 220 });
    tone({ freq: 587.3, dur: 0.5, type: 'triangle', vol: 0.09 * v });
  },
  draw: (v = 1) => { noise({ dur: 0.22, vol: 0.1 * v, freq: 2600, to: 5200, q: 4 }); tone({ freq: 2900, to: 3300, dur: 0.18, type: 'sine', vol: 0.03 * v }); },
  hit: (v = 1) => {
    tone({ freq: vary(170), to: 70, dur: 0.11, type: 'sine', vol: 0.3 * v });
    noise({ dur: 0.07, vol: 0.32 * v, freq: 1500, to: 600 });
  },
  heavy: (v = 1) => {
    tone({ freq: 120, to: 38, dur: 0.24, type: 'sine', vol: 0.42 * v });
    noise({ dur: 0.16, vol: 0.42 * v, freq: 1200, to: 250 });
  },
  clink: (v = 1) => {
    tone({ freq: vary(2300), to: 2100, dur: 0.16, type: 'triangle', vol: 0.14 * v });
    tone({ freq: 3450, dur: 0.1, type: 'sine', vol: 0.08 * v });
  },
  // un golpe que se hunde en niebla, y la niebla que se rasga
  muffled: (v = 1) => {
    noise({ dur: 0.28, vol: 0.3 * v, freq: 520, to: 140, type: 'lowpass' });
    tone({ freq: vary(150), to: 80, dur: 0.18, type: 'sine', vol: 0.16 * v });
  },
  torn: (v = 1) => {
    noise({ dur: 0.7, vol: 0.32 * v, freq: 500, to: 3400 });
    tone({ freq: 330, to: 660, dur: 0.5, type: 'sine', vol: 0.09 * v, attack: 0.04 });
  },
  enemyDie: (v = 1) => {
    noise({ dur: 0.35, vol: 0.3 * v, freq: 1200, to: 180 });
    tone({ freq: 480, to: 60, dur: 0.3, type: 'triangle', vol: 0.15 * v });
  },
  spit: (v = 1) => noise({ dur: 0.16, vol: 0.26 * v, freq: 450, to: 1100, q: 2 }),
  pop: (v = 1) => noise({ dur: 0.12, vol: 0.18 * v, freq: 1800, to: 600 }),
  thud: (v = 1) => knock(150, 0.16 * v),
  stomp: (v = 1) => { // una pisada pesada
    tone({ freq: vary(74), to: 34, dur: 0.2, type: 'sine', vol: 0.34 * v });
    noise({ dur: 0.09, vol: 0.16 * v, freq: 420, to: 120, type: 'lowpass' });
  },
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

  // ---- lobos y ahogados ----
  growl: (v = 1, kind = 'lobo') => (kind === 'lobo'
    ? [0, 0.12, 0.24].forEach((d) => { tone({ freq: vary(86), to: 62, dur: 0.16, type: 'sawtooth', vol: 0.07 * v, delay: d }); noise({ dur: 0.14, vol: 0.12 * v, freq: 420, to: 240, delay: d }); })
    : [tone({ freq: vary(98), to: 66, dur: 1.1, type: 'triangle', vol: 0.16 * v, attack: 0.25 }), noise({ dur: 1.1, vol: 0.12 * v, freq: 300, to: 160, type: 'lowpass' })]),
  howl: (v = 1) => {
    tone({ freq: 196, to: 392, dur: 0.7, type: 'triangle', vol: 0.16 * v, attack: 0.2 });
    tone({ freq: 392, to: 294, dur: 1.5, type: 'triangle', vol: 0.16 * v, attack: 0.05, delay: 0.62 });
    tone({ freq: 395, to: 290, dur: 1.6, type: 'sine', vol: 0.08 * v, attack: 0.05, delay: 0.66 });
  },

  // ---- retos de la isla ----
  // campana: varios tonos que no son múltiplos exactos, y por eso suena a metal
  bell: (i = 0, v = 1) => {
    const f = [392, 440, 523, 587][i % 4];
    [[1, 1.8, 0.16], [2.01, 1.3, 0.1], [2.76, 0.9, 0.07], [5.4, 0.4, 0.04]].forEach(([k, dur, vol]) => tone({ freq: f * k, dur, type: 'sine', vol: vol * v }));
    noise({ dur: 0.05, vol: 0.12 * v, freq: 3200 });
  },
  // campanilla de mano del sereno: aguda, pequeña, dos golpes que no caen iguales
  handbell: (v = 1) => [0, 0.27].forEach((d, i) => {
    [[1, 1.5, 0.11], [2.42, 0.8, 0.05], [4.1, 0.3, 0.025]].forEach(([k, dur, vol]) => tone({ freq: 1245 * k, dur, type: 'sine', vol: vol * v * (i ? 0.65 : 1), delay: d }));
  }),
  // una vela que prende; con cada una, la nota sube un poco
  candle: (v = 1, n = 1) => {
    noise({ dur: 0.22, vol: 0.1 * v, freq: 1800, to: 700, type: 'lowpass' });
    tone({ freq: 293.7 * 2 ** (n / 19), dur: 1.3, type: 'sine', vol: 0.07 * v, delay: 0.05, attack: 0.03 });
  },
  // Bram toca a rebato en el yunque: golpes de martillo, secos y seguidos
  anvil: (v = 1) => [0, 0.32, 0.64, 1.12].forEach((d) => {
    [[1, 0.9, 0.13], [2.7, 0.5, 0.08], [5.2, 0.2, 0.05]].forEach(([k, dur, vol]) => tone({ freq: 620 * k, dur, type: 'sine', vol: vol * v, delay: d }));
    noise({ dur: 0.04, vol: 0.16 * v, freq: 3000, delay: d });
  }),
  // aviso a los compañeros: un silbido, distinto según lo que diga (sim/call.js)
  call: (what, v = 1) => ({ foe: [[1650, 1150], [1650, 1150]], help: [[1250, 1700], [1700, 1250], [1250, 1700]], coming: [[1250, 1300], [1650, 1750]], hey: [[1300, 1550]] }[what] ?? [[1200, 1750]]).forEach(([freq, to], i) => {
    tone({ freq, to, dur: 0.17, type: 'sine', vol: 0.085 * v, delay: i * 0.19, attack: 0.02 });
    noise({ dur: 0.15, vol: 0.05 * v, freq, to, q: 8, delay: i * 0.19 });
  }),
  // cada piedra, su nota (escala de cinco notas: nunca suena mal)
  stone: (i = 0, v = 1) => {
    const f = [196, 220, 262, 294, 349, 392, 440, 523][i % 8];
    tone({ freq: f, dur: 0.75, type: 'triangle', vol: 0.24 * v, attack: 0.01 });
    tone({ freq: f * 2, dur: 0.5, type: 'sine', vol: 0.1 * v, attack: 0.01 });
  },
  wrong: (v = 1) => { knock(110, 0.24 * v); toll([98], 0, 0.14 * v, 1.2); },
  solved: (v = 1) => toll([146.8, 220, 261.6, 293.7], 0.24, 0.14 * v, 2.2),
  echo: (v = 1) => {
    tone({ freq: 660, to: 330, dur: 0.5, type: 'sine', vol: 0.2 * v });
    tone({ freq: 990, to: 495, dur: 0.4, type: 'sine', vol: 0.1 * v, delay: 0.05 });
  },
  bubbles: (v = 1) => [0, 0.1, 0.19, 0.3].forEach((d, i) => tone({ freq: 260 + i * 70, to: 520 + i * 90, dur: 0.07, type: 'sine', vol: 0.12 * v, delay: d })),

  // ---- cosas ----
  coin: (v = 1) => { // dos chasquidos de metal pequeño
    tone({ freq: vary(2350), dur: 0.09, type: 'sine', vol: 0.06 * v });
    tone({ freq: vary(3300), dur: 0.16, type: 'sine', vol: 0.05 * v, delay: 0.05 });
    noise({ dur: 0.04, vol: 0.06 * v, freq: 5200, delay: 0.05 });
  },
  heart: (v = 1) => [0, 0.2].forEach((d, i) => tone({ freq: 120, to: 70, dur: 0.17, type: 'sine', vol: (i ? 0.3 : 0.42) * v, delay: d })),
  light: () => toll([146.8, 220, 293.7, 349.2, 440], 0.4, 0.14, 3),
  chest: () => {
    noise({ dur: 0.5, vol: 0.24, freq: 260, to: 520, q: 3 });
    knock(120, 0.2, 0.42);
    toll([146.8, 220, 261.6], 0.2, 0.1, 1.8);
  },
  open: (v = 1) => {
    noise({ dur: 1.1, vol: 0.4 * v, freq: 180, to: 300, type: 'lowpass' });
    knock(70, 0.4 * v, 1);
  },
  locked: () => { knock(190, 0.16); knock(160, 0.14, 0.11); },
  lever: (v = 1) => { knock(210, 0.16 * v); knock(130, 0.2 * v, 0.14); },
  push: (v = 1) => noise({ dur: 0.45, vol: 0.4 * v, freq: 260, to: 180, type: 'lowpass' }),
  // hoguera: chasquidos sueltos de la leña, y el golpe de aire al prender
  crackle: (v = 1) => noise({ dur: 0.02 + Math.random() * 0.05, vol: (0.03 + Math.random() * 0.09) * v, freq: 1200 + Math.random() * 3200, to: 700, q: 2 }),
  // el volcán: un ronquido largo (cada uno pisa el final del anterior) y burbujas espesas
  rumble: (v = 1) => noise({ dur: 2.6, vol: 0.5 * v, freq: vary(95), to: 60, type: 'lowpass' }),
  lavaBubble: (v = 1) => { const f = vary(85); tone({ freq: f, to: f * 1.9, dur: 0.16, type: 'sine', vol: 0.16 * v }); noise({ dur: 0.12, vol: 0.07 * v, freq: 420, to: 160, type: 'lowpass' }); },
  kindle: () => {
    noise({ dur: 1.4, vol: 0.32, freq: 260, to: 1300, type: 'lowpass' });
    toll([146.8, 220, 293.7], 0.3, 0.11, 2.4);
  },
  rest: () => toll([220, 174.6, 146.8], 0.45, 0.09, 2.6),
  // apertura: el faro que falla y se apaga, la bocina de un barco, la madera que cruje y el título
  lampFails: () => [0, 0.35, 0.6, 1.05].forEach((d, i) => noise({ dur: 0.12, vol: 0.1 + i * 0.02, freq: 2600, to: 900, q: 2, delay: d })),
  lampOut: () => {
    tone({ freq: 74, to: 36, dur: 2.6, type: 'sine', vol: 0.4 });
    noise({ dur: 2.2, vol: 0.22, freq: 900, to: 120, type: 'lowpass' });
    toll([110, 103.8], 0.9, 0.09, 3);
  },
  foghorn: (v = 1) => {
    for (const [f, loud] of [[87.3, 0.16], [130.8, 0.07], [174.6, 0.04]]) tone({ freq: f, to: f * 0.985, dur: 3.4, type: 'triangle', vol: loud * v, attack: 0.5 });
    noise({ dur: 5, vol: 0.05 * v, freq: 500, to: 300, type: 'lowpass' });
  },
  // gaviota: dos o tres quejidos que caen
  gull: (v = 1) => { for (let i = 0, n = 2 + Math.round(Math.random()); i < n; i++) tone({ freq: vary(1250 - i * 90), to: 780, dur: 0.26, type: 'triangle', vol: 0.035 * v, delay: i * 0.31, attack: 0.05 }); },
  // cuervo: dos o tres graznidos roncos
  caw: (v = 1) => { for (let i = 0, n = 2 + Math.round(Math.random()); i < n; i++) { tone({ freq: vary(430), to: 330, dur: 0.24, type: 'sawtooth', vol: 0.045 * v, delay: i * 0.38, attack: 0.03 }); noise({ dur: 0.22, vol: 0.13 * v, freq: 1150, to: 800, q: 2.5, delay: i * 0.38 }); } },
  // cabra: un balido que tiembla. pitch: más aguda cuanto más pequeña
  bleat: (v = 1, pitch = 1) => {
    const f = vary(330) * pitch;
    for (let i = 0; i < 7; i++) tone({ freq: f * (i % 2 ? 0.95 : 1.05), to: f * 0.96, dur: 0.1, type: 'sawtooth', vol: (0.055 - i * 0.004) * v, delay: i * 0.085, attack: 0.02 });
    noise({ dur: 0.6, vol: 0.05 * v, freq: 1300 * pitch, to: 900, q: 3 });
  },
  // la voz de cada animal (views/wildlife-view.js)
  animal: (type, v = 1) => {
    const f = vary(1);
    if (type === 'oveja') sfx.bleat(v, 0.78);
    else if (type === 'vaca') { tone({ freq: 118 * f, to: 92, dur: 1.3, type: 'sawtooth', vol: 0.07 * v, attack: 0.25 }); noise({ dur: 1.2, vol: 0.12 * v, freq: 320, to: 210, q: 4 }); }
    else if (type === 'cerdo' || type === 'jabali') for (let i = 0; i < 3; i++) { tone({ freq: (type === 'cerdo' ? 150 : 95) * f, to: 80, dur: 0.12, type: 'sawtooth', vol: 0.05 * v, delay: i * 0.17 }); noise({ dur: 0.13, vol: 0.14 * v, freq: 620, to: 380, q: 2, delay: i * 0.17 }); }
    else if (type === 'gallina') for (let i = 0; i < 4; i++) tone({ freq: 520 * f * (i === 3 ? 1.35 : 1), to: 410, dur: i === 3 ? 0.22 : 0.07, type: 'triangle', vol: 0.05 * v, delay: i * 0.16, attack: 0.01 });
    else if (type === 'pato') for (let i = 0; i < 3; i++) { tone({ freq: 340 * f, to: 250, dur: 0.13, type: 'sawtooth', vol: (0.05 - i * 0.01) * v, delay: i * 0.2, attack: 0.01 }); noise({ dur: 0.12, vol: 0.07 * v, freq: 1200, to: 800, q: 3, delay: i * 0.2 }); }
    else if (type === 'perro') for (const d of [0, 0.24]) { tone({ freq: 330 * f, to: 170, dur: 0.13, type: 'sawtooth', vol: 0.08 * v, delay: d, attack: 0.012 }); noise({ dur: 0.1, vol: 0.16 * v, freq: 850, to: 420, delay: d }); }
    else if (type === 'gato') { tone({ freq: 620 * f, to: 780, dur: 0.18, type: 'triangle', vol: 0.05 * v, attack: 0.05 }); tone({ freq: 780 * f, to: 480, dur: 0.38, type: 'triangle', vol: 0.05 * v, delay: 0.16, attack: 0.03 }); }
    else if (type === 'zorro') tone({ freq: 700 * f, to: 420, dur: 0.24, type: 'sawtooth', vol: 0.04 * v, attack: 0.02 });
    else if (type === 'ciervo') { tone({ freq: 210 * f, to: 160, dur: 0.5, type: 'sawtooth', vol: 0.045 * v, attack: 0.08 }); noise({ dur: 0.45, vol: 0.09 * v, freq: 520, to: 340, q: 3 }); }
    else tone({ freq: 1500 * f, to: 1150, dur: 0.12, type: 'triangle', vol: 0.03 * v, attack: 0.02 }); // el conejo, un chillido corto
  },
  yelp: (v = 1) => tone({ freq: vary(900), to: 420, dur: 0.22, type: 'triangle', vol: 0.08 * v, attack: 0.01 }),
  rustle: (v = 1) => { for (const d of [0, 0.09, 0.2]) noise({ dur: 0.09, vol: 0.1 * v, freq: 1900, to: 900, delay: d }); },
  meat: (v = 1) => { for (const d of [0, 0.16]) noise({ dur: 0.1, vol: 0.2 * v, freq: 900, to: 500, type: 'lowpass', delay: d }); sfx.heart(v * 0.7); },
  creak: () => { tone({ freq: 210, to: 150, dur: 0.5, type: 'sawtooth', vol: 0.018, attack: 0.1 }); noise({ dur: 0.9, vol: 0.08, freq: 420, to: 240, type: 'lowpass' }); },
  titleBell: () => toll([146.8, 220, 293.7, 440], 0.5, 0.12, 4),
  torch: (v = 1) => noise({ dur: 0.5, vol: 0.3 * v, freq: 700, to: 2200 }),
  stairs: () => [0, 0.16, 0.32].forEach((d) => noise({ dur: 0.12, vol: 0.22, freq: 420, to: 160, type: 'lowpass', delay: d })),
  quest: () => toll([220, 261.6], 0.28, 0.08, 1.5),
  paper: () => [0, 0.13].forEach((d) => noise({ dur: 0.16, vol: 0.09, freq: 2600, to: 4200, delay: d })),
  bought: () => {
    for (const d of [0, 0.07, 0.16]) tone({ freq: vary(2700), dur: 0.1, type: 'sine', vol: 0.05, delay: d });
    knock(140, 0.24, 0.3);
  },

  // trueno muy lejano: el aviso de que se cierra el cielo
  thunder: (v = 1) => {
    noise({ dur: 4.5, vol: 0.5 * v, freq: 170, to: 45, type: 'lowpass' });
    noise({ dur: 3, vol: 0.35 * v, freq: 110, to: 40, type: 'lowpass', delay: 0.9 });
  },
  // lluvia continua. v: cuánta; dull: bajo techo suena apagada. Se puede llamar en cada fotograma
  rain: (v = 1, dull = false) => {
    if (!ctx || (!rainLoop && v <= 0)) return;
    if (!rainLoop) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      rainLoop = { gain: ctx.createGain(), filter: ctx.createBiquadFilter(), key: '' };
      rainLoop.gain.gain.value = 0;
      rainLoop.filter.type = 'lowpass';
      src.connect(rainLoop.filter).connect(rainLoop.gain).connect(bus.effects);
      src.start();
    }
    const key = `${Math.round(v * 50)}${dull}`;
    if (key === rainLoop.key) return;
    rainLoop.key = key;
    rainLoop.filter.frequency.setTargetAtTime(dull ? 480 : 4200, ctx.currentTime, 0.25);
    rainLoop.gain.gain.setTargetAtTime(v * (dull ? 0.11 : 0.055), ctx.currentTime, 0.25);
  },

  // ---- interfaz ----
  talkOpen: () => noise({ dur: 0.12, vol: 0.05, freq: 1400, to: 900 }),
  talkBlip: () => noise({ dur: 0.02, vol: 0.022, freq: 1700 + Math.random() * 500, q: 2 }),
  // un vecino habla con otro: murmullo sin palabras, más grave o más agudo según quién y tan largo como la frase
  murmur: (v = 1, pitch = 420, letters = 40) => {
    const n = Math.min(14, Math.round(letters / 5));
    for (let i = 0; i < n; i++) {
      const f = pitch * (0.85 + Math.random() * 0.35);
      noise({ dur: 0.09 + Math.random() * 0.05, vol: 0.075 * v, freq: f, to: f * 0.9, q: 6, delay: i * 0.15 + Math.random() * 0.04 });
    }
  },
  talkNext: () => noise({ dur: 0.06, vol: 0.05, freq: 1100, to: 1500 }),
  select: () => knock(260, 0.09),
  lock: () => knock(330, 0.1),
  saved: () => noise({ dur: 0.25, vol: 0.03, freq: 2400, to: 1500 }),
  start: () => toll([110, 164.8, 220], 0.3, 0.13, 2.4),
};
