// Prova della terza regola di gioco delle scenografie: le STRETTOIE di transenne nei cantieri della tappa 4.
//   «ignaro»  il pilota automatico che NON vede le transenne (ostacoli() vuoto): ci sbatte e rallenta
//   «pilota»  il pilota automatico vero: deve fare lo slalom
//   foto      in modalità libera, davanti alla prima strettoia: intera e, dopo, con una fila buttata giù
// uso:  NODE_PATH=<node_modules con puppeteer-core> node tools/scenografie/prova-transenne.js [secondi] [cartella foto]
const puppeteer = require('puppeteer-core');
const SECONDI = +(process.argv[2] || 120), FOTO = process.argv[3];
const pausa = ms => new Promise(r => setTimeout(r, ms));

async function apri(browser) {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 920 });
  const err = []; page.on('pageerror', e => err.push(String(e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error' && !/404|favicon/.test(m.text())) err.push(m.text().slice(0, 200)); });
  await page.goto('http://127.0.0.1:8902/horse-racing-3d.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.cm3d && cm3d.player && cm3d.player.model && cm3d.scenografie && cm3d.scenografie.pronto, { timeout: 150000 });
  return { page, err };
}

async function giro(browser, modo) {
  const { page, err } = await apri(browser);
  await page.evaluate(modo => {
    cm3d.setMode('model'); cm3d.game.eventIndex = 3; cm3d.startEvent();
    window.__urti = [];
    const orig = cm3d.scenografie.urtaTransenna;
    cm3d.scenografie.urtaTransenna = (g, x) => {
      const p = orig(g, x);
      if (p) { const prima = cm3d.speed; setTimeout(() => window.__urti.push({ x: +x.toFixed(2), lato: p.fila.lato, prima: Math.round(prima), dopo: Math.round(cm3d.speed) }), 0); }
      return p;
    };
    if (modo === 'ignaro') cm3d.scenografie.ostacoli = () => [];
    cm3d.setPilota(true);
    // a ogni fila: dov'era il cavallo quando l'ha passata (e quale lato era chiuso)
    window.__file = []; const viste = new Set();
    setInterval(() => { for (const f of cm3d.scenografie.strettoie) if (!viste.has(f) && Math.abs(cm3d.gapTo(f.pos)) < 300) { viste.add(f); window.__file.push({ chiuso: f.lato, x: +cm3d.playerX.toFixed(2), kmh: Math.round(cm3d.speed / 60) }); } }, 15);
  }, modo);
  await pausa(SECONDI * 1000);
  const esito = await page.evaluate(() => ({ urti: window.__urti, file: window.__file, stato: cm3d.game.state }));
  console.log(modo.padEnd(7), 'file passate', esito.file.length, '· urtate', esito.urti.length, '· stato', esito.stato);
  console.log('   alle file (lato chiuso → cavallo, km/h):', esito.file.map(f => (f.chiuso > 0 ? 'D' : 'S') + '→' + f.x + ' ' + f.kmh).join('  '));
  esito.urti.forEach(u => console.log('   urto (cavallo a', u.x, ', chiuso il lato', u.lato + ') · velocità', u.prima, '→', u.dopo));
  err.forEach(e => console.log('   ERRORE', e));
  await page.close();
}

async function foto(browser, out) {
  const { page, err } = await apri(browser);
  await page.addStyleTag({ content: `#gioco { position: fixed !important; left: 0; top: 0; width: 1280px !important; max-width: none !important; z-index: 99999; }
    #gioco > *:not(#scene) { visibility: hidden !important; } body { overflow: hidden; }` });
  const scena = await page.$('#scene');
  await page.evaluate(() => { dispatchEvent(new Event('resize')); cm3d.setMode('model'); cm3d.setFreeRoam(true);
    const f = cm3d.scenografie.strettoie[0]; cm3d.teleport(f.pos - 9000, -f.lato * 0.5); });
  await pausa(3000); await scena.screenshot({ path: `${out}/strettoia-0.png` });
  await page.evaluate(() => { const f = cm3d.scenografie.strettoie[0]; cm3d.scenografie.urtaTransenna(cm3d.gapTo, f.lato * 0.4); });
  await pausa(900); await scena.screenshot({ path: `${out}/strettoia-1-urtata.png` });
  await page.evaluate(() => { const f = cm3d.scenografie.strettoie[0]; cm3d.teleport(f.pos - 2200, -f.lato * 0.5); });
  await pausa(1500); await scena.screenshot({ path: `${out}/strettoia-2-vicino.png` });
  console.log('foto in', out); err.forEach(e => console.log('   ERRORE', e));
  await page.close();
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
    args: ['--window-size=1280,920', '--use-angle=metal', '--ignore-gpu-blocklist'] });
  if (FOTO) await foto(browser, FOTO);
  await giro(browser, 'ignaro');
  await giro(browser, 'pilota');
  await browser.close();
})().catch(e => { console.error('FALLITO', e); process.exit(1); });
