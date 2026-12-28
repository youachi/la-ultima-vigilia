// Las charlas entre vecinos, sin dibujo. Cuando están todos los de un corrillo y pasa alguien cerca,
// van diciendo sus frases (sucesos "gossip"). Quiénes, dónde y de qué hablan está en gossip-data.js.

import { CHATS, DAILY, MEETINGS, EARSHOT, heardFlag, lineSeconds } from './gossip-data.js';
import { met } from './quests-data.js';

const START = 9;    // empiezan cuando alguien pasa a esta distancia; si se aleja de EARSHOT, lo dejan
const PAUSE = 10;   // segundos de silencio entre una noticia y lo siguiente...
const REST = 25;    // ...y después de una charla de diario

const fits = (c, meet, s) => c.meet === meet && (c.needs ?? []).every((q) => met(q, s)) && !(c.not ?? []).some((q) => met(q, s));

// La noticia que toca ahora en un corrillo, o undefined si ya se han oído todas
export function nextChat(meet, s) {
  return CHATS.find((c) => !s.flags.has(heardFlag(c)) && fits(c, meet, s));
}

// Sin noticias, una charla de diario: una cualquiera de las que hace más que no se oyen. "told" las guarda, de la más antigua
// a la última
export function dailyChat(meet, s, told = []) {
  const ready = DAILY.filter((c) => fits(c, meet, s));
  const fresh = ready.filter((c) => !told.includes(c.id));
  const rain = fresh.filter((c) => c.needs?.some((q) => q.rain)); // si llueve, primero de eso
  const pick = rain.length ? rain : fresh;
  if (pick.length) return pick[Math.floor(Math.random() * pick.length)];
  return told.map((id) => ready.find((c) => c.id === id)).find(Boolean);
}

export class GossipState {
  constructor() {
    this.talks = new Map(); // charlas en marcha, por corrillo: { meet, chat, npcs, line, t }. En línea cada uno puede estar en un sitio
    this.waits = new Map(); // segundos de silencio que le quedan a cada corrillo
    this.told = []; // charlas de diario ya oídas, la última al final
  }

  step(dt, sim) {
    for (const now of this.talks.values()) this.talk(dt, sim, now);
    for (const [meet, t] of this.waits) if (t > dt) this.waits.set(meet, t - dt); else this.waits.delete(meet);
    if (sim.tick % 30 !== 0) return;
    this.crews ??= Object.entries(MEETINGS).map(([meet, { who }]) => [meet, who.map((id) => sim.npcs.find((n) => n.id === id))]);
    for (const [meet, npcs] of this.crews) {
      if (this.talks.has(meet) || this.waits.has(meet)) continue;
      if (!this.together(npcs, meet) || !this.listener(sim, npcs, START)) continue;
      const chat = nextChat(meet, sim) ?? dailyChat(meet, sim, this.told);
      if (!chat) continue;
      this.talks.set(meet, { meet, chat, npcs, line: -1, t: 0, held: false });
      for (const n of npcs) n.chatting = true;
    }
  }

  together(npcs, meet) { return npcs.every((n) => n.spot?.meet === meet && !n.route.length); }
  listener(sim, npcs, r) { return npcs.some((n) => sim.playerNear(n.pos.x, n.pos.z, r)); }

  talk(dt, sim, now) {
    const { chat, npcs } = now;
    // se van a otro sitio o ya no los oye nadie: otra vez será, desde el principio
    if (!this.together(npcs, now.meet) || !this.listener(sim, npcs, EARSHOT)) { this.stop(now, 2); return; }
    if (npcs.some((n) => n.talking)) { // alguien les habla: después repiten la frase que dejaron a medias
      if (!now.held) now.line = Math.max(-1, now.line - 1);
      now.held = true;
      now.t = 0;
      for (const n of npcs) n.speaking = false;
      return;
    }
    now.held = false;
    now.t -= dt;
    if (now.t > 0) return;
    now.line++;
    const line = chat.lines[now.line];
    if (!line) {
      if (DAILY.includes(chat)) {
        this.told = [...this.told.filter((id) => id !== chat.id), chat.id];
        this.stop(now, REST);
      } else {
        sim.setFlag(heardFlag(chat));
        this.stop(now, PAUSE);
      }
      return;
    }
    const [who, text] = line;
    now.t = lineSeconds(text);
    for (const n of npcs) n.speaking = n.id === who;
    const { x, y, z } = npcs.find((n) => n.id === who).pos;
    sim.emit({ t: 'gossip', chat: chat.id, line: now.line, x, y, z });
  }

  stop({ meet, npcs }, wait) {
    for (const n of npcs) n.chatting = n.speaking = false;
    this.talks.delete(meet);
    this.waits.set(meet, wait);
  }
}
