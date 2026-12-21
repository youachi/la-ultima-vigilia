// Texturas "procedurales": se dibujan con código en un <canvas> 2D al arrancar el juego.
// Ventajas: no hay que descargar imágenes ni preocuparse por derechos de autor.
// Todas son "repetibles" (tileable): al ponerlas una al lado de otra no se ven costuras.

import * as THREE from 'three';

const SIZE = 512;

// Números aleatorios con semilla, para que las texturas salgan siempre iguales
function rng(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function makeCanvas(draw, size = SIZE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  draw(ctx, size);
  return canvas;
}

function toTexture(canvas, { color = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Dibuja algo en (x, y) y también en las copias desplazadas, para que lo que se sale por un
// borde aparezca por el contrario. Es el truco para que la textura se repita sin costuras.
function wrapped(size, x, y, drawAt) {
  for (const dx of [-size, 0, size]) {
    for (const dy of [-size, 0, size]) drawAt(x + dx, y + dy);
  }
}

// "Ruido": miles de puntitos claros y oscuros que dan aspecto de material real
function speckle(ctx, size, rand, count, alpha) {
  for (let i = 0; i < count; i++) {
    const v = rand() < 0.5 ? 0 : 255;
    ctx.fillStyle = `rgba(${v},${v},${v},${rand() * alpha})`;
    const s = 1 + rand() * 2;
    ctx.fillRect(rand() * size, rand() * size, s, s);
  }
}

function hsl(h, s, l, a = 1) {
  return `hsla(${h},${s}%,${l}%,${a})`;
}

// ---------- Hierba ----------
function drawGrass(ctx, size) {
  const rand = rng(7);
  ctx.fillStyle = '#4b6e2a';
  ctx.fillRect(0, 0, size, size);
  // manchas grandes de color (zonas más secas y más verdes)
  for (let i = 0; i < 60; i++) {
    const x = rand() * size, y = rand() * size, r = 30 + rand() * 80;
    const color = rand() < 0.5 ? hsl(75, 40, 35, 0.25) : hsl(100, 45, 22, 0.25);
    wrapped(size, x, y, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    });
  }
  // briznas de hierba
  ctx.lineCap = 'round';
  for (let i = 0; i < 26000; i++) {
    const x = rand() * size, y = rand() * size;
    const len = 3 + rand() * 7;
    const ang = -Math.PI / 2 + (rand() - 0.5) * 1.2;
    ctx.strokeStyle = hsl(70 + rand() * 40, 35 + rand() * 30, 18 + rand() * 30, 0.9);
    ctx.lineWidth = 1 + rand();
    wrapped(size, x, y, (px, py) => {
      if (px < -10 || py < -10 || px > size + 10 || py > size + 10) return;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
      ctx.stroke();
    });
  }
}

// ---------- Piedra (sillares irregulares con mortero) ----------
function drawStone(ctx, size) {
  const rand = rng(21);
  ctx.fillStyle = '#6f6a62'; // mortero
  ctx.fillRect(0, 0, size, size);
  // filas de alturas variables que suman exactamente "size"
  const rows = [];
  let total = 0;
  while (total < size) {
    const h = Math.min(48 + Math.floor(rand() * 40), size - total);
    rows.push([total, h]);
    total += h;
  }
  for (const [y, h] of rows) {
    let x = -Math.floor(rand() * 60);
    while (x < size) {
      const w = 60 + Math.floor(rand() * 90);
      const l = 45 + rand() * 18;
      const base = hsl(30 + rand() * 20, 6 + rand() * 10, l);
      wrapped(size, x, y, (px, py) => {
        if (px > size || px + w < 0 || py > size || py + h < 0) return;
        ctx.fillStyle = base;
        ctx.beginPath();
        ctx.roundRect(px + 3, py + 3, w - 6, h - 6, 8);
        ctx.fill();
        // luz arriba y sombra abajo: da sensación de relieve
        const g = ctx.createLinearGradient(0, py, 0, py + h);
        g.addColorStop(0, 'rgba(255,255,255,0.12)');
        g.addColorStop(1, 'rgba(0,0,0,0.25)');
        ctx.fillStyle = g;
        ctx.fill();
      });
      x += w;
    }
  }
  speckle(ctx, size, rand, 30000, 0.18);
}

// ---------- Ladrillo ----------
function drawBrick(ctx, size) {
  const rand = rng(33);
  ctx.fillStyle = '#b9ab98';
  ctx.fillRect(0, 0, size, size);
  const bh = 32, bw = 64;
  for (let row = 0; row < size / bh; row++) {
    const offset = row % 2 ? bw / 2 : 0;
    for (let col = -1; col < size / bw + 1; col++) {
      const x = col * bw + offset, y = row * bh;
      ctx.fillStyle = hsl(8 + rand() * 14, 45 + rand() * 20, 30 + rand() * 14);
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      ctx.fillStyle = `rgba(0,0,0,${rand() * 0.15})`;
      ctx.fillRect(x + 2, y + bh - 8, bw - 4, 6);
    }
  }
  speckle(ctx, size, rand, 25000, 0.2);
}

// ---------- Madera (cajas: tablones con marco) ----------
function drawWood(ctx, size) {
  const rand = rng(44);
  const planks = 5;
  const ph = size / planks;
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = hsl(28 + rand() * 8, 40 + rand() * 15, 34 + rand() * 10);
    ctx.fillRect(0, i * ph, size, ph);
    // vetas de la madera
    for (let k = 0; k < 14; k++) {
      ctx.strokeStyle = `rgba(60,30,10,${0.1 + rand() * 0.2})`;
      ctx.lineWidth = 1 + rand() * 2;
      ctx.beginPath();
      const y0 = i * ph + rand() * ph;
      const amp = 2 + rand() * 4, freq = 0.01 + rand() * 0.02;
      for (let x = 0; x <= size; x += 8) ctx.lineTo(x, y0 + Math.sin(x * freq + k) * amp);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(30,15,5,0.6)';
    ctx.fillRect(0, i * ph, size, 3); // junta entre tablones
  }
  // marco exterior y diagonal típica de una caja
  ctx.strokeStyle = '#4a2e17';
  ctx.lineWidth = 36;
  ctx.strokeRect(18, 18, size - 36, size - 36);
  ctx.lineWidth = 30;
  ctx.beginPath();
  ctx.moveTo(30, size - 30);
  ctx.lineTo(size - 30, 30);
  ctx.stroke();
  speckle(ctx, size, rand, 12000, 0.15);
}

// ---------- Yeso (pared encalada y algo sucia, con ladrillo asomando) ----------
function drawPlaster(ctx, size) {
  const rand = rng(55);
  ctx.fillStyle = '#c4b8a3';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 80; i++) {
    const x = rand() * size, y = rand() * size, r = 20 + rand() * 70;
    wrapped(size, x, y, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(120,100,80,${rand() * 0.12})`);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    });
  }
  // desconchones irregulares donde asoma el ladrillo
  for (let i = 0; i < 3; i++) {
    const cx = 80 + rand() * (size - 160), cy = 80 + rand() * (size - 160);
    const r = 30 + rand() * 40;
    // contorno irregular: un círculo con el radio variando punto a punto
    const pts = [];
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 10) {
      const rr = r * (0.55 + rand() * 0.6);
      pts.push([cx + Math.cos(a) * rr * 1.6, cy + Math.sin(a) * rr]);
    }
    ctx.save();
    ctx.beginPath();
    pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = '#8a5640';
    ctx.fill();
    ctx.clip(); // los ladrillos solo se dibujan dentro del desconchón
    for (let y = cy - r * 1.2; y < cy + r * 1.2; y += 16) {
      const off = Math.round(y / 16) % 2 ? 16 : 0;
      for (let x = cx - r * 2 + off; x < cx + r * 2; x += 32) {
        ctx.fillStyle = hsl(10 + rand() * 10, 40, 28 + rand() * 10);
        ctx.fillRect(x + 1, y + 1, 30, 14);
      }
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(60,45,30,0.5)'; // borde del yeso roto
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // suciedad que sube desde el suelo
  const g = ctx.createLinearGradient(0, size, 0, size * 0.6);
  g.addColorStop(0, 'rgba(70,60,40,0.35)');
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  speckle(ctx, size, rand, 30000, 0.1);
}

// ---------- Corteza ----------
function drawBark(ctx, size) {
  const rand = rng(66);
  ctx.fillStyle = '#4a3828';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 260; i++) {
    const x = rand() * size;
    ctx.strokeStyle = rand() < 0.5 ? 'rgba(20,12,6,0.6)' : 'rgba(120,100,80,0.35)';
    ctx.lineWidth = 2 + rand() * 6;
    ctx.beginPath();
    let px = x;
    for (let y = -20; y <= size + 20; y += 20) {
      px += (rand() - 0.5) * 8;
      ctx.lineTo(px, y);
    }
    ctx.stroke();
  }
  speckle(ctx, size, rand, 15000, 0.2);
}

// ---------- Mata de hierba (con transparencia) para las briznas 3D ----------
function drawGrassBlades(ctx, size) {
  const rand = rng(77);
  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 60; i++) {
    const x = size * 0.1 + rand() * size * 0.8;
    const h = size * (0.45 + rand() * 0.5);
    const bend = (rand() - 0.5) * size * 0.25;
    const w = 4 + rand() * 6;
    const g = ctx.createLinearGradient(0, size, 0, size - h);
    g.addColorStop(0, hsl(90, 45, 14));
    g.addColorStop(1, hsl(70 + rand() * 30, 45, 40 + rand() * 15));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - w, size);
    ctx.quadraticCurveTo(x + bend * 0.3, size - h * 0.6, x + bend, size - h);
    ctx.quadraticCurveTo(x + bend * 0.3 + w * 0.5, size - h * 0.6, x + w, size);
    ctx.fill();
  }
}

// Se crean una sola vez y se reutilizan
let cache = null;
export function getTextures() {
  if (cache) return cache;
  cache = {
    grass: toTexture(makeCanvas(drawGrass)),
    stone: toTexture(makeCanvas(drawStone)),
    brick: toTexture(makeCanvas(drawBrick)),
    wood: toTexture(makeCanvas(drawWood)),
    plaster: toTexture(makeCanvas(drawPlaster)),
    bark: toTexture(makeCanvas(drawBark, 256)),
    grassBlades: toTexture(makeCanvas(drawGrassBlades, 256)),
  };
  cache.grassBlades.wrapS = cache.grassBlades.wrapT = THREE.ClampToEdgeWrapping;
  return cache;
}
