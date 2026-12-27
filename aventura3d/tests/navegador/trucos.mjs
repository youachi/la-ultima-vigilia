// El menú de trucos en el juego de verdad: vuela con las teclas y hace una foto. Navegador INVISIBLE.
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startGameServer, openPage, OUT } from './comun.mjs';
const web = await startGameServer();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11'], ignoreDefaultArgs: ['--enable-unsafe-swiftshader'] });
const { page, errors } = await openPage(browser, web.url, { width: 1280, height: 720 });
await page.click('#btn-new'); await page.waitForTimeout(800);
const at = () => page.evaluate(() => ({ ...window.__game.player.pos, estado: window.__game.state }));
console.log('antes', JSON.stringify(await at()));
await page.keyboard.press('F2'); await page.keyboard.press('Digit1'); await page.keyboard.press('Digit4');
await page.keyboard.down('Space'); await page.waitForTimeout(1500); await page.keyboard.up('Space');
await page.keyboard.down('KeyW'); await page.waitForTimeout(700); await page.keyboard.up('KeyW');
console.log('volando', JSON.stringify(await at()));
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(OUT, 'trucos.jpg'), type: 'jpeg', quality: 85 });
console.log('errores', JSON.stringify(errors));
await browser.close(); await web.close(); process.exit(0);
