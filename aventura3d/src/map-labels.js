// Dónde escribir los nombres del mapa para que se lean: ninguno encima de otro ni de un dibujo.
// Cada nombre prueba los huecos que hay alrededor de su sitio y se queda con el que menos estorba.
//
//   points: { text, x, y, w, h, gap }   un sitio: el nombre va pegado a él (gap: lo que ocupa su dibujo)
//   areas:  { text, x, y, w, h, reach } una zona ancha: puede ir en cualquier parte de ella, y si no cabe no se escribe
//   blocked: [{ x0, y0, x1, y1 }]       lo que no se puede tapar
//   size: lado del mapa
// Devuelve [{ ...item, x, y }] con el centro de cada nombre.

const boxAt = (it, x, y) => ({ x0: x - it.w / 2, x1: x + it.w / 2, y0: y - it.h / 2, y1: y + it.h / 2 });
export const overlap = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

// Huecos alrededor de un sitio, del mejor al peor
function around({ x, y, w, h, gap }) {
  const out = [];
  for (const g of [gap, gap + 9, gap + 20]) {
    const [side, up] = [w / 2 + g, h / 2 + g];
    out.push([x, y + up], [x, y - up], [x + side, y], [x - side, y]);
    for (const k of [0.3, 0.6, 0.9]) for (const s of [1, -1]) out.push([x + s * k * side, y + up], [x + s * k * side, y - up]);
  }
  return out;
}
function within({ x, y, reach }) {
  const out = [[x, y]];
  for (const k of [0.25, 0.5, 0.75]) for (let i = 0; i < 12; i++) out.push([x + Math.cos(i * 0.5236) * reach * k, y + Math.sin(i * 0.5236) * reach * k]);
  return out;
}

// De una caja a un punto (0 si está dentro)
const away = (b, p) => Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x1), Math.max(b.y0 - p.y, 0, p.y - b.y1));

export function placeLabels(points, areas, blocked, size) {
  const placed = new Map();
  const cost = (it, x, y) => {
    const b = boxAt(it, x, y);
    let c = 0;
    for (const o of blocked) c += overlap(b, o) * 3;
    for (const [other, at] of placed) if (other !== it) c += overlap(b, at.box) * 6;
    // junto al dibujo de otro parecería el nombre de ese otro
    if (it.gap) for (const p of points) if (p !== it) c += Math.max(0, away(b, it) + 6 - away(b, p)) * 3;
    if (it.gap) c += (away(b, it) - it.gap) * 3; // y lejos del suyo, no se sabe de quién es
    const out = Math.max(0, 4 - b.x0) + Math.max(0, b.x1 - size + 4) + Math.max(0, 4 - b.y0) + Math.max(0, b.y1 - size + 4);
    return c + out * 200;
  };
  const settle = (it, spots) => {
    let best = null;
    spots.forEach(([x, y], i) => {
      const hit = cost(it, x, y);
      const c = hit + i * 2.5;
      if (!best || c < best.c) best = { x, y, c, hit, box: boxAt(it, x, y) };
    });
    placed.set(it, best);
  };
  // tres vueltas: quien eligió pronto puede cambiarse cuando ya están los demás
  const spots = points.map((it) => [it, around(it)]);
  for (let i = 0; i < 3; i++) for (const [it, s] of spots) settle(it, s);
  for (const it of areas) {
    settle(it, within(it));
    if (placed.get(it).hit > it.h * 3) placed.delete(it);
  }
  return [...placed].map(([it, { x, y }]) => ({ ...it, x, y }));
}
