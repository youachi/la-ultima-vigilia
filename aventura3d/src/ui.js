// Lo que se ve en HTML encima del 3D mientras juegas: corazones, monedas, resistencia, objeto,
// misión, compañeros, vida del jefe, avisos y diálogos. Los menús con botones están en menus.js.

import { ITEMS } from './sim/player.js';
import { eatState } from './sim/bag.js';
import { GOODS, goodState } from './sim/shop-data.js';
import { clock } from './sim/memory.js';
import { mainStep, leftToDo, lastStep } from './sim/quests-data.js';
import { BIG_NAMES, isBoss } from './sim/elites-data.js';
import { LOOKS } from './looks.js';
import { settings } from './settings.js';
import { actionName, buttonName, named, usingPad } from './pad.js';

const $ = (id) => document.getElementById(id);
const HEART_PATH = 'M8 14 C3 10 0 7.5 0 4.5 C0 2 2 0 4.3 0 C5.8 0 7.2 .9 8 2.2 C8.8 .9 10.2 0 11.7 0 C14 0 16 2 16 4.5 C16 7.5 13 10 8 14 Z';
const STAMINA_LEN = 2 * Math.PI * 16; // longitud del círculo de la rueda de resistencia
const ITEM_INFO = { arco: { name: 'Arco' }, bombas: { name: 'Pólvora' } };

let shown = {};             // lo último escrito en cada sitio: solo se toca la página si cambia
let staminaVisibleT = 0;
let helpT = 0;
let left = '';              // lo que queda tras la historia
let last = null;            // y, si no queda nada, lo último
let grouped = false;        // en línea: la ayuda de teclas dice cómo avisar
const timers = {};
const screenListeners = [];

const set = (key, value, write) => {
  if (shown[key] === value) return;
  shown[key] = value;
  write(value);
};
const text = (id, value) => set(id, value, (v) => { $(id).textContent = v; });
const show = (id, on) => set(`${id}?`, on, (v) => { $(id).hidden = !v; });

// Enseña un elemento un rato (añadiéndole la clase "show")
function flash(id, ms) {
  const el = $(id);
  el.classList.remove('show');
  void el.offsetWidth; // reinicia la animación CSS
  el.classList.add('show');
  clearTimeout(timers[id]);
  timers[id] = setTimeout(() => el.classList.remove('show'), ms);
  timers[id]?.unref?.(); // en las pruebas de Node, que no impida terminar
}

// ---------------- Pantallas ----------------

const SCREENS = ['title', 'online', 'lobby', 'pause', 'options', 'map', 'shop', 'bag', 'rest', 'gameover', 'ending', 'chart', 'intro'];
export const onScreen = (fn) => screenListeners.push(fn);

export function showScreen(name, game) {
  for (const s of SCREENS) $(`${s}-screen`).hidden = s !== name;
  $('hud').hidden = ['title', 'online', 'lobby', 'options', 'map', 'ending', 'chart', 'intro'].includes(name);
  $('dialog').hidden = name !== 'dialog';
  $('hud').classList.toggle('talking', name === 'dialog'); // hablando, solo la conversación
  for (const fn of screenListeners) fn(name, game);
}

export function resetHud() {
  $('overheard').classList.remove('show'); // de la partida anterior
  waiting = [];
  shown = {};
  helpT = 45; // segundos que se ve la ayuda de teclas al empezar
}
export function setGrouped(online) { grouped = online; drawKeyNames(); }

// En el título: "Continuar" solo si hay una partida guardada
export function setTitleSave(save) {
  $('btn-continue').hidden = !save;
  $('btn-new').textContent = 'Nueva partida';
  $('save-info').textContent = save ? `${save.region} · ${save.coins} monedas · ${formatDate(save.savedAt)}` : '';
}
export const formatDate = (t) => new Date(t).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });

// ---------------- Avisos ----------------

// Aviso de interacción: "[E] Hablar con ...". "it" viene de sim/interactions.js
export function showPrompt(it, session) {
  show('prompt', !!it);
  if (!it) return;
  text('prompt-key', actionName('interact'));
  text('prompt-text', it.label);
  const revive = it.kind === 'revive' ? session.players.get(it.id)?.revive ?? 0 : 0;
  set('prompt-bar', Math.round(revive * 100), (v) => { $('prompt-bar').style.width = `${v}%`; });
}

// Cuadro de diálogo
export function updateDialog(dialogue) {
  if (!dialogue.active) return;
  $('dialog-name').textContent = dialogue.speaker;
  $('dialog-text').textContent = dialogue.text;
  $('dialog-next').style.visibility = dialogue.lineDone ? 'visible' : 'hidden';
}

// Aviso breve abajo a la derecha
export function toast(message, ms = 2600) {
  $('toast').textContent = message;
  flash('toast', ms);
}
// Lo que pasa a lo lejos (cuervos, una bocina, la lluvia) no pisa lo que se está leyendo: espera a que se vaya
// su turno, y si se juntan muchos se quedan los últimos
let later = 0;
let waiting = [];
export function toastLater(message, ms) {
  waiting = [...waiting, [message, ms]].slice(-3);
  nextToast();
}
function nextToast() {
  clearTimeout(later);
  if (!waiting.length) return;
  if (!$('toast').classList.contains('show')) toast(...waiting.shift());
  if (waiting.length) { later = setTimeout(nextToast, 400); later.unref?.(); }
}
export const hideToast = () => $('toast').classList.remove('show');
export const showSaved = () => flash('saved', 1600);

// Tarjeta grande: algo importante que has conseguido
export function showCard(title, body, ms = 5500) {
  $('card-title').textContent = title;
  $('card-text').textContent = body;
  $('card').style.animationDuration = `${ms}ms`;
  flash('card', ms);
}

// Lo que dice un vecino a otro cuando pasas cerca
export function showOverheard(name, line, ms) {
  $('overheard-name').textContent = name;
  $('overheard-text').textContent = line;
  flash('overheard', ms);
}

export const mapKey = () => actionName('map');

// Rótulos fijos con teclas o botones. Se rehacen al pasar del teclado al mando y al cambiar una tecla
export function drawKeyNames() {
  const pad = usingPad();
  const walk = ['forward', 'left', 'back', 'right'].map(actionName);
  const help = [
    [pad ? 'Stick' : walk.join(walk.every((k) => k?.length === 1) ? '' : ' '), 'moverse'], [pad ? 'Stick derecho' : 'Ratón', 'mirar'], [actionName('sprint'), 'correr'], [actionName('jump'), 'saltar'],
    [pad ? actionName('attack') : 'Clic', 'espada'], [actionName('roll'), 'voltereta'], [actionName('lock'), 'fijar enemigo'], [actionName('map'), 'mapa'], [actionName('bag'), 'mochila'], [actionName('menu'), 'pausa'],
    ...(grouped ? [[actionName('call'), 'avisar al grupo']] : []),
  ];
  $('help').replaceChildren(...help.flatMap(([key, what], i) => {
    const k = document.createElement('kbd');
    k.textContent = key;
    return [i ? ' · ' : '', k, ` ${what}`];
  }));
  $('dialog-next').textContent = `▼ ${actionName('interact')}`;
  $('intro-skip').textContent = pad ? `${actionName('jump')} para saltar` : 'Cualquier tecla para saltar';
  $('scene-skip').textContent = $('intro-skip').textContent;
  const pads = ['jump', 'roll', 'attack', 'interact', 'item', 'use', 'lock', 'sprint', 'call', 'eat', 'bag', 'map', 'menu'];
  const what = ['saltar', 'voltereta', 'espada', 'hablar, abrir y acariciar', 'cambiar objeto', 'usar', 'fijar', 'correr', 'avisar al grupo', 'comer carne', 'mochila', 'mapa', 'pausa'];
  if (pad) $('online-pad-note').textContent = `${actionName('jump')} en el nombre o en el código: escribir`;
  $('pad-note').textContent = `Con mando: ${pads.map((a, i) => `${buttonName(a)} ${what[i]}`).join(' · ')}`;
}
// Quien coge el mando a media partida no ha visto qué hace cada botón
export const remindKeys = () => { helpT = Math.max(helpT, 20); };

// Cartel con el nombre de la zona
export function showBanner(name) {
  $('banner').textContent = name;
  flash('banner', 3200);
}

export const flashDamage = () => flash('damage-flash', 500);
// Fundido a negro al cambiar de sitio: lo que decían los vecinos de allí se deja de oír
export function fade() {
  $('overheard').classList.remove('show');
  flash('fade', 700);
}
// El reto del sitio donde estás (debajo del objetivo). "c" viene de sim/challenges.js
export function setChallenge(c) {
  show('challenge', !!c);
  if (!c) return;
  text('challenge-name', c.name);
  text('challenge-text', c.text);
}
export const questChanged = () => flash('quest', 1500);  // destello en el objetivo
export const setNetStatus = (message) => { $('net-status').hidden = !message; $('net-status').textContent = message; };
// Lo que enseña cada golpe (lessons.js), con la tecla o el botón de la voltereta
export const lessonText = (lesson) => lesson.tip.replace('{roll}', `voltereta (${actionName('roll')})`);
export function setGameOver(coins, lesson) {
  hideToast(); // la pantalla ya lo cuenta
  $('go-coins').textContent = coins;
  $('go-why').hidden = !lesson;
  if (lesson) $('go-why').textContent = `Te ha vencido ${lesson.by}. ${lessonText(lesson)}`;
}

// second: ¿es el segundo faro? (el final de verdad)
export function showEnding(session, second) {
  $('ending-first').hidden = second;
  $('ending-last').hidden = !second;
  $('btn-ending').textContent = second ? 'Seguir explorando' : 'Seguir';
  const names = [...session.players.values()].map((p) => p.name).filter(Boolean);
  $('ending-names').textContent = names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0] ?? 'Maren';
}

// Lo que vende Bram. Se vuelve a escribir solo cuando cambia algo (monedas o compras)
export function drawShop(session, onBuy) {
  const states = GOODS.map((g) => goodState(g, session));
  set('shop', `${session.coins}|${states}`, () => {
    $('shop-coins').textContent = `Monedas: ${session.coins}`;
    const chosen = document.activeElement?.dataset?.good;
    $('shop-list').replaceChildren(...GOODS.map((g, i) => {
      const b = document.createElement('button');
      const name = document.createElement('b');
      const price = document.createElement('span');
      const note = document.createElement('small');
      name.textContent = g.name;
      price.textContent = { comprado: g.owned ?? 'Ya lo llevas', falta: g.needsText, caro: `${g.price} monedas · te faltan ${g.price - session.coins}`, vale: `${g.price} monedas` }[states[i]];
      note.textContent = g.text;
      b.className = `good ${states[i]}`;
      b.dataset.good = g.id;
      b.setAttribute('aria-disabled', String(states[i] !== 'vale'));
      b.append(name, price, note);
      b.addEventListener('click', () => onBuy(g, states[i]));
      return b;
    }));
    if (chosen) $('shop-list').querySelector(`[data-good="${chosen}"]`)?.focus();
  });
}

// La mochila: lo que lleva Maren. La carne se come desde aquí (o con su tecla); lo demás solo se mira
export function drawBag(game, onEat) {
  const { session, player: p } = game;
  const has = (f) => session.flags.has(f);
  const state = eatState(p, session);
  const rows = [
    { id: 'carne', name: 'Carne asada', count: session.meat, text: { vale: `${usingPad() ? `Elígela y pulsa ${actionName('jump')}` : 'Pulsa'} para comer una: medio corazón`, lleno: 'Medio corazón cada una. Ahora tienes toda la vida', vacia: 'La dejan los animales al cazarlos', 'ahora-no': 'Ahora no puedes comer' }[state], use: state === 'vale' },
    { id: 'monedas', name: 'Monedas', count: session.coins, text: 'Bram vende cosas útiles en su banco' },
    { id: 'espada', name: 'Espada del abuelo', text: has('mejora:filo') ? 'Con filo de dos temples' : 'La que no volvió a salir con él' },
    ...(has('arco') ? [{ id: 'arco', name: 'Arco', count: p.arrows, text: has('mejora:puntas') ? 'Flechas con punta de acero' : 'Las flechas se recuperan solas' }] : []),
    ...(has('bombas') ? [{ id: 'bombas', name: 'Pólvora', count: p.bombs, text: 'Las cargas se recuperan solas' }] : []),
    ...GOODS.filter((g) => has(g.flag) && !['filo', 'puntas', 'candelero'].includes(g.id)).map((g) => ({ id: g.id, name: g.name, text: g.text })),
  ];
  set('bag', JSON.stringify(rows), () => {
    const chosen = document.activeElement?.dataset?.bag;
    $('bag-hearts').innerHTML = hearts(p.hp, p.maxHp, true);
    $('bag-list').replaceChildren(...rows.map((r) => {
      const b = document.createElement(r.id === 'carne' ? 'button' : 'div');
      const icon = document.createElement('i');
      const name = document.createElement('b');
      const count = document.createElement('span');
      const note = document.createElement('small');
      icon.className = `bag-icon ${r.id}`;
      name.textContent = r.name;
      count.textContent = r.count === undefined ? '' : `×${r.count}`;
      note.textContent = r.text;
      b.className = `bag-row${r.use === false ? ' off' : ''}`;
      b.append(icon, name, count, note);
      if (r.id === 'carne') { b.dataset.bag = r.id; b.setAttribute('aria-disabled', String(!r.use)); b.addEventListener('click', onEat); }
      return b;
    }));
    if (chosen) $('bag-list').querySelector(`[data-bag="${chosen}"]`)?.focus();
  });
}

// ---------------- En cada fotograma ----------------

function hearts(hp, maxHp, small = false) {
  let out = '';
  for (let i = 0; i < maxHp / 2; i++) {
    const v = hp - i * 2;
    out += `<svg class="heart ${v >= 2 ? 'full' : v === 1 ? 'half' : 'empty'}${small ? ' small' : ''}" viewBox="0 0 16 14"><path class="bg" d="${HEART_PATH}"/><path class="fg" d="${HEART_PATH}"/></svg>`;
  }
  return out;
}

export function updateHud(game, dt) {
  const { player: p, session } = game;

  set('hearts', `${p.hp}/${p.maxHp}`, () => {
    $('hearts').innerHTML = hearts(p.hp, p.maxHp);
    $('hearts').classList.toggle('low', p.hp <= 2);
  });
  text('coin-count', session.coins);
  show('meat', session.meat > 0);
  text('meat-count', session.meat);
  text('meat-key', actionName('eat'));

  // Rueda de resistencia: aparece al gastarla y se esconde un rato después de llenarse
  const frac = p.stamina / p.staminaMax;
  staminaVisibleT = frac < 1 ? 1 : Math.max(0, staminaVisibleT - dt);
  set('stamina', Math.round(Math.min(1, staminaVisibleT * 3) * 20) / 20, (v) => { $('stamina').style.opacity = v; });
  set('tired', p.tired, (v) => $('stamina').classList.toggle('tired', v));
  set('stamina-arc', Math.round(frac * 100), (v) => $('stamina-arc').setAttribute('stroke-dasharray', `${(v / 100) * STAMINA_LEN} ${STAMINA_LEN}`));

  // Objeto elegido
  const item = session.flags.has(ITEMS[p.item]) ? ITEMS[p.item] : null;
  show('item', !!item);
  if (item) {
    $('item-icon').className = item; // el dibujo está en style.css
    text('item-name', ITEM_INFO[item].name);
    text('item-count', item === 'arco' ? p.arrows : p.bombs);
    text('item-keys', `${item === 'arco' ? `Mantén ${actionName('use')} para apuntar` : `${actionName('use')} usar`}${ITEMS.filter((i) => session.flags.has(i)).length > 1 ? ` · ${actionName('item')} cambiar` : ''}`);
  }
  show('crosshair', !!p.aiming && game.lockId === null); // con algo fijado la flecha va a él: la mira engañaría

  const step = mainStep(session);
  // terminada la historia, lo que queda por hacer en la isla (solo se cuenta cuando cambia algo)
  if (!step) set('left', session.flags.size + session.talked.size, () => { left = leftToDo(session); last = lastStep(session); });
  text('quest-text', (step ?? last)?.text ?? 'Los dos faros arden. La isla es vuestra.');
  const help = step ? (game.hints.helping ? named(step.help) : '') : left ? `Quedan ${left}. Elige adónde ir en el mapa (${mapKey()})` : 'En la carta de Halmar no queda nada en blanco.';
  show('quest-help', !!help);
  if (help) text('quest-help', help);
  const followed = game.marks.text;
  show('quest-mark', !!followed);
  if (followed) text('quest-mark', followed);
  set('mine', LOOKS[p.look ?? 0].color, (v) => { $('quest-mark').style.setProperty?.('--mine', v); });

  // Compañeros
  if (session.online) {
    const others = [...session.players.values()].filter((q) => q.id !== p.id);
    const key = others.map((q) => `${q.id}:${q.name}:${q.hp}/${q.maxHp}:${q.down > 0}:${q.dead}:${q.away}:${q.look}`).join('|');
    set('team', key, () => {
      $('team').innerHTML = '';
      for (const q of others) {
        const row = document.createElement('div');
        row.className = `mate${q.down > 0 || q.dead ? ' down' : ''}${q.away ? ' away' : ''}`;
        const name = document.createElement('span');
        name.textContent = `${q.name}${q.away ? ' (volviendo…)' : q.down > 0 ? ' ✚ en el suelo' : q.dead ? ' ✚ vuelve enseguida' : ''}`; // textContent: un nombre nunca puede meter HTML
        name.style.borderColor = LOOKS[q.look ?? 0].color;
        const h = document.createElement('span');
        h.innerHTML = hearts(q.hp, q.maxHp, true);
        row.append(name, h);
        $('team').append(row);
      }
    });
    text('ping', `${session.connection.ping} ms`);
  }
  show('team', session.online);
  show('ping', session.online);

  // Jefe o criatura fuerte: su nombre y su vida, mientras te ha visto
  const boss = session.enemies.find((e) => e.type in BIG_NAMES && e.mode !== 'sleep' && e.mode !== 'wander' && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < (isBoss(e.type) ? 45 : 24) && (e.hp < e.maxHp || e.mode !== 'idle'));
  show('boss', !!boss);
  const { now } = session.memory; // un recuerdo: con su cronómetro
  if (boss) text('boss-name', `${BIG_NAMES[boss.type]}${now?.id === boss.type ? ` · ${clock(Math.floor(now.t) * 10).slice(0, -2)}` : ''}`);
  if (boss) set('boss-fill', Math.round((boss.hp / boss.maxHp) * 200) / 2, (v) => { $('boss-fill').style.transform = `scaleX(${v / 100})`; });

  // Caído o derrotado en línea
  const fallen = session.online && (p.down > 0 || p.dead);
  show('fallen', fallen);
  if (fallen) {
    text('fallen-text', p.dead ? 'Volvéis enseguida…' : `Has caído. Un compañero puede levantarte: ${Math.ceil(p.down)} s · ${actionName('call')} para pedir ayuda`);
    show('fallen-why', !!game.hurtBy);
    if (game.hurtBy) text('fallen-why', lessonText(game.hurtBy));
    set('fallen-bar', Math.round((p.revive ?? 0) * 100), (v) => { $('fallen-bar').style.width = `${v}%`; });
  }

  if (game.state === 'play' && helpT > 0) helpT -= dt;
  show('help', helpT > 0);
}

// Texto de la apertura
// Apertura: el texto entra palabra a palabra; '' lo hace desaparecer
// Las escenas de los jefes: bandas negras, sin nada más en pantalla, y su nombre
export function setFilming(on, skippable = true) {
  $('hud').classList.toggle('filming', on);
  $('saved').classList.toggle('filming', on);
  $('scene-bars').classList.toggle('on', on);
  $('scene-bars').classList.toggle('fixed', on && !skippable);
}
export function showSceneCard(name, line, seconds) {
  $('scene-name').textContent = name;
  $('scene-text').textContent = line;
  $('scene-card').style.animationDuration = `${seconds}s`;
  flash('scene-card', seconds * 1000);
}
export const hideSceneCard = () => $('scene-card').classList.remove('show');

export function showIntroText(t) {
  const p = $('intro-text');
  p.classList.toggle('out', !t);
  if (!t) return;
  p.replaceChildren(...t.split(' ').map((w, i) => {
    const s = document.createElement('span');
    s.textContent = `${w} `;
    s.style.animationDelay = `${i * 75}ms`;
    return s;
  }));
}
export function startIntro() {
  $('intro-text').replaceChildren();
  $('intro-title').classList.remove('show');
  $('intro-screen').classList.remove('out');
}
export const showIntroTitle = () => $('intro-title').classList.add('show');
export const openBars = () => $('intro-screen').classList.add('out'); // las bandas negras se apartan
export const setVeil = (v) => set('veil', Math.round(v * 100) / 100, (o) => { $('film-veil').style.opacity = o; });

// Vida de un enemigo sobre su cabeza. foe: { x, y, z, part: 0..1 } o null
export function setFoe(foe, camera) {
  let on = !!foe;
  if (on) {
    const e = camera.matrixWorldInverse.elements;
    const p = camera.projectionMatrix.elements;
    const vz = e[2] * foe.x + e[6] * foe.y + e[10] * foe.z + e[14];
    on = vz < -0.5;
    if (on) {
      const x = (p[0] * (e[0] * foe.x + e[4] * foe.y + e[8] * foe.z + e[12])) / -vz;
      const y = (p[5] * (e[1] * foe.x + e[5] * foe.y + e[9] * foe.z + e[13])) / -vz;
      $('foe').style.transform = `translate(${((x + 1) * 50).toFixed(2)}vw, ${((1 - y) * 50).toFixed(2)}vh)`;
      set('foe-fill', Math.round(Math.max(0, foe.part) * 100), (v) => { $('foe-fill').style.transform = `scaleX(${v / 100})`; });
    }
  }
  show('foe', on);
}

// Marca del objetivo: un rombo con la distancia. Si queda fuera de la pantalla, se pega al borde
// con una flecha hacia donde hay que girar.
export const setMarker = (goal, camera, me, name) => pointAt('marker', goal, camera, me, name);

// Las marcas que ponen los jugadores en el mapa: { x, y, z, color, name }
const MARKS = 4;
export function setMarks(list, camera, me) {
  for (let i = 0; i < MARKS; i++) {
    const m = list[i];
    if (m) set(`mark-${i}#`, m.color, (v) => { $(`mark-${i}`).style.color = v; });
    pointAt(`mark-${i}`, m, camera, me, m?.name);
  }
}

// Los avisos del grupo (calls.js): { x, y, z, color, text }. También se ven de cerca
export function setCalls(list, camera, me) {
  const edge = Math.max(0.4, 1 - (360 * settings.text) / (globalThis.innerWidth || 1600)); // la frase ocupa hasta 340 px, o más con la letra grande: que no se corte en el borde
  for (let i = 0; i < MARKS; i++) {
    const c = list[i];
    if (c) set(`call-${i}#`, c.color, (v) => { $(`call-${i}`).style.color = v; });
    pointAt(`call-${i}`, c, camera, me, c?.text, 0, edge);
  }
}

// Los paneles que una marca no debe pisar, en partes de la pantalla (0..1). Se miden de vez en cuando: preguntarlo
// en cada imagen obligaría a recolocar la página
let panels = [];
let panelsAt = -1;
function measurePanels() {
  const now = performance.now();
  if (now - panelsAt < 300) return;
  panelsAt = now;
  const [w, h] = [globalThis.innerWidth || 1, globalThis.innerHeight || 1];
  panels = [['top-right', 1], ['team', 1], ['hearts', 1], ...($('toast').classList.contains('show') ? [['toast', -1]] : [])].flatMap(([id, way]) => {
    const r = $(id).getBoundingClientRect?.();
    return r?.width ? [{ x0: (r.left - 45) / w, x1: (r.right + 45) / w, y0: (r.top - 36) / h, y1: (r.bottom + 14) / h, way }] : [];
  });
}

// near: más cerca de esto no se enseña
function pointAt(id, goal, camera, me, name = '', near = 5, edge = 0.93) {
  const d = goal ? Math.hypot(goal.x - me.x, goal.z - me.z) : 0;
  const on = !!goal && d >= near;
  show(id, on);
  if (!on) return;
  const e = camera.matrixWorldInverse.elements;
  const vx = e[0] * goal.x + e[4] * goal.y + e[8] * goal.z + e[12];
  const vy = e[1] * goal.x + e[5] * goal.y + e[9] * goal.z + e[13];
  const vz = e[2] * goal.x + e[6] * goal.y + e[10] * goal.z + e[14];
  const depth = Math.max(0.01, Math.abs(vz));
  let x = (camera.projectionMatrix.elements[0] * vx) / depth;
  let y = (camera.projectionMatrix.elements[5] * vy) / depth;
  if (vz > 0) { x = Math.sign(x || 1) * 2; y = -0.2; } // está detrás: a un lado
  const cx = Math.max(-edge, Math.min(edge, x));
  const cy = Math.max(-0.7, Math.min(0.8, y));
  const left = (cx + 1) / 2;
  let top = (1 - cy) / 2;
  measurePanels();
  for (const b of panels) if (left > b.x0 && left < b.x1 && top > b.y0 && top < b.y1) top = b.way > 0 ? b.y1 : b.y0;
  $(id).style.transform = `translate(${(left * 100).toFixed(2)}vw, ${(top * 100).toFixed(2)}vh)`;
  const side = cx === x ? 0 : Math.sign(x);
  set(`${id}>`, side, (v) => { $(id).classList.toggle('to-right', v > 0); $(id).classList.toggle('to-left', v < 0); });
  text(`${id}-text`, d <= 5 ? name : `${name && `${name} · `}${Math.round(d)} m`);
}
