// Prepara los recursos para internet: lee los originales de recursos-originales/ y escribe
// versiones ligeras en public/res/ (que es lo que descarga el jugador).
//   npm run recursos
//
//  - Fotos (jpg/png) -> webp, mucho más pequeño con un aspecto casi idéntico.
//  - Solo se incluyen los mapas que el juego usa de verdad.
//  - Animaciones: solo los clips de la lista, comprimidos (meshopt).

import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, resample, meshopt, dedup } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { mkdirSync, readdirSync, readFileSync, writeFileSync, copyFileSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'recursos-originales');
const OUT = path.join(ROOT, 'public', 'res');

// Qué mapas usa cada textura (el terreno no necesita la rugosidad) y a qué tamaño
const TEXTURES = {
  meadow: ['color', 'normal'], forest: ['color', 'normal'], sand: ['color', 'normal'], snow: ['color'],
  dirt: ['color'], cliff: ['color', 'normal', 'rough'], bark: ['color', 'normal', 'rough'], stone: ['color', 'normal', 'rough'],
  plaster: ['color', 'normal', 'rough'], wood: ['color', 'normal', 'rough'], roof: ['color', 'normal', 'rough'],
};
const MAP_SETTINGS = { color: { size: 1024, quality: 80 }, normal: { size: 1024, quality: 82 }, rough: { size: 512, quality: 70 } };

const CLIPS = [
  'Idle_Loop', 'Idle_Talking_Loop', 'Idle_Torch_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop',
  'Jump_Start', 'Jump_Loop', 'Jump_Land', 'Swim_Fwd_Loop', 'Swim_Idle_Loop',
  'Sword_Attack', 'Sword_Idle', 'Hit_Chest', 'Death01', 'Roll', 'Push_Loop', 'Interact', 'PickUp_Table',
  'Spell_Simple_Shoot', 'Pistol_Aim_Neutral', 'Fixing_Kneeling', 'Crouch_Idle_Loop', 'Dance_Loop',
];

// (se lee y escribe con Node y no con sharp porque sharp falla en Windows con rutas muy largas)
rmSync(path.join(OUT, 'textures'), { recursive: true, force: true });
rmSync(path.join(OUT, 'characters'), { recursive: true, force: true });

// ---- texturas del mundo ----
for (const [name, maps] of Object.entries(TEXTURES)) {
  mkdirSync(path.join(OUT, 'textures', name), { recursive: true });
  for (const map of maps) {
    const { size, quality } = MAP_SETTINGS[map];
    const img = sharp(readFileSync(path.join(SRC, 'textures', name, `${map}.jpg`)))
      .resize(size, size)
      .webp({ quality, effort: 6, smartSubsample: map !== 'rough' });
    writeFileSync(path.join(OUT, 'textures', name, `${map}.webp`), await img.toBuffer());
  }
}

// ---- personajes ----
const inDir = path.join(SRC, 'characters');
const outDir = path.join(OUT, 'characters');
mkdirSync(outDir, { recursive: true });
const used = new Set(['T_Superhero_Female_Light_BaseColor.png', 'T_Superhero_Female_Dark_BaseColor.png', 'T_Superhero_Male_Ligh.png', 'T_Superhero_Male_Dark.png']);
for (const file of readdirSync(inDir)) {
  if (file.endsWith('.gltf')) {
    const json = JSON.parse(readFileSync(path.join(inDir, file), 'utf8'));
    for (const img of json.images ?? []) {
      if (!img.uri) continue;
      used.add(img.uri);
      img.uri = img.uri.replace(/\.png$/, '.webp');
      img.mimeType = 'image/webp';
    }
    writeFileSync(path.join(outDir, file), JSON.stringify(json));
  } else if (file.endsWith('.bin')) {
    copyFileSync(path.join(inDir, file), path.join(outDir, file));
  }
}
for (const file of used) {
  const small = /Hair|Eye|Roughness/.test(file);
  const img = sharp(readFileSync(path.join(inDir, file)))
    .resize(small ? 512 : 1024, small ? 512 : 1024, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: /Normal/.test(file) ? 85 : 82, effort: 6, alphaQuality: 90 });
  writeFileSync(path.join(outDir, file.replace(/\.png$/, '.webp')), await img.toBuffer());
}

// ---- animaciones ----
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(path.join(inDir, 'animations.glb'));
const root = doc.getRoot();
for (const a of root.listAnimations()) {
  if (!CLIPS.includes(a.getName())) {
    for (const c of a.listChannels()) c.dispose();
    for (const s of a.listSamplers()) s.dispose();
    a.dispose();
    continue;
  }
  // los huesos no cambian de tamaño: esos canales sobran
  for (const c of a.listChannels()) if (c.getTargetPath() === 'scale') c.dispose();
}
for (const m of root.listMeshes()) m.dispose(); // el maniquí de muestra
for (const s of root.listSkins()) s.dispose();
await doc.transform(prune({ keepLeaves: true }), resample({ tolerance: 0.0005 }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(path.join(outDir, 'animations.glb'), doc);
console.log('clips:', root.listAnimations().length, 'de', CLIPS.length);

// ---- resumen ----
const sizeOf = (dir) => readdirSync(dir, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? sizeOf(path.join(dir, e.name)) : statSync(path.join(dir, e.name)).size), 0);
const mb = (n) => `${(n / 1e6).toFixed(1)} MB`;
console.log(`texturas ${mb(sizeOf(path.join(OUT, 'textures')))} · personajes ${mb(sizeOf(outDir))} · animaciones ${mb(statSync(path.join(outDir, 'animations.glb')).size)} · total ${mb(sizeOf(OUT))}`);
