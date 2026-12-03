// Quanto dura lo scontro col Boss, col pilota automatico, CON il DJ in sella e SENZA (?spegni=dj).
// Il giocatore non muore (vita tenuta su): si misura solo il tempo per abbatterlo, i «coupe le son» e la vita persa.
// uso:  NODE_PATH=<node_modules con puppeteer-core> node tools/boss/durata-con-dj.js [secondi massimi]
const puppeteer = require('puppeteer-core');
const MAX = +(process.argv[2] || 330), pausa = ms => new Promise(r => setTimeout(r, ms));
async function scontro(browser, conDj) {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 920 });
  const err = []; page.on('pageerror', e => err.push(String(e).slice(0, 200)));
  await page.goto('http://127.0.0.1:8902/horse-racing-3d.html?boss=1' + (conDj ? '' : '&spegni=dj'), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.cm3d && cm3d.boss && cm3d.boss.pronto && cm3d.dj && cm3d.dj.pronto && cm3d.game.state === 'racing', { timeout: 150000 });
  await page.evaluate(() => {
    cm3d.setPilota(true);
    window.__m = { t0: null, fine: null, vitaPersa: 0, coupe: 0, onde: 0 };
    const viste = new WeakSet(); let vita = cm3d.pHealth;
    setInterval(() => {
      const t = performance.now() / 1000;
      if (window.__m.t0 == null && cm3d.boss.o.state === 'race') window.__m.t0 = t;
      if (window.__m.fine == null && cm3d.boss.o.state === 'morto') window.__m.fine = t;
      if (cm3d.pHealth < vita) window.__m.vitaPersa += vita - cm3d.pHealth;
      vita = cm3d.pHealth = Math.max(cm3d.pHealth, 60);
      for (const q of cm3d.popups) if (!viste.has(q)) { viste.add(q); if (q.text === 'POTARD 4/4') window.__m.coupe++; if (/BASS|BOUTON/.test(q.text)) window.__m.onde++; }
    }, 50);
  });
  const t0 = Date.now();
  while (Date.now() - t0 < MAX * 1000) { await pausa(2000); if (await page.evaluate(() => window.__m.fine != null)) break; }
  const m = await page.evaluate(() => ({ ...window.__m, vitaBoss: Math.round(cm3d.boss.o.health), parate: 0 }));
  console.log((conDj ? 'con il DJ ' : 'senza DJ  '), m.fine != null ? 'abbattuto in ' + Math.round(m.fine - m.t0) + ' s' : 'NON abbattuto in ' + MAX + ' s (vita ' + m.vitaBoss + ')',
              '· vita persa', Math.round(m.vitaPersa), '· coupe le son', m.coupe, '· onde prese', m.onde);
  err.forEach(e => console.log('   ', e));
  await page.close();
}
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
    args: ['--window-size=1280,920', '--use-angle=metal', '--ignore-gpu-blocklist'] });
  await scontro(browser, true);
  await scontro(browser, false);
  await browser.close();
})().catch(e => { console.error('FALLITO', e); process.exit(1); });
