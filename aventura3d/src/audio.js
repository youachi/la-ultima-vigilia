// Efectos de sonido sintetizados con la Web Audio API: no hay archivos de audio.
// Cada sonido se construye con osciladores (tonos) y ruido filtrado.

let ctx = null;
let master = null;
let noiseBuffer = null;

// El navegador no deja reproducir sonido hasta que el jugador pulsa algo
export function initAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function tone({ freq, to = freq, dur = 0.1, type = 'square', vol = 0.15, delay = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.1, vol = 0.2, freq = 1500, to = freq, delay = 0, type = 'bandpass' }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t0 + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

export const sfx = {
  sword: () => noise({ dur: 0.16, vol: 0.35, freq: 3500, to: 900 }),
  hit: () => {
    tone({ freq: 240, to: 110, dur: 0.1, type: 'square', vol: 0.16 });
    noise({ dur: 0.07, vol: 0.3, freq: 2200 });
  },
  enemyDie: () => {
    noise({ dur: 0.35, vol: 0.3, freq: 1200, to: 180 });
    tone({ freq: 480, to: 60, dur: 0.3, type: 'triangle', vol: 0.15 });
  },
  hurt: () => {
    tone({ freq: 380, to: 90, dur: 0.25, type: 'sawtooth', vol: 0.14 });
    tone({ freq: 190, to: 60, dur: 0.25, type: 'square', vol: 0.07 });
  },
  coin: () => {
    tone({ freq: 1046, dur: 0.06, type: 'square', vol: 0.09 });
    tone({ freq: 1568, dur: 0.18, type: 'square', vol: 0.09, delay: 0.06 });
  },
  heart: () => [523, 659, 784].forEach((f, i) => tone({ freq: f, dur: 0.1, type: 'triangle', vol: 0.2, delay: i * 0.07 })),
  jump: () => tone({ freq: 220, to: 420, dur: 0.1, type: 'triangle', vol: 0.08 }),
  splash: () => noise({ dur: 0.4, vol: 0.3, freq: 900, to: 300, type: 'lowpass' }),
  tired: () => [330, 262].forEach((f, i) => tone({ freq: f, dur: 0.15, type: 'triangle', vol: 0.12, delay: i * 0.12 })),
  talkOpen: () => [660, 880].forEach((f, i) => tone({ freq: f, dur: 0.08, type: 'triangle', vol: 0.1, delay: i * 0.06 })),
  talkBlip: () => tone({ freq: 520 + Math.random() * 120, dur: 0.035, type: 'square', vol: 0.025 }),
  talkNext: () => tone({ freq: 740, dur: 0.05, type: 'triangle', vol: 0.08 }),
  saved: () => [784, 1046].forEach((f, i) => tone({ freq: f, dur: 0.1, type: 'sine', vol: 0.06, delay: i * 0.08 })),
  start: () => [392, 523, 659, 784].forEach((f, i) => tone({ freq: f, dur: 0.14, type: 'square', vol: 0.08, delay: i * 0.09 })),
  death: () => [523, 440, 349, 262].forEach((f, i) => tone({ freq: f, to: f * 0.95, dur: 0.22, type: 'triangle', vol: 0.2, delay: i * 0.18 })),
};
