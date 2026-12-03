// Prova della seconda regola di gioco delle scenografie: il VAPORE dei geyser nella tappa 9 spinge chi ci passa dentro.
//   «ignaro»  il pilota automatico che NON cerca il vapore (corsiaVapore() vuoto): lo prende solo per caso
//   «pilota»  il pilota automatico vero: deve prenderlo spesso
//   foto      in modalità libera, davanti a un geyser mentre borbotta ed erutta
// uso:  NODE_PATH=<node_modules con puppeteer-core> node tools/scenografie/prova-vapore.js [secondi] [cartella foto]
const puppeteer = require('puppeteer-core');
const SECONDI = +(process.argv[2] || 90), FOTO = process.argv[3];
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
    cm3d.setMode('model'); cm3d.game.eventIndex = 8; cm3d.startEvent();
    window.__spinte = [];
    const orig = cm3d.scenografie.vapore;
    cm3d.scenografie.vapore = (g, x, t) => {
      const p = orig(g, x, t);
      if (p) { const prima = cm3d.speed; setTimeout(() => window.__spinte.push({ x: +x.toFixed(2), lato: p.lato, prima: Math.round(prima), dopo: Math.round(cm3d.speed) }), 1200); }
      return p;
    };
    if (modo === 'ignaro') cm3d.scenografie.corsiaVapore = () => null;
    cm3d.setPilota(true);
  }, modo);
  await pausa(SECONDI * 1000);
  const esito = await page.evaluate(() => {
    const g = cm3d.scenografie.pezzi.filter(p => p.modello === 'geyser'), qui = -cm3d.gapTo(0);
    return { spinte: window.__spinte, passati: g.filter(p => cm3d.gapTo(p.pos) < 0 && cm3d.gapTo(p.pos) > -cm3d.TRACK_LENGTH / 4).length, stato: cm3d.game.state };
  });
  console.log(modo.padEnd(7), 'geyser passati', esito.passati, '· spinte prese', esito.spinte.length, '· stato', esito.stato);
  esito.spinte.forEach(s => console.log('   spinta (cavallo a', s.x, ', geyser dal lato', s.lato + ') · velocità', s.prima, '→ 1,2 s dopo', s.dopo));
  err.forEach(e => console.log('   ERRORE', e));
  await page.close();
}

async function foto(browser, out) {
  const { page, err } = await apri(browser);
  await page.addStyleTag({ content: `#gioco { position: fixed !important; left: 0; top: 0; width: 1280px !important; max-width: none !important; z-index: 99999; }
    #gioco > *:not(#scene) { visibility: hidden !important; } body { overflow: hidden; }` });
  // davanti al terzo geyser, appena prima che borbotti: poi una foto mentre borbotta e due mentre erutta
  const attesa = await page.evaluate(() => {
    dispatchEvent(new Event('resize')); cm3d.setMode('model'); cm3d.setFreeRoam(true);
    const S = cm3d.scenografie, p = S.pezzi.filter(p => p.modello === 'geyser')[2], G = { periodo: 9 };
    cm3d.teleport(p.pos - 9000, p.lato * 0.35);
    // quanto manca all'inizio del borbottio
    let t = performance.now() / 1000, dt = 0;
    while (S.eruzione(p, t + dt).fase !== 'borbotta' && dt < 12) dt += 0.05;
    window.__g = p; return dt;
  });
  const scena = await page.$('#scene');
  await pausa(Math.max(0, attesa * 1000 - 300) + 700);
  await scena.screenshot({ path: `${out}/vapore-0-borbotta.png` });
  await pausa(1700); await scena.screenshot({ path: `${out}/vapore-1-erutta.png` });
  await pausa(1200); await scena.screenshot({ path: `${out}/vapore-2-erutta.png` });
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
