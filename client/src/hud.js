// HUD: la capa de HTML encima del juego (código de sala, jugadores, ping).

const $ = (id) => document.getElementById(id);

export function showHud(roomCode) {
  $('hud').hidden = false;
  $('room-code').textContent = roomCode;
  $('copy-link').onclick = async () => {
    const url = `${location.origin}${location.pathname}?sala=${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      $('copy-link').textContent = '¡Copiado!';
    } catch {
      $('copy-link').textContent = url; // si el navegador no deja copiar, lo mostramos
    }
    setTimeout(() => ($('copy-link').textContent = 'Copiar enlace'), 2000);
  };
}

export function updatePlayerList(players, myId) {
  const list = $('player-list');
  list.replaceChildren(
    ...players.map((p) => {
      const li = document.createElement('li');
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = p.color;
      const name = document.createElement('span');
      // textContent (y no innerHTML) para que nadie pueda inyectar HTML con su nombre
      name.textContent = p.id === myId ? `${p.name} (tú)` : p.name;
      li.append(dot, name);
      return li;
    }),
  );
}

export function updatePing(ms) {
  $('ping').textContent = ms ?? '–';
}
