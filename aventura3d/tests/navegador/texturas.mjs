// ¿Llegan enteras a la tarjeta gráfica las texturas dibujadas al arrancar (hojas, pinos, hierba)?
// Abre el juego varias veces y lee de la propia gráfica cuánta parte de cada una es opaca.
//   node tests/navegador/texturas.mjs [veces]

import { startGameServer, openBrowser, openPage } from './comun.mjs';

const times = Number(process.argv[2] ?? 4);
const web = await startGameServer();
let bad = 0;
// dos navegadores a la vez: con la gráfica ocupada es cuando más fácil es que algo falle
await Promise.all([0, 1].map(async (n) => {
  for (let i = 0; i < times; i++) {
    // un navegador recién abierto cada vez: el fallo salió en el primer arranque
    const browser = await openBrowser({ uncapped: n === 1, width: 1000, height: 700 });
    const { page, errors } = await openPage(browser, web.url, { width: 1000, height: 700 });
    const r = await page.evaluate(() => {
      const gl = window.__renderer.getContext();
      const out = {};
      window.__game.scene.traverse((o) => {
        for (const m of [o.material].flat()) {
          const t = m?.map;
          if (!t?.isCanvasTexture || !m.alphaTest || Object.keys(out).length > 6) continue;
          const key = m.customProgramCacheKey().slice(0, 24) || m.name;
          if (out[key]) continue;
          const tex = window.__renderer.properties.get(t).__webglTexture;
          if (!tex) { out[key] = 'sin subir'; continue; }
          const { width: w, height: h } = t.image;
          const cover = (px) => { let c = 0; for (let k = 3; k < px.length; k += 4) if (px[k] > 127) c++; return +((c * 400) / px.length).toFixed(1); };
          const old = gl.getParameter(gl.FRAMEBUFFER_BINDING);
          const fb = gl.createFramebuffer();
          gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
          const px = new Uint8Array(w * h * 4);
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
          gl.bindFramebuffer(gl.FRAMEBUFFER, old);
          gl.deleteFramebuffer(fb);
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(t.image, 0, 0);
          out[key] = { grafica: cover(px), lienzo: cover(ctx.getImageData(0, 0, w, h).data) };
        }
      });
      return out;
    });
    const wrong = Object.values(r).some((q) => !(q.grafica > 5)) || !Object.keys(r).length;
    if (wrong) bad++;
    console.log(`navegador ${n}, vez ${i + 1}${wrong ? ' MAL' : ''}`, JSON.stringify(r), errors.length ? errors : '');
    await browser.close();
  }
}));
console.log(bad ? `✖ ${bad} de ${times * 2} con texturas vacías` : `✔ ${times * 2} de ${times * 2} con las texturas enteras`);
await web.close();
process.exit(bad ? 1 : 0);
