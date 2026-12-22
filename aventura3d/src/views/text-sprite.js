// Un texto que flota en el mundo y siempre mira a la cámara (nombres de los compañeros).

import * as THREE from 'three';

export function textSprite(text, { color = '#ffffff', height = 0.28 } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true }); // en memoria normal: ver textures.js
  if (!ctx) return { sprite: new THREE.Object3D(), dispose() { this.sprite.removeFromParent(); } }; // pruebas sin navegador
  const font = 'bold 44px system-ui, sans-serif';
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 28;
  canvas.height = 64;
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 9;
  ctx.strokeStyle = 'rgba(20, 22, 36, 0.85)';
  ctx.strokeText(text, 14, 34);
  ctx.fillStyle = color;
  ctx.fillText(text, 14, 34);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
  sprite.userData.noAO = true;
  return {
    sprite,
    dispose() {
      sprite.removeFromParent();
      map.dispose();
      material.dispose();
    },
  };
}
