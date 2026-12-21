# Créditos de los recursos

Todas las texturas vienen de **Poly Haven** (https://polyhaven.com), con licencia
**CC0** (dominio público: se pueden usar gratis en cualquier proyecto, sin obligación de citar).
Se descargaron a 1K. (El cielo ya no es una foto: se calcula en tiempo real, ver src/sky.js.)

| Carpeta | Recurso de Poly Haven | Uso en el juego |
|---|---|---|
| textures/meadow | rocky_terrain_02 | pradera (hierba con piedrecitas) |
| textures/forest | forrest_ground_01 | suelo de bosque |
| textures/leaves | leafy_grass | hojarasca bajo los árboles |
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
  `Hair_Buzzed`, `Hair_Beard`). Texturas reducidas a 1024 px.
- **Universal Animation Library (Standard)**: `animations.glb` (43 animaciones de captura de
  movimiento para el mismo esqueleto; se usan andar, trotar, esprintar, saltar, nadar, espada,
  golpe recibido, caída, reposo y hablar).

La ropa, las botas, los faldones y los accesorios se añaden por código (ver `src/humans.js`).

## Formato de las texturas

Cada textura tiene tres imágenes: `color.jpg` (color), `normal.jpg` (relieve, formato OpenGL)
y `rough.jpg` (rugosidad: lo mate o brillante que es la superficie).
