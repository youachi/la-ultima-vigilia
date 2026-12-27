// Lo que enseña cada golpe: qué te ha herido y cómo se evita. Sale como aviso la primera vez que algo te
// hiere, y siempre que te vence. De los jefes dice cómo no salir herido, no cómo vencerlos.
//
//   by:  quién ha sido ("Te ha vencido ...")
//   tip: el consejo; {roll} se cambia por «voltereta (tecla)»
// La clave es el tipo de enemigo o la causa que da la simulación ("why" en hurtPlayer).

const mist = 'La {roll} atraviesa las bolas de niebla. También se esquivan andando de lado.';

export const LESSONS = {
  slime: { by: 'un limo', tip: 'El limo hiere al tocarte. Golpéalo antes de que salte encima, sin arrimarte.' },
  crab: { by: 'un cangrejo acorazado', tip: 'El cangrejo alza las pinzas antes de cerrarlas. Apártate en ese momento, o esquiva con la {roll}, y golpea después.' },
  spitter: { by: 'una escupebruma', tip: mist },
  vilano: { by: 'un vilano', tip: 'El vilano se encoge antes de caer. Muévete entonces: se clava en el suelo y queda a tu alcance.' },
  rodapiedra: { by: 'un rodapiedra', tip: 'El rodapiedra embiste en línea recta. Apártate a un lado y golpéalo cuando quede panza arriba.' },
  candelilla: { by: 'una candelilla', tip: mist },
  carpa: { by: 'una carpa', tip: 'Las burbujas avisan de por dónde va a saltar la carpa. Muévete en cuanto las veas.' },
  lobo: { by: 'un lobo de ceniza', tip: 'El lobo se agacha antes de saltar. Esquiva con la {roll} y golpéalo cuando resbale al caer.' },
  ahogado: { by: 'un ahogado', tip: 'El ahogado echa el brazo atrás despacio, pero llega lejos. Retrocede o esquiva con la {roll}. Cuando caiga, remátalo en el suelo.' },
  losero: { by: 'un losero', tip: 'De frente, la losa lo para todo. Esquiva su golpe y ataca mientras la desclava, o rodéalo.' },
  jabali: { by: 'un jabalí', tip: 'El jabalí rasca el suelo antes de embestir y luego va recto. Hazte a un lado y golpéalo cuando se quede resoplando.' },
  loba: { by: 'La Loba Cenicienta', tip: 'Se agacha antes de saltar, y salta más lejos que los demás. Esquiva con la {roll} y golpea cuando resbale.' },
  enlosador: { by: 'El Enlosador', tip: 'Su golpe levanta una onda por el suelo. Sáltala cuando te llegue, o crúzala con la {roll}.' },
  capitan: { by: 'el capitán de la Perpetua', tip: 'Sus zarpazos llegan muy lejos. Esquiva con la {roll} cuando eche el brazo atrás, y remátalo cada vez que caiga.' },
  yunque: { by: 'El Yunque', tip: 'Embiste en línea recta y, malherido, dos veces seguidas. Apártate a un lado y espera a que se maree.' },
  luzverde: { by: 'La Luz Verde', tip: 'Dispara tres bolas en abanico. La {roll} las atraviesa.' },
  boss: { by: 'El Extinto', tip: 'La onda del suelo se salta. La {roll} atraviesa la onda, la niebla y las embestidas.' },
  sira: { by: 'La Celadora', tip: 'La onda del agua se salta, y a veces viene otra detrás. La {roll} atraviesa la onda y la niebla.' },
  caida: { by: 'la caída', tip: 'Desde muy alto, el suelo hiere. Busca una bajada más suave.' },
  agua: { by: 'el agua helada', tip: 'Nadar gasta el aliento. Vuelve a la orilla antes de que se acabe la rueda.' },
  lava: { by: 'la lava', tip: 'La lava quema en cuanto la pisas, y rodar no la atraviesa. Rodea el lago pegado a la pared.' },
  polvora: { by: 'tu propia pólvora', tip: 'La carga tarda un momento en estallar. Aléjate en cuanto la sueltes.' },
};
