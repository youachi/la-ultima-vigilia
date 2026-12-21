// Ajustes del servidor. Se cambian con variables de entorno, sin tocar el código.

const num = (name, def) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && process.env[name] !== undefined && process.env[name] !== '' ? v : def;
};

export const config = {
  port: num('PORT', 3000),
  // 127.0.0.1 = solo este ordenador. Para que entre gente de fuera (o en un hosting): 0.0.0.0
  host: process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'),
  // Clave para firmar las partidas guardadas. En tu ordenador puedes dejarla vacía (ver secret.js).
  // En un hosting hay que ponerla: sin ella, las partidas dejan de valer al reiniciar.
  saveSecret: process.env.SAVE_SECRET || '',
  // Webs que pueden conectarse, separadas por comas. Vacío = solo la propia.
  allowedOrigins: (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
  // Detrás de un proxy (como en casi todos los hostings) la IP real llega en una cabecera
  trustProxy: process.env.TRUST_PROXY === '1',

  maxRooms: num('MAX_ROOMS', 20),
  maxConnections: num('MAX_CONNECTIONS', 100),
  maxConnectionsPerIp: num('MAX_CONNECTIONS_PER_IP', 8),
  maxMessageBytes: num('MAX_MESSAGE_BYTES', 32 * 1024),
  messagesPerSecond: num('MESSAGES_PER_SECOND', 60),   // el juego envía unos 30
  joinsPerMinute: num('JOINS_PER_MINUTE', 30),         // intentos de entrar o crear, por IP
};
