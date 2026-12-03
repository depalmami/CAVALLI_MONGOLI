// Prova del TUFFO DAI TRAMPOLINI (3d/tuffo.js; trampolini e rampe piazzati da 3d/scenografie.js), tappa 10 «Il tuffo».
//   foto      il giocatore portato davanti a un trampolino (teleport), col pilota: in arrivo, sulla rampa, in volo (camera di
//             gioco e di lato), all'atterraggio
//   rapida    teleport davanti a ognuno degli 8 trampolini, col pilota: quanti ne prende, quota, tempo di volo, bomba o panciata
//   «pilota»  la tappa vera col pilota automatico (fa la bomba e punta i rivali): tuffi, bombe, rivali abbattuti, vita persa
//   «ignaro»  lo stesso pilota che in volo non fa niente: deve venire PANCIATA!
// uso:  NODE_PATH=<node_modules con puppeteer-core> node tools/scenografie/prova-tuffo.js [secondi della tappa vera] [cartella foto]
const puppeteer = require('puppeteer-core');
const SECONDI = +(process.argv[2] || 200), FOTO = process.argv[3];
const pausa = ms => new Promise(r => setTimeout(r, ms));

async function apri(browser, css) {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 920 });
  const err = []; page.on('pageerror', e => err.push('PAGEERROR ' + String(e).slice(0, 260)));
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/404|favicon/.test(t)) err.push(t.slice(0, 200)); });
  await page.goto('http://127.0.0.1:8902/horse-racing-3d.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.cm3d && cm3d.player && cm3d.player.model && cm3d.scenografie && cm3d.scenografie.pronto, { timeout: 150000 });
  if (css) { await page.addStyleTag({ content: `#gioco { position: fixed !important; left: 0; top: 0; width: 1280px !important; max-width: none !important; z-index: 99999; } body { overflow: hidden; }` });
             await page.evaluate(() => dispatchEvent(new Event('resize'))); }
  return { page, err };
}
// sorveglia: scritte (una volta l'una), salti (quota massima, volo), vita persa
const sorveglia = () => {
  window.__log = { scritte: {}, salti: [], vitaPersa: 0, imbocchi: [] };
  const viste = new WeakSet(); let vita = cm3d.pHealth, cur = null; const prima = new Map();
  setInterval(() => {
    // a ogni imbocco: dov'era il cavallo (corsia) rispetto alla rampa, e se ci è salito
    cm3d.tuffo.tuffi.forEach((t, i) => { const s = -cm3d.gapTo(t.inizio), p = prima.get(t);
      if (p != null && p < 1500 && s >= 1500 && s < 6000) window.__log.imbocchi.push({ i, rampa: t.lat, x: +cm3d.playerX.toFixed(2), preso: cm3d.tuffo.suRampa || cm3d.tuffo.inAria });
      prima.set(t, s); });
    for (const q of cm3d.popups) if (!viste.has(q)) { viste.add(q); window.__log.scritte[q.text] = (window.__log.scritte[q.text] || 0) + 1; }
    if (cm3d.pHealth < vita) window.__log.vitaPersa += vita - cm3d.pHealth;
    vita = cm3d.pHealth = Math.max(cm3d.pHealth, 60);
    const s = cm3d.tuffo.stato;
    if (s.stato !== 'terra' && !cur) cur = { max: 0, kmh: Math.round(cm3d.speed / 60) };
    if (cur) { cur.max = Math.max(cur.max, s.y); if (s.stato === 'aria') { cur.aria = s.tAria; cur.bomba = s.bomba; } }
    if (s.stato === 'terra' && cur) { window.__log.salti.push(cur); cur = null; }
  }, 20);
};
const riassunto = L => `imbocchi ${L.imbocchi.filter(m => m.preso).length}/${L.imbocchi.length} [${L.imbocchi.map(m => (m.preso ? '✓' : '✗') + m.rampa + '→' + m.x).join(' ')}] · salti ${L.salti.length} · quota max ${L.salti.map(s => s.max).join('/')} · volo s ${L.salti.map(s => (s.aria || 0).toFixed(2)).join('/')} · km/h ${L.salti.map(s => s.kmh).join('/')}`;

async function rapida(browser) {
  const { page, err } = await apri(browser, false);
  await page.evaluate(sorveglia);
  await page.evaluate(() => { cm3d.setMode('model'); cm3d.game.eventIndex = 9; cm3d.startEvent(); cm3d.setPilota(true); });
  const n = await page.evaluate(() => cm3d.tuffo.tuffi.length);
  for (let i = 0; i < n; i++) {
    await page.evaluate(i => { const t = cm3d.tuffo.tuffi[i]; cm3d.teleport(t.inizio - 30000, 0); }, i);
    await pausa(6500);
  }
  const L = await page.evaluate(() => window.__log);
  console.log('rapida (teleport davanti agli', n, 'trampolini) ·', riassunto(L));
  console.log('   scritte:', JSON.stringify(L.scritte));
  err.forEach(e => console.log('   ', e));
  await page.close();
}

async function tappa(browser, ignaro) {
  const { page, err } = await apri(browser, false);
  await page.evaluate(sorveglia);
  await page.evaluate(ig => { cm3d.setMode('model'); cm3d.game.eventIndex = 9; cm3d.startEvent(); cm3d.setPilota(true);
    if (ig) cm3d.tuffo.faiBomba = () => false; }, ignaro);
  const t0 = Date.now();
  while (Date.now() - t0 < SECONDI * 1000) { await pausa(2000); if (await page.evaluate(() => cm3d.game.state !== 'racing')) break; }
  const L = await page.evaluate(() => ({ ...window.__log, kills: cm3d.game.killsThisEvent, stato: cm3d.game.state, quota: Math.round(cm3d.game.dist / cm3d.game.target * 100) }));
  console.log((ignaro ? 'ignaro' : 'pilota').padEnd(7), '· tappa al', L.quota + '% (' + L.stato + ') ·', riassunto(L), '· takedown', L.kills, '· vita persa', Math.round(L.vitaPersa));
  console.log('   scritte:', JSON.stringify(L.scritte));
  err.forEach(e => console.log('   ', e));
  await page.close();
}

async function foto(browser, out) {
  const { page, err } = await apri(browser, true);
  await page.evaluate(() => { cm3d.setMode('model'); cm3d.game.eventIndex = 9; cm3d.startEvent(); cm3d.setPilota(true); cm3d.pHealth = 1e6;
    const t = cm3d.tuffo.tuffi[2]; cm3d.teleport(t.inizio - 30000, 0);
    const cam = cm3d.camera; let sc = cm3d.player.group; while (sc.parent) sc = sc.parent;
    const orig = sc.updateMatrixWorld.bind(sc); window.__posa = null;
    sc.updateMatrixWorld = function (f) {
      const s = window.__posa;
      if (s) { const p = cm3d.player.group.position, h = cm3d.player.heading, fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);
        cam.position.set(p.x + fx * s.F + rx * s.R, p.y + s.H, p.z + fz * s.F + rz * s.R); cam.up.set(0, 1, 0);
        cam.lookAt(p.x + fx * (s.tF || 0), p.y + s.tH, p.z + fz * (s.tF || 0)); cam.fov = s.fov; cam.updateProjectionMatrix(); }
      return orig(f);
    };
  });
  const scena = await page.$('#scene');
  const aspetta = async (cond, max = 9000) => { const t0 = Date.now(); while (Date.now() - t0 < max) { if (await page.evaluate(cond)) return true; await pausa(30); } return false; };
  await aspetta(() => -cm3d.gapTo(cm3d.tuffo.tuffi[2].inizio) > -9000);
  await scena.screenshot({ path: `${out}/tuffo-1-arrivo.png` });
  await aspetta(() => cm3d.tuffo.suRampa && cm3d.tuffo.quota > 1200);
  await scena.screenshot({ path: `${out}/tuffo-2-rampa.png` });
  await aspetta(() => cm3d.tuffo.inAria && cm3d.tuffo.vy < 3000);
  await scena.screenshot({ path: `${out}/tuffo-3-volo.png` });
  await aspetta(() => cm3d.tuffo.inBomba && cm3d.tuffo.capriola > 2.2, 2000);
  await page.evaluate(() => { window.__posa = { F: 2500, R: -7500, H: 600, tH: 300, tF: 1500, fov: 50 }; });
  await pausa(60); await scena.screenshot({ path: `${out}/tuffo-4-capriola-lato.png` });
  await page.evaluate(() => { window.__posa = null; });
  await aspetta(() => !cm3d.tuffo.inAria, 3000); await pausa(150);
  await scena.screenshot({ path: `${out}/tuffo-5-atterra.png` });
  // la struttura ferma, di lato, per vedere rampa e trampolino
  await page.evaluate(() => { const t = cm3d.tuffo.tuffi[3]; cm3d.teleport(t.inizio - 6000, -t.lat); cm3d.setPilota(false); });
  await pausa(1500);
  await page.evaluate(() => { const t = cm3d.tuffo.tuffi[3]; window.__posa = { F: (t.fondo - t.inizio) + 6000, R: -Math.sign(t.lat) * 9000, H: 2500, tH: 1200, tF: (t.fondo - t.inizio) + 4000, fov: 45 }; });
  await pausa(300); await scena.screenshot({ path: `${out}/tuffo-6-struttura.png` });
  console.log('foto in', out); err.forEach(e => console.log('   ', e));
  await page.close();
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
    args: ['--window-size=1280,920', '--use-angle=metal', '--ignore-gpu-blocklist'] });
  if (FOTO) await foto(browser, FOTO);
  await rapida(browser);
  if (SECONDI > 0) { await tappa(browser, false); await tappa(browser, true); }
  await browser.close();
})().catch(e => { console.error('FALLITO', e); process.exit(1); });
