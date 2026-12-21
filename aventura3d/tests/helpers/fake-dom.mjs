// Un "navegador de mentira" para ejecutar el juego en Node: los elementos del HUD existen
// pero no dibujan nada. Guarda los textos para que las pruebas puedan leerlos.

class FakeElement {
  constructor(id = '') {
    this.id = id;
    this.hidden = false;
    this.textContent = '';
    this.innerHTML = '';
    this.value = '';
    this.style = {};
    this.dataset = {};
    this.attributes = {};
    this.children = [];
    const classes = new Set();
    this.classList = {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
      toggle: (c, on = !classes.has(c)) => (on ? classes.add(c) : classes.delete(c)),
    };
  }
  addEventListener() {}
  removeEventListener() {}
  setAttribute(k, v) { this.attributes[k] = v; }
  getAttribute(k) { return this.attributes[k] ?? null; }
  appendChild(c) { this.children.push(c); return c; }
  append(...c) { this.children.push(...c); }
  replaceChildren(...c) { this.children = c; }
  querySelector() { return new FakeElement(); }
  querySelectorAll() { return []; }
  remove() {}
  focus() {}
  blur() {}
  getContext() { return null; }
}

export function installFakeDom() {
  const elements = new Map();
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
  globalThis.document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, new FakeElement(id));
      return elements.get(id);
    },
    createElement: () => new FakeElement(),
    createElementNS: () => new FakeElement(),
    querySelector: () => new FakeElement(),
    querySelectorAll: () => [],
    addEventListener() {},
    body: new FakeElement('body'),
    pointerLockElement: null,
  };
  globalThis.window = globalThis;
  globalThis.addEventListener ??= () => {};
  return { elements, store };
}
