// LE RACCOLTE DELLE CANZONI — piccoli oggetti sulla strada, uno per tappa, presi dai testi del live (3 dic 2026, l'utente:
// «non aggiungiamo troppa complessità: per gli altri pezzi limitiamoci ad elementi extra nel paesaggio o sulla pista»).
//   TACOS        tappa 5 «Stalla alla messicana»: «mi prepara i tacos quando sono giù di briglie» → un po' di vita
//   SBLOCCANTE   tappa 6 «Bulloncino»: «mi devi annaffiare col WD-40» → la bomboletta (etichetta inventata) ricarica il nitro
//   RIME         tappa 8 «Il segreto del rap»: «le rime di riserva nel taschino del gilet» → foglietti che danno secondi in più
// Fatti a codice (niente GLB): galleggiano sulla strada e girano, come le casse delle armi. Si prendono passandoci sopra; presi
// restano presi fino alla corsa dopo (azzera). L'effetto lo decide la pagina (`evento(tipo, def)`).
// Niente a tempo di musica (livello 0): girano e ondeggiano sempre uguali.

import * as THREE from 'three';

export const RACCOLTE = {
  tacos:      { tappa: 4, n: 6, testo: 'TACOS!', colore: '#ffd36b', vita: 15 },
  sbloccante: { tappa: 5, n: 6, testo: 'SBLOCCANTE!', colore: '#ff6b3c', nitro: 40 },
  rime:       { tappa: 7, n: 8, testo: 'RIMA DI RISERVA', colore: '#ffffff', secondi: 4 },
  presa: { gap: 1500, lat: 0.5 }, alto: 750, vista: 60000,
};

// ── i modelli, in unità di gioco ──────────────────────────────────────────
function etichetta(w, h, disegna) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; disegna(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function taco() {
  const g = new THREE.Group();
  // il guscio: mezzo cilindro schiacciato, giallo mais; dentro insalata, carne e pomodoro
  const guscio = new THREE.Mesh(new THREE.CylinderGeometry(420, 420, 220, 24, 1, true, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x6b4a10, emissiveIntensity: 0.25 }));
  guscio.rotation.x = Math.PI / 2; guscio.rotation.z = Math.PI; g.add(guscio);
  const ripieno = (col, y, r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 200, 18, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 })); m.rotation.x = Math.PI / 2; m.rotation.z = Math.PI; m.position.y = y; g.add(m); };
  ripieno(0x5a8f2e, 330, 330); ripieno(0x8a4a2a, 260, 300); ripieno(0xd8342c, 300, 200);
  return g;
}
function bomboletta() {
  const g = new THREE.Group();
  const tex = etichetta(256, 128, (x, w, h) => {
    x.fillStyle = '#1f4fa8'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd23a'; x.fillRect(0, h * 0.3, w, h * 0.4);
    x.fillStyle = '#1f4fa8'; x.font = '900 34px Impact, "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('SBLOCCA-TUTTO', w / 2, h / 2);                       // un nome inventato, non il marchio della canzone
  });
  const corpo = new THREE.Mesh(new THREE.CylinderGeometry(170, 170, 760, 20), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.3 }));
  g.add(corpo);
  const spalla = new THREE.Mesh(new THREE.SphereGeometry(170, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.7, roughness: 0.3 }));
  spalla.position.y = 380; g.add(spalla);
  const tappo = new THREE.Mesh(new THREE.CylinderGeometry(55, 60, 120, 12), new THREE.MeshStandardMaterial({ color: 0xd8342c, roughness: 0.5 }));
  tappo.position.y = 590; g.add(tappo);
  const cannuccia = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 260, 6), new THREE.MeshStandardMaterial({ color: 0xd8342c }));
  cannuccia.rotation.z = Math.PI / 2; cannuccia.position.set(150, 610, 0); g.add(cannuccia);
  g.position.y = -200; const fuori = new THREE.Group(); fuori.add(g); return fuori;
}
function foglietto() {
  const tex = etichetta(128, 160, (x, w, h) => {
    x.fillStyle = '#fbf8ee'; x.fillRect(0, 0, w, h); x.strokeStyle = '#7fa7d9'; x.lineWidth = 3;
    for (let y = 26; y < h; y += 18) { x.beginPath(); x.moveTo(8, y); x.lineTo(w - 8, y); x.stroke(); }
    x.strokeStyle = '#d65a5a'; x.beginPath(); x.moveTo(22, 0); x.lineTo(22, h); x.stroke();
    x.fillStyle = '#1b1b1b'; x.font = 'italic 700 15px Georgia, serif';
    ['rima di', 'riserva', 'cuore/', 'amore', '...'].forEach((s, i) => x.fillText(s, 30, 22 + i * 18));
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(520, 650), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.9, emissive: 0x222222 }));
  const g = new THREE.Group(); g.add(m); return g;
}
const FABBRICHE = { tacos: taco, sbloccante: bomboletta, rime: foglietto };

export function creaRaccolte({ scene, posToWorld, gapTo, tappaInizio, evento = () => {} }) {
  const lista = [];
  let seme = 7;
  const r = () => ((seme = (seme * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (const [tipo, def] of Object.entries(RACCOLTE)) {
    if (!FABBRICHE[tipo]) continue;
    const da = tappaInizio[def.tappa], a = tappaInizio[def.tappa + 1];
    for (let i = 0; i < def.n; i++) {
      const gr = FABBRICHE[tipo](); gr.visible = false; gr.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(gr);
      lista.push({ tipo, def, gr, pos: da + (a - da) * (0.07 + 0.86 * (i + 0.2 + r() * 0.6) / def.n), lat: (r() * 2 - 1) * 0.65, preso: false, t: r() * 6 });
    }
  }
  const A = new THREE.Vector3();
  // un fotogramma (anche la raccolta: basta il passo del disegno, come le casse delle armi)
  function aggiorna(dt, G) {
    for (const p of lista) {
      const g = gapTo(p.pos);
      if (!G.racing || p.preso || Math.abs(g) > RACCOLTE.vista) { p.gr.visible = false; continue; }
      p.t += dt; p.gr.visible = true;
      posToWorld(p.pos, p.lat, A); A.y += RACCOLTE.alto + Math.sin(p.t * 2.4) * 110;
      p.gr.position.copy(A);
      p.gr.rotation.y += dt * (p.tipo === 'rime' ? 1.2 : 2.0);
      if (p.tipo === 'rime') p.gr.rotation.z = Math.sin(p.t * 3.1) * 0.35;          // il foglietto svolazza
      if (Math.abs(g) < RACCOLTE.presa.gap && Math.abs(p.lat - G.playerX) < RACCOLTE.presa.lat) { p.preso = true; p.gr.visible = false; evento(p.tipo, p.def); }
    }
  }
  // per il pilota automatico: la corsia della prossima raccolta davanti
  function corsiaPerPilota() {
    let meglio = null, gMin = 20000;
    for (const p of lista) { if (p.preso) continue; const g = gapTo(p.pos); if (g > 300 && g < gMin) { gMin = g; meglio = p.lat; } }
    return meglio;
  }
  function azzera() { for (const p of lista) p.preso = false; }
  return { aggiorna, corsiaPerPilota, azzera, lista };
}
