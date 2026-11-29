// Ekspordib veebilehe krundimudeli (PlotView stseen) GLB-failiks Blenderi jaoks.
// Kasutus: käivita `npm run dev`, siis `node scripts/export-glb.mjs http://127.0.0.1:5173 export/paeva-tee.glb`
// Vajab headless Chromiumi (CHROME_BIN või Playwrighti vahemälu).
import {spawn} from 'node:child_process';
import {writeFileSync, mkdirSync, readdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {tmpdir} from 'node:os';
const [base = 'http://127.0.0.1:5173', out = 'export/paeva-tee.glb'] = process.argv.slice(2);
function findChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  const root = join(process.env.HOME ?? '', '.cache/ms-playwright');
  const dir = readdirSync(root).find(d => d.startsWith('chromium_headless_shell'));
  return join(root, dir, 'chrome-headless-shell-linux64/chrome-headless-shell');
}
const port = 9700 + Math.floor(Math.random() * 200);
const ch = spawn(findChrome(), [`--remote-debugging-port=${port}`, '--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,900', `--user-data-dir=${join(tmpdir(), 'glb-export-' + port)}`, 'about:blank'], {stdio: 'ignore'});
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  let tabs; for (let i = 0; i < 50; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pending = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
  const send = (method, params = {}) => new Promise(r => { pending.set(++id, r); ws.send(JSON.stringify({id, method, params})); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', {url: base + '/'});
  await sleep(4000);
  const expr = `(async () => {
    document.querySelector('#majad').scrollIntoView();
    for (let i = 0; i < 100 && !window.__plotScene; i++) await new Promise(r => setTimeout(r, 200));
    await new Promise(r => setTimeout(r, 1500));
    const scene = window.__plotScene; if (!scene) return 'ERR: stseeni ei leitud';
    const {GLTFExporter} = await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
    // Jäta välja nähtamatud valikumahud ja abijooned.
    const hidden = [];
    scene.traverse(o => {
      const m = o.material; const mats = Array.isArray(m) ? m : m ? [m] : [];
      const ghost = mats.length && mats.every(x => x.visible === false || (x.transparent && x.opacity < 0.05));
      if (o.visible && (ghost || o.isLine || o.isLineSegments)) { o.visible = false; hidden.push(o); }
    });
    const buf = await new GLTFExporter().parseAsync(scene, {binary: true, onlyVisible: true});
    hidden.forEach(o => o.visible = true);
    let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  })()`;
  const r = await send('Runtime.evaluate', {expression: expr, awaitPromise: true, returnByValue: true});
  const v = r.result?.result?.value;
  if (!v || v.startsWith('ERR')) throw new Error(v ?? JSON.stringify(r).slice(0, 800));
  mkdirSync(dirname(out), {recursive: true});
  const bin = Buffer.from(v, 'base64'); writeFileSync(out, bin);
  console.log(`${out}: ${(bin.length / 1e6).toFixed(2)} MB`);
} finally { ch.kill(); }
