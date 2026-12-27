// Música y ambiente, inventados sobre la marcha: no hay ninguna melodía grabada ni copiada.
//
// Cada "ambiente" (MOODS) es una receta: escala, acordes, velocidad e instrumentos. El programa
// va tirando los dados dentro de esa receta, así que nunca suena dos veces igual. Para cambiar
// la música basta con tocar los números de MOODS.
//
// Las notas se programan con un segundo de adelanto: aunque el juego dé un tirón, no se cortan.

import { onAudioReady } from './audio.js';

// Todo va en tonos menores, despacio y con pocas notas: en esta isla manda el viento.
//
// root: nota base (Hz) · scale: notas de la escala en semitonos · chords: grados de cada acorde
// bar: segundos por compás · density: cuántas notas tiene la melodía (0 = ninguna, 1 = todas)
// pluck/pad/bass/drum: volumen de cada instrumento · wind/crickets/drips: sonidos del lugar
export const MOODS = {
  vigilia: { root: 146.8, scale: [0, 2, 3, 7, 8], chords: [[0, 7, 12], [-4, 3, 8], [-5, 2, 7], [-2, 5, 10]], bar: 7, pluck: 0.08, density: 0.32, pad: 0.075, bass: 0.055, wind: 0.07 },
  dia: { root: 146.8, scale: [0, 3, 5, 7, 10], chords: [[0, 7, 12], [-4, 3, 8], [-2, 5, 10], [0, 3, 7]], bar: 7.5, pluck: 0.06, density: 0.18, pad: 0.05, bass: 0.045, wind: 0.075 },
  noche: { root: 130.8, scale: [0, 3, 5, 7, 10], chords: [[0, 7, 10], [-4, 3, 8], [-2, 5, 10], [0, 3, 7]], bar: 8.5, pluck: 0.045, density: 0.12, pad: 0.05, bass: 0.04, wind: 0.055, crickets: 1 },
  aldea: { root: 164.8, scale: [0, 2, 3, 5, 7, 8, 10], chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -2, 2]], bar: 6, pluck: 0.075, density: 0.3, pad: 0.045, bass: 0.05, wind: 0.045 },
  cripta: { root: 98, scale: [0, 1, 5, 7, 8], chords: [[0, 7, 12], [1, 8, 13], [-2, 5, 10], [0, 7, 13]], bar: 8, pluck: 0.045, density: 0.12, pad: 0.075, bass: 0.07, wind: 0.025, drips: 1 },
  combate: { root: 110, scale: [0, 2, 3, 5, 7, 8], chords: [[0, 3, 7], [0, 3, 8], [-4, 0, 3], [-5, -1, 2]], bar: 2.6, pluck: 0.06, density: 0.35, pad: 0.05, bass: 0.1, drum: 0.32, wind: 0.03 },
  jefe: { root: 82.4, scale: [0, 1, 3, 6, 7, 10], chords: [[0, 7, 12], [1, 8, 13], [-2, 6, 10], [3, 7, 10]], bar: 2.3, pluck: 0.07, density: 0.45, pad: 0.07, bass: 0.13, drum: 0.5, wind: 0 },
  final: { root: 146.8, scale: [0, 2, 3, 5, 7, 8, 10], chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], bar: 6, pluck: 0.09, density: 0.42, pad: 0.08, bass: 0.07, wind: 0.03 },
};

const semis = (n) => 2 ** (n / 12);

export function createMusic() {
  let audio = null;
  let mood = 'dia';
  let next = 0;       // cuándo empieza el siguiente compás
  let bar = 0;
  let step = 4;       // posición de la melodía dentro de la escala
  let wind = null;

  onAudioReady((a) => {
    audio = a;
    // eco suave: da sensación de espacio abierto
    const { ctx } = a;
    a.dry = ctx.createGain();
    a.dry.connect(a.out);
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.42;
    const back = ctx.createGain();
    back.gain.value = 0.38;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 1700;
    a.dry.connect(delay);
    delay.connect(soft).connect(back).connect(delay);
    back.connect(a.out);
    // viento: ruido muy filtrado que nunca para
    const src = ctx.createBufferSource();
    src.buffer = a.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 380;
    wind = { gain: ctx.createGain(), filter: f };
    wind.gain.gain.value = 0;
    src.connect(f).connect(wind.gain).connect(a.out);
    src.start();
    next = ctx.currentTime + 0.3;
    setInterval(tick, 250);
  });

  function note(freq, at, dur, vol, type = 'triangle', attack = 0.01) {
    const { ctx } = audio;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0002, at + dur);
    osc.connect(g).connect(audio.dry);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  function drum(at, vol, low) {
    const { ctx } = audio;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(low ? 95 : 180, at);
    osc.frequency.exponentialRampToValueAtTime(low ? 38 : 90, at + 0.16);
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
    osc.connect(g).connect(audio.out);
    osc.start(at);
    osc.stop(at + 0.25);
  }

  // Viento, grillos de noche y gotas en la cripta
  function nature(m, at) {
    const { ctx } = audio;
    if (m.crickets) for (let i = 0; i < 3; i++) {
      const t = at + Math.random() * m.bar;
      for (let k = 0; k < 4; k++) note(4300, t + k * 0.05, 0.04, 0.006, 'sine', 0.008);
    }
    if (m.drips && Math.random() < 0.7) note(900 + Math.random() * 700, at + Math.random() * m.bar, 0.18, 0.05, 'sine', 0.003);
    if (wind) {
      wind.gain.gain.setTargetAtTime(m.wind * (0.6 + Math.random() * 0.9), ctx.currentTime, 1.6);
      wind.filter.frequency.setTargetAtTime(260 + Math.random() * 320, ctx.currentTime, 2);
    }
  }

  function playBar(at) {
    const m = MOODS[mood];
    const chord = m.chords[bar % m.chords.length];
    for (const s of chord) {
      note(m.root * semis(s), at, m.bar * 1.25, m.pad, 'sine', m.bar * 0.35);
      note(m.root * semis(s) * 1.004, at, m.bar * 1.2, m.pad * 0.4, 'triangle', m.bar * 0.4);
    }
    note((m.root / 2) * semis(chord[0]), at, m.bar * 0.9, m.bass, 'triangle', 0.03);
    // melodía: pasea por la escala a pasos cortos y de vez en cuando calla
    const beats = 8;
    const rest = bar % 4 === 3 ? 0.5 : 1;
    for (let i = 0; i < beats; i++) {
      if (Math.random() > m.density * rest * (i % 2 ? 0.65 : 1)) continue;
      step += Math.floor(Math.random() * 5) - 2;
      step = Math.max(0, Math.min(m.scale.length * 2 - 1, step));
      const s = m.scale[step % m.scale.length] + 12 * Math.floor(step / m.scale.length);
      note(m.root * 2 * semis(s), at + (i * m.bar) / beats, Math.max(0.9, m.bar * 0.35), m.pluck * (0.6 + Math.random() * 0.4), 'triangle', 0.025);
    }
    if (m.drum) for (let i = 0; i < 8; i++) if (i % 4 === 0 || Math.random() < 0.35) drum(at + (i * m.bar) / 8, m.drum * (i % 4 ? 0.4 : 1) * 0.5, i % 4 === 0);
    nature(m, at);
    bar++;
    return m.bar;
  }

  function tick() {
    const now = audio.ctx.currentTime;
    if (audio.ctx.state !== 'running') return;
    if (next < now) next = now + 0.05; // la pestaña ha estado parada: seguimos desde ahora
    while (next < now + 1) next += playBar(next);
  }

  return {
    get mood() { return mood; },
    setMood(name) {
      if (name === mood || !MOODS[name]) return;
      // el combate entra enseguida; lo demás espera a que acabe el compás
      if (audio && (name === 'jefe' || name === 'combate')) next = Math.min(next, audio.ctx.currentTime + 0.3);
      mood = name;
    },
  };
}
