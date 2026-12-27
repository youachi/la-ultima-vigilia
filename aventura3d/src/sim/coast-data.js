// Hasta dónde llega la isla en cada dirección. La isla era más grande: se le quitó lo que estaba vacío (la trasera de la
// cordillera, los cabos sin nada) y se dejó todo lo que tenía algo, en su sitio exacto.
//
// REACH: metros de tierra desde el centro cada 4 grados, empezando por el este (+x) y girando hacia el sur (+z). La altura no cambia
// hasta ahí; en los SHORE metros siguientes el suelo baja al mar. Si añades algo cerca de la orilla, sube su número
// (tests/costa.test.mjs avisa si algo se queda sin suelo).

export const REACH = [
  539, 548, 620, 611, 577, 590, 590, 544, 531, 527, 532, 537, 544, 563, 609,
  624, 605, 549, 532, 562, 559, 525, 531, 569, 582, 581, 510, 495, 495, 507,
  545, 561, 551, 515, 507, 514, 551, 562, 548, 507, 495, 498, 516, 528, 555,
  568, 555, 523, 523, 588, 585, 432, 381, 352, 335, 326, 321, 318, 318, 318,
  318, 318, 318, 318, 318, 323, 341, 408, 485, 503, 512, 503, 485, 408, 341,
  323, 318, 327, 355, 410, 576, 576, 513, 520, 579, 579, 562, 564, 592, 587,
];
export const SHORE = 58;

const STEP = (Math.PI * 2) / REACH.length;

// Metros de tierra en la dirección de (x, z)
export function reachAt(x, z) {
  const a = (Math.atan2(z, x) + Math.PI * 2) / STEP;
  const i = Math.floor(a);
  const f = a - i;
  const n = REACH.length;
  return REACH[i % n] + (REACH[(i + 1) % n] - REACH[i % n]) * f * f * (3 - 2 * f);
}

// 0 en la isla, 1 en el mar abierto. rough: ruido -1..1, para que la orilla no salga lisa
export function cutAt(x, z, rough = 0) {
  const d = Math.hypot(x, z);
  if (d < 300) return 0;
  const t = Math.min(1, Math.max(0, (d - reachAt(x, z) - 10 - rough * 10) / SHORE));
  return t * t * (3 - 2 * t);
}
