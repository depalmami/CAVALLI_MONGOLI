// Prova degli ELEMENTI EXTRA delle canzoni (3 dic 2026): raccolte sulla strada (3d/raccolte.js: tacos tappa 5, bomboletta
// tappa 6, rime di riserva tappa 8), il timbro FALLITO (tappa 2), più pluriball (tappa 7), le scritte del rap (tappa 8),
// lo striscione OLTRE IL FRONTIERO (tappa 1).
//   raccolte  teleport davanti a ogni oggetto, col pilota: quanti ne prende e l'effetto (vita, nitro, secondi)
//   tappe     tappa 2 col pilota (timbri), tappa 8 a tutta (scritte), conteggio dei rotoli nella tappa 7
//   foto      (se c'è la cartella) un oggetto per tipo e lo striscione della partenza
// uso:  NODE_PATH=<node_modules con puppeteer-core> node tools/scenografie/prova-raccolte.js [cartella foto]
const puppeteer = require('puppeteer-core');
const FOTO = process.argv[2], pausa = ms => new Promise(r => setTimeout(r, ms));
async function apri(browser, css) {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 920 });
  const err = []; page.on('pageerror', e => err.push('PAGEERROR ' + String(e).slice(0, 260)));
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/404|favicon/.test(t)) err.push(t.slice(0, 200)); });
  await page.goto('http://127.0.0.1:8902/horse-racing-3d.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.cm3d && cm3d.player && cm3d.player.model && cm3d.raccolte, { timeout: 150000 });
  if (css) { await page.addStyleTag({ content: `#gioco { position: fixed !important; left: 0; top: 0; width: 1280px !important; max-width: none !important; z-index: 99999; } body { overflow: hidden; }` });
             await page.evaluate(() => dispatchEvent(new Event('resize'))); }
  await page.evaluate(() => {
    window.__log = { scritte: {}, notifiche: [] }; const viste = new WeakSet();
    setInterval(() => { for (const q of cm3d.popups) if (!viste.has(q)) { viste.add(q); window.__log.scritte[q.text] = (window.__log.scritte[q.text] || 0) + 1; } }, 20);
    const n = cm3d.hud.notifica.bind(cm3d.hud); cm3d.hud.notifica = (t, s, o) => { window.__log.notifiche.push(t); return n(t, s, o); };
  });
  return { page, err };
}
async function raccolte(browser) {
  const { page, err } = await apri(browser, false);
  const r = [];
  for (const [tipo, tappa] of [['tacos', 4], ['sbloccante', 5], ['rime', 7]]) {
    await page.evaluate(t => { cm3d.setMode('model'); cm3d.game.eventIndex = t; cm3d.startEvent(); cm3d.setPilota(true); }, tappa);
    const n = await page.evaluate(tipo => cm3d.raccolte.lista.filter(p => p.tipo === tipo).length, tipo);
    let presi = 0; const effetti = [];
    for (let i = 0; i < n; i++) {
      const prima = await page.evaluate((tipo, i) => { const p = cm3d.raccolte.lista.filter(q => q.tipo === tipo)[i];
        cm3d.pHealth = 50; cm3d.teleport(p.pos - 26000, 0); return { vita: cm3d.pHealth, tempo: cm3d.game.timeLeft }; }, tipo, i);
      // da fermo ci mette ~5 s ad arrivarci: si aspetta di averlo passato
      for (let k = 0; k < 40 && await page.evaluate((tipo, i) => cm3d.gapTo(cm3d.raccolte.lista.filter(q => q.tipo === tipo)[i].pos) > -1500, tipo, i); k++) await pausa(200);
      const dopo = await page.evaluate((tipo, i) => ({ preso: cm3d.raccolte.lista.filter(q => q.tipo === tipo)[i].preso, vita: cm3d.pHealth, tempo: cm3d.game.timeLeft }), tipo, i);
      if (dopo.preso) presi++;
      if (dopo.preso && tipo === 'tacos') effetti.push('vita ' + prima.vita + '→' + Math.round(dopo.vita));
      if (dopo.preso && tipo === 'rime') effetti.push('tempo ' + (dopo.tempo - prima.tempo).toFixed(1) + 's (col tempo passato)');
    }
    r.push(`${tipo}: ${presi}/${n}${effetti.length ? ' (' + effetti.slice(0, 2).join(', ') + ')' : ''}`);
  }
  const L = await page.evaluate(() => window.__log.scritte);
  console.log('raccolte ·', r.join(' · '));
  console.log('   scritte:', JSON.stringify(Object.fromEntries(Object.entries(L).filter(([k]) => /TACOS|SBLOCC|RIMA/.test(k)))));
  err.forEach(e => console.log('   ', e));
  await page.close();
}
async function tappe(browser) {
  const { page, err } = await apri(browser, false);
  await page.evaluate(() => { cm3d.setMode('model'); cm3d.game.eventIndex = 1; cm3d.startEvent(); cm3d.setPilota(true); cm3d.pHealth = 1e6; });
  await pausa(45000);
  const t2 = await page.evaluate(() => ({ fallito: window.__log.scritte['FALLITO'] || 0, kills: cm3d.game.killsThisEvent }));
  console.log('tappa 2 · takedown', t2.kills, '· timbri FALLITO', t2.fallito);
  await page.evaluate(() => { window.__log.notifiche = []; cm3d.game.eventIndex = 7; cm3d.startEvent(); cm3d.setPilota(true); cm3d.pHealth = 1e6; });
  await pausa(40000);
  console.log('tappa 8 · scritte:', (await page.evaluate(() => window.__log.notifiche)).filter(t => /FORTISSIMO|VELOCE/.test(t)).join(', ') || '(nessuna)');
  err.forEach(e => console.log('   ', e));
  await page.close();
}
async function foto(browser, out) {
  const { page, err } = await apri(browser, true);
  const scena = await page.$('#scene');
  await page.evaluate(() => { cm3d.setMode('model'); cm3d.game.eventIndex = 0; cm3d.startEvent(); });
  await page.evaluate(() => { cm3d.teleport(cm3d.tappaInizio[0] - 9000, 0.3); });
  await pausa(4500); await scena.screenshot({ path: `${out}/extra-1-partenza.png` });
  for (const [tipo, tappa] of [['tacos', 4], ['sbloccante', 5], ['rime', 7]]) {
    await page.evaluate((tipo, t) => { cm3d.game.eventIndex = t; cm3d.startEvent(); cm3d.setPilota(false); const p = cm3d.raccolte.lista.filter(q => q.tipo === tipo)[1]; cm3d.teleport(p.pos - 4200, p.lat - Math.sign(p.lat) * 0.55); }, tipo, tappa);
    await pausa(4500); await scena.screenshot({ path: `${out}/extra-${tipo}.png` });
  }
  console.log('foto in', out); err.forEach(e => console.log('   ', e));
  await page.close();
}
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
    args: ['--window-size=1280,920', '--use-angle=metal', '--ignore-gpu-blocklist'] });
  if (FOTO) await foto(browser, FOTO);
  await raccolte(browser);
  await tappe(browser);
  await browser.close();
})().catch(e => { console.error('FALLITO', e); process.exit(1); });
