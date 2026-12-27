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
  shake: true,                            // temblor de cámara en los golpes
  rumble: true,                           // el mando vibra con los golpes
  marker: true,                           // señalar el objetivo en pantalla
  fps: 0,                                 // imágenes por segundo como mucho; 0 = las de la pantalla
  keys: {},                               // solo las cambiadas: { jump: 'KeyX' }
  name: '', look: 0,                      // para jugar en línea
};

// Ctrl, Alt y Windows se quedan fuera: son atajos del navegador (Ctrl+W cierra la pestaña)
const usable = (code) => typeof code === 'string' && !/^(Control|Alt|Meta|OS|F\d)/.test(code);

const num = (v, min, max, def) => (Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def);

function clean(s) {
  const o = s && typeof s === 'object' ? s : {};
  const keys = {};
  for (const [a, code] of Object.entries(o.keys ?? {})) if (ACTIONS[a] && !ACTIONS[a].fixed && usable(code)) keys[a] = code;
  return {
    volume: num(o.volume, 0, 1, DEFAULTS.volume), music: num(o.music, 0, 1, DEFAULTS.music), effects: num(o.effects, 0, 1, DEFAULTS.effects),
    sensitivity: num(o.sensitivity, 0.2, 3, 1), invertY: !!o.invertY, shake: o.shake !== false, rumble: o.rumble !== false, marker: o.marker !== false, fps: [0, 60, 120].includes(o.fps) ? o.fps : 0, keys,
    name: typeof o.name === 'string' ? o.name.slice(0, 16) : '', look: Number.isInteger(o.look) && o.look >= 0 && o.look < 8 ? o.look : 0,
  };
}

function load() {
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return clean(null); }
}

export const settings = load();
const listeners = new Set();
export const onSettings = (fn) => { listeners.add(fn); fn(settings); };

export function changeSettings(patch) {
  Object.assign(settings, clean({ ...settings, ...patch }));
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* modo privado: valen hasta cerrar */ }
  for (const fn of listeners) fn(settings);
}

// Teclas de una acción, con los cambios del jugador
export function keysFor(action) {
  const custom = settings.keys[action];
  return custom ? [custom] : ACTIONS[action].keys;
}

// Cambia una tecla. Si ya la usaba otra acción, se intercambian: ninguna se queda sin tecla.
export function bindKey(action, code) {
  if (!usable(code)) return false;
  const keys = { ...settings.keys };
  const other = Object.keys(ACTIONS).find((a) => a !== action && keysFor(a).includes(code));
  if (other && ACTIONS[other].fixed) return false;
  if (other) keys[other] = keysFor(action)[0];
  keys[action] = code;
  changeSettings({ keys });
  return true;
}

const NAMES = {
  Space: 'Espacio', ShiftLeft: 'Mayús', ShiftRight: 'Mayús dcha.', ControlLeft: 'Ctrl', ControlRight: 'Ctrl dcho.', AltLeft: 'Alt', Tab: 'Tab',
  Escape: 'Esc', Enter: 'Intro', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backspace: 'Retroceso',
};
export const keyName = (code) => NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
