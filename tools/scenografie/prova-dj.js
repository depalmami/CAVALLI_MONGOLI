// Prova del DJ SUL CARRO (3d/dj.js), il boss di tappa dell'11 (Erdene Zuu).
//   «pilota»        il pilota automatico vero: deve parare onda e bottone (PARATA!), tenere la strada col vento e batterlo
//   «senza parata»  lo stesso pilota a cui il DJ non dice quando para: onda e bottone devono colpire (BASSI!, MAGIA!) e togliere vita
//   In tutte e due i giri i rivali normali non escono: le parate e i colpi contati sono solo quelli del DJ.
//   foto            (se c'è la cartella) camera di gioco, l'onda in arrivo, il carro da dietro e di lato
// Per non aspettare il quarto di tappa il DJ entra subito (DJ.quando = 0.01); le mosse si chiamano a comando con dj.prova().
// uso:  NODE_PATH=<node_modules con puppeteer-core> node tools/scenografie/prova-dj.js [secondi] [cartella foto]
const puppeteer = require('puppeteer-core');
const SECONDI = +(process.argv[2] || 45), FOTO = process.argv[3];
const pausa = ms => new Promise(r => setTimeout(r, ms));

async function apri(browser, css) {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 920 });
  const err = []; page.on('pageerror', e => err.push(String(e).slice(0, 220)));
  page.on('console', m => { const t = m.text(); if ((m.type() === 'error' && !/404|favicon/.test(t)) || /^DJ/.test(t)) err.push(m.type() + ': ' + t.slice(0, 200)); });
  await page.goto('http://127.0.0.1:8902/horse-racing-3d.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.cm3d && cm3d.player && cm3d.player.model && cm3d.dj && cm3d.dj.pronto, { timeout: 150000 });
  if (css) { await page.addStyleTag({ content: `#gioco { position: fixed !important; left: 0; top: 0; width: 1280px !important; max-width: none !important; z-index: 99999; } body { overflow: hidden; }` });
             await page.evaluate(() => dispatchEvent(new Event('resize'))); }
  return { page, err };
}
// entra nella tappa 11 col pilota; sorveglia scritte, vita del giocatore e fasi del DJ
const parti = (senzaParata) => {
  cm3d.setMode('model'); cm3d.dj.DJ.quando = 0.01; cm3d.game.eventIndex = 10; cm3d.startEvent(); cm3d.setPilota(true);
  cm3d.opponents.forEach(o => { o.state = 'fuori'; }); cm3d.game.prossimoRivale = 1e12;     // solo il DJ
  if (senzaParata) Object.defineProperty(cm3d.dj, 'minaccia', { get: () => false });
  window.__log = { scritte: {}, fasi: [], vitaPersa: 0, notifiche: [] };
  const viste = new WeakSet(); let vita = cm3d.pHealth, fase = '';
  setInterval(() => {
    // ogni scritta una volta sola: quelle scadute escono dalla lista, contarle per indice ne perdeva
    for (const q of cm3d.popups) if (!viste.has(q)) { viste.add(q); window.__log.scritte[q.text] = (window.__log.scritte[q.text] || 0) + 1; }
    if (cm3d.pHealth < vita) window.__log.vitaPersa += vita - cm3d.pHealth;
    vita = cm3d.pHealth = Math.max(cm3d.pHealth, 60);              // la prova deve durare: non si muore
    const s = cm3d.dj.stato; if (s.fase !== fase) { fase = s.fase; window.__log.fasi.push(fase + '@' + Math.round(performance.now() / 1000)); }
  }, 30);
};

async function giro(browser, senzaParata) {
  const { page, err } = await apri(browser, false);
  await page.evaluate(parti, senzaParata);
  await pausa(6000);
  // tre onde e un bottone, a distanza, poi lo si lascia combattere
  for (const m of ['onda', 'manopole', 'onda', 'bottone', 'onda']) { await page.evaluate(m => cm3d.dj.prova(m), m); await pausa(m === 'bottone' ? 5500 : 3500); }
  await pausa(Math.max(0, SECONDI * 1000 - 25000));
  const L = await page.evaluate(() => ({ ...window.__log, stato: cm3d.dj.stato, gin: cm3d.ginTonic }));
  console.log((senzaParata ? 'senza parata' : 'pilota').padEnd(13), '· fasi', L.fasi.join(' → '), '· vita del DJ', L.stato.vita, '· vita persa', Math.round(L.vitaPersa));
  console.log('   scritte:', JSON.stringify(L.scritte));
  err.forEach(e => console.log('   ', e));
  await page.close();
}

async function foto(browser, out) {
  const { page, err } = await apri(browser, true);
  await page.evaluate(() => {
    cm3d.setMode('model'); cm3d.dj.DJ.quando = 0.01; cm3d.game.eventIndex = 10; cm3d.startEvent(); cm3d.setPilota(true); cm3d.pHealth = 1e6;
    cm3d.dj.ferisci = () => 0;                                          // per le foto non lo si batte
    cm3d.opponents.forEach(o => { o.state = 'fuori'; }); cm3d.game.prossimoRivale = 1e12;
    // camera a comando intorno al carro (window.__posa), altrimenti quella di gioco
    const cam = cm3d.camera; let scena = cm3d.player.group; while (scena.parent) scena = scena.parent;
    const orig = scena.updateMatrixWorld.bind(scena); window.__posa = null;
    scena.updateMatrixWorld = function (f) {
      const s = window.__posa;
      if (s && cm3d.dj.attivo) { const p = cm3d.dj.o.actor.group.position, h = cm3d.player.heading || 0, fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);
        cam.position.set(p.x + fx * s.F + rx * s.R, p.y + s.H, p.z + fz * s.F + rz * s.R); cam.up.set(0, 1, 0);
        cam.lookAt(p.x, p.y + s.tH, p.z); cam.fov = s.fov; cam.updateProjectionMatrix(); }
      return orig(f);
    };
  });
  await pausa(9000);
  const scena = await page.$('#scene');
  await scena.screenshot({ path: `${out}/dj-gioco.png` });
  await page.evaluate(() => cm3d.dj.prova('onda')); await pausa(1250); await scena.screenshot({ path: `${out}/dj-onda.png` });
  await page.evaluate(() => { window.__posa = { F: -3200, R: 2600, H: 2200, tH: 1600, fov: 45 }; }); await pausa(600); await scena.screenshot({ path: `${out}/dj-dietro.png` });
  await page.evaluate(() => { window.__posa = { F: 600, R: 5600, H: 2000, tH: 1800, fov: 40 }; }); await pausa(600); await scena.screenshot({ path: `${out}/dj-lato.png` });
  console.log('foto in', out); err.forEach(e => console.log('   ', e));
  await page.close();
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
    args: ['--window-size=1280,920', '--use-angle=metal', '--ignore-gpu-blocklist'] });
  if (FOTO) await foto(browser, FOTO);
  await giro(browser, true);
  await giro(browser, false);
  await browser.close();
})().catch(e => { console.error('FALLITO', e); process.exit(1); });
