// Menús con botones: título, jugar en línea, sala de espera, pausa y opciones.
// Funcionan con ratón, teclado (Tab e Intro) y mando (cruceta y botón A).

import { settings, changeSettings, ACTIONS, keysFor, bindKey, keyName } from './settings.js';
import { parseCode } from './net/protocol.js';
import { mainStep } from './sim/quests-data.js';
import { LOOKS } from './looks.js';
import { loadGroupSaves } from './save.js';
import { drawMap, fireAtPoint, pointFire } from './map-view.js';
import { drawFires, drawRest, forgetFires } from './fires-menu.js';
import * as ui from './ui.js';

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
  online.onError = (text) => error(text);
  const go = (fn) => { error(''); busy(true); fn(); };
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
      small.textContent = `${step?.text ?? 'Historia terminada'} · ${info.coins} monedas · ${ui.formatDate(info.savedAt)}`;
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
    $('btn-start').hidden = !host;
    $('lobby-wait').hidden = host;
    $('lobby-wait').textContent = `Esperando a que ${s.members.find((m) => m.id === s.hostId)?.name ?? 'alguien'} empiece la partida…`;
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
  click('btn-pause-options', () => game.openOptions());
  click('btn-leave', () => game.leave());
  click('btn-map-close', () => game.setState('play'));
  click('btn-shop-close', () => game.setState('play'));

  // ---------------- Hogueras: viajar desde el mapa y descansar ----------------
  click('btn-rest-close', () => game.setState('play'));
  click('btn-rest-travel', () => game.setState('map'));
  const showMap = () => { drawMap(game); drawFires(game, (id) => { pointFire(id); drawMap(game); }); };
  const canvas = $('map-canvas');
  let over = null; // hoguera que tiene el ratón encima
  canvas.addEventListener('mousemove', (e) => {
    const id = fireAtPoint(game, e);
    canvas.classList.toggle('over-fire', !!id);
    if (id === over) return;
    over = id;
    pointFire(id);
    drawMap(game);
  });
  canvas.addEventListener('click', (e) => { const id = fireAtPoint(game, e); if (id) game.journey(id); });

  // ---------------- La fragua de Bram ----------------
  game.onShop = () => ui.drawShop(game.session, (g, state) => {
    if (state === 'vale') game.session.buy(g.id); // el aviso llega con el suceso 'bought'
    else {
      game.sfx.locked();
      ui.toast({ comprado: 'Ya lo llevas.', falta: `${g.needsText}.`, caro: `Te faltan ${g.price - game.session.coins} monedas.` }[state]);
    }
  });
  click('btn-retry', () => game.retry());
  click('btn-ending', () => game.setState('play'));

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
  slider('opt-sensitivity', 'sensitivity', (v) => `${v.toFixed(1)}×`);
  for (const [id, key] of [['opt-invert', 'invertY'], ['opt-shake', 'shake'], ['opt-marker', 'marker']]) {
    $(id).checked = settings[key];
    $(id).addEventListener('change', (e) => changeSettings({ [key]: e.target.checked }));
  }
  $('opt-quality').addEventListener('change', (e) => quality.set(e.target.value));

  let stopListening = () => {}; // deja de esperar una tecla (solo puede esperar un botón a la vez)
  let enableTimer = 0;
  const drawKeys = () => {
    const box = $('opt-keys');
    box.replaceChildren();
    for (const [action, a] of Object.entries(ACTIONS)) {
      if (a.fixed) continue;
      const row = document.createElement('div');
      row.className = 'key-row';
      const name = document.createElement('span');
      name.textContent = a.label;
      const b = document.createElement('button');
      b.textContent = keysFor(action).map(keyName).join(' o ');
      b.addEventListener('click', () => {
        stopListening();
        clearTimeout(enableTimer);
        const before = b.textContent;
        b.textContent = 'Pulsa una tecla…';
        input.enabled = false;
        const done = (e) => {
          e.preventDefault();
          e.stopPropagation();
          stopListening();
          if (e.code !== 'Escape' && !bindKey(action, e.code)) ui.toast('Esa tecla no se puede usar');
          drawKeys();
        };
        stopListening = () => {
          window.removeEventListener('keydown', done, true);
          b.textContent = before;
          enableTimer = setTimeout(() => { input.enabled = true; }, 50);
          stopListening = () => {};
        };
        window.addEventListener('keydown', done, true);
      });
      row.append(name, b);
      box.append(row);
    }
  };
  click('btn-keys-reset', () => { changeSettings({ keys: {} }); drawKeys(); });
  click('btn-options-back', () => game.closeOptions());

  // ---------------- Al cambiar de pantalla ----------------
  const FIRST = { title: 'btn-new', online: 'online-name', lobby: 'btn-start', pause: 'btn-resume', options: 'btn-options-back', map: 'btn-map-close', shop: 'btn-shop-close', rest: 'btn-rest-close', gameover: 'btn-retry', ending: 'btn-ending' };
  ui.onScreen((name) => {
    stopListening();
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
    if (name === 'options') { drawKeys(); $('opt-quality').value = quality.get(); }
    if (name === 'map') { forgetFires(); pointFire(null); showMap(); }
    if (name === 'rest') drawRest(game);
    if (name === 'shop') game.onShop();
    $(FIRST[name])?.focus();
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
  // La cruceta (o el stick) salta de botón en botón; A lo pulsa.
  let stick = 0;
  const padMenu = () => {
    const screen = $(`${game.state}-screen`);
    if (!screen) return;
    const up = input.wasPressed('menuUp');
    const down = input.wasPressed('menuDown');
    const tilt = Math.abs(input.stick.z) > 0.6 ? Math.sign(input.stick.z) : 0;
    const move = (down ? 1 : 0) - (up ? 1 : 0) || (tilt !== stick ? tilt : 0);
    stick = tilt;
    const items = [...screen.querySelectorAll('button, input, select')].filter((e) => !e.disabled && e.offsetParent !== null);
    if (!items.length) return;
    let at = items.indexOf(document.activeElement);
    if (move) {
      at = (at + move + items.length) % items.length;
      items[at].focus();
    }
    const side = (input.wasPressed('menuRight') ? 1 : 0) - (input.wasPressed('menuLeft') ? 1 : 0);
    const el = items[at];
    if (side && el?.type === 'range') {
      el.value = Number(el.value) + side * Number(el.step) * 2;
      el.dispatchEvent(new Event('input'));
    }
    if (input.wasPressed('padAccept')) el?.click();
  };
  return { padMenu, invited };
}
