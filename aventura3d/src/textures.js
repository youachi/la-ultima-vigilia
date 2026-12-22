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

// Rama de pino vista desde arriba: un tallo con agujas a ambos lados
function drawNeedles(ctx, size) {
  const rand = rng(29);
  ctx.clearRect(0, 0, size, size);
  for (let b = 0; b < 3; b++) {
    const x0 = size * (0.25 + b * 0.25);
    ctx.strokeStyle = 'rgb(70, 50, 32)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, size);
    ctx.lineTo(x0 + (rand() - 0.5) * 20, 4);
    ctx.stroke();
    for (let y = 8; y < size; y += 3) {
      const t = y / size;
      const spread = size * 0.13 * Math.sin(t * Math.PI) + 6;
      for (const s of [-1, 1]) {
        ctx.strokeStyle = `hsl(${120 + rand() * 25}, ${30 + rand() * 20}%, ${16 + rand() * 16}%)`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + s * spread * (0.7 + rand() * 0.3), y - spread * 0.5);
        ctx.stroke();
      }
    }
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
    needles: toTexture(makeCanvas(256, drawNeedles)),
    grassBlades: toTexture(makeCanvas(256, drawGrassBlades)),
    crate: toTexture(makeCanvas(256, drawCrate), THREE.RepeatWrapping),
  };
  return cache;
}
