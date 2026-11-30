// Drive Stormshrine Duel: title->select->fight, measure FPS/errors, take 4 distinct screenshots.
import { chromium } from '/usr/local/lib/node_modules/@qwen-code/qwen-code/bundled/browser-use/runtime/node_modules/playwright-core/index.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';

const gameDir = '/root/workspace/makefun/fg/stormshrine/game';
const outDir = '/root/workspace/makefun/fg/stormshrine/screenshots';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  try {
    const p = req.url.split('?')[0];
    const data = await readFile(join(gameDir, p === '/' ? 'index.html' : p));
    res.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end('nf'); }
});
await new Promise(r => server.listen(8163, r));

const browser = await chromium.launch({ executablePath: '/root/.cache/ms-playwright/chromium-1208/chrome-linux64/chrome', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text().slice(0, 250)); });
page.on('pageerror', e => errors.push('PAGEEXC: ' + String(e).slice(0, 250)));

await page.goto('http://127.0.0.1:8163/index.html', { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(2500);
await page.screenshot({ path: join(outDir, '1-title.png') });

await page.keyboard.press('Enter'); // title -> select
await page.waitForTimeout(1200);
await page.screenshot({ path: join(outDir, '2-select.png') });
await page.keyboard.press('KeyJ'); // P1 confirm
await page.keyboard.press('Numpad1'); // P2 confirm
await page.waitForTimeout(3500); // ready timer + versus
console.log('STATE', await page.evaluate(() => window.__matchState ? window.__matchState() : 'n/a'));

await page.keyboard.down('KeyD');
await page.keyboard.down('ArrowRight');
await page.waitForTimeout(1400);
await page.keyboard.up('ArrowRight');
await page.keyboard.press('KeyK');
await page.waitForTimeout(300);
await page.keyboard.press('KeyJ');
await page.waitForTimeout(1500);
await page.keyboard.up('KeyD');
await page.keyboard.down('KeyJ');
await page.waitForTimeout(600);
await page.keyboard.up('KeyJ');
await page.keyboard.press('KeyI');
await page.waitForTimeout(1200);
await page.screenshot({ path: join(outDir, '3-fight.png') });

for (let i = 0; i < 8; i++) {
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(250);
  await page.keyboard.up('KeyD');
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(120);
  await page.keyboard.press('KeyK');
  await page.waitForTimeout(220);
}
await page.keyboard.press('Numpad2'); // P2 heavy counter
await page.waitForTimeout(600);
const fps = await page.evaluate(() => new Promise(res => {
  let n = 0; const t0 = performance.now();
  const loop = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(loop); else res(n); };
  requestAnimationFrame(loop);
}));
await page.screenshot({ path: join(outDir, '4-fight-ex.png') });

console.log('FPS~', fps);
console.log('ERRORS', errors.length); errors.slice(0, 10).forEach(e => console.log(e));
await browser.close(); server.close();
process.exit(0);
