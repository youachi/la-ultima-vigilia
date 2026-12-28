// Opciones del jugador (volumen, sensibilidad, teclas...). Se recuerdan en este navegador.

const KEY = 'tavi-ajustes';

// Acciones del teclado: nombre que se enseña y teclas de fábrica (la primera es la que se cambia)
export const ACTIONS = {
  forward: { label: 'Adelante', keys: ['KeyW', 'ArrowUp'] },
  back: { label: 'Atrás', keys: ['KeyS', 'ArrowDown'] },
  left: { label: 'Izquierda', keys: ['KeyA', 'ArrowLeft'] },
  right: { label: 'Derecha', keys: ['KeyD', 'ArrowRight'] },
  sprint: { label: 'Correr', keys: ['ShiftLeft', 'ShiftRight'] },
  jump: { label: 'Saltar', keys: ['Space'] },
  attack: { label: 'Espada (o clic izquierdo)', keys: ['KeyJ', 'KeyK'] },
  roll: { label: 'Voltereta', keys: ['KeyC'] },
  use: { label: 'Usar objeto (o clic derecho)', keys: ['KeyF'] },
  item: { label: 'Cambiar de objeto', keys: ['KeyQ'] },
  lock: { label: 'Fijar objetivo (o botón central)', keys: ['KeyR'] },
  interact: { label: 'Hablar, abrir, reanimar', keys: ['KeyE'] },
  eat: { label: 'Comer carne', keys: ['KeyX'] },
  bag: { label: 'Mochila', keys: ['KeyI', 'KeyB'] },
  call: { label: 'Avisar al grupo (en línea)', keys: ['KeyV'] },
  map: { label: 'Mapa y misiones', keys: ['KeyM', 'Tab'] },
  menu: { label: 'Pausa', keys: ['Escape', 'KeyP'] },
  start: { label: 'Aceptar', keys: ['Enter', 'NumpadEnter'], fixed: true },
};

export const DEFAULTS = {
  volume: 0.8, music: 0.6, effects: 0.9, // 0..1
  sensitivity: 1,                         // 0.2..3
  invertY: false,
  shake: 1,                               // cuánto tiembla la cámara con los golpes, 0..1
  calm: false,                            // destellos y latidos suaves
  text: 1,                                // tamaño de la letra: uno de TEXT_SIZES
  rumble: true,                           // el mando vibra con los golpes
  marker: true,                           // señalar el objetivo en pantalla
  fps: 0,                                 // imágenes por segundo como mucho; 0 = las de la pantalla
  keys: {},                               // solo las cambiadas: { jump: 'KeyX' }
  name: '', look: 0,                      // para jugar en línea
};

export const TEXT_SIZES = [1, 1.25, 1.5];

// Quien ha pedido menos movimiento en su sistema empieza sin sacudidas ni destellos; luego manda lo que elija aquí
const still = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Ctrl, Alt y Windows se quedan fuera: son atajos del navegador (Ctrl+W cierra la pestaña). Esc es siempre la pausa
const usable = (code) => typeof code === 'string' && code !== '' && !/^(Control|Alt|Meta|OS|F\d|Escape$|Unidentified$)/.test(code);

const num = (v, min, max, def) => (Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def);

function clean(s) {
  const o = s && typeof s === 'object' ? s : {};
  const keys = {};
  const fixed = Object.values(ACTIONS).filter((a) => a.fixed).flatMap((a) => a.keys);
  for (const [a, code] of Object.entries(o.keys ?? {})) if (ACTIONS[a] && !ACTIONS[a].fixed && usable(code) && ![...fixed, ...Object.values(keys)].includes(code)) keys[a] = code;
  return {
    volume: num(o.volume, 0, 1, DEFAULTS.volume), music: num(o.music, 0, 1, DEFAULTS.music), effects: num(o.effects, 0, 1, DEFAULTS.effects),
    sensitivity: num(o.sensitivity, 0.2, 3, 1), invertY: !!o.invertY, shake: typeof o.shake === 'boolean' ? Number(o.shake) : num(o.shake, 0, 1, still ? 0 : DEFAULTS.shake), // antes era sí o no
    calm: typeof o.calm === 'boolean' ? o.calm : still, text: TEXT_SIZES.includes(o.text) ? o.text : DEFAULTS.text,
    rumble: o.rumble !== false, marker: o.marker !== false, fps: [0, 60, 120].includes(o.fps) ? o.fps : 0, keys,
    name: typeof o.name === 'string' ? o.name.slice(0, 16) : '', look: Number.isInteger(o.look) && o.look >= 0 && o.look < 8 ? o.look : 0,
  };
}

// La tecla que se cambia desde las opciones. En la pausa es la segunda: Esc siempre abre y cierra
const slot = (action) => (action === 'menu' ? 1 : 0);
const SPARE = ['KeyG', 'KeyH', 'KeyL', 'KeyN', 'KeyO', 'KeyU', 'KeyY', 'KeyZ', 'KeyT', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'];

// Qué teclas tiene cada acción con los cambios del jugador. Una tecla elegida se le quita a quien la trajera de fábrica, y
// si alguna acción se queda sin ninguna (una acción nueva en unos ajustes antiguos) recibe otra libre
function resolve(custom) {
  const taken = new Set(Object.values(custom));
  const out = {};
  for (const [a, { keys }] of Object.entries(ACTIONS)) {
    const own = custom[a];
    out[a] = own ? [...keys.slice(0, slot(a)), own] : keys.filter((code) => !taken.has(code));
  }
  for (const a of Object.keys(out)) {
    if (out[a].length > slot(a)) continue;
    const used = new Set(Object.values(out).flat());
    const taker = Object.keys(custom).find((b) => custom[b] === ACTIONS[a].keys[slot(a)]);
    out[a].push([...(taker ? ACTIONS[taker].keys : []), ...SPARE].find((code) => !used.has(code)));
  }
  return out;
}

function load() {
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return clean(null); }
}

export const settings = load();
let keyMap = resolve(settings.keys);
const listeners = new Set();
export const onSettings = (fn) => { listeners.add(fn); fn(settings); };

export function changeSettings(patch) {
  Object.assign(settings, clean({ ...settings, ...patch }));
  keyMap = resolve(settings.keys);
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* modo privado: valen hasta cerrar */ }
  for (const fn of listeners) fn(settings);
}

// Teclas de una acción, con los cambios del jugador
export const keysFor = (action) => keyMap[action];

// Cambia una tecla. Si era la de otra acción, se intercambian: ninguna se queda sin tecla.
export function bindKey(action, code) {
  if (!usable(code)) return false;
  const other = Object.keys(ACTIONS).find((a) => a !== action && keysFor(a).includes(code));
  if (other && ACTIONS[other].fixed) return false;
  const keys = { ...settings.keys };
  const put = (a, k) => { if (ACTIONS[a].keys[slot(a)] === k) delete keys[a]; else keys[a] = k; };
  if (other && keysFor(other)[slot(other)] === code) put(other, keysFor(action)[slot(action)]);
  put(action, code);
  changeSettings({ keys });
  return true;
}

// Cómo se llama cada tecla. Las de letras y signos dependen del teclado de cada uno (en uno francés, KeyW pone Z): si el
// navegador lo dice (setLayout) se usa eso, y si no, los del teclado español
const NAMES = {
  Space: 'Espacio', ShiftLeft: 'Mayús', ShiftRight: 'Mayús dcha.', ControlLeft: 'Ctrl', ControlRight: 'Ctrl dcho.', AltLeft: 'Alt', Tab: 'Tab',
  Escape: 'Esc', Enter: 'Intro', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backspace: 'Retroceso', CapsLock: 'Bloq Mayús',
  Insert: 'Insert', Delete: 'Supr', Home: 'Inicio', End: 'Fin', PageUp: 'Re Pág', PageDown: 'Av Pág',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num ,',
};
const SPANISH = {
  Semicolon: 'Ñ', Quote: '´', BracketLeft: '`', BracketRight: '+', Backslash: 'Ç', Backquote: 'º', Minus: "'", Equal: '¡', Comma: ',', Period: '.', Slash: '-', IntlBackslash: '<',
};
let layout = null; // código -> lo que escribe, en el teclado de quien juega
export const setLayout = (map) => { layout = map; };
export function keyName(code) {
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  const written = layout?.get(code)?.trim();
  return written ? written.toLocaleUpperCase('es') : SPANISH[code] ?? code.replace(/^Key|^Digit/, '');
}
