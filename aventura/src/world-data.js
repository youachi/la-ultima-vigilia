// El mundo de Nimbra: una cuadrícula de 3x3 pantallas. Cada pantalla mide 16x11 casillas.
//
// LEYENDA DE CASILLAS (cada letra es una casilla de 16x16):
//   .  hierba          ,  hierba con flores    p  camino de tierra    s  arena
//   T  árbol (sólido)  R  roca (sólida)        b  arbusto (sólido)    W  agua (sólida)
//   #  muro de piedra / acantilado (sólido)
//
// CONEXIONES: para pasar de una pantalla a otra, el borde tiene que estar libre en las dos.
//   - Izquierda/derecha: filas 4, 5 y 6.
//   - Arriba/abajo: columnas 6 a 9.
//
// enemies: [tipo, columna, fila]   tipos: 'slime' (babosa) y 'crab' (cangrejo)
// items:   [tipo, columna, fila]   tipos: 'coin' (moneda) y 'heart' (corazón)
// Los objetos colocados en el mapa solo se recogen una vez; los enemigos reaparecen al volver.

export const WORLD = {
  name: 'Islas de Nimbra',
  width: 3,
  height: 3,
  start: { sx: 1, sy: 1, x: 4, y: 3 }, // pantalla y casilla donde empieza Tavi

  screens: {
    '0,0': {
      name: 'Bosque Brumoso',
      tiles: [
        'TTTTTTTTTTTTTTTT',
        'TT..T...TT..T.TT',
        'T..T..T.....T..T',
        'T.T..,..T.T....T',
        'T...T.......T...',
        'T.T....T........',
        'T....T...T......',
        'T.T.....T...T..T',
        'TT...T.....T..TT',
        'T..T..........TT',
        'TTTTTT....TTTTTT',
      ],
      enemies: [['slime', 8, 2], ['slime', 10, 6], ['crab', 4, 9]],
      items: [['heart', 2, 1], ['coin', 13, 3]],
    },

    '1,0': {
      name: 'Acantilados del Norte',
      tiles: [
        '################',
        '##....####....##',
        '#..R.......,..R#',
        '#......b.......#',
        '................',
        'pppppppppppppppp',
        '...........R....',
        '#..,....pp.....#',
        '#.R.....pp..R..#',
        'TTT.....pp....TT',
        'TTTTTT.pp.TTTTTT',
      ],
      enemies: [['slime', 4, 3], ['crab', 11, 7]],
      items: [['coin', 12, 2]],
    },

    '2,0': {
      name: 'Cala de las Gaviotas',
      tiles: [
        '################',
        '#...R....sWWWWWW',
        '#.......ssWWWWWW',
        '#..b...sssWWWWWW',
        '.......ssssWWWWW',
        'ppppppsssssWWWWW',
        '......sssRssWWWW',
        '#.....sssssWWWWW',
        '#.R...ssssssWWWW',
        'TT.....ssssWWWWW',
        'TTTTTT....sWWWWW',
      ],
      enemies: [['crab', 4, 6], ['slime', 2, 2]],
      items: [['coin', 8, 1], ['coin', 9, 8]],
    },

    '0,1': {
      name: 'Lago Espejo',
      tiles: [
        'TTTTTT....TTTTTT',
        'T.....,.......TT',
        'T..WWWWWW......T',
        'T.WWWWWWWW..,..T',
        'T.WWWWWWWW......',
        'T.WWWWWWWW..pppp',
        'T.WWWWWWWW......',
        'T..WWWWWW...R..T',
        'T.,..........,.T',
        'TT......b.....TT',
        'TTTTTT....TTTTTT',
      ],
      enemies: [['slime', 12, 2], ['slime', 5, 8], ['crab', 13, 8]],
      items: [['coin', 11, 3]],
    },

    '1,1': {
      name: 'Pradera de Nimbra',
      tiles: [
        'TTTTTT.pp.TTTTTT',
        'TT,....pp....,TT',
        'T...R..pp..b...T',
        'T.,....pp.....,T',
        '........pp......',
        'pppppppppppppppp',
        '........pp......',
        'T..b...pp...R..T',
        'T,.....pp.....,T',
        'TT.R...pp.....TT',
        'TTTTTT.pp.TTTTTT',
      ],
      enemies: [['slime', 11, 3]],
      items: [['coin', 3, 8]],
    },

    '2,1': {
      name: 'Playa de las Conchas',
      tiles: [
        'TTTTTT....sWWWWW',
        'T......sssssWWWW',
        'T...,..ssssssWWW',
        'T.....sssRsssWWW',
        '......ssssssssWW',
        'pppppsssssssssWW',
        '......sssRssssWW',
        'T.....ssssssssWW',
        'T..b..sssssssWWW',
        'TT.....sssssWWWW',
        'TTTTTT....sWWWWW',
      ],
      enemies: [['crab', 8, 3], ['crab', 10, 7]],
      items: [['heart', 3, 2], ['coin', 9, 9]],
    },

    '0,2': {
      name: 'Arboleda Vieja',
      tiles: [
        'TTTTTT....TTTTTT',
        'T....,....,....T',
        'T.TT......TT...T',
        'T.TT..R...TT...T',
        'T...............',
        'T......ppppppppp',
        'T...b...........',
        'T.TT......TT..RT',
        'T.TT..,...TT...T',
        'T..............T',
        'TTTTTTTTTTTTTTTT',
      ],
      enemies: [['slime', 5, 2], ['slime', 8, 8], ['crab', 13, 9]],
      items: [['heart', 1, 1]],
    },

    '1,2': {
      name: 'Sendero del Sur',
      tiles: [
        'TTTTTT.pp.TTTTTT',
        'T......pp......T',
        'T.R....pp...b..T',
        'T......pp....,.T',
        '.......pp.......',
        'pppppppppppppppp',
        '................',
        'T..,.R.....,...T',
        'T......WWW.....T',
        'TT....WWWWW...TT',
        'TTTTTTTTTTTTTTTT',
      ],
      enemies: [['crab', 3, 2], ['crab', 12, 7], ['slime', 10, 3]],
      items: [['coin', 12, 9]],
    },

    '2,2': {
      name: 'Roquedal Rojo',
      tiles: [
        'TTTTTT....sWWWWW',
        'R.....R...ssWWWW',
        'R..R......sssWWW',
        'R....RR....ssWWW',
        '..........sssWWW',
        'ppppp.....ssssWW',
        '......R...sssWWW',
        'R..RR.....ssWWWW',
        'R......R..ssWWWW',
        'RR..R....sssWWWW',
        'RRRRRRRRRRRRWWWW',
      ],
      enemies: [['crab', 2, 4], ['crab', 8, 7], ['crab', 6, 2]],
      items: [['heart', 9, 8], ['coin', 1, 8], ['coin', 2, 9]],
    },
  },
};
