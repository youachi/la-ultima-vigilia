// Partida en línea: conecta el menú, la conexión (connection.js) y la partida (net-session.js).
//
//   title -> online (nombre, aspecto, código) -> lobby (sala de espera) -> play
//
// Si recargas la página a mitad de partida, el resguardo guardado en esta pestaña te devuelve
// a tu sitio (el servidor lo guarda 60 segundos).

import { Connection } from './connection.js';
import { NetSession } from './net-session.js';
import { settings } from '../settings.js';
import { writeGroupSave, loadSeat, writeSeat } from '../save.js';
import * as ui from '../ui.js';

// El servidor es el mismo que ha servido la página
const serverUrl = () => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

export class OnlineGame {
  constructor(game) {
    this.game = game;
    this.connection = null;
    this.session = null;
    this.onLobby = () => {}; // el menú se redibuja cuando cambia la sala de espera
    this.onError = () => {}; // aviso en el menú (código que no existe, sala llena...)
    game.onLeave = () => this.leave();
    game.cancelOnline = () => this.cancel();
  }

  get profile() { return { name: settings.name, look: settings.look }; }
  get code() { return this.connection?.seat?.code ?? ''; }
  get link() { return `${location.origin}${location.pathname}?sala=${this.code}`; }

  open(action) {
    this.connection?.finish();
    const session = { net: null };
    const connection = new Connection(serverUrl(), {
      onMessage: (m) => {
        if (m.k === 'save') this.keepSave(m); // también la última, que llega justo después de salir
        else if (connection === this.connection) this.receive(m, session.net);
      },
      onState: (state, reason) => { if (connection === this.connection) this.stateChanged(state, reason); },
    });
    this.connection = connection;
    session.net = this.session = new NetSession(this.game.world.phys, connection);
    action(connection);
  }

  // saved: una de loadGroupSaves(), para seguirla
  create(saved = null) {
    this.open((c) => c.create(this.profile, saved && { data: saved.data, sig: saved.sig }));
  }
  join(code) { this.open((c) => c.join(code, this.profile)); }

  // Al abrir la página: ¿estábamos en mitad de una partida?
  // "invited" es el código del enlace, si lo hay: una invitación a otra sala tiene preferencia
  tryResume(invited = '') {
    this.invited = invited;
    const seat = loadSeat();
    if (!seat) return false;
    if (invited && invited !== seat.code) { writeSeat(null); return false; }
    ui.setNetStatus('Volviendo a la partida…');
    this.open((c) => c.resume(seat));
    return true;
  }

  receive(msg, session) {
    session.receive(msg);
    switch (msg.k) {
      case 'joined':
        writeSeat(this.connection.seat ?? { code: msg.code, token: msg.token });
        if (!msg.started) this.game.setState('lobby');
        this.onLobby();
        break;
      case 'members': this.onLobby(); break;
      case 'toast': ui.toast(msg.text); break;
      case 's': // primera foto: ya se puede jugar
        if (this.game.session !== session) this.game.enterOnline(session);
        break;
      case 'error': this.finish(msg.error); break;
    }
  }

  keepSave(msg) {
    const ok = writeGroupSave(msg);
    if (ok) ui.showSaved();
    else if (ok === false && !this.saveFailed) ui.toast('No se puede guardar la partida de grupo en este navegador.', 8000);
    this.saveFailed = ok === false;
  }

  // Olvida una entrada a medias (se ha pulsado Esc, Volver, o se ha empezado otra partida)
  cancel() {
    const c = this.connection;
    if (!c || this.game.session === this.session) return;
    this.connection = null; // lo que llegue de ella ya no cuenta
    this.session = null;
    writeSeat(null);
    ui.setNetStatus('');
    c.leave();
  }

  stateChanged(state, reason) {
    if (state === 'dentro') ui.setNetStatus('');
    else if (state === 'reconectando') ui.setNetStatus('Se ha cortado la conexión. Volviendo…');
    else if (state === 'cerrada') this.closed(reason);
  }

  closed(reason) {
    const playing = this.game.session === this.session;
    writeSeat(null);
    ui.setNetStatus('');
    this.connection = null;
    this.session = null;
    if (playing) this.game.toTitle(reason);
    else if (this.game.state === 'lobby') { this.game.setState('online'); this.onError(reason); }
    else if (this.game.state === 'online') this.onError(reason);
    else if (this.invited && this.game.state === 'title') { this.game.setState('online'); this.onError(reason); }
    else if (reason) ui.toast(reason, 5000); // se intentaba volver tras recargar
  }

  finish(reason) { this.connection?.finish(reason); }

  // Salir a propósito: el servidor libera el sitio enseguida
  leave() {
    const c = this.connection;
    if (c) c.leave();
    else this.game.toTitle();
  }
}
