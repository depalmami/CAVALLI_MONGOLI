// Prova del DJ IN SELLA AL COCCODRILLO (3d/dj.js, modalità «sella»; agganci in 3d/boss.js: sella, boccaDj, stordisci).
//   «pilota»        il pilota automatico vero: le onde del DJ («coupe le bass… monte le bass») vanno parate; si contano le
//                   manopole girate (POTARD n/4) e i «coupe le son» (Boss stordito)
//   «senza parata»  lo stesso pilota a cui il DJ non dice quando para: le onde devono colpire (MONTE LE BASS!, TAPE LE BOUTON!)
//   bocca           durante l'avviso dell'onda la bocca del coccodrillo si apre e il Boss non comincia attacchi suoi
//   manopole        quattro colpi all'altezza del DJ, a comando: la quarta deve dare «tutte» e il Boss stordito
//   foto            (se c'è la cartella) camera di gioco, di lato al DJ, con la bocca aperta, dopo il «coupe le son»
// uso:  NODE_PATH=<node_modules con puppeteer-core> node tools/boss/prova-dj-sella.js [secondi] [cartella foto]
const puppeteer = require('puppeteer-core');
const SECONDI = +(process.argv[2] || 60), FOTO = process.argv[3];
const pausa = ms => new Promise(r => setTimeout(r, ms));

async function apri(browser, css) {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 920 });
  const err = []; page.on('pageerror', e => err.push('PAGEERROR ' + String(e).slice(0, 260)));
  page.on('console', m => { const t = m.text(); if ((m.type() === 'error' && !/404|favicon/.test(t)) || /^DJ/.test(t)) err.push(m.type() + ': ' + t.slice(0, 200)); });
  await page.goto('http://127.0.0.1:8902/horse-racing-3d.html?boss=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.cm3d && cm3d.boss && cm3d.boss.pronto && cm3d.dj && cm3d.dj.pronto && cm3d.game.state === 'racing', { timeout: 150000 });
  if (css) { await page.addStyleTag({ content: `#gioco { position: fixed !important; left: 0; top: 0; width: 1280px !important; max-width: none !important; z-index: 99999; } body { overflow: hidden; }` });
             await page.evaluate(() => dispatchEvent(new Event('resize'))); }
  return { page, err };
}
const sorveglia = () => {
  window.__log = { scritte: {}, stordito: 0, vitaPersa: 0, insella: false };
  const viste = new WeakSet(); let vita = cm3d.pHealth, st = false;
  setInterval(() => {
    // ogni scritta una volta sola: quelle scadute escono dalla lista, contarle per indice ne perdeva
    for (const q of cm3d.popups) if (!viste.has(q)) { viste.add(q); window.__log.scritte[q.text] = (window.__log.scritte[q.text] || 0) + 1; }
    if (cm3d.pHealth < vita) window.__log.vitaPersa += vita - cm3d.pHealth;
    vita = cm3d.pHealth = Math.max(cm3d.pHealth, 60);              // la prova deve durare
    if (cm3d.dj.inSella) window.__log.insella = true;
    if (cm3d.boss.stordito && !st) window.__log.stordito++; st = cm3d.boss.stordito;
  }, 30);
};

async function giro(browser, senzaParata) {
  const { page, err } = await apri(browser, false);
  await page.evaluate(sorveglia);
  await page.evaluate(sp => { cm3d.setPilota(true); if (sp) Object.defineProperty(cm3d.dj, 'minaccia', { get: () => false }); }, senzaParata);
  await pausa(9000);
  // bocca: un'onda a comando appena il Boss è libero; mentre carica, la bocca si apre e il Boss non attacca
  const bocca = await page.evaluate(async () => {
    const t0 = performance.now(); while (!(cm3d.boss.sella() || {}).libero && performance.now() - t0 < 8000) await new Promise(r => setTimeout(r, 50));
    cm3d.dj.prova('onda'); const c = [];
    for (let i = 0; i < 12; i++) { await new Promise(r => setTimeout(r, 100)); c.push([+cm3d.dj.bocca.toFixed(2), cm3d.boss.stato.apertura, cm3d.boss.stato.att ? cm3d.boss.stato.att.tipo : '-']); }
    return c;
  });
  console.log((senzaParata ? 'senza parata' : 'pilota').padEnd(13), '· bocca durante l\'onda [dj.bocca, apertura, attacco del Boss]:', bocca.map(b => b.join('/')).join(' '));
  for (const m of ['onda', 'bottone', 'onda']) { await pausa(4000); await page.evaluate(m => cm3d.dj.prova(m), m); }
  await pausa(Math.max(0, SECONDI * 1000 - 21000));
  const L = await page.evaluate(() => ({ ...window.__log, stato: cm3d.dj.stato, vitaBoss: Math.round(cm3d.boss.o.health) }));
  console.log('   in sella:', L.insella, '· vita persa', Math.round(L.vitaPersa), '· Boss stordito', L.stordito, 'volte · vita del Boss', L.vitaBoss);
  console.log('   scritte:', JSON.stringify(L.scritte));
  err.forEach(e => console.log('   ', e));
  await page.close();
}

async function manopole(browser, out) {
  const { page, err } = await apri(browser, !!out);
  await page.evaluate(() => { cm3d.setPilota(true); cm3d.pHealth = 1e6; });
  await pausa(9000);
  const scena = await page.$('#scene');
  // camere a comando attorno al DJ in sella (window.__posa: F avanti, R di lato, H alto, rispetto allo spicchio del DJ)
  await page.evaluate(() => {
    const cam = cm3d.camera; let sc = cm3d.player.group; while (sc.parent) sc = sc.parent;
    const orig = sc.updateMatrixWorld.bind(sc), v = new (cm3d.player.group.position.constructor)(); window.__posa = null;
    sc.updateMatrixWorld = function (f) {
      const s = window.__posa, S = cm3d.boss.sella();
      if (s && S) { S.nodo.getWorldPosition(v); const h = cm3d.player.heading || 0, fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);
        cam.position.set(v.x + fx * s.F + rx * s.R, v.y + s.H, v.z + fz * s.F + rz * s.R); cam.up.set(0, 1, 0);
        cam.lookAt(v.x + fx * (s.tF || 0), v.y + s.tH, v.z + fz * (s.tF || 0)); cam.fov = s.fov; cam.updateProjectionMatrix(); }
      return orig(f);
    };
  });
  if (out) await scena.screenshot({ path: `${out}/sella-gioco.png` });
  if (out) { await page.evaluate(() => { window.__posa = { F: -1500, R: -6500, H: 3600, tH: 3800, tF: 0, fov: 42 }; }); await pausa(700); await scena.screenshot({ path: `${out}/sella-lato.png` }); }
  // l'onda: bocca aperta
  await page.evaluate(async () => { const t0 = performance.now(); while (!(cm3d.boss.sella() || {}).libero && performance.now() - t0 < 8000) await new Promise(r => setTimeout(r, 50)); cm3d.dj.prova('onda'); });
  await pausa(800);
  if (out) { await page.evaluate(() => { window.__posa = { F: 9000, R: -5500, H: 3000, tH: 2200, tF: 2500, fov: 50 }; }); await pausa(150); await scena.screenshot({ path: `${out}/sella-bocca.png` }); }
  // quattro colpi all'altezza del DJ, come li darebbe la pagina (il pilota può averne già girate: si aspetta che ripartano da 0)
  const r = await page.evaluate(async () => {
    const esiti = [], t0 = performance.now();
    cm3d.setPilota(false);
    while ((cm3d.dj.potards.riposo || cm3d.dj.potards.girate) && performance.now() - t0 < 20000) {
      await new Promise(r => setTimeout(r, 100));
      if (cm3d.dj.potards.girate && !cm3d.dj.potards.riposo) break;      // girate a metà dal pilota: si continua da lì
    }
    for (let i = cm3d.dj.potards.girate; i < 4; i++) {
      await new Promise(r => setTimeout(r, 400));
      const S = cm3d.boss.sella(); const pt = cm3d.dj.potard({ ...S, lungo: S.d });
      esiti.push(pt ? pt.girate + '/' + pt.di + (pt.tutte ? ' tutte' : '') : 'niente');
      if (pt && pt.tutte) esiti.push('stordito: ' + cm3d.boss.stordisci(cm3d.dj.DJ.sella.stordisce));
    }
    cm3d.setPilota(true);
    const S = cm3d.boss.sella(); esiti.push('quinto colpo: ' + (cm3d.dj.potard({ ...S, lungo: S.d }) ? 'conta (sbagliato)' : 'non conta (giusto, riposo)'));
    esiti.push('lontano dal DJ: ' + (cm3d.dj.potard({ ...S, lungo: S.d + 5000 }) ? 'conta' : 'non conta'));
    return esiti;
  });
  console.log('manopole:', r.join(' · '));
  if (out) { await page.evaluate(() => { window.__posa = { F: 2200, R: -4200, H: 4200, tH: 4300, tF: 0, fov: 40 }; }); await pausa(400); await scena.screenshot({ path: `${out}/sella-girate.png` }); }
  err.forEach(e => console.log('   ', e));
  await page.close();
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
    args: ['--window-size=1280,920', '--use-angle=metal', '--ignore-gpu-blocklist'] });
  await manopole(browser, FOTO);
  await giro(browser, true);
  await giro(browser, false);
  await browser.close();
})().catch(e => { console.error('FALLITO', e); process.exit(1); });
