// Herramientas para que lo que se mueve tenga peso: muelles que se pasan un poco y vuelven, y curvas.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
// cuánto se ha recorrido de "a" a "b" (0..1), arrancando y frenando suave
export const between = (t, a, b) => smooth((t - a) / (b - a));
// sube de 0 a 1 y vuelve a 0 mientras t va de a a b
export const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));

// Un valor que persigue a otro como si fuera de un muelle.
//   speed: lo rápido que llega     damp: 1 = llega y se para; menos de 1 = se pasa y rebota
export class Spring {
  constructor(x = 0) { this.x = x; this.v = 0; }

  to(target, dt, speed = 10, damp = 0.6) {
    const n = Math.min(12, Math.ceil(dt * speed * 3)) || 1; // a trozos: con un fotograma largo no se dispara
    const h = Math.min(dt, 0.1) / n;
    for (let i = 0; i < n; i++) {
      this.v += ((target - this.x) * speed * speed - this.v * 2 * damp * speed) * h;
      this.x += this.v * h;
    }
    return this.x;
  }

  kick(v) { this.v += v; } // un empujón
}

// Muchos muelles con nombre: springs.to('lean', 0.3, dt, 12)
export class Springs {
  constructor() { this.all = {}; }
  get(name) { return (this.all[name] ??= new Spring()); }
  to(name, target, dt, speed, damp) { return (this.all[name] ??= new Spring(target)).to(target, dt, speed, damp); }
  kick(name, v) { this.get(name).kick(v); }
}
