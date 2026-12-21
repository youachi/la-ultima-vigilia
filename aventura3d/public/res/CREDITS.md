# Créditos de los recursos

Todas las texturas vienen de **Poly Haven** (https://polyhaven.com), con licencia
**CC0** (dominio público: se pueden usar gratis en cualquier proyecto, sin obligación de citar).
Se descargaron a 1K. (El cielo ya no es una foto: se calcula en tiempo real, ver src/sky.js.)

| Carpeta | Recurso de Poly Haven | Uso en el juego |
|---|---|---|
| textures/meadow | rocky_terrain_02 | pradera (hierba con piedrecitas) |
| textures/forest | forrest_ground_01 | suelo de bosque |
| textures/cliff | rock_face | laderas rocosas y rocas |
| textures/sand | coast_sand_01 | playa y orillas |
| textures/snow | snow_02 | cima nevada |
| textures/dirt | dirt | caminos |
| textures/bark | bark_brown_02 | troncos |
| textures/stone | castle_wall_slates | ruinas, faro, zócalos, pozo |
| textures/plaster | plastered_wall | paredes de las casas |
| textures/wood | wood_planks | puertas, vigas, cajas |
| textures/roof | roof_tiles | tejados |

## Personajes y animaciones

Carpeta `characters/`, de **Quaternius** (https://quaternius.com), licencia **CC0**:

- **Universal Base Characters (Standard)**: cuerpos con esqueleto (`Superhero_Female_FullBody`,
  `Superhero_Male_FullBody`) y peinados (`Hair_Long`, `Hair_Buns`, `Hair_SimpleParted`,
  `Hair_Buzzed`, `Hair_Beard`). Texturas reducidas y convertidas a WebP.
- **Universal Animation Library (Standard)**: `animations.glb`, con las animaciones de captura de
  movimiento que usa el juego: andar, trotar, esprintar, saltar, nadar, espada, voltereta, empujar,
  apuntar, golpe recibido, caída, reposo y hablar.

La ropa, las botas, los faldones y los accesorios se añaden por código (ver `src/humans.js`).

## Formato de las texturas

Hasta tres imágenes WebP por textura: `color` (color), `normal` (relieve, formato OpenGL) y
`rough` (rugosidad: lo mate o brillante que es). Los originales se optimizan con `npm run recursos`
(ver `tools/`); en la web solo van las versiones ligeras.
