// El mando: rótulos, pasar del teclado al mando y quedarse sin él
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, dom } from './helpers/harness.mjs';

const { Input } = await import('../src/input.js');
const { actionName, named, padKind, setPadKind } = await import('../src/pad.js');
const { ACTIONS, bindKey, changeSettings, keyName, keysFor, setLayout, settings } = await import('../src/settings.js');
const ui = await import('../src/ui.js');
const { MAIN_QUEST } = await import('../src/sim/quests-data.js');
const { DUNGEON } = await import('../src/sim/dungeon-data.js');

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

test('cambiar teclas: ninguna acción se queda sin tecla ni con una que hace otra cosa', () => {
  const { input } = plug();
  const sound = () => {
    const all = Object.keys(ACTIONS).flatMap((a) => keysFor(a));
    assert.equal(new Set(all).size, all.length, 'ninguna tecla repetida');
    for (const a of Object.keys(ACTIONS)) { assert.ok(keysFor(a)[0], a); assert.equal(input.bindings[keysFor(a)[0]], a, `${a}: el rótulo dice la verdad`); }
  };
  sound();
  bindKey('roll', 'KeyX'); // era la de comer
  assert.deepEqual([keysFor('roll'), keysFor('eat')], [['KeyX'], ['KeyC']]);
  bindKey('jump', 'ArrowUp'); // la segunda de andar: se pierde esa y se queda la W
  assert.deepEqual([keysFor('jump'), keysFor('forward')], [['ArrowUp'], ['KeyW']]);
  sound();
  bindKey('roll', 'KeyC');
  assert.deepEqual(settings.keys, { jump: 'ArrowUp' }, 'volver a la de fábrica no cuenta como cambiada');
  // unos ajustes de antes de que existiera «comer»
  changeSettings({ keys: { roll: 'KeyX', use: 'KeyX', lock: 'Escape' } });
  assert.deepEqual([keysFor('roll'), keysFor('eat'), keysFor('use'), keysFor('lock')], [['KeyX'], ['KeyC'], ['KeyF'], ['KeyR']]);
  sound();
});

test('Esc abre siempre la pausa, aunque se le cambie la tecla', () => {
  assert.equal(bindKey('menu', 'KeyO'), true);
  assert.deepEqual(keysFor('menu'), ['Escape', 'KeyO']);
  assert.equal(bindKey('attack', 'Escape'), false);
  bindKey('menu', 'KeyC');
  assert.deepEqual([keysFor('menu'), keysFor('roll')], [['Escape', 'KeyC'], ['KeyO']]);
});

test('las teclas se llaman como en el teclado de cada uno', () => {
  assert.equal(keyName('Semicolon'), 'Ñ');
  setLayout(new Map([['KeyW', 'z'], ['Semicolon', 'm']]));
  assert.deepEqual([keyName('KeyW'), keyName('Semicolon'), keyName('Space'), keyName('KeyE')], ['Z', 'M', 'Espacio', 'E']);
  setLayout(null);
});

test('ninguna frase de la partida trae la tecla escrita a mano', () => {
  const steps = MAIN_QUEST.steps.map((s) => s.help ?? '');
  const chests = DUNGEON.chests.map((c) => c.text ?? '');
  for (const t of [...steps, ...chests]) assert.doesNotMatch(t, /\b(con|pulsa|pulsar) [A-Z]\b(?! )|botón derecho/, t);
  const bow = chests.find((t) => t.startsWith('El arco'));
  assert.match(named(bow), /con Q\. Mantén F o el botón derecho para/);
  setPadKind('play');
  assert.match(named(bow), /con L1\. Mantén R1 para/);
});

test('con mando hay botón para la mochila, y moverse por ella no se come la carne', () => {
  setPadKind('xbox');
  assert.deepEqual(['bag', 'eat', 'call'].map(actionName), ['→', '↓', '↑']);
  const { input, button } = plug();
  button(15, true);
  input.pollPad(1 / 60);
  assert.ok(input.wasPressed('bag'), 'jugando, → abre la mochila');
  input.endStep();
  button(15, false);
  button(13, true);
  input.pollPad(1 / 60, true);
  assert.ok(input.wasPressed('menuDown') && !input.wasPressed('eat'), 'en un menú, ↓ solo baja');
  input.endStep();
  button(13, false);
  input.pollPad(1 / 60);
  button(13, true);
  input.pollPad(1 / 60);
  assert.ok(input.wasPressed('eat'), 'jugando, ↓ come');
});

test('apuntando con el arco, el stick gira más despacio', () => {
  const { input, pad } = plug();
  pad.axes[2] = 1;
  const turn = () => { const from = input.yaw; input.pollPad(1 / 60); return from - input.yaw; };
  const free = turn();
  input.aiming = true;
  assert.ok(turn() < free * 0.6);
});

test('se fija un animal del monte para cazarlo; los enemigos van primero y los que tienen dueño no cuentan', () => {
  const g = makeGame();
  g.game.newGame();
  g.clearEnemies();
  const { sim } = g;
  const put = (type, x, z) => {
    const a = sim.wildlife.list.find((q) => q.type === type);
    Object.assign(a.pos, { x, y: g.game.session.phys.groundAt(x, z, -99), z });
    Object.assign(a, { shown: true, goneT: 0, speed: 0, mode: 'pasta', hp: a.kind.hp });
    return a;
  };
  sim.wildlife.step = () => {}; // quietos
  for (const a of sim.wildlife.list) a.shown = false;
  g.place(-50, 230);
  g.input.yaw = 0;
  put('oveja', -50, 222);
  g.press('lock');
  assert.equal(g.game.lockId, null, 'una oveja de los pastores no');
  const deer = put('ciervo', -48, 214);
  g.press('lock');
  assert.equal(g.game.lockId, `a${deer.id}`);
  assert.equal(g.game.lockable(g.game.lockId), deer);
  assert.ok(!('foe' in g.game.calls.aim()), 'avisar al grupo con un ciervo fijado señala el sitio');
  // con el arco, las flechas van a él sin tocar la cámara
  sim.flags.add('arco');
  g.game.player.item = 0;
  for (let i = 0; i < 6 && deer.mode !== 'cae'; i++) { g.hold('use'); g.run(0.6); g.release(); g.input.released.add('use'); g.step(); g.run(0.9); }
  assert.equal(deer.mode, 'cae');
  g.run(0.1);
  assert.equal(g.game.lockId, null, 'al caer se suelta');
  put('ciervo', -48, 214);
  const foe = g.addEnemy('slime', -50, 218);
  g.run(0.1);
  g.press('lock');
  assert.equal(g.game.lockId, foe.id);
});

test('unas opciones de antes siguen valiendo: el sí o no de las sacudidas pasa a ser cuánto', () => {
  changeSettings({ shake: false });
  assert.equal(settings.shake, 0);
  changeSettings({ shake: true });
  assert.equal(settings.shake, 1);
  changeSettings({ shake: 0.5, text: 1.5, calm: true });
  assert.deepEqual([settings.shake, settings.text, settings.calm], [0.5, 1.5, true]);
  changeSettings({ shake: 9, text: 7, calm: 'x' });
  assert.deepEqual([settings.shake, settings.text, settings.calm], [1, 1, false]);
});

test('con destellos suaves las chispas y los anillos se apagan, pero la onda que hiere se ve igual', () => {
  const g = makeGame();
  const { effects } = g.game;
  changeSettings({ calm: true });
  effects.boom(0, 0, 0);
  effects.wave(0, 0, 0, 9, '#ff0000', 1);
  effects.update(0.01);
  const [ring, wave] = [effects.rings.find((r) => !r.steady && r.life), effects.rings.find((r) => r.steady)];
  assert.ok(ring.opacity < 0.4 && wave.opacity === 0.8);
  assert.ok(effects.pools.glow.mesh.material.uniforms.power.value < 1);
  changeSettings({ calm: false });
  effects.update(0.01);
  assert.ok(effects.pools.glow.mesh.material.uniforms.power.value > 2);
});

test('la cámara tiembla lo que se elija', () => {
  const g = makeGame();
  g.game.newGame();
  g.run(0.5);
  const shaken = (shake) => {
    changeSettings({ shake });
    const rig = g.game.cameraRig;
    const at = () => { rig.t = 0.02; rig.update(0, g.game.player.pos, 0, -0.3, 6); return rig.camera.position.clone(); };
    rig.trauma = 0;
    const still = at();
    rig.trauma = 1;
    const d = at().distanceTo(still);
    rig.trauma = 0;
    return d;
  };
  const [all, half, none] = [1, 0.5, 0].map(shaken);
  changeSettings({ shake: 1 });
  assert.ok(all > 0.05 && Math.abs(half - all / 2) < 0.01 && none < 1e-6, `${all} ${half} ${none}`);
});
