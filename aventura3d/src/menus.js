// Menús con botones: título, jugar en línea, sala de espera, pausa y opciones.
// Funcionan con ratón, teclado (Tab e Intro) y mando (cruceta, A y B).

import { settings, changeSettings, ACTIONS, keysFor, bindKey, keyName } from './settings.js';
import { parseCode } from './net/protocol.js';
import { mainStep, CHART } from './sim/quests-data.js';
import { LOOKS } from './looks.js';
import { loadGroupSaves } from './save.js';
import { drawMap, fireAtPoint, spotAtPoint, onMyMark, pointFire, pointThing, thingAtPoint, meOnMap } from './map-view.js';
import { drawChart, saveChart, together } from './chart.js';
import { drawFires, drawRest, forgetFires } from './fires-menu.js';
import { usingPad, actionName } from './pad.js';
import { createPadKeyboard } from './pad-keyboard.js';
import * as ui from './ui.js';

const CURSOR_SPEED = 0.55; // la mira del mando, a fondo: lados del mapa por segundo
const $ = (id) => document.getElementById(id);

export function setupMenus({ game, online, input, quality }) {
  const click = (id, fn) => $(id).addEventListener('click', () => { game.sfx.select(); fn(); });

  // ---------------- Título ----------------
  click('btn-continue', () => game.continueGame());
  click('btn-new', () => {
    game.readSave();
    if (!game.savedSave) return game.newGame();
    // empezar de cero borra la partida guardada: hay que confirmarlo
    $('title-buttons').hidden = true;
    $('title-confirm').hidden = false;
    $('btn-new-no').focus();
    return undefined;
  });
  const closeConfirm = () => { $('title-buttons').hidden = false; $('title-confirm').hidden = true; };
  click('btn-new-yes', () => { closeConfirm(); game.newGame(); });
  click('btn-new-no', closeConfirm);
  click('btn-online', () => game.setState('online'));
  click('btn-options', () => game.openOptions());

  // ---------------- Jugar en línea ----------------
  $('online-name').value = settings.name;
  $('online-name').addEventListener('input', (e) => changeSettings({ name: e.target.value }));
  const lookButtons = (box, onPick) => LOOKS.map((l, i) => {
    const b = document.createElement('button');
    b.className = 'look';
    b.style.background = l.color;
    b.title = l.name;
    b.setAttribute('aria-label', `Aspecto: ${l.name}`);
    b.addEventListener('click', () => { game.sfx.select(); onPick(i); });
    $(box).append(b);
    return b;
  });
  const markLook = (buttons, chosen, taken = new Set()) => buttons.forEach((b, i) => {
    if (i === chosen) $(buttons === onlineLooks ? 'online-look-name' : 'lobby-look-name').textContent = LOOKS[i].name;
    b.classList.toggle('chosen', i === chosen);
    b.disabled = taken.has(i);
  });
  const onlineLooks = lookButtons('online-looks', (i) => { changeSettings({ look: i }); markLook(onlineLooks, i); });
  const lobbyLooks = lookButtons('lobby-looks', (i) => { changeSettings({ look: i }); online.session?.chooseLook(i); });

  const asked = new URLSearchParams(location.search).get('sala') ?? '';
  const invited = parseCode(asked);
  $('online-code').value = invited;
  // se puede escribir el código o pegar el enlace entero
  $('online-code').addEventListener('input', (e) => {
    const code = parseCode(e.target.value);
    if (code !== e.target.value) e.target.value = code;
  });
  const busy = (on) => { for (const b of [$('btn-create'), $('btn-join'), ...$('online-saves').children]) b.disabled = on; };
  const error = (text) => { $('online-error').textContent = text; busy(false); };
  let asker = null; // botón con el que se ha pedido entrar: al apagarlo deja de estar elegido
  online.onError = (text) => {
    error(text);
    if (usingPad() && game.state === 'online') asker?.focus();
  };
  const go = (fn) => { error(''); asker = document.activeElement; busy(true); fn(); };
  const join = () => {
    const code = parseCode($('online-code').value);
    if (code.length !== 5) return error('El código tiene 5 letras o números.');
    return go(() => online.join(code));
  };
  click('btn-create', () => go(() => online.create()));
  // un botón por cada partida de grupo guardada
  const drawSaves = () => {
    $('online-saves').replaceChildren(...loadGroupSaves().map((saved) => {
      const { info } = saved;
      const step = mainStep({ flags: new Set(info.flags), talked: new Set(info.talked), collected: new Set(info.collected), kills: info.kills });
      const b = document.createElement('button');
      b.textContent = 'Seguir la partida de grupo';
      const small = document.createElement('small');
      const who = info.names ? `${together(info.names)} · ` : '';
      small.textContent = `${who}${step?.text ?? 'Historia terminada'} · ${info.coins} monedas · ${ui.formatDate(info.savedAt)}`;
      b.append(small);
      b.addEventListener('click', () => { game.sfx.select(); go(() => online.create(saved)); });
      return b;
    }));
  };
  click('btn-join', join);
  const backToTitle = () => { online.cancel(); game.setState('title'); };
  for (const id of ['online-code', 'online-name']) {
    $(id).addEventListener('keydown', (e) => {
      if (e.key === 'Escape') backToTitle();
      if (e.key === 'Enter' && $('online-code').value) join();
    });
  }
  click('btn-online-back', backToTitle);

  // ---------------- Sala de espera ----------------
  online.onLobby = () => {
    busy(false);
    const s = online.session;
    if (!s?.me) return;
    $('lobby-code').textContent = online.code;
    const list = $('lobby-members');
    list.replaceChildren();
    for (let i = 0; i < 4; i++) {
      const m = s.members[i];
      const row = document.createElement('div');
      row.className = `member${m ? '' : ' free'}`;
      if (m) {
        const dot = document.createElement('i');
        dot.style.background = LOOKS[m.look].color;
        const name = document.createElement('span');
        name.textContent = `${m.name}${m.id === s.id ? ' (tú)' : ''}${m.id === s.hostId ? ' · empieza la partida' : ''}${m.away ? ' · sin conexión' : ''}`;
        row.append(dot, name);
      } else row.textContent = 'Sitio libre';
      list.append(row);
    }
    const mine = s.members.find((m) => m.id === s.id);
    markLook(lobbyLooks, mine?.look, new Set(s.members.filter((m) => m !== mine).map((m) => m.look)));
    const host = s.id === s.hostId;
    const promoted = host && $('btn-start').hidden;
    $('btn-start').hidden = !host;
    $('lobby-wait').hidden = host;
    $('lobby-wait').textContent = `Esperando a que ${s.members.find((m) => m.id === s.hostId)?.name ?? 'alguien'} empiece la partida…`;
    // con el mando tiene que haber siempre un botón elegido (quien no crea la sala no tiene «Empezar»)
    const at = document.activeElement;
    const lost = !$('lobby-screen').contains(at) || at.offsetParent === null;
    if (usingPad() && game.state === 'lobby' && (lost || (promoted && at.id === 'btn-copy'))) $(host ? 'btn-start' : 'btn-copy').focus();
  };
  click('btn-start', () => online.session?.start());
  click('btn-lobby-leave', () => online.leave());
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(online.link);
      ui.toast('Enlace copiado: envíalo a quien quieras invitar');
    } catch {
      // sin permiso para copiar: se enseña para copiarlo a mano
      $('lobby-link').hidden = false;
      $('lobby-link').value = online.link;
      $('lobby-link').select();
    }
  };
  click('btn-copy', copy);
  click('btn-pause-copy', copy);

  // ---------------- Pausa ----------------
  click('btn-resume', () => game.setState('play'));
  click('btn-pause-map', () => game.setState('map'));
  click('btn-pause-bag', () => game.setState('bag'));
  click('btn-bag-close', () => game.setState('play'));
  game.onBag = () => ui.drawBag(game, () => game.eat());
  click('btn-pause-options', () => game.openOptions());
  click('btn-leave', () => game.leave());
  click('btn-map-close', () => game.setState('play'));
  click('btn-shop-close', () => game.setState('play'));

  // ---------------- Hogueras: viajar desde el mapa y descansar ----------------
  click('btn-rest-close', () => game.setState('play'));
  click('btn-rest-travel', () => game.setState('map'));
  const showMap = () => {
    if (!usingPad()) hideCursor();
    drawMap(game);
    drawFires(game, (id) => { pointFire(id); drawMap(game); });
  };
  const canvas = $('map-canvas');
  let over = null; // lo que tiene el ratón encima
  const overMap = (e) => {
    const thing = thingAtPoint(game, e);
    canvas.classList.toggle('over-fire', !!thing?.fire);
    if (thing?.id === over) return;
    over = thing?.id;
    pointThing(thing);
    drawMap(game);
  };
  const clickMap = (e) => {
    const id = fireAtPoint(game, e);
    if (id) { game.journey(id); return; }
    const gone = onMyMark(game, e);
    const spot = gone ? null : spotAtPoint(game, e);
    if (!gone && !spot) return;
    game.sfx.select();
    game.marks.put(spot);
    drawMap(game);
  };
  canvas.addEventListener('mousemove', (e) => { hideCursor(); overMap(e); });
  canvas.addEventListener('click', clickMap);

  // Con el mando, el stick izquierdo lleva una mira por el mapa y A hace lo mismo que un clic. Con la
  // cruceta se vuelve a los botones
  let cursor = null; // dónde está, de 0 a 1 en cada eje
  let walking = false; // el mapa se ha abierto andando: el stick no cuenta hasta soltarlo
  const hideCursor = () => { cursor = null; $('map-cursor').hidden = true; };
  // Devuelve true si en este paso el mando se ha usado para el mapa y no para los botones
  const padMap = (dt) => {
    const { x, z } = input.stick;
    const me = meOnMap(game);
    if (!x && !z) walking = false;
    if (!me || walking) return false;
    if (['menuUp', 'menuDown', 'menuLeft', 'menuRight'].some((a) => input.isDown(a))) {
      if (cursor) { hideCursor(); overMap({ clientX: -1e4, clientY: -1e4 }); } // fuera del mapa: ninguna hoguera elegida
      return false;
    }
    if (!usingPad() || (!cursor && !x && !z)) return false;
    if (!cursor) canvas.focus();
    cursor ??= me;
    const speed = Math.hypot(x, z) * CURSOR_SPEED * dt; // despacio con el stick a medias, para apuntar fino
    cursor = [cursor[0] + x * speed, cursor[1] + z * speed].map((v) => Math.max(0, Math.min(1, v)));
    const at = { x: canvas.clientLeft + cursor[0] * canvas.clientWidth, y: canvas.clientTop + cursor[1] * canvas.clientHeight };
    Object.assign($('map-cursor').style, { left: `${at.x}px`, top: `${at.y}px` });
    $('map-cursor').hidden = false;
    const box = canvas.getBoundingClientRect();
    const e = { clientX: box.left + at.x, clientY: box.top + at.y };
    overMap(e);
    if (input.wasPressed('padAccept')) clickMap(e);
    return true;
  };
  $('quest-list').addEventListener('click', (e) => {
    const { quest } = e.target.dataset;
    if (!quest) return;
    game.sfx.select();
    game.marks.follow(quest);
    drawMap(game);
  });

  // ---------------- La fragua de Bram ----------------
  game.onShop = () => ui.drawShop(game.session, (g, state) => {
    if (state === 'vale') game.session.buy(g.id); // el aviso llega con el suceso 'bought'
    else {
      game.sfx.locked();
      ui.toast({ comprado: `${g.owned ?? 'Ya lo llevas'}.`, falta: `${g.needsText}.`, caro: `Te faltan ${g.price - game.session.coins} monedas.` }[state]);
    }
  });
  click('btn-retry', () => game.retry());
  click('btn-ending', () => game.setState('play'));
  // el Intro o el espacio que ha cerrado la charla puede seguir apretado: no cuenta aquí
  click('btn-chart-close', () => { if (game.stateT > 0.6) game.setState('play'); });
  click('btn-chart-save', () => saveChart());
  click('btn-map-chart', () => game.openChart());

  // ---------------- Opciones ----------------
  const slider = (id, key, show) => {
    const el = $(id);
    const write = () => { $(`${id}-value`).textContent = show(settings[key]); };
    el.value = settings[key];
    write();
    el.addEventListener('input', () => { changeSettings({ [key]: Number(el.value) }); write(); });
  };
  const percent = (v) => `${Math.round(v * 100)} %`;
  slider('opt-volume', 'volume', percent);
  slider('opt-music', 'music', percent);
  slider('opt-effects', 'effects', percent);
  slider('opt-shake', 'shake', (v) => (v ? percent(v) : 'Ninguna'));
  slider('opt-sensitivity', 'sensitivity', (v) => `${v.toFixed(1)}×`);
  for (const [id, key] of [['opt-invert', 'invertY'], ['opt-calm', 'calm'], ['opt-rumble', 'rumble'], ['opt-marker', 'marker']]) {
    $(id).checked = settings[key];
    $(id).addEventListener('change', (e) => changeSettings({ [key]: e.target.checked }));
  }
  $('opt-text').value = settings.text;
  $('opt-text').addEventListener('change', (e) => changeSettings({ text: Number(e.target.value) }));
  $('opt-fps').addEventListener('change', (e) => changeSettings({ fps: Number(e.target.value) }));
  $('opt-quality').addEventListener('change', (e) => quality.set(e.target.value));

  let listening = false;
  let stopListening = () => {}; // deja de esperar una tecla (solo puede esperar un botón a la vez)
  let enableTimer = 0;
  const KEYS_HELP = 'Elige una acción y pulsa su tecla nueva. El ratón no cambia.';
  const keyText = (action) => keysFor(action).map(keyName).join(' o ');
  const drawKeys = (note = KEYS_HELP) => {
    const box = $('opt-keys');
    const chosen = document.activeElement?.dataset?.key;
    $('keys-note').textContent = note;
    box.replaceChildren();
    for (const [action, a] of Object.entries(ACTIONS)) {
      if (a.fixed) continue;
      const row = document.createElement('div');
      row.className = 'key-row';
      const name = document.createElement('span');
      name.textContent = a.label;
      const b = document.createElement('button');
      b.dataset.key = action;
      b.textContent = keyText(action);
      b.setAttribute('aria-label', `${a.label}: ${b.textContent}`);
      if (settings.keys[action]) row.classList.add('changed');
      b.addEventListener('click', () => {
        stopListening();
        clearTimeout(enableTimer);
        const before = b.textContent;
        b.textContent = 'Pulsa una tecla…';
        b.classList.add('waiting');
        $('keys-note').textContent = `${a.label}: pulsa la tecla nueva en el teclado, o ${usingPad() ? actionName('roll') : 'Esc'} para dejarla como está.`;
        input.enabled = false;
        listening = true;
        const done = (e) => {
          e.preventDefault();
          e.stopPropagation();
          stopListening();
          if (e.code === 'Escape') { drawKeys(); return; }
          const old = Object.fromEntries(Object.keys(ACTIONS).map((k) => [k, keyText(k)]));
          if (!bindKey(action, e.code)) { drawKeys(`${keyName(e.code)} no se puede usar: la necesita el navegador o el menú.`); return; }
          // la que se ha quedado sin su tecla recibe otra: que no sea una sorpresa en plena pelea
          const moved = Object.keys(ACTIONS).filter((k) => k !== action && keyText(k) !== old[k]).map((k) => `«${ACTIONS[k].label}» pasa a ${keyText(k)}`);
          drawKeys(`«${a.label}» es ahora ${keyText(action)}.${moved.length ? ` ${moved.join('. ')}.` : ''}`);
        };
        stopListening = () => {
          window.removeEventListener('keydown', done, true);
          b.textContent = before;
          b.classList.remove('waiting');
          listening = false;
          enableTimer = setTimeout(() => { input.enabled = true; }, 50);
          stopListening = () => {};
        };
        window.addEventListener('keydown', done, true);
      });
      row.append(name, b);
      box.append(row);
    }
    if (chosen) box.querySelector(`[data-key="${chosen}"]`)?.focus();
  };
  click('btn-keys-reset', () => { changeSettings({ keys: {} }); drawKeys('Todas las teclas vuelven a ser las de fábrica.'); });
  click('btn-options-back', () => game.closeOptions());

  // ---------------- Al cambiar de pantalla ----------------
  const FIRST = { title: 'btn-new', online: 'online-name', lobby: 'btn-start', pause: 'btn-resume', options: 'btn-options-back', map: 'btn-map-close', shop: 'btn-shop-close', bag: 'btn-bag-close', rest: 'btn-rest-close', gameover: 'btn-retry', ending: 'btn-ending', chart: 'btn-chart-close' };
  ui.onScreen((name) => {
    stopListening();
    held.dir = null;
    padKeys.close();
    if (name === 'title') { closeConfirm(); if (game.savedSave) $('btn-continue').focus(); else $('btn-new').focus(); return; }
    if (name === 'online') {
      drawSaves();
      $('online-invite').hidden = !invited;
      markLook(onlineLooks, settings.look);
      busy(false);
    }
    if (name === 'pause') {
      const net = game.session.online;
      $('pause-note').textContent = net ? `Partida ${online.code}. El mundo sigue en marcha.` : 'La niebla no avanza mientras tanto.';
      $('btn-pause-copy').hidden = !net;
      $('btn-leave').textContent = net ? 'Salir de la partida' : 'Guardar y salir al título';
    }
    if (name === 'options') { drawKeys(); $('opt-quality').value = quality.get(); $('opt-fps').value = settings.fps; }
    if (name === 'chart') drawChart(game.session);
    if (name === 'map') { $('btn-map-chart').hidden = !game.session.flags.has(CHART); forgetFires(); pointFire(null); hideCursor(); walking = true; showMap(); }
    if (name === 'rest') drawRest(game);
    if (name === 'shop') game.onShop();
    if (name === 'bag') game.onBag();
    const meat = name === 'bag' && usingPad() && $('bag-list').querySelector('button[aria-disabled="false"]'); // con hambre, lo primero es comer
    (meat || $(FIRST[name]))?.focus();
    if (['options', 'shop', 'bag'].includes(name)) $(`${name}-screen`).querySelector('.panel').scrollTop = 0; // se empieza por arriba: el botón de cerrar está siempre a la vista
  });
  setInterval(() => { if (game.state === 'map') showMap(); }, 500);
  // Tab también cierra el mapa. Se mira antes que nadie (true): si no, solo movería el botón elegido
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Tab' || game.state !== 'map' || input.bindings.Tab !== 'map') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) game.setState('play');
  }, true);

  // ---------------- Mando ----------------
  // La cruceta (o el stick) salta de botón en botón; si se mantiene, sigue. A lo pulsa y B vuelve atrás.
  const BACK = { online: 'btn-online-back', pause: 'btn-resume', options: 'btn-options-back', map: 'btn-map-close', shop: 'btn-shop-close', bag: 'btn-bag-close', rest: 'btn-rest-close', chart: 'btn-chart-close' };
  const REPEAT_AFTER = 400; // ms
  const REPEAT_EVERY = 90;
  const held = { dir: null, next: 0 };
  // Dirección del mando en este paso: { x, y } solo al pulsar y en cada repetición
  const padStep = () => {
    const tilt = (v) => (Math.abs(v) > 0.6 ? Math.sign(v) : 0);
    const cross = (more, less) => (input.isDown(more) ? 1 : 0) - (input.isDown(less) ? 1 : 0);
    const y = cross('menuDown', 'menuUp') || tilt(input.stick.z);
    const x = y ? 0 : cross('menuRight', 'menuLeft') || tilt(input.stick.x);
    const dir = `${x} ${y}`;
    const now = performance.now();
    // pantalla nueva: lo que ya venía apretado (andar, por ejemplo) no cuenta hasta soltarlo
    if (held.dir === null) { held.dir = dir; held.next = Infinity; }
    const fresh = dir !== held.dir;
    if (!fresh && now < held.next) return { x: 0, y: 0 };
    held.dir = dir;
    held.next = now + (fresh ? REPEAT_AFTER : REPEAT_EVERY);
    return { x, y };
  };
  const padKeys = createPadKeyboard({ input, sfx: game.sfx });
  const WRITES = { 'online-name': 'name', 'online-code': 'code' };
  const padMenu = (dt) => {
    const screen = $(`${game.state}-screen`);
    if (!screen) return;
    if (listening) { // se espera una tecla del teclado: con el mando solo se puede dejar
      if (input.wasPressed('padBack') || input.wasPressed('padAccept')) { stopListening(); drawKeys(); }
      input.endStep();
      return;
    }
    if (padKeys.open) {
      if (!usingPad()) { padKeys.close(); return; } // se ha pasado al teclado, o el mando se ha apagado
      padKeys.step(padStep(), dt);
      input.endStep(); // los botones solo escriben: si no, el de pausa volvería además al título
      return;
    }
    if (input.wasPressed('padBack')) {
      if (game.state === 'title' && !$('title-confirm').hidden) { $('btn-new-no').click(); $('btn-new').focus(); } else $(BACK[game.state])?.click();
      return;
    }
    if (game.state === 'bag' && input.wasPressed('menuRight')) { $('btn-bag-close').click(); return; } // el botón que la abre la cierra
    if (game.state === 'map') {
      $('quest-list').scrollTop += input.scroll * 9; // el stick derecho pasa la lista de misiones
      if (padMap(dt)) return;
    }
    const { x: side, y: move } = padStep();
    const items = [...screen.querySelectorAll('button, input, select')].filter((e) => !e.disabled && e.offsetParent !== null);
    if (!items.length) return;
    let at = items.indexOf(document.activeElement);
    if (move) {
      const looks = items[at]?.closest('.looks');
      do at = at < 0 && move < 0 ? items.length - 1 : (at + move + items.length) % items.length;
      while (looks && items[at].closest('.looks') === looks); // la ropa es una sola fila
      const chosen = items[at].closest('.looks')?.querySelector('.chosen');
      if (chosen) at = items.indexOf(chosen);
      items[at].focus();
    }
    if (side) { // los que están uno al lado del otro
      const beside = items[at]?.closest('.looks, .row');
      if (beside && items[at + side]?.closest('.looks, .row') === beside) items[at += side].focus();
    }
    const el = items[at];
    if (side && el?.type === 'range') {
      el.value = Number(el.value) + side * Number(el.step) * 2;
      el.dispatchEvent(new Event('input'));
    }
    // las listas desplegables no se abren con el mando: se pasa de una opción a la siguiente
    const accept = input.wasPressed('padAccept');
    if (el?.tagName === 'SELECT') {
      const to = accept ? (el.selectedIndex + 1) % el.options.length : Math.max(0, Math.min(el.options.length - 1, el.selectedIndex + side));
      if (to !== el.selectedIndex) { el.selectedIndex = to; el.dispatchEvent(new Event('change')); }
    } else if (accept && WRITES[el?.id]) {
      game.sfx.select();
      padKeys.show(el, WRITES[el.id], (complete) => { if (complete && el.id === 'online-code') $('btn-join').focus(); });
    } else if (accept) el?.click();
  };
  return { padMenu, invited };
}
