// Lo que se ve en HTML encima del 3D mientras juegas: corazones, monedas, resistencia, objeto,
// misión, compañeros, vida del jefe, avisos y diálogos. Los menús con botones están en menus.js.

import { ITEMS } from './sim/player.js';
import { GOODS, goodState } from './sim/shop-data.js';
import { mainStep } from './sim/quests-data.js';
import { BIG_NAMES, isBoss } from './sim/elites-data.js';
import { LOOKS } from './looks.js';
import { keysFor, keyName } from './settings.js';

const $ = (id) => document.getElementById(id);
const HEART_PATH = 'M8 14 C3 10 0 7.5 0 4.5 C0 2 2 0 4.3 0 C5.8 0 7.2 .9 8 2.2 C8.8 .9 10.2 0 11.7 0 C14 0 16 2 16 4.5 C16 7.5 13 10 8 14 Z';
const STAMINA_LEN = 2 * Math.PI * 16; // longitud del círculo de la rueda de resistencia
const ITEM_INFO = { arco: { name: 'Arco' }, bombas: { name: 'Pólvora' } };

let shown = {};             // lo último escrito en cada sitio: solo se toca la página si cambia
let staminaVisibleT = 0;
let helpT = 0;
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

const SCREENS = ['title', 'online', 'lobby', 'pause', 'options', 'map', 'shop', 'rest', 'gameover', 'ending', 'intro'];
export const onScreen = (fn) => screenListeners.push(fn);

export function showScreen(name, game) {
  for (const s of SCREENS) $(`${s}-screen`).hidden = s !== name;
  $('hud').hidden = ['title', 'online', 'lobby', 'options', 'map', 'ending', 'intro'].includes(name);
  $('dialog').hidden = name !== 'dialog';
  $('hud').classList.toggle('talking', name === 'dialog'); // hablando, solo la conversación
  for (const fn of screenListeners) fn(name, game);
}

export function resetHud() {
  shown = {};
  helpT = 45; // segundos que se ve la ayuda de teclas al empezar
}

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
  text('prompt-key', keyName(keysFor('interact')[0]));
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
export const showSaved = () => flash('saved', 1600);

// Tarjeta grande: algo importante que has conseguido
export function showCard(title, body) {
  $('card-title').textContent = title;
  $('card-text').textContent = body;
  flash('card', 5500);
}

export const mapKey = () => keyName(keysFor('map')[0]);

// Cartel con el nombre de la zona
export function showBanner(name) {
  $('banner').textContent = name;
  flash('banner', 3200);
}

export const flashDamage = () => flash('damage-flash', 500);
export const fade = () => flash('fade', 700);            // fundido a negro al usar una escalera
// El reto del sitio donde estás (debajo del objetivo). "c" viene de sim/challenges.js
export function setChallenge(c) {
  show('challenge', !!c);
  if (!c) return;
  text('challenge-name', c.name);
  text('challenge-text', c.text);
}
export const questChanged = () => flash('quest', 1500);  // destello en el objetivo
export const setNetStatus = (message) => { $('net-status').hidden = !message; $('net-status').textContent = message; };
export const setGameOverCoins = (n) => { $('go-coins').textContent = n; };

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
      price.textContent = { comprado: 'Ya lo llevas', falta: g.needsText, caro: `${g.price} monedas`, vale: `${g.price} monedas` }[states[i]];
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
    text('item-keys', `${keyName(keysFor('use')[0])} usar${ITEMS.filter((i) => session.flags.has(i)).length > 1 ? ` · ${keyName(keysFor('item')[0])} cambiar` : ''}`);
  }
  show('crosshair', !!p.aiming);

  const step = mainStep(session);
  text('quest-text', step?.text ?? 'Los dos faros arden. La isla es vuestra.');
  const helping = !!step && game.hints.helping;
  show('quest-help', helping);
  if (helping) text('quest-help', step.help);

  // Compañeros
  if (session.online) {
    const others = [...session.players.values()].filter((q) => q.id !== p.id);
    const key = others.map((q) => `${q.id}:${q.name}:${q.hp}/${q.maxHp}:${q.down > 0}:${q.away}:${q.look}`).join('|');
    set('team', key, () => {
      $('team').innerHTML = '';
      for (const q of others) {
        const row = document.createElement('div');
        row.className = `mate${q.down > 0 || q.dead ? ' down' : ''}${q.away ? ' away' : ''}`;
        const name = document.createElement('span');
        name.textContent = q.away ? `${q.name} (volviendo…)` : q.name; // textContent: un nombre nunca puede meter HTML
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
  if (boss) text('boss-name', BIG_NAMES[boss.type]);
  if (boss) set('boss-fill', Math.round((boss.hp / boss.maxHp) * 200) / 2, (v) => { $('boss-fill').style.width = `${v}%`; });

  // Caído o derrotado en línea
  const fallen = session.online && (p.down > 0 || p.dead);
  show('fallen', fallen);
  if (fallen) {
    text('fallen-text', p.dead ? 'Volvéis enseguida…' : `Has caído. Un compañero puede levantarte: ${Math.ceil(p.down)} s`);
    set('fallen-bar', Math.round((p.revive ?? 0) * 100), (v) => { $('fallen-bar').style.width = `${v}%`; });
  }

  if (game.state === 'play' && helpT > 0) helpT -= dt;
  show('help', helpT > 0);
}

// Texto de la apertura
export function showIntroText(t) { $('intro-text').textContent = t; flash('intro-text', 6500); }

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
      set('foe-fill', Math.round(Math.max(0, foe.part) * 100), (v) => { $('foe-fill').style.width = `${v}%`; });
    }
  }
  show('foe', on);
}

// Marca del objetivo: un rombo con la distancia. Si queda fuera de la pantalla, se pega al borde.
export function setMarker(goal, camera, me) {
  const d = goal ? Math.hypot(goal.x - me.x, goal.z - me.z) : 0;
  const on = !!goal && d > 5;
  show('marker', on);
  if (!on) return;
  const e = camera.matrixWorldInverse.elements;
  const vx = e[0] * goal.x + e[4] * goal.y + e[8] * goal.z + e[12];
  const vy = e[1] * goal.x + e[5] * goal.y + e[9] * goal.z + e[13];
  const vz = e[2] * goal.x + e[6] * goal.y + e[10] * goal.z + e[14];
  const depth = Math.max(0.01, Math.abs(vz));
  let x = (camera.projectionMatrix.elements[0] * vx) / depth;
  let y = (camera.projectionMatrix.elements[5] * vy) / depth;
  if (vz > 0) { x = Math.sign(x || 1) * 2; y = -0.2; } // está detrás: a un lado
  const cx = Math.max(-0.93, Math.min(0.93, x));
  const cy = Math.max(-0.7, Math.min(0.8, y));
  const el = $('marker');
  el.style.transform = `translate(${((cx + 1) * 50).toFixed(2)}vw, ${((1 - cy) * 50).toFixed(2)}vh)`;
  text('marker-text', `${Math.round(d)} m`);
}
