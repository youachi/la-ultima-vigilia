// Sirve la web del juego (la carpeta dist que crea "npm run build").
// Los archivos se leen una vez, se comprimen y se quedan en memoria.

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import path from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
};
const COMPRESS = new Set(['.html', '.js', '.css', '.json', '.gltf', '.glb', '.bin', '.svg', '.txt', '.md']);

const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' blob: data: ws: wss:; object-src 'none'; base-uri 'self'",
};

export function createStatic(dir) {
  const files = new Map();
  if (existsSync(dir)) {
    for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const full = path.join(entry.parentPath, entry.name);
      const url = '/' + path.relative(dir, full).split(path.sep).join('/');
      const ext = path.extname(entry.name).toLowerCase();
      const body = readFileSync(full);
      const gz = COMPRESS.has(ext) ? gzipSync(body, { level: 6 }) : null;
      files.set(url, {
        type: TYPES[ext] ?? 'application/octet-stream', body, gz: gz && gz.length < body.length * 0.95 ? gz : null,
        tag: `"${createHash('sha1').update(body).digest('base64url').slice(0, 16)}"`,
        // los de /assets llevan un código en el nombre que cambia con el contenido
        cache: url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : ext === '.html' ? 'no-cache' : 'public, max-age=604800', // una semana: ahorra tráfico
      });
    }
  }

  // Solo se sirve lo que está en la lista: pedir "/../../secreto" no lleva a ningún sitio
  return function serve(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    let url;
    try {
      url = decodeURIComponent(req.url.split('?')[0]);
    } catch {
      res.writeHead(400).end();
      return;
    }
    const f = files.get(url === '/' ? '/index.html' : url);
    if (!f) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY });
      res.end(files.size ? 'No existe' : 'Falta compilar el juego: ejecuta "npm run build"');
      return;
    }
    if (req.headers['if-none-match'] === f.tag) { // el navegador ya lo tiene
      res.writeHead(304, { ETag: f.tag, 'Cache-Control': f.cache, ...SECURITY }).end();
      return;
    }
    const gzip = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    const body = gzip ? f.gz : f.body;
    res.writeHead(200, {
      'Content-Type': f.type, 'Content-Length': body.length, 'Cache-Control': f.cache, ETag: f.tag, Vary: 'Accept-Encoding',
      ...(gzip && { 'Content-Encoding': 'gzip' }), ...SECURITY,
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
}
