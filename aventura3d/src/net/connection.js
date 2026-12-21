// La conexión con el servidor: abre el WebSocket, entra en una sala y, si se corta, lo intenta
// de nuevo durante un minuto para volver a la misma partida.
//
// No sabe nada del juego: entrega cada mensaje a onMessage. Funciona igual en el navegador y en
// las pruebas de Node (los dos tienen WebSocket).

import { PROTOCOL, RESUME_SECONDS } from './protocol.js';

const RETRY_MS = [300, 700, 1500, 2500, 4000]; // esperas entre intentos
const SILENCE_MS = 6000;                       // sin recibir nada en este tiempo = conexión muerta
const ANSWER_MS = 8000;                        // lo que se espera a que un intento conteste

export class Connection {
  constructor(url, { onMessage, onState = () => {}, WebSocketClass = globalThis.WebSocket, answerMs = ANSWER_MS } = {}) {
    this.answerMs = answerMs;
    this.url = url;
    this.onMessage = onMessage;
    this.onState = onState; // 'conectando' | 'dentro' | 'reconectando' | 'cerrada'
    this.WS = WebSocketClass;
    this.ws = null;
    this.seat = null;       // { code, token }: el resguardo para volver
    this.state = 'cerrada';
    this.ping = 0;
    this.closed = true;
  }

  setState(state, reason = '') {
    if (state === this.state) return;
    this.state = state;
    this.onState(state, reason);
  }

  create(profile, save) { this.open({ k: 'create', v: PROTOCOL, ...profile, ...(save && { save }) }); }
  join(code, profile) { this.open({ k: 'join', v: PROTOCOL, code, ...profile }); }
  // volver tras recargar la página, con el resguardo guardado
  resume(seat) {
    this.seat = seat;
    this.open({ k: 'resume', v: PROTOCOL, ...seat });
  }

  open(hello) {
    this.closed = false;
    this.lostAt = 0;
    this.attempt = 0;
    this.setState('conectando');
    this.connect(hello);
  }

  connect(hello) {
    clearTimeout(this.retry);
    const ws = new this.WS(this.url);
    this.ws = ws;
    this.lastHeard = performance.now();
    ws.onopen = () => {
      if (ws === this.ws) ws.send(JSON.stringify(hello));
    };
    ws.onmessage = (e) => {
      if (ws !== this.ws) return;
      this.lastHeard = performance.now();
      const msg = JSON.parse(e.data);
      if (msg.k === 'pong') {
        this.ping = Math.round(performance.now() - msg.t);
        return;
      }
      if (msg.k === 'joined') {
        this.seat = { code: msg.code, token: msg.token };
        this.lostAt = 0;
        this.attempt = 0;
        this.onMessage(msg);
        this.setState('dentro');
        return;
      }
      if (msg.k === 'error' && this.state !== 'dentro') {
        this.finish(msg.error);
        return;
      }
      this.onMessage(msg);
    };
    ws.onclose = (e) => {
      if (ws === this.ws && !this.closed) this.lost(e.code);
    };
    ws.onerror = () => {};
    this.pinger ??= setInterval(() => this.check(), 1000);
  }

  check() {
    if (this.state === 'dentro') {
      this.send({ k: 'ping', t: performance.now() });
      if (performance.now() - this.lastHeard > SILENCE_MS) this.drop();
    } else if (this.ws?.readyState <= 1 && performance.now() - this.lastHeard > this.answerMs) {
      this.drop(); // el intento no contesta (red caída a medias): se prueba otra vez
    }
  }

  // Corta la conexión actual y vuelve a intentarlo (también lo usan las pruebas)
  drop() {
    const old = this.ws;
    this.ws = null;
    try { old?.close(); } catch { /* ya estaba cerrada */ }
    if (!this.closed) this.lost(0);
  }

  lost(code) {
    if (code === 4001) return this.finish('Has entrado en esta partida desde otra ventana.');
    if (!this.seat) return this.finish('No se puede conectar con el servidor.');
    const now = performance.now();
    this.lostAt ||= now;
    if (now - this.lostAt > RESUME_SECONDS * 1000) return this.finish('Se ha perdido la conexión con la partida.');
    this.setState('reconectando');
    const wait = RETRY_MS[Math.min(this.attempt++, RETRY_MS.length - 1)];
    clearTimeout(this.retry);
    this.retry = setTimeout(() => this.connect({ k: 'resume', v: PROTOCOL, ...this.seat }), wait);
    return undefined;
  }

  finish(reason = '') {
    this.closed = true;
    clearTimeout(this.retry);
    clearInterval(this.pinger);
    this.pinger = null;
    this.seat = null;
    const ws = this.ws;
    this.ws = null;
    try { ws?.close(); } catch { /* ya estaba cerrada */ }
    this.setState('cerrada', reason);
  }

  // Salida limpia: avisa al servidor para que libere el sitio. La conexión sigue abierta un
  // momento por detrás, para recibir la última partida guardada.
  leave() {
    const { ws } = this;
    if (ws?.readyState === 1) {
      this.ws = null;
      const end = setTimeout(() => ws.close(), 3000);
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.k === 'save') this.onMessage(msg);
        if (msg.k === 'left') { clearTimeout(end); ws.close(); }
      };
      ws.send(JSON.stringify({ k: 'leave' }));
    }
    this.finish();
  }

  send(msg) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(msg));
  }
}
