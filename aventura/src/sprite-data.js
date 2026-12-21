// Pixel art dibujado "a mano" como filas de texto.
// Cada carácter es un píxel: una letra = un color de palette.js, y "." = transparente.
// Todos los sprites miden 16x16 salvo los corazones pequeños del HUD (8x8).
//
// Para editar un sprite basta con cambiar letras aquí; el juego los convierte en imágenes al arrancar.

// ---------------- Tavi (la protagonista) ----------------
// Aprendiz de cartógrafa: pelo castaño con coleta, bufanda naranja y túnica azul.
// Cada dirección tiene la parte de arriba (13 filas) y se le añaden 3 filas de piernas
// distintas para la animación de andar.

export const TAVI_DOWN = [
  '................',
  '.....kkkkkk.....',
  '....kuuuuuuk....',
  '...kuuvuuvuuk...',
  '...kuueeeeuuk...',
  '...kuekeekeuk...',
  '....kheeeehk....',
  '...kooooooook...',
  '..kbroobbbbbk...',
  '..kebbbbbbbbek..',
  '..kebnbbbbnbek..',
  '...kvvvyyvvvk...',
  '...knnnnnnnnk...',
];

export const TAVI_UP = [
  '................',
  '.....kkkkkk.....',
  '....kuuuuuuk....',
  '...kuuuuuuuuk...',
  '...kuuvuuvuuk...',
  '...kuuuuuuuuk...',
  '....kuuuuuuk....',
  '...kooouuoook...',
  '..kbbbbuubbbbk..',
  '..kebbbbbbbbek..',
  '..kebbbbbbbbek..',
  '...kvvvvvvvvk...',
  '...knnnnnnnnk...',
];

// Mirando a la derecha (para la izquierda se usa la imagen en espejo)
export const TAVI_SIDE = [
  '................',
  '......kkkkk.....',
  '.....kuuuuuk....',
  '....kuuuuuuuk...',
  '....kuuuuueek...',
  '....kuuuueekek..',
  '.....kuuheeek...',
  '....kooooooook..',
  '..koobbbbbbk....',
  '...kbbbbebbk....',
  '...kbbbbebbk....',
  '...kvvvvvvvk....',
  '...knnnnnnnk....',
];

// Piernas de frente/espalda: quieta, paso A y paso B
export const LEGS_FRONT = {
  stand: ['...kdddkkdddk...', '...kddk..kddk...', '....kk....kk....'],
  walkA: ['...kdddkkddk....', '...kddk..kk.....', '....kk..........'],
  walkB: ['....kddkkdddk...', '.....kk..kddk...', '..........kk....'],
};

// Piernas de perfil
export const LEGS_SIDE = {
  stand: ['....kddddk......', '....kddddk......', '.....kkkk.......'],
  walkA: ['...kddkkddk.....', '..kddk..kddk....', '..kk......kk....'],
  walkB: ['....kdddk.......', '....kddk........', '.....kk.........'],
};

// Espada apuntando hacia arriba. La empuñadura está en la columna 8, fila 12:
// ese punto es el "pivote" sobre el que gira al atacar.
export const SWORD = [
  '................',
  '........w.......',
  '.......wsm......',
  '.......wsm......',
  '.......wsm......',
  '.......wsm......',
  '.......wsm......',
  '.......wsm......',
  '.......wsm......',
  '.......wsm......',
  '.....kyyyyyk....',
  '.......kuk......',
  '.......kuk......',
  '........y.......',
  '................',
  '................',
];

// ---------------- Enemigos ----------------

// Babosa de niebla: deambula sin rumbo. Dos fotogramas: aplastada y estirada.
export const SLIME = [
  [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '......kkkk......',
    '....kkaaaakk....',
    '...kaawaaaaak...',
    '..kaawwaaaaaak..',
    '..kaaakaakaaak..',
    '.kcaaaaaaaaaack.',
    '.kccaaaaaaaacck.',
    '.kbccccccccccbk.',
    '..kkkkkkkkkkkk..',
    '................',
  ],
  [
    '................',
    '................',
    '................',
    '................',
    '.......kk.......',
    '.....kkaakk.....',
    '....kaawaaak....',
    '....kawwaaak....',
    '...kaaaaaaaak...',
    '...kaakaakaak...',
    '...kaaaaaaaak...',
    '..kcaaaaaaaack..',
    '..kccaaaaaacck..',
    '..kbccccccccbk..',
    '...kkkkkkkkkk...',
    '................',
  ],
];

// Cangrejo pinzarroja: te persigue si te acercas. Dos fotogramas: patas y pinzas alternas.
export const CRAB = [
  [
    '................',
    '................',
    '..kk........kk..',
    '.kork......kork.',
    '.kook......kook.',
    '..kk.kk..kk.kk..',
    '....kwk..kwk....',
    '...kkkkkkkkkk...',
    '..kooooooooook..',
    '.kooooooooooook.',
    '.kooroooooorook.',
    '.krrrrrrrrrrrrk.',
    '..kkkkkkkkkkkk..',
    '.k.k.k....k.k.k.',
    'k.k.k......k.k.k',
    '................',
  ],
  [
    '................',
    '................',
    '.kk..........kk.',
    'kork........kork',
    'kook........kook',
    '.kk..kk..kk..kk.',
    '....kwk..kwk....',
    '...kkkkkkkkkk...',
    '..kooooooooook..',
    '.kooooooooooook.',
    '.kooroooooorook.',
    '.krrrrrrrrrrrrk.',
    '..kkkkkkkkkkkk..',
    '..k.k.k..k.k.k..',
    '.k.k.k....k.k.k.',
    '................',
  ],
];

// ---------------- Objetos ----------------

export const HEART = [
  '................',
  '................',
  '................',
  '................',
  '....kkk.kkk.....',
  '...kwwrkrrrk....',
  '...kwrrrrrrk....',
  '...krrrrrrrk....',
  '....krrrrrk.....',
  '.....krrrk......',
  '......krk.......',
  '.......k........',
  '................',
  '................',
  '................',
  '................',
];

// Moneda de Nimbra: dos fotogramas para que parezca que gira
export const COIN = [
  [
    '................',
    '................',
    '................',
    '................',
    '......kkkk......',
    '.....kyyyyk.....',
    '....kywyyyok....',
    '....kwyyyyok....',
    '....kyyyyyok....',
    '....kyyyyyok....',
    '.....kooook.....',
    '......kkkk......',
    '................',
    '................',
    '................',
    '................',
  ],
  [
    '................',
    '................',
    '................',
    '................',
    '.......kk.......',
    '......kyyk......',
    '......kwok......',
    '......kwok......',
    '......kyok......',
    '......kyok......',
    '......kyok......',
    '.......kk.......',
    '................',
    '................',
    '................',
    '................',
  ],
];

// Corazón pequeño del HUD (8x8). El medio y el vacío se generan a partir de este.
export const HEART_SMALL = [
  '.kk.kk..',
  'kwrkrrk.',
  'krrrrrk.',
  'krrrrrk.',
  '.krrrk..',
  '..krk...',
  '...k....',
  '........',
];

// ---------------- Decorado (se dibuja encima de la hierba) ----------------

export const TREE = [
  '.....kkkkkk.....',
  '...kkgllgggkk...',
  '..kgllllgggggk..',
  '.kglllggggggtgk.',
  '.kgllgggggggtgk.',
  'kgglggggggggttgk',
  'kgggggggggggttgk',
  'kggggggggggtttgk',
  'kgggggggggttttgk',
  'ktggggggggtttttk',
  '.ktgggggtttttfk.',
  '.kttttttttttffk.',
  '..kfftttttfffk..',
  '...kkkfvvfkkk...',
  '......kvvk......',
  '.......kk.......',
];

export const ROCK = [
  '................',
  '................',
  '................',
  '....kkkkkkk.....',
  '...kswwssssk....',
  '..kswssssssmk...',
  '.kssssssssmmmk..',
  '.ksssssssmmmmk..',
  '.kssssssmmmmdk..',
  '.kmsssmmmmmddk..',
  '.kmmmmmmmmdddk..',
  '..kmmmmmddddk...',
  '...kkkkkkkkk....',
  '....tttttttt....',
  '................',
  '................',
];

export const BUSH = [
  '................',
  '................',
  '................',
  '...kklgkklgkk...',
  '..klggggggggtk..',
  '.klgggrgggggttk.',
  '.kgggggggrggttk.',
  '.kgglgggggggttk.',
  '.ktgggggggttttk.',
  '.kttgggrgttttfk.',
  '..kttttttttffk..',
  '...kkkkkkkkkk...',
  '....tttttttt....',
  '................',
  '................',
  '................',
];
