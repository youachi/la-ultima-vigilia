// ¿Cuánto cuesta una sala al servidor? CPU, memoria y tráfico con 4 jugadores que no paran.
// Sirve para decidir cuántas salas caben en el alojamiento. Tarda unos segundos.
//   node tests/largas/carga.mjs

import { Room } from '../../server/room.js';
import { generateTrees, generateRocks, buildSolids } from '../../src/sim/world-gen.js';
import { Physics } from '../../src/sim/physics.js';

const t0 = performance.now();
const phys = new Physics(buildSolids(generateTrees(), generateRocks()));
console.log(`preparar la isla: ${(performance.now() - t0).toFixed(0)} ms`);

let bytes = 0;
let packets = 0;
const link = () => ({ buffered: 0, send(m) { bytes += Buffer.byteLength(JSON.stringify(m)); packets++; }, close() {} });

function measure(place, x, z, seconds = 60) {
  const room = new Room('CARGA', phys, { sign: () => 'x'.repeat(43), onEmpty() {} });
  const members = [0, 1, 2, 3].map((i) => room.join(link(), { name: `Robot ${i}`, look: i }));
  room.started = true;
  members.forEach((m, i) => { m.player.respawn(x + i * 2, z); m.player.invuln = 1e9; });
  bytes = packets = 0;
  const cpu = process.cpuUsage();
  const ticks = seconds * 60;
  for (let t = 0; t < ticks; t++) {
    members.forEach((m, i) => {
      const yaw = t / 90 + i;
      m.queue.push({ seq: t, mx: Math.sin(yaw), mz: Math.cos(yaw), aim: yaw, pitch: 0, b: t % 40 === i * 9 ? 1 : 0 });
    });
    room.tick();
  }
  const used = process.cpuUsage(cpu);
  const ms = (used.user + used.system) / 1000;
  const kbs = bytes / 1024 / seconds;
  console.log(`${place}: ${(ms / ticks).toFixed(3)} ms por paso = ${(ms / seconds / 10).toFixed(1)} % de un procesador · ${kbs.toFixed(0)} KB/s para los cuatro (${(kbs * 3600 / 1024).toFixed(0)} MB por hora), ${(bytes / packets).toFixed(0)} bytes por mensaje`);
}

measure('aldea ', 0, 30);
measure('campo ', 60, 60);
measure('cripta', 2000, 3);
console.log(`memoria: ${(process.memoryUsage().rss / 1048576).toFixed(0)} MB`);
