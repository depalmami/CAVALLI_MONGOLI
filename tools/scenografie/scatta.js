// Foto e controlli delle scenografie (3d/scenografie.js) dal gioco vero, senza finestra. Non tocca il gioco.
// uso:  python3 tools/server-sviluppo.py 8902 &   (spesso è già acceso)
//       NODE_PATH=<cartella con node_modules di puppeteer-core> node tools/scenografie/scatta.js <cartella> <modo> [tappe]
//   modo  tappe  per ogni tappa (default 1-11): 3 foto con la camera di gioco poco prima di 3 oggetti
//         festa  musica finta (cassa, bassi, battito a 120 BPM): a SMARMELLA 0 nessun oggetto deve muoversi (livello 0),
//                a «Festa» sì; più 2 foto in festa per tappa
//         fps    stesso punto con e senza scenografie, frame illimitati: quanto costano
//   tappe  numeri da 1 a 12 separati da virgola
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, 'scatti')); fs.mkdirSync(OUT, { recursive: true });
const MODO = process.argv[3] || 'tappe';
const TAPPE = (process.argv[4] || '1,2,3,4,5,6,8,9,10,11').split(',').map(n => +n - 1);
const LARG = 1280, ALT = 720, pausa = ms => new Promise(r => setTimeout(r, ms));

async function apri(browser, query = '') {
  const page = await browser.newPage(); await page.setViewport({ width: LARG, height: ALT + 200 });
  const log = [];
  page.on('console', m => { const t = m.text(); if (/cenografi/.test(t) || (m.type() === 'error' && !/404|favicon/.test(t))) log.push(m.type() + ': ' + t.slice(0, 260)); });
  page.on('pageerror', e => log.push('PAGEERROR: ' + String(e).slice(0, 300)));
  await page.goto('http://127.0.0.1:8902/horse-racing-3d.html' + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.cm3d && cm3d.player && cm3d.player.model && cm3d.scenografie, { timeout: 150000 });
  await page.addStyleTag({ content: `#gioco { position: fixed !important; left: 0; top: 0; width: ${LARG}px !important; max-width: none !important; z-index: 99999; }
    #gioco > *:not(#scene) { visibility: hidden !important; } body { overflow: hidden; }` });
  await page.evaluate(() => { dispatchEvent(new Event('resize')); cm3d.setMode('model'); cm3d.setFreeRoam(true); });
  return { page, log };
}
// musica finta: i campi di cm3d.musica diventano funzioni del tempo (il setter vuoto è indispensabile: la musica vera li riscrive)
const musicaFinta = () => {
  const m = cm3d.musica, t0 = performance.now(), bpm = 120, T = () => (performance.now() - t0) / 1000 * bpm / 60;
  const finto = { bpm: () => bpm, battito: () => Math.floor(T()), fase: () => T() % 1, cassa: () => Math.exp(-(T() % 1) * 7),
                  bassi: () => 0.5 + 0.5 * Math.sin(T() * Math.PI), drop: () => 0, energia: () => 0.7 };
  for (const [k, f] of Object.entries(finto)) Object.defineProperty(m, k, { get: f, set: () => {}, configurable: true });
};

(async () => {
  const args = [`--window-size=${LARG},${ALT + 200}`, '--use-angle=metal', '--ignore-gpu-blocklist'];
  if (MODO === 'fps') args.push('--disable-gpu-vsync', '--disable-frame-rate-limit');
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args });

  if (MODO === 'fps') {
    for (const k of TAPPE) for (const q of ['', '?spegni=scenografie']) {
      const { page } = await apri(browser, q);
      await page.waitForFunction(() => cm3d.scenografie.pronto, { timeout: 60000 });
      const fps = await page.evaluate(async k => {
        const p = cm3d.scenografie.pezzi.filter(p => p.seg * 200 >= cm3d.tappaInizio[k] && p.seg * 200 < cm3d.tappaInizio[k + 1]);
        cm3d.teleport(((p[Math.floor(p.length / 2)]?.seg ?? cm3d.tappaInizio[k] / 200) - 110) * 200, 0);
        await new Promise(r => setTimeout(r, 2500));
        let n = 0; const t0 = performance.now(); await new Promise(r => { const f = () => { n++; performance.now() - t0 < 4000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
        return n / ((performance.now() - t0) / 1000);
      }, k);
      console.log('tappa', k + 1, (q || 'con scenografie').padEnd(22), fps.toFixed(0), 'fps');
      await page.close();
    }
    await browser.close(); return;
  }

  const { page, log } = await apri(browser);
  await page.waitForFunction(() => cm3d.scenografie.pronto, { timeout: 90000 });
  const info = await page.evaluate(() => ({ conta: cm3d.scenografie.posizione.conta, scarti: cm3d.scenografie.posizione.scarti }));
  console.log('pezzi:', JSON.stringify(info.conta)); console.log('scarti:', JSON.stringify(info.scarti));
  const scena = await page.$('#scene');
  const vaiA = (k, i) => page.evaluate((k, i) => {
    const p = cm3d.scenografie.pezzi.filter(p => p.seg * 200 >= cm3d.tappaInizio[k] && p.seg * 200 < cm3d.tappaInizio[k + 1]);
    const scelto = p[Math.floor((i + 0.5) / 3 * p.length)];
    if (!scelto) return null;
    cm3d.teleport((scelto.seg - 55) * 200, 0); return scelto.modello + ' seg ' + scelto.seg;
  }, k, i);

  if (MODO === 'festa') {
    await page.evaluate(musicaFinta);
    // livello 0: dopo 2 s di musica finta le matrici non devono cambiare fra due istanti (mongolfiere escluse: ambiente)
    const prova = livello => page.evaluate(async livello => {
      cm3d.centralina.livello(livello); await new Promise(r => setTimeout(r, 2000));
      const foto = () => Object.fromEntries(Object.entries(cm3d.scenografie.meshes).filter(([n]) => n !== 'mongolfiera').map(([n, m]) => [n, Array.from(m.instanceMatrix.array)]));
      const a = foto(); await new Promise(r => setTimeout(r, 333)); const b = foto();
      const diff = {}; for (const n in a) diff[n] = Math.max(...a[n].map((x, i) => Math.abs(x - b[n][i])));
      return { v: +cm3d.centralina.v['mondo.scenografie'].toFixed(2), diff };
    }, livello);
    const l0 = await prova(0);
    await page.evaluate(() => { window.__riposo = Object.fromEntries(Object.entries(cm3d.scenografie.meshes).filter(([n]) => n !== 'mongolfiera').map(([n, m]) => [n, Array.from(m.instanceMatrix.array)])); });
    const l2 = await prova(2), l0b = await prova(0);
    const torna = await page.evaluate(() => { const d = {}; for (const [n, m] of Object.entries(cm3d.scenografie.meshes)) if (window.__riposo[n]) d[n] = Math.max(...Array.from(m.instanceMatrix.array).map((x, i) => Math.abs(x - window.__riposo[n][i]))); return d; });
    console.log('SMARMELLA 0 → a =', l0.v, '· massima differenza fra due istanti:', JSON.stringify(l0.diff));
    console.log('Festa      → a =', l2.v, '· massima differenza fra due istanti:', JSON.stringify(l2.diff));
    console.log('di nuovo 0 → a =', l0b.v, '· differenza dalla posa di riposo di prima:', JSON.stringify(torna));
    for (const k of TAPPE) {
      const dove = await vaiA(k, 1); if (!dove) continue;
      await pausa(2500);
      for (let j = 0; j < 2; j++) { await pausa(j ? 230 : 0); await scena.screenshot({ path: path.join(OUT, `festa-t${k + 1}-${j}.png`) }); }
      console.log('festa tappa', k + 1, dove);
    }
  } else if (MODO === 'pista') {     // gli oggetti IN PISTA (lo sterco della tappa 3): interi e, nell'ultima foto, pestati
    for (let i = 0; i < 3; i++) {
      const dove = await page.evaluate(i => {
        const p = cm3d.scenografie.pezzi.filter(p => p.pista)[2 + i * 5]; if (!p) return null;
        if (i === 2) p.pestato = true, cm3d.scenografie.meshes.sterco.aRiposo = false;
        cm3d.teleport(p.pos - 5200, p.lat * 0.4); return 'corsia ' + p.lat.toFixed(2) + (p.pestato ? ' (pestato)' : '');
      }, i);
      if (!dove) break;
      await pausa(2600); await scena.screenshot({ path: path.join(OUT, `pista-${i}.png`) }); console.log('pista foto', i, dove);
    }
  } else {
    for (const k of TAPPE) for (let i = 0; i < 3; i++) {
      const dove = await vaiA(k, i); if (!dove) { console.log('tappa', k + 1, 'nessun pezzo'); break; }
      await pausa(2600);
      await scena.screenshot({ path: path.join(OUT, `t${k + 1}-${i}.png`) });
      console.log('tappa', k + 1, 'foto', i, dove);
    }
  }
  console.log('scatti in', OUT); log.forEach(l => console.log(l));
  await browser.close();
})().catch(e => { console.error('FALLITO', e); process.exit(1); });
