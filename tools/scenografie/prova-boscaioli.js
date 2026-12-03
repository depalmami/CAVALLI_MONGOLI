// Prova dei BOSCAIOLI (3d/boscaioli.js): nella tappa 12 i rivali hanno la motosega in bocca, inseguono e colpiscono più forte;
// abbatterne uno ti passa la motosega («te la presto»), che però ti toglie un po' di vita a ogni colpo («attento alle dita»).
//   1. tappa 12 col pilota automatico: da che parte compaiono, colpi di motosega presi, motoseghe passate, autolesione
//   2. foto da vicino di un boscaiolo (camera di lato) e con la camera di gioco
//   3. tappa 11: nessuno deve avere la motosega
// uso:  NODE_PATH=<node_modules con puppeteer-core> node tools/scenografie/prova-boscaioli.js [secondi] [cartella foto]
const puppeteer = require('puppeteer-core');
const SECONDI = +(process.argv[2] || 60), FOTO = process.argv[3];
const pausa = ms => new Promise(r => setTimeout(r, ms));

async function apri(browser, css) {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 920 });
  const err = []; page.on('pageerror', e => err.push(String(e).slice(0, 220)));
  page.on('console', m => { const t = m.text(); if ((m.type() === 'error' && !/404|favicon/.test(t)) || /Boscaioli/.test(t)) err.push(m.type() + ': ' + t.slice(0, 200)); });
  await page.goto('http://127.0.0.1:8902/horse-racing-3d.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.cm3d && cm3d.player && cm3d.player.model && cm3d.boscaioli && cm3d.boscaioli.pronto, { timeout: 150000 });
  if (css) await page.addStyleTag({ content: `#gioco { position: fixed !important; left: 0; top: 0; width: 1280px !important; max-width: none !important; z-index: 99999; }
    #gioco > *:not(#scene) { visibility: hidden !important; } body { overflow: hidden; }` });
  return { page, err };
}
// sorveglia: comparse (davanti/dietro), scritte, vita, arma
const sorveglia = () => {
  window.__log = { comparse: [], scritte: {}, armi: [], vita: [] };
  const prima = new Map(cm3d.opponents.map(o => [o, o.state]));
  let nPop = 0, arma = cm3d.curWeapon.key;
  setInterval(() => {
    for (const o of cm3d.opponents) { const s = prima.get(o); if (s === 'fuori' && o.state === 'race') window.__log.comparse.push(cm3d.gapTo(o.pos) > 0 ? 'davanti' : 'dietro'); prima.set(o, o.state); }
    while (nPop < cm3d.popups.length) { const t = cm3d.popups[nPop++].text; window.__log.scritte[t] = (window.__log.scritte[t] || 0) + 1; }
    if (cm3d.popups.length < nPop) nPop = cm3d.popups.length;
    if (cm3d.curWeapon.key !== arma) { arma = cm3d.curWeapon.key; window.__log.armi.push(arma + ' x' + cm3d.curWeapon.uses); }
  }, 30);
};

(async () => {
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
    args: ['--window-size=1280,920', '--use-angle=metal', '--ignore-gpu-blocklist'] });

  // 1 + 2: tappa 12
  { const { page, err } = await apri(browser, !!FOTO);
    await page.evaluate(sorveglia);
    await page.evaluate(() => { dispatchEvent(new Event('resize')); cm3d.setMode('model'); cm3d.game.eventIndex = 11; cm3d.startEvent(); cm3d.setPilota(true);
      cm3d.pHealth = 1e6; });                                   // la prova deve durare: niente game over
    let foto = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < SECONDI * 1000) {
      await pausa(1000);
      if (FOTO && foto < 2) {
        const vicino = await page.evaluate(() => cm3d.opponents.some(o => o.state === 'race' && Math.abs(cm3d.gapTo(o.pos)) < 2500));
        if (vicino) { await (await page.$('#scene')).screenshot({ path: `${FOTO}/boscaioli-gioco-${foto++}.png` }); }
      }
    }
    if (FOTO) {        // da vicino: camera di lato al boscaiolo più vicino
      await page.evaluate(() => {
        const cam = cm3d.camera; let scena = cm3d.player.group; while (scena.parent) scena = scena.parent;
        const orig = scena.updateMatrixWorld.bind(scena);
        scena.updateMatrixWorld = function (f) {
          const o = cm3d.opponents.filter(o => o.state === 'race').sort((a, b) => Math.abs(cm3d.gapTo(a.pos)) - Math.abs(cm3d.gapTo(b.pos)))[0];
          if (o) { const p = o.actor.group.position, h = cm3d.player.heading, fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);
            const lato = o.lat > cm3d.playerX ? 1 : -1;
            cam.position.set(p.x + fx * 1500 + rx * 2300 * lato, p.y + 1500, p.z + fz * 1500 + rz * 2300 * lato); cam.up.set(0, 1, 0);
            cam.lookAt(p.x + fx * 300, p.y + 1000, p.z + fz * 300); cam.fov = 45; cam.updateProjectionMatrix(); }
          return orig(f);
        };
      });
      for (let i = 0; i < 2; i++) { await pausa(700); await (await page.$('#scene')).screenshot({ path: `${FOTO}/boscaioli-vicino-${i}.png` }); }
    }
    const L = await page.evaluate(() => ({ ...window.__log, segheVisibili: cm3d.boscaioli.stati.filter(s => s.sega && s.sega.visible).length, tema: cm3d.temaBoscaioli() }));
    console.log('tappa 12 · tema attivo:', L.tema, '· motoseghe in pista adesso:', L.segheVisibili);
    console.log('   comparse:', L.comparse.length, '· dietro', L.comparse.filter(c => c === 'dietro').length, '· davanti', L.comparse.filter(c => c === 'davanti').length);
    console.log('   scritte:', JSON.stringify(L.scritte));
    console.log('   armi del giocatore:', L.armi.join(' → ') || '(sempre la stessa)');
    err.forEach(e => console.log('   ', e));
    await page.close();
  }
  // 3: tappa 11, nessuna motosega
  { const { page, err } = await apri(browser, false);
    await page.evaluate(sorveglia);
    await page.evaluate(() => { cm3d.setMode('model'); cm3d.game.eventIndex = 10; cm3d.startEvent(); cm3d.setPilota(true); cm3d.pHealth = 1e6; });
    await pausa(20000);
    const L = await page.evaluate(() => ({ ...window.__log, segheVisibili: cm3d.boscaioli.stati.filter(s => s.sega && s.sega.visible).length, tema: cm3d.temaBoscaioli() }));
    console.log('tappa 11 · tema attivo:', L.tema, '· motoseghe visibili:', L.segheVisibili, '· comparse', L.comparse.length, '(dietro', L.comparse.filter(c => c === 'dietro').length + ')',
                '· scritte:', JSON.stringify(L.scritte));
    err.forEach(e => console.log('   ', e));
    await page.close();
  }
  await browser.close();
})().catch(e => { console.error('FALLITO', e); process.exit(1); });
