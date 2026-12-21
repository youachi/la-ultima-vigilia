// Efectos de sonido sintetizados con la Web Audio API: no hay archivos de audio.
// Cada sonido se construye con osciladores (tonos) y ruido filtrado, al estilo de las
// consolas de 8/16 bits.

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
    // 1 segundo de ruido blanco reutilizable
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}

// Un tono: frecuencia inicial "freq", puede deslizarse hasta "to" durante "dur" segundos
function tone({ freq, to = freq, dur = 0.1, type = 'square', vol = 0.15, delay = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur); // se apaga suavemente
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// Ráfaga de ruido filtrado (golpes, explosiones, "fiuu" de la espada)
function noise({ dur = 0.1, vol = 0.2, freq = 1500, to = freq, delay = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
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
  sword: () => {
    noise({ dur: 0.12, vol: 0.35, freq: 4000, to: 1200 });
  },
  hit: () => {
    tone({ freq: 260, to: 120, dur: 0.09, type: 'square', vol: 0.18 });
    noise({ dur: 0.06, vol: 0.25, freq: 2000 });
  },
  enemyDie: () => {
    noise({ dur: 0.3, vol: 0.3, freq: 1200, to: 200 });
    tone({ freq: 500, to: 60, dur: 0.25, type: 'triangle', vol: 0.15 });
  },
  hurt: () => {
    tone({ freq: 380, to: 90, dur: 0.25, type: 'sawtooth', vol: 0.15 });
    tone({ freq: 190, to: 60, dur: 0.25, type: 'square', vol: 0.08 });
  },
  coin: () => {
    tone({ freq: 1046, dur: 0.06, type: 'square', vol: 0.1 });
    tone({ freq: 1568, dur: 0.18, type: 'square', vol: 0.1, delay: 0.06 });
  },
  heart: () => {
    [523, 659, 784].forEach((f, i) => tone({ freq: f, dur: 0.1, type: 'triangle', vol: 0.2, delay: i * 0.07 }));
  },
  start: () => {
    [392, 523, 659, 784].forEach((f, i) => tone({ freq: f, dur: 0.14, type: 'square', vol: 0.09, delay: i * 0.09 }));
  },
  death: () => {
    [523, 440, 349, 262].forEach((f, i) => tone({ freq: f, to: f * 0.95, dur: 0.22, type: 'triangle', vol: 0.2, delay: i * 0.18 }));
  },
};
