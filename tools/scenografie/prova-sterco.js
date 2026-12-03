// Prova della prima regola di gioco delle scenografie: lo STERCO in pista nella tappa 3 rallenta chi lo pesta.
// Due giri della stessa tappa, nel gioco vero (non in modalità libera):
//   «ignaro»  il pilota automatico che NON vede lo sterco (ostacoli() vuoto): ne pesta, e rallenta
//   «pilota»  il pilota automatico vero: deve schivarli quasi tutti (legge scenografie.ostacoli())
// (cm3d.playerX si legge soltanto: un «vai dritto» da fuori non si può fare)
// uso:  NODE_PATH=<node_modules con puppeteer-core> node tools/scenografie/prova-sterco.js [secondi] [cartella foto]
const puppeteer = require('puppeteer-core');
const SECONDI = +(process.argv[2] || 50), FOTO = process.argv[3];
const pausa = ms => new Promise(r => setTimeout(r, ms));

async function giro(browser, modo) {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 920 });
  const err = []; page.on('pageerror', e => err.push(String(e).slice(0, 200)));
  await page.goto('http://127.0.0.1:8902/horse-racing-3d.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.cm3d && cm3d.player && cm3d.player.model && cm3d.scenografie && cm3d.scenografie.pronto, { timeout: 150000 });
  await page.evaluate(modo => {
    cm3d.setMode('model'); cm3d.game.eventIndex = 2; cm3d.startEvent();
    window.__colpi = [];
    const orig = cm3d.scenografie.calpesta;
    cm3d.scenografie.calpesta = (g, x) => {
      const p = orig(g, x);
      if (p) { const prima = cm3d.speed; setTimeout(() => window.__colpi.push({ lat: +p.lat.toFixed(2), x: +x.toFixed(2), prima: Math.round(prima), dopo: Math.round(cm3d.speed) }), 0); }
      return p;
    };
    if (modo === 'ignaro') cm3d.scenografie.ostacoli = () => [];
    cm3d.setPilota(true);
    // vicino a ogni mucchio: dov'era il cavallo quando ci è passato accanto
    window.__passaggi = []; const visti = new Set();
    setInterval(() => { for (const p of cm3d.scenografie.pezzi) if (p.pista && !visti.has(p) && Math.abs(cm3d.gapTo(p.pos)) < 400) { visti.add(p); window.__passaggi.push({ lat: +p.lat.toFixed(2), x: +cm3d.playerX.toFixed(2) }); } }, 15);
  }, modo);
  const t0 = Date.now(); let foto = 0;
  while (Date.now() - t0 < SECONDI * 1000) {
    await pausa(1000);
    if (FOTO && modo === 'ignaro' && foto < 3) {
      const vicino = await page.evaluate(() => cm3d.scenografie.ostacoli(cm3d.gapTo, 9000).some(o => o.g < 7000 && Math.abs(o.lat) < 0.35));
      if (vicino) await page.screenshot({ path: `${FOTO}/sterco-pista-${foto++}.png` });
    }
  }
  const esito = await page.evaluate(() => {
    const pista = cm3d.scenografie.pezzi.filter(p => p.pista), qui = -cm3d.gapTo(0);
    return { colpi: window.__colpi, passati: pista.filter(p => cm3d.gapTo(p.pos) < 0 && cm3d.gapTo(p.pos) > -cm3d.TRACK_LENGTH / 4).length, pestati: pista.filter(p => p.pestato).length,
             stato: cm3d.game.state, kmh: Math.round(cm3d.speed / 60), passaggi: window.__passaggi };
  });
  console.log(modo.padEnd(7), 'mucchi passati', esito.passati, '· pestati', esito.pestati, '· stato', esito.stato);
  console.log('   accanto ai mucchi (corsia del mucchio → cavallo):', esito.passaggi.map(p => p.lat + '→' + p.x).join('  '));
  esito.colpi.forEach(c => console.log('   pestato a corsia', c.lat, '(cavallo a', c.x + ') · velocità', c.prima, '→', c.dopo));
  err.forEach(e => console.log('   ERRORE', e));
  await page.close();
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
    args: ['--window-size=1280,920', '--use-angle=metal', '--ignore-gpu-blocklist'] });
  await giro(browser, 'ignaro');
  await giro(browser, 'pilota');
  await browser.close();
})().catch(e => { console.error('FALLITO', e); process.exit(1); });
