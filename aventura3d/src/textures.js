// Texturas con transparencia dibujadas con código (las fotos PBR vienen de Poly Haven,
// ver assets.js): hojas, ramas de pino, briznas de hierba, caja de madera y el cartel.

import * as THREE from 'three';

function rng(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function makeCanvas(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  // willReadFrequently: el lienzo vive en la memoria normal, no en la tarjeta gráfica. Una vez las
  // hojas faltaron toda la partida (árboles sin copa); lo más probable es que ese lienzo se perdiera
  // en la gráfica, aunque no se ha podido repetir. Lo vigila tests/navegador/texturas.mjs
  draw(canvas.getContext('2d', { willReadFrequently: true }), size);
  return canvas;
}

function toTexture(canvas, wrap = THREE.ClampToEdgeWrapping) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = wrap;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Racimo de hojas (para las copas de los árboles de hoja ancha): cientos de hojas
// pequeñas con su nervio central, en varios verdes y algo de transparencia en el borde.
function drawLeaves(ctx, size) {
  const rand = rng(17);
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  for (let i = 0; i < 420; i++) {
    // más hojas hacia el centro: el racimo es redondeado
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * size * 0.44;
    const x = cx + Math.cos(a) * r;
    const y = cx + Math.sin(a) * r;
    const len = size * (0.035 + rand() * 0.03);
    const wid = len * (0.45 + rand() * 0.15);
    const rot = rand() * Math.PI * 2;
    const light = 22 + rand() * 26 + (1 - r / (size * 0.44)) * 4;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = `hsl(${88 + rand() * 30}, ${40 + rand() * 25}%, ${light}%)`;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -wid, len, 0);
    ctx.quadraticCurveTo(0, wid, -len, 0);
    ctx.fill();
    ctx.strokeStyle = `hsla(80, 40%, ${light + 12}%, 0.6)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-len * 0.9, 0);
    ctx.lineTo(len * 0.9, 0);
    ctx.stroke();
    ctx.restore();
  }
  // ramitas
  ctx.strokeStyle = 'rgba(70, 50, 30, 0.8)';
  for (let i = 0; i < 10; i++) {
    ctx.lineWidth = 2 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cx);
    const a = rand() * Math.PI * 2;
    ctx.lineTo(cx + Math.cos(a) * size * 0.3, cx + Math.sin(a) * size * 0.3);
    ctx.stroke();
  }
}

// Rama de abeto vista desde arriba: un tallo del que salen ramillas cada vez más cortas, todas
// cubiertas de agujas. Lo de abajo del dibujo va pegado al tronco; lo de arriba es la punta.
function drawNeedles(ctx, size) {
  const rand = rng(29);
  ctx.clearRect(0, 0, size, size);
  ctx.lineCap = 'round';
  const twig = (x0, y0, x1, y1, needle, dark) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const ux = (x1 - x0) / len;
    const uy = (y1 - y0) / len;
    ctx.strokeStyle = 'rgb(58, 43, 30)';
    ctx.lineWidth = size * 0.007;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    for (let d = 0; d < len; d += size * 0.0055) {
      const t = d / len;
      for (const s of [-1, 1]) {
        const n = needle * (0.65 + rand() * 0.5) * (1 - 0.45 * t);
        const lean = 0.55 + rand() * 0.35; // se inclinan hacia la punta
        const light = (dark ? 13 : 19) + rand() * 13 + t * 9;
        ctx.strokeStyle = `hsl(${112 + rand() * 38}, ${24 + rand() * 18}%, ${light}%)`;
        ctx.lineWidth = size * (0.004 + rand() * 0.003);
        ctx.beginPath();
        ctx.moveTo(x0 + ux * d, y0 + uy * d);
        ctx.lineTo(x0 + ux * (d + n * lean) - uy * s * n, y0 + uy * (d + n * lean) + ux * s * n);
        ctx.stroke();
      }
    }
  };
  const mid = size / 2;
  // dos pasadas: las ramillas de debajo, más oscuras, tapan los huecos
  for (const dark of [true, false]) {
    for (let k = 0; k < 11; k++) {
      const t = k / 11;
      const y = size * (0.97 - t * 0.86) - (dark ? size * 0.035 : 0);
      const reach = size * 0.44 * (0.5 + 0.5 * Math.sin((0.18 + t * 0.62) * Math.PI)) * (1 - t * 0.62);
      for (const s of [-1, 1]) {
        const r = reach * (0.75 + rand() * 0.35);
        twig(mid, y, mid + s * r, y - r * (0.42 + rand() * 0.25), size * 0.035, dark);
      }
    }
    twig(mid, size, mid + (rand() - 0.5) * size * 0.03, size * 0.03, size * 0.04, dark);
  }
}

// Matas de hierba con transparencia
function drawGrassBlades(ctx, size) {
  const rand = rng(77);
  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 70; i++) {
    const x = size * 0.08 + rand() * size * 0.84;
    const h = size * (0.4 + rand() * 0.58);
    const bend = (rand() - 0.5) * size * 0.3;
    const w = 2 + rand() * 4;
    const g = ctx.createLinearGradient(0, size, 0, size - h);
    g.addColorStop(0, 'hsl(80, 35%, 24%)');
    g.addColorStop(0.5, `hsl(${70 + rand() * 18}, 38%, ${40 + rand() * 10}%)`);
    g.addColorStop(1, `hsl(${55 + rand() * 20}, 42%, ${55 + rand() * 15}%)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - w, size);
    ctx.quadraticCurveTo(x + bend * 0.3, size - h * 0.6, x + bend, size - h);
    ctx.quadraticCurveTo(x + bend * 0.3 + w * 0.4, size - h * 0.6, x + w, size);
    ctx.fill();
  }
}

// Caja de madera: tablones con marco y diagonal
function drawCrate(ctx, size) {
  const rand = rng(44);
  const planks = 5;
  const ph = size / planks;
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = `hsl(${26 + rand() * 8}, ${38 + rand() * 12}%, ${30 + rand() * 10}%)`;
    ctx.fillRect(0, i * ph, size, ph);
    for (let k = 0; k < 10; k++) {
      ctx.strokeStyle = `rgba(50,25,10,${0.1 + rand() * 0.2})`;
      ctx.lineWidth = 1 + rand() * 2;
      ctx.beginPath();
      const y0 = i * ph + rand() * ph;
      for (let x = 0; x <= size; x += 8) ctx.lineTo(x, y0 + Math.sin(x * 0.02 + k) * 3);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(25,12,4,0.6)';
    ctx.fillRect(0, i * ph, size, 3);
  }
  ctx.strokeStyle = '#3e2614';
  ctx.lineWidth = size * 0.08;
  ctx.strokeRect(size * 0.04, size * 0.04, size * 0.92, size * 0.92);
  ctx.lineWidth = size * 0.07;
  ctx.beginPath();
  ctx.moveTo(size * 0.08, size * 0.92);
  ctx.lineTo(size * 0.92, size * 0.08);
  ctx.stroke();
}

let cache = null;
export function getTextures() {
  if (cache) return cache;
  cache = {
    leaves: toTexture(makeCanvas(512, drawLeaves)),
    needles: toTexture(makeCanvas(512, drawNeedles)),
    grassBlades: toTexture(makeCanvas(256, drawGrassBlades)),
    crate: toTexture(makeCanvas(256, drawCrate), THREE.RepeatWrapping),
  };
  return cache;
}
