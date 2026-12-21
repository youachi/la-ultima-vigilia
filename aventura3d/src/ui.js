// HUD en HTML encima del 3D: corazones, monedas, rueda de resistencia, nombre de la zona,
// destello rojo al recibir daño y pantallas de título y de derrota.

const $ = (id) => document.getElementById(id);
const HEART_PATH = 'M8 14 C3 10 0 7.5 0 4.5 C0 2 2 0 4.3 0 C5.8 0 7.2 .9 8 2.2 C8.8 .9 10.2 0 11.7 0 C14 0 16 2 16 4.5 C16 7.5 13 10 8 14 Z';
const STAMINA_LEN = 2 * Math.PI * 16; // longitud del círculo de la rueda de resistencia

let lastHearts = '';
let staminaVisibleT = 0;
let bannerTimer = null;
let toastTimer = null;

export function showScreen(name) {
  $('title').hidden = name !== 'title';
  $('gameover').hidden = name !== 'gameover';
  $('hud').hidden = name === 'title';
  $('dialog').hidden = name !== 'dialog';
  if (name !== 'play') showPrompt(null);
}

// En el título: "Continuar / Nueva partida" si hay una partida guardada
export function setTitleSave(save) {
  $('title-new').hidden = !!save;
  $('title-continue').hidden = !save;
  if (save) {
    const date = new Date(save.savedAt).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
    $('save-info').textContent = `${save.region ?? ''} · ${save.coins} monedas · ${date}`;
  }
}

// Aviso de interacción: "[E] Hablar con ..."
export function showPrompt(text) {
  const el = $('prompt');
  el.hidden = !text;
  if (text) $('prompt-text').textContent = text;
}

// Cuadro de diálogo
export function updateDialog(dialogue) {
  if (!dialogue.active) return;
  $('dialog-name').textContent = dialogue.speaker;
  $('dialog-text').textContent = dialogue.text;
  $('dialog-next').style.visibility = dialogue.lineDone ? 'visible' : 'hidden';
}

// Aviso breve abajo a la derecha (p. ej. "Partida guardada")
export function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

export function updateHud(game, dt) {
  const p = game.player;

  // Corazones (solo se redibujan si cambian)
  const key = `${p.hp}/${p.maxHp}`;
  if (key !== lastHearts) {
    lastHearts = key;
    const hearts = [];
    for (let i = 0; i < p.maxHp / 2; i++) {
      const v = p.hp - i * 2;
      const state = v >= 2 ? 'full' : v === 1 ? 'half' : 'empty';
      hearts.push(
        `<svg class="heart ${state}" viewBox="0 0 16 14"><path class="bg" d="${HEART_PATH}"/>` +
        `<path class="fg" d="${HEART_PATH}"/></svg>`,
      );
    }
    $('hearts').innerHTML = hearts.join('');
    $('hearts').classList.toggle('low', p.hp <= 2);
  }

  $('coin-count').textContent = game.coins;

  // Rueda de resistencia: aparece al gastarla y se esconde un rato después de llenarse
  const frac = p.stamina / 100;
  if (frac < 1) staminaVisibleT = 1;
  else staminaVisibleT = Math.max(0, staminaVisibleT - dt);
  const ring = $('stamina');
  ring.style.opacity = staminaVisibleT > 0 ? Math.min(1, staminaVisibleT * 3) : 0;
  ring.classList.toggle('tired', p.tired);
  $('stamina-arc').setAttribute('stroke-dasharray', `${frac * STAMINA_LEN} ${STAMINA_LEN}`);
}

// Cartel con el nombre de la zona
export function showBanner(text) {
  const el = $('banner');
  el.textContent = text;
  el.classList.remove('show');
  void el.offsetWidth; // reinicia la animación CSS
  el.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

export function flashDamage() {
  const el = $('damage-flash');
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
}

export function setGameOverCoins(n) {
  $('go-coins').textContent = n;
}
