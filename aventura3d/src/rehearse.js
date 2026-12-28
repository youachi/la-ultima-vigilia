// Ensayo de los rótulos detrás de la pantalla de carga. La primera vez que el navegador pinta cada clase de rótulo sobre
// el juego (una sombra, un fundido, una barra que se mueve) prepara para ello programas de la gráfica, y la imagen se
// para entre 60 y 200 ms: al recibir el primer golpe, por ejemplo. Aquí se enseñan todos un instante antes de empezar.
// Se mide con tests/navegador/rotulos.mjs.

const $ = (id) => document.getElementById(id);
const FRAMES = 3; // imágenes que dura cada escena: con una sola, a veces no llega a pintarse
// Los que aún no dicen nada: sin letras no se pinta ni su sombra ni su desenfoque
const WORDS = ['banner', 'toast', 'overheard-text', 'card-title', 'card-text', 'prompt-text', 'dialog-name', 'dialog-text', 'marker-text', 'mark-0-text', 'call-0-text', 'quest-help', 'intro-text', 'scene-name', 'scene-text'];
// Los carteles y las letras de la apertura entran desenfocados (hasta 7 px), y cada grado de desenfoque lleva su programa
const BLURS = Array.from({ length: 28 }, (_, i) => (i + 1) / 4);

// Lo que se ve a la vez en cada una: qué se enseña, qué clases se ponen y qué barras menguan ya a la vista
const SCENES = [
  { show: ['hud', 'marker', 'mark-0', 'call-0', 'foe', 'boss', 'prompt', 'item', 'crosshair', 'quest-help'], on: { toast: 'show', overheard: 'show', banner: 'show' }, opaque: ['stamina'], shrink: ['foe-fill', 'boss-fill'] },
  { show: ['hud', 'foe', 'dialog'], on: { hearts: 'low', 'damage-flash': 'show', card: 'show', quest: 'show' } },
  { show: ['intro-screen'], on: { 'intro-title': 'show' }, opaque: ['film-veil'] },
  { show: ['pause-screen'], on: { fade: 'show' } },
  { show: [], on: { 'scene-bars': 'on', 'scene-card': 'show' } },
];

const frame = () => new Promise((done) => {
  const late = setTimeout(done, 100); // en una pestaña que no se ve no hay fotogramas: que la carga no se quede esperando
  requestAnimationFrame(() => { clearTimeout(late); done(); });
});

export async function rehearse() {
  const cover = $('loading');
  cover.style.opacity = 0.99; // si tapara del todo, el navegador no pintaría lo de debajo
  const empty = WORDS.map($).filter((el) => !el.firstChild);
  for (const el of empty) el.append(Object.assign(document.createElement('span'), { textContent: 'Halmar' }));
  const blurs = document.createElement('div');
  blurs.style.cssText = 'position: fixed; inset: 20% 10%; font-size: 34px; text-shadow: 0 2px 4px #000';
  for (const px of BLURS) {
    const el = document.createElement('span');
    el.textContent = 'Halmar ';
    el.style.cssText = `display: inline-block; opacity: 0.5; filter: blur(${px}px); will-change: filter, opacity`;
    blurs.append(el);
  }
  document.body.append(blurs);
  for (const { show, on, opaque = [], shrink = [] } of SCENES) {
    const hidden = show.map($).filter((el) => el.hidden);
    for (const el of hidden) el.hidden = false;
    for (const [id, name] of Object.entries(on)) $(id).classList.add(name);
    const before = opaque.map((id) => $(id).style.opacity);
    for (const id of opaque) $(id).style.opacity = 0.5;
    for (let i = 0; i < FRAMES; i++) await frame();
    for (const id of shrink) $(id).style.transform = 'scaleX(0.6)';
    if (shrink.length) for (let i = 0; i < FRAMES; i++) await frame();
    for (const id of shrink) $(id).style.transform = '';
    for (const el of hidden) el.hidden = true;
    for (const [id, name] of Object.entries(on)) $(id).classList.remove(name);
    opaque.forEach((id, i) => { $(id).style.opacity = before[i]; });
  }
  blurs.remove();
  for (const el of empty) el.replaceChildren();
  cover.style.opacity = '';
}
