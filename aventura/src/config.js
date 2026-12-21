// Medidas básicas del juego. Todo se dibuja a resolución "retro" (256x208)
// y después se amplía con un factor entero (x3 por defecto) para que los píxeles se vean nítidos.

export const TILE = 16;              // cada casilla mide 16x16 píxeles
export const COLS = 16;              // casillas por pantalla en horizontal
export const ROWS = 11;              // casillas por pantalla en vertical
export const VIEW_W = COLS * TILE;   // 256 px de mundo visible
export const VIEW_H = ROWS * TILE;   // 176 px de mundo visible
export const HUD_H = 32;             // barra superior con corazones y monedas
export const SCREEN_W = VIEW_W;      // 256
export const SCREEN_H = VIEW_H + HUD_H; // 208

export const DT = 1 / 60;            // la lógica avanza en pasos fijos de 1/60 s
export const SLIDE_TIME = 0.7;       // duración del deslizamiento entre pantallas (s)
