// node render.mjs <outdir> "<frames>"   frames: "0-99" or "5,40,90"; RESUME=1 skips existing
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve('.'); const [out, spec] = process.argv.slice(2);
const types = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
await new Promise((res) => srv.listen(0, res)); const port = srv.address().port;
const frames = []; const ALL = spec === 'all';
const COVER = spec === 'cover'; if (COVER) frames.push(-1);  // node render.mjs out cover -> out/cover.jpg
if (!ALL && !COVER) for (const part of spec.split(',')) { if (part.includes('-')) { const [a, b] = part.split('-').map(Number); for (let i = a; i <= b; i++) frames.push(i); } else frames.push(Number(part)); }
fs.mkdirSync(out, { recursive: true });
const EXE = process.env.CHROME || (() => { for (const d of fs.existsSync('/opt/pw-browsers') ? fs.readdirSync('/opt/pw-browsers').sort().reverse() : []) { const p = `/opt/pw-browsers/${d}/chrome-headless-shell-linux64/chrome-headless-shell`; if (fs.existsSync(p)) return p; } return undefined; })();
const browser = await chromium.launch({ executablePath: EXE, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text().slice(0, 300) + (m.text().includes('Shader Error') ? m.text().match(/ERROR[^\n]*/g)?.join(' | ') : '')); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://localhost:${port}/kit/web/index.html`);
await page.waitForFunction('window.ready === true', null, { timeout: 300000 });
if (ALL) { const T = await page.evaluate(() => window.TOTAL); for (let i = 0; i < T; i++) frames.push(i); }
const t0 = Date.now(); let n = 0;
for (const f of frames) {
  const fn = path.join(out, COVER ? 'cover.jpg' : `f${String(f).padStart(4, '0')}.jpg`);
  if (process.env.RESUME && fs.existsSync(fn)) continue;
  const url = await page.evaluate((f) => { window.renderFrame(f); return document.querySelector('canvas').toDataURL('image/jpeg', f === -1 ? 0.88 : 0.95); }, f);
  fs.writeFileSync(fn, Buffer.from(url.split(',')[1], 'base64')); n++;
  if (n % 10 === 0 || n === 1) console.log(`frame ${f} done, ${((Date.now() - t0) / n / 1000).toFixed(2)} s/frame`);
}
console.log(`DONE ${n} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
await browser.close(); srv.close();
