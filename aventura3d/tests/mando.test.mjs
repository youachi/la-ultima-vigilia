// El mando: rótulos, pasar del teclado al mando y quedarse sin él
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, dom } from './helpers/harness.mjs';

const { Input } = await import('../src/input.js');
const { actionName, padKind, setPadKind } = await import('../src/pad.js');
const { bindKey, changeSettings } = await import('../src/settings.js');
const ui = await import('../src/ui.js');

const XBOX = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)';
const DUALSENSE = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';

// Un mando de mentira conectado al Input de verdad
function plug(id = XBOX) {
  const pad = { id, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  let list = [pad];
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => list }, configurable: true });
  const input = new Input(document.createElement('canvas'));
  return { input, pad, unplug() { list = [null]; }, button(i, on) { pad.buttons[i] = { pressed: on, value: on ? 1 : 0 }; } };
}
test.afterEach(() => { setPadKind(null); changeSettings({ keys: {} }); });

test('los rótulos dicen la tecla o el botón según lo que se use', () => {
  assert.equal(actionName('interact'), 'E');
  setPadKind(padKind(XBOX));
  assert.deepEqual(['jump', 'interact', 'use', 'item', 'map', 'menu', 'lock', 'sprint'].map(actionName), ['A', 'Y', 'RB', 'LB', 'Select', 'Start', 'LT', 'RT']);
  setPadKind(padKind(DUALSENSE));
  assert.deepEqual(['jump', 'interact', 'use'].map(actionName), ['✕', '△', 'R1']);
});

test('la ayuda y el diálogo siguen las teclas cambiadas y el mando', () => {
  const help = () => dom.elements.get('help').children.map((c) => c.textContent ?? c).join('');
  ui.drawKeyNames();
  assert.match(help(), /^WASD moverse · Ratón mirar · Mayús correr · Espacio saltar · Clic espada/);
  bindKey('interact', 'KeyX');
  ui.drawKeyNames();
  assert.equal(dom.elements.get('dialog-next').textContent, '▼ X');
  setPadKind('xbox');
  ui.drawKeyNames();
  assert.equal(dom.elements.get('dialog-next').textContent, '▼ Y');
  assert.match(help(), /^Stick moverse · Stick derecho mirar · RT correr · A saltar · X espada · B voltereta/);
});

test('se pasa al mando al usarlo, pero no por un stick gastado que se mueve solo', () => {
  const { input, pad, button } = plug();
  pad.axes[0] = 0.3;
  input.pollPad(1 / 60);
  assert.equal(input.usingPad, false);
  pad.axes[0] = 0;
  button(0, true);
  input.pollPad(1 / 60);
  assert.equal(input.device, 'xbox');
});

test('si se apaga el mando con el que se juega, avisa una vez; si no se usaba, no', () => {
  const { input, unplug } = plug();
  let lost = 0;
  input.onPadLost = () => { lost++; };
  input.pollPad(1 / 60);
  unplug();
  input.pollPad(1 / 60);
  assert.equal(lost, 0);
  const other = plug();
  other.input.onPadLost = () => { lost++; };
  other.button(2, true);
  other.input.pollPad(1 / 60);
  other.unplug();
  for (let i = 0; i < 5; i++) other.input.pollPad(1 / 60);
  assert.equal(lost, 1);
  assert.equal(other.input.isDown('attack'), false);
});

test('en los menús el stick derecho no gira la cámara', () => {
  const { input, pad } = plug();
  pad.axes[2] = pad.axes[3] = 1;
  const { yaw } = input;
  input.pollPad(1 / 60, true);
  assert.equal(input.yaw, yaw);
  assert.ok(input.scroll > 0.9);
  input.pollPad(1 / 60);
  assert.notEqual(input.yaw, yaw);
});

test('el botón que cierra un menú no hace saltar a Maren', () => {
  const g = makeGame();
  g.game.newGame();
  g.run(1);
  g.game.setState('pause');
  g.game.onPad = () => { if (g.input.wasPressed('padAccept')) g.game.setState('play'); };
  const { y } = g.game.player.pos;
  let top = y;
  g.input.pressed.add('padAccept');
  g.press('jump');
  assert.equal(g.game.state, 'play');
  g.run(0.5, () => { top = Math.max(top, g.game.player.pos.y); });
  assert.ok(top - y < 0.1, `sube ${top - y}`);
});

test('el mando vibra con los golpes, si se juega con él y no se ha quitado', () => {
  const { input, pad, button } = plug();
  const felt = [];
  pad.vibrationActuator = { playEffect: async (kind, e) => { felt.push({ kind, ...e }); } };
  input.rumble(0.7);
  assert.equal(felt.length, 0, 'con el teclado no vibra');
  button(2, true);
  input.pollPad(1 / 60);
  input.rumble(0.7);
  assert.equal(felt[0].kind, 'dual-rumble');
  input.rumble(0.2);
  assert.equal(felt.length, 1, 'un golpe flojo no corta el fuerte');
  input.rumble(0.9);
  assert.equal(felt.length, 2);
  assert.ok(felt[1].strongMagnitude > felt[0].strongMagnitude && felt[1].duration > felt[0].duration && felt[1].strongMagnitude <= 1);
  input.rumbleEnd = 0;
  input.rumble(0.02);
  assert.equal(felt.length, 2, 'lo que pasa muy lejos no se nota');
  changeSettings({ rumble: false });
  input.rumble(1);
  assert.equal(felt.length, 2, 'quitado en las opciones');
  changeSettings({ rumble: true });
  delete pad.vibrationActuator;
  assert.doesNotThrow(() => input.rumble(1), 'un mando sin motores');
  const pulses = [];
  pad.hapticActuators = [{ pulse: async (...a) => { pulses.push(a); } }]; // Firefox
  input.rumbleEnd = 0;
  input.rumble(1);
  assert.equal(pulses.length, 1);
});

test('dar y recibir golpes hace vibrar; lo que le pasa a otro, no', () => {
  const g = makeGame();
  g.game.newGame();
  g.run(0.5);
  const felt = [];
  g.input.rumble = (force) => felt.push(force);
  const { id, pos } = g.game.player;
  const at = { x: pos.x, y: pos.y, z: pos.z };
  g.game.onEvent({ t: 'hit', p: id, id: 1, ...at });
  g.game.onEvent({ t: 'hit', p: id, id: 1, heavy: true, ...at });
  g.game.onEvent({ t: 'hurt', p: id, ...at });
  assert.equal(felt.length, 3);
  assert.ok(felt[0] < felt[1] && felt[1] < felt[2]);
  g.game.onEvent({ t: 'hit', p: id + 1, id: 1, ...at });
  g.game.onEvent({ t: 'hurt', p: id + 1, ...at });
  assert.equal(felt.length, 3);
});
