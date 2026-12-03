// IL DJ SUL CARRO — il boss di tappa dell'11 (Erdene Zuu, all'ora blu ↔ «Diggiei»). Scelto dall'utente il 3 dic 2026.
//
// Un DJ di cartone in piedi su un carro-consolle che corre sulla strada davanti a te, rivolto verso di te, e ti attacca con la
// musica. Le mosse vengono dal testo della canzone:
//   ONDA      «leva i bassi… METTI I BASSI!»: quando i bassi tornano dalle casse parte un'onda d'urto che prende tutta la strada.
//             Non si schiva: si PARA, e va parata quando arriva (sul battito, se la musica va).
//   MANOPOLE  «gira le manopoline»: per qualche secondo un vento di bassi ti spinge di lato; si tiene la strada sterzando contro.
//   BOTTONE   «schiaccia il bottone della magia»: annunciato con anticipo, poi un'onda grossa con il lampo. Si para anche questa.
// Si batte affiancandolo e menando: la sua vita è un VU-METER che scende. A zero: «SILENZIO», scappa, e ti lascia il GIN TONIC
// («ma bevi poco»: più veloce, ma lo sterzo balla).
//
// Al combattimento che c'è già si presenta come un rivale: `dj.o` ha pos, lat, health, state, un actor (con group, flashHit,
// colpito) e `dj: true`. La pagina gli passa i colpi (ferisci) e lui chiama `evento(tipo, dati)` per i colpi suoi.
//
// REGOLA DEL LIVELLO 0: le mosse si legano alla musica solo attraverso la centralina (`a` = centralina.v['mondo.dj']). A 0 il DJ
// attacca col suo orologio (ogni tot secondi), senza seguire il set; da Groove in su l'onda parte quando i bassi tornano dopo una
// pausa e scatta sul battito, il bottone cade sul drop.
//
// IN SELLA AL COCCODRILLO (dal 3 dic 2026): nel livello del Boss («Petits Potard», il remix francese di «Diggiei») il DJ torna in
// piedi sul dorso del Boss (3d/boss.js, `sella()`), con una consolle a quattro POTARDS (manopole) rivolta verso di te:
//   «coupe le bass, monte le bass»   il DJ toglie i bassi e il coccodrillo spalanca la bocca; tornano i bassi, la bocca si chiude
//                                    di scatto e dalla bocca parte l'onda. Si para. Il bottone («tape le bouton») è l'onda grossa.
//   «tourne les petits potards»      le manopole sono il punto debole: ogni colpo al Boss dato all'altezza del DJ ne gira una.
//                                    Girate tutte e quattro: «COUPE LE SON», il DJ si blocca e il Boss resta stordito.
// In sella il DJ non si colpisce da solo e non scappa: cade col costume quando il Boss è abbattuto.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const DJ = {
  nome: 'DJ',                          // ASCII: va nell'HUD a pixel
  tappa: 10,                           // indice: 10 = l'undicesima, Erdene Zuu
  quando: 0.25,                        // a che punto della tappa compare (frazione della distanza dell'evento)
  vita: 1000,                          // (700 cadeva in 20-30 s, prima del bottone) i colpi del giocatore: pugni 20, sciabola e motosega valgono doppio come sul Boss
  url: { dj: 'assets/models/dj/dj.glb', carro: 'assets/models/dj/carro.glb' },
  // il carro di Tripo è più largo che lungo, con la consolle che guarda +X: girato di 90° la consolle guarda indietro, verso chi
  // insegue. largo/profondo in unità di gioco; mezzoLargo in corsie (playerX) per il muro; pedana = quota del piano (frazione d'altezza)
  carro: { largo: 3600, profondo: 2100, mezzoLargo: 0.62, pedana: 0.17 },
  altoDj: 1900,                        // il DJ in piedi sul carro, unità di gioco (1450 spariva dietro la consolle: 1900 ne lascia fuori il busto)
  fianco: [0, 900], scappa: [4500, 7000],    // quanto davanti si tiene: affiancato (si può menare) o in fuga
  piano: [5, 9],                       // secondi fra un cambio di piano e l'altro
  onda: { ogni: 9, avviso: 1.1, velocita: 16000, danno: 16, rallenta: 0.62, pausaMin: 1.2 },
  manopole: { ogni: 14, avviso: 1.0, durata: 3.5, forza: 0.75 },
  bottone: { ogni: 32, avviso: 3.2, velocita: 20000, danno: 30, rallenta: 0.45 },
  ginTonic: { secondi: 12, piuVelocita: 0.15, barcolla: 0.32 },
  punti: 1500,
  // in sella al Boss: niente manopole-vento (il corpo fa già muro), mosse più rade perché il Boss attacca anche per conto suo.
  // zona = quanto lontano dal DJ, lungo il corpo, un colpo gira ancora una manopola; stordisce/riposo in secondi
  // scala: sul Boss (alto 3,6 m) il DJ da 1900 era un omino lassù in cima; più grosso, con la consolle, si legge dalla camera di gioco
  sella: { onda: { ogni: 13 }, bottone: { ogni: 45 }, potards: 4, zona: 2000, stordisce: 2.5, riposo: 15, raggio: 170, scala: 1.35 },
};

const limit = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const caso = (a, b) => a + Math.random() * (b - a);

export function creaDj({ scene, posToWorld, gapTo, TRACK_LENGTH, ROAD_WIDTH, musica, evento = () => {} }) {
  const avvolgi = p => ((p % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  const gruppo = new THREE.Group(); gruppo.visible = false; scene.add(gruppo);
  const P = new THREE.Vector3(), L = {};

  // ── i modelli (finché mancano, un carro e un omino di ripiego) ─────────────────────────────────────────────
  const ripiego = new THREE.Group();
  { const m = new THREE.MeshStandardMaterial({ color: 0x2a2440, roughness: 0.6 }), r = new THREE.MeshStandardMaterial({ color: 0xff3d9a, emissive: 0xff3d9a, emissiveIntensity: 0.6 });
    const cassa = new THREE.Mesh(new THREE.BoxGeometry(DJ.carro.largo, 700, DJ.carro.profondo), m); cassa.position.y = 350; ripiego.add(cassa);
    const omino = new THREE.Mesh(new THREE.CapsuleGeometry(260, 800, 4, 8), r); omino.position.set(0, 700 + 650, DJ.carro.profondo * 0.15); ripiego.add(omino); }
  gruppo.add(ripiego);
  let carro = null, dj = null, mixer = null, azioni = {}, pronti = 0;
  // ── in sella: un gruppo agganciato allo spicchio del Boss (in metri del modello: scala 1/K), che si gira verso il giocatore
  // e porta il DJ e la consolle. Il DJ guarda +X di `ruota`; la consolle gli sta davanti, le manopole sulla faccia verso di te.
  const sellaGr = new THREE.Group(), ruota = new THREE.Group(); sellaGr.add(ruota); ruota.scale.setScalar(DJ.sella.scala);
  const potards = [];
  { const R = DJ.sella.raggio, n = DJ.sella.potards, passoZ = R * 2.15, largo = n * passoZ + R;
    const consolle = new THREE.Mesh(new THREE.BoxGeometry(420, 950, largo), new THREE.MeshStandardMaterial({ color: 0x1d1a26, roughness: 0.75 }));
    consolle.position.set(520, 475, 0); consolle.castShadow = true; ruota.add(consolle);
    const geo = new THREE.CylinderGeometry(R, R * 1.1, 110, 20); geo.rotateZ(Math.PI / 2);      // l'asse lungo X: la faccia guarda te
    const tacca = new THREE.BoxGeometry(40, R * 0.9, R * 0.28), bianco = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < n; i++) {
      const m = new THREE.MeshStandardMaterial({ color: 0xff4fb0, emissive: 0xff4fb0, emissiveIntensity: 0.6, roughness: 0.5 });
      const k = new THREE.Mesh(geo, m); k.position.set(520 + 210 + 55, 640, (i - (n - 1) / 2) * passoZ);
      const t = new THREE.Mesh(tacca, bianco); t.position.set(60, R * 0.5, 0); k.add(t);     // la tacca: si vede che gira
      ruota.add(k); potards.push({ k, m, angolo: 0, voluto: 0 });
    } }
  const cime = new WeakMap();
  // dove poggia i piedi: la cima dello spicchio a metà della sua lunghezza (le gambe di chi lo porta non contano)
  function cima(nodo) {
    if (cime.has(nodo)) return cime.get(nodo);
    nodo.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(nodo.matrixWorld).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3(), pezzi = [];
    nodo.traverse(m => { if (!m.isMesh) return; for (let q = m; q && q !== nodo; q = q.parent) if (/Coscia|Stinco/.test(q.name)) return; pezzi.push(m); });
    let x0 = 1e9, x1 = -1e9;
    const giro = f => { for (const m of pezzi) { M.multiplyMatrices(inv, m.matrixWorld); const pos = m.geometry.attributes.position;
                                                 for (let i = 0; i < pos.count; i++) f(v.fromBufferAttribute(pos, i).applyMatrix4(M)); } };
    giro(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); });
    const cx = (x0 + x1) / 2; let y = -1e9;
    giro(p => { if (Math.abs(p.x - cx) < 0.35 && Math.abs(p.z) < 0.35) y = Math.max(y, p.y); });
    const c = { x: x0 < x1 ? cx : -0.66, y: y > -1e9 ? y : 2.4 };
    cime.set(nodo, c); console.log('DJ: in sella · spicchio', nodo.name, '· piedi a', c.y.toFixed(2), 'm'); return c;
  }
  const loader = new GLTFLoader();
  const misura = (o, quanto, asse = 'y') => { o.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()); return quanto / (s[asse] || 1); };
  let quotaPedana = 700;
  loader.load(DJ.url.carro, g => {
    carro = new THREE.Group(); const m = g.scene; m.rotation.y = Math.PI / 2; carro.add(m);
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    const k = misura(carro, DJ.carro.largo, 'x'); carro.scale.setScalar(k);
    carro.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(carro);
    carro.position.y = -box.min.y; quotaPedana = (box.max.y - box.min.y) * DJ.carro.pedana;
    gruppo.add(carro); ripiego.visible = false; pronti++;
    console.log('DJ: carro caricato · alto', Math.round(box.max.y - box.min.y), '· pedana a', Math.round(quotaPedana));
  }, undefined, () => console.warn('DJ: carro non trovato', DJ.url.carro));
  loader.load(DJ.url.dj, g => {
    dj = g.scene; dj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    dj.scale.setScalar(misura(dj, DJ.altoDj)); dj.rotation.y = Math.PI / 2;    // il GLB guarda +X: lo giro verso -Z (indietro, verso chi lo insegue)
    mixer = new THREE.AnimationMixer(dj);
    for (const c of g.animations) azioni[c.name] = mixer.clipAction(c);
    if (azioni.Dance) azioni.Dance.play();
    if (fase === 'sella') { ruota.add(dj); dj.rotation.y = 0; } else gruppo.add(dj);
    pronti++;
    console.log('DJ: caricato · animazioni:', Object.keys(azioni).join(', '));
  }, undefined, () => console.warn('DJ: modello non trovato', DJ.url.dj));
  // dove sta il DJ sul carro: sulla pedana, dietro la consolle (che guarda indietro), rivolto a chi insegue
  const pedana = new THREE.Vector3(0, 0, DJ.carro.profondo * 0.12);

  // l'onda: un anello che attraversa la strada (additivo, rosa e azzurro)
  const matOnda = new THREE.MeshBasicMaterial({ color: 0xff4fb0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true });
  const anello = new THREE.Mesh(new THREE.TorusGeometry(ROAD_WIDTH * 2.6, 380, 10, 48), matOnda);
  anello.visible = false; scene.add(anello);

  // ── lo stato: si presenta al gioco come un rivale ─────────────────────────────────────────────────────────
  const actor = {
    group: gruppo,
    flash: 0,
    flashHit() { this.flash = 1; },
    colpito(dir) { scosse = 1; scossaDir = dir || 1; },
    attacca() {}, cadi() {}, rialzati() {}, rimettiInPiedi() {},
  };
  const o = { dj: true, actor, pos: 0, lat: 0, prevPos: 0, prevLat: 0, targetLat: 0, speed: 0, health: DJ.vita, hp0: DJ.vita, state: 'fuori', flash: 0, atkCd: 99, skill: 1 };
  let fase = 'fuori', piano = { tipo: 'fianco', t: 0 }, gapVoluto = 500, battuto = false, tFuga = 0;
  let scosse = 0, scossaDir = 1, a = 0;
  const att = { tipo: null, stadio: null, t: 0, dur: 0, dir: 0 };          // la mossa in corso: avviso → colpo
  const orologi = { onda: DJ.onda.ogni * 0.5, manopole: DJ.manopole.ogni * 0.8, bottone: DJ.bottone.ogni * 0.7 };
  let onda = null;                                                          // { pos, v, grossa, passata }
  let vento = 0, ventoDir = 0;                                              // le manopole: secondi rimasti e verso
  let ultimaPausa = -99, sezione = 'groove', aspettaBattito = null;
  let ultimoPos = 0;                                                        // dove sta il giocatore lungo pista: l'onda si misura da lui
  let ultimaSella = null, liberoSella = false, girate = 0, silenzio = 0, riposo = 0, annunciato = false, yaw = 0;
  const pronto = () => fase === 'race' || (fase === 'sella' && liberoSella && silenzio <= 0);

  // la musica (solo se `a` > 0: vedi la regola del livello 0)
  if (musica && musica.on) {
    musica.on('sezione', e => {
      const prima = sezione; sezione = e.sezione;
      if (e.sezione === 'pausa' || e.sezione === 'salita') ultimaPausa = performance.now() / 1000;
      // «metti i bassi»: tornano dopo una pausa → onda, sul prossimo battito
      if ((prima === 'pausa' || prima === 'salita') && (e.sezione === 'groove' || e.sezione === 'drop') && a > 0.3 && pronto() && !att.tipo && !onda)
        avvia('onda', true);
    });
    musica.on('drop', () => { if (a > 0.5 && pronto() && !att.tipo && !onda) avvia('bottone', true); });
    musica.on('battito', () => { if (aspettaBattito) { const f = aspettaBattito; aspettaBattito = null; f(); } });
  }

  function avvia(tipo, aTempo = false) {
    const C = DJ[tipo];
    Object.assign(att, { tipo, stadio: 'avviso', t: 0, dur: C.avviso, dir: tipo === 'manopole' ? (Math.random() < 0.5 ? -1 : 1) : 0, aTempo });
    orologi[tipo] = (fase === 'sella' ? DJ.sella[tipo].ogni : C.ogni) * caso(0.8, 1.2);
    evento('avviso', { tipo });
  }
  function scatta() {                                                      // l'avviso è finito: il colpo
    const t = att.tipo;
    if (t === 'onda' || t === 'bottone') {
      // l'onda parte dal carro (o, in sella, dalla bocca del coccodrillo) e corre verso il giocatore, da qualunque parte sia
      const da = fase === 'sella' && ultimaSella ? ultimaSella.bocca : o.pos - DJ.carro.profondo * 0.5, dist = gapTo(da);
      onda = { dist, verso: Math.sign(dist) || 1, v: DJ[t].velocita, grossa: t === 'bottone', passata: false, eta: 0 };
      if (t === 'bottone' && azioni.Spell) { azioni.Spell.reset().setLoop(THREE.LoopOnce, 1).play(); azioni.Spell.crossFadeFrom(azioni.Dance, 0.15, false); }
    }
    if (t === 'manopole') { vento = DJ.manopole.durata; ventoDir = att.dir; }
    evento('colpo', { tipo: t });
    att.tipo = null; att.stadio = null;
  }

  // ── a ogni passo di fisica ────────────────────────────────────────────────────────────────────────────────
  // G: { attivo (siamo nella sua tappa e si corre), quota (frazione di tappa fatta), playerPos, playerX, speed, MAX_SPEED, dt, a }
  function passo(dt, G) {
    a = G.a || 0; ultimoPos = G.playerPos;
    if (G.sella) { passoSella(dt, G); return; }
    if (fase === 'sella') esci();
    if (fase === 'fuori') {
      if (G.attivo && !battuto && G.quota >= DJ.quando) entra(G);
      return;
    }
    if (!G.attivo && fase !== 'scappa') { esci(); return; }
    // dove vuole stare: affiancato (si mena) o davanti in fuga, a turni
    piano.t -= dt;
    if (piano.t <= 0 && fase === 'race') {
      piano.tipo = piano.tipo === 'fianco' ? 'scappa' : 'fianco'; piano.t = caso(...DJ.piano);
      gapVoluto = caso(...DJ[piano.tipo]);
      o.targetLat = piano.tipo === 'fianco' ? limit(G.playerX + (Math.random() < 0.5 ? -1 : 1) * 0.95, -0.7, 0.7) : caso(-0.5, 0.5);
    }
    const gap = gapTo(o.pos);
    if (fase === 'scappa') {                                              // battuto: allunga e se ne va
      tFuga += dt; o.speed = Math.min(G.MAX_SPEED * 1.6, o.speed + G.MAX_SPEED * 0.6 * dt);
      if (tFuga > 5) esci();
    } else {
      const voluto = G.speed - (gap - gapVoluto) * 0.8;
      o.speed += (limit(voluto, G.MAX_SPEED * 0.3, G.MAX_SPEED * 1.5) - o.speed) * Math.min(1, dt * 2.2);
    }
    o.prevLat = o.lat; o.lat += (o.targetLat - o.lat) * Math.min(1, dt * 0.9);
    o.prevPos = o.pos; o.pos = avvolgi(o.pos + o.speed * dt);
    // le mosse
    if (fase === 'race') {
      for (const k of ['onda', 'manopole', 'bottone']) orologi[k] -= dt;
      if (!att.tipo && !onda && vento <= 0) {
        // a SMARMELLA 0 l'orologio decide tutto; con la musica onda e bottone li decidono pausa e drop (l'orologio resta di riserva)
        const riserva = a > 0.3 ? 1.6 : 1;
        if (orologi.bottone <= 0 && (a <= 0.5 || orologi.bottone <= -DJ.bottone.ogni)) avvia('bottone');
        else if (orologi.onda * riserva <= 0) avvia('onda', a > 0.3);
        else if (orologi.manopole <= 0) avvia('manopole');
      }
      if (att.tipo) {
        att.t += dt;
        if (att.t >= att.dur && !aspettaBattito) {
          if (att.aTempo && a > 0.3) aspettaBattito = scatta;             // con la musica: il colpo cade sul battito
          else scatta();
        }
      }
    }
    muoviOnda(dt);
    if (vento > 0) vento -= dt;
    if (scosse > 0) scosse = Math.max(0, scosse - dt * 3);
    actor.flash = Math.max(0, actor.flash - dt * 3);
  }
  // l'onda corre verso il giocatore (la distanza da lui cala a `v` al secondo); quando lo passa: parata o colpo
  function muoviOnda(dt) {
    if (!onda) return;
    onda.eta += dt; onda.dist -= onda.verso * onda.v * dt;
    if (!onda.passata && onda.dist * onda.verso <= 0) {
      const C = DJ[onda.grossa ? 'bottone' : 'onda'];
      onda.passata = true;
      evento('onda', { grossa: onda.grossa, danno: C.danno, rallenta: C.rallenta,
                       testo: fase === 'sella' ? (onda.grossa ? 'TAPE LE BOUTON!' : 'MONTE LE BASS!') : (onda.grossa ? 'MAGIA!' : 'BASSI!') });
    }
    if (onda.passata && Math.abs(onda.dist) > 9000) onda = null;
  }

  // ── IN SELLA: un passo di fisica. G.sella = boss.sella() (spicchio, distanza dal collo, posizioni, libero, vivo, lungo) ──
  function passoSella(dt, G) {
    const S = G.sella; ultimaSella = S;
    if (fase !== 'sella') sali(S);
    liberoSella = S.libero;
    if (silenzio > 0) silenzio = Math.max(0, silenzio - dt);
    if (riposo > 0 && (riposo -= dt) <= 0) rimettiPotards();
    if (S.vivo && S.libero && !annunciato) { annunciato = true; evento('sella'); }
    if (!S.vivo) { att.tipo = null; aspettaBattito = null; }
    else {
      orologi.onda -= dt; orologi.bottone -= dt;
      if (!att.tipo && !onda && pronto()) {
        const riserva = a > 0.3 ? 1.6 : 1;                                 // con la musica decidono i bassi e il drop
        if (orologi.bottone <= 0 && (a <= 0.5 || orologi.bottone <= -DJ.sella.bottone.ogni)) avvia('bottone');
        else if (orologi.onda * riserva <= 0) avvia('onda', a > 0.3);
      }
      if (att.tipo) {
        att.t += dt;
        if (att.t >= att.dur && !aspettaBattito) {
          if (att.aTempo && a > 0.3) aspettaBattito = scatta; else scatta();
        }
      }
    }
    muoviOnda(dt);
    actor.flash = Math.max(0, actor.flash - dt * 3);
  }
  function sali(S) {
    esci(); fase = 'sella'; o.state = 'fuori';
    const c = cima(S.nodo);
    sellaGr.position.set(c.x, c.y, 0); sellaGr.scale.setScalar(1 / (S.nodo.scale.x || 1));
    S.nodo.add(sellaGr);
    if (dj) { ruota.add(dj); dj.position.set(0, 0, 0); dj.rotation.y = 0; }
    rimettiPotards(); riposo = 0; silenzio = 0; annunciato = false; yaw = 0;
    orologi.onda = DJ.sella.onda.ogni * 0.6; orologi.bottone = DJ.sella.bottone.ogni * 0.7;
  }
  function scendi() {
    if (sellaGr.parent) sellaGr.parent.remove(sellaGr);
    if (dj) { gruppo.add(dj); dj.rotation.y = Math.PI / 2; }
    if (mixer) mixer.timeScale = 1;
    silenzio = 0; riposo = 0; ultimaSella = null; liberoSella = false;
  }
  function rimettiPotards() {
    girate = 0;
    for (const p of potards) { p.voluto = 0; p.m.color.set(0xff4fb0); p.m.emissive.set(0xff4fb0); }
  }
  // «tourne les petits potards»: un colpo al Boss dato all'altezza del DJ gira una manopola. Restituisce null (non conta)
  // o { girate, di, tutte }; a tutte girate il DJ si blocca («coupe le son»): la pagina stordisce il Boss
  function potard(S) {
    if (fase !== 'sella' || !S || !S.vivo || S.lungo == null || silenzio > 0 || riposo > 0) return null;
    if (Math.abs(S.lungo - S.d) > DJ.sella.zona) return null;
    const p = potards[girate]; if (!p) return null;
    p.voluto = Math.PI * 1.5; p.m.color.set(0x39d5ff); p.m.emissive.set(0x39d5ff); girate++; actor.flash = 1;
    const tutte = girate >= potards.length;
    if (tutte) {
      silenzio = DJ.sella.stordisce; riposo = DJ.sella.riposo; att.tipo = null; aspettaBattito = null;
      orologi.onda = Math.max(orologi.onda, DJ.sella.onda.ogni * 0.5);
    }
    return { girate, di: potards.length, tutte };
  }

  // spinta laterale del vento delle manopole (playerX al secondo), da sommare allo sterzo
  const spintaVento = () => vento > 0 ? ventoDir * DJ.manopole.forza * Math.min(1, vento / 0.4) : 0;
  // il carro fa muro: se il giocatore ci entra, lo scosta di lato
  function muro(playerX) {
    if (fase !== 'race' && fase !== 'scappa') return 0;
    const g = gapTo(o.pos), d = playerX - o.lat;
    if (Math.abs(g) > DJ.carro.profondo * 0.5 + 300 || Math.abs(d) > DJ.carro.mezzoLargo + 0.18) return 0;
    return (Math.sign(d) || 1) * (DJ.carro.mezzoLargo + 0.2 - Math.abs(d));
  }

  function entra(G) {
    fase = 'race'; o.state = 'race'; o.health = DJ.vita; battuto = false; tFuga = 0;
    o.pos = o.prevPos = avvolgi(G.playerPos + 20000); o.lat = o.prevLat = o.targetLat = 0; o.speed = G.speed * 0.75;
    piano = { tipo: 'fianco', t: caso(...DJ.piano) }; gapVoluto = caso(...DJ.fianco);
    Object.assign(orologi, { onda: DJ.onda.ogni * 0.5, manopole: DJ.manopole.ogni * 0.8, bottone: DJ.bottone.ogni * 0.7 });
    gruppo.visible = true; evento('entra');
  }
  function esci() { if (fase === 'sella') scendi(); fase = 'fuori'; o.state = 'fuori'; gruppo.visible = false; onda = null; vento = 0; att.tipo = null; anello.visible = false; }
  // un colpo del giocatore: toglie vita (il VU scende); a zero è battuto
  function ferisci(dmg) {
    if (fase !== 'race') return 0;
    o.health = Math.max(0, o.health - dmg); actor.flash = 1; scosse = 1;
    if (o.health <= 0) { fase = 'scappa'; battuto = true; o.state = 'wipe'; onda = null; vento = 0; att.tipo = null; evento('battuto'); }
    return dmg;
  }
  function azzera() { battuto = false; esci(); }

  // ── a ogni fotogramma: dove si vede ────────────────────────────────────────────────────────────────────────
  const V = new THREE.Vector3();
  function disegna(dt, tempo, giocatore) {
    if (fase === 'fuori') return;
    if (fase === 'sella') {
      // si gira verso il giocatore (nello spazio dello spicchio, che va dove va il Boss)
      const nodo = sellaGr.parent;
      if (nodo && giocatore) {
        V.copy(giocatore); nodo.worldToLocal(V);
        const voluto = Math.atan2(-(V.z - sellaGr.position.z), V.x - sellaGr.position.x);
        yaw += Math.atan2(Math.sin(voluto - yaw), Math.cos(voluto - yaw)) * Math.min(1, dt * 4); ruota.rotation.y = yaw;
      }
      for (const p of potards) { p.angolo += (p.voluto - p.angolo) * Math.min(1, dt * 10); p.k.rotation.x = p.angolo; }
      if (mixer) mixer.timeScale = silenzio > 0 ? 0 : 1;                // «coupe le son»: resta di sasso
    } else {
      posToWorld(o.pos, o.lat, P, L);
      gruppo.position.copy(P);
      gruppo.position.x += Math.sin(tempo * 40) * 30 * scosse * scossaDir;
      gruppo.rotation.set(0, L.heading, 0);
      if (dj) { dj.position.copy(pedana); dj.position.y = quotaPedana; }               // sulla pedana del carro
    }
    if (dj) {
      if (mixer) mixer.update(dt);
      dj.traverse(m => { if (m.isMesh && m.material.emissive) m.material.emissive.setRGB(actor.flash * 0.6, actor.flash * 0.2, actor.flash * 0.4); });
    }
    // l'onda: un anello che attraversa la strada e si allarga
    if (onda) {
      posToWorld(ultimoPos + onda.dist, 0, P, L);
      anello.position.set(P.x, P.y + 600, P.z); anello.rotation.set(0, L.heading, 0);
      const k = (onda.grossa ? 1.25 : 1) * (0.6 + Math.min(1, onda.eta * 2) * 0.4);
      anello.scale.set(k, k * 0.45, k); matOnda.color.set(onda.grossa ? 0xffe14f : 0xff4fb0);
      matOnda.opacity = onda.passata ? Math.max(0, 0.7 - (onda.eta % 10) * 0.6) : 0.75; anello.visible = true;
    } else anello.visible = false;
  }

  return {
    o, passo, disegna, ferisci, muro, azzera, spintaVento, potard, DJ,
    get inSella() { return fase === 'sella'; },
    // in sella: quanto deve aprire la bocca il coccodrillo («coupe le bass»: si spalanca durante l'avviso e resta aperta
    // finché i bassi non tornano; al colpo torna 0 e la bocca si chiude di scatto)
    get bocca() {
      if (fase !== 'sella' || silenzio > 0 || (att.tipo !== 'onda' && att.tipo !== 'bottone')) return 0;
      return aspettaBattito ? 1 : Math.min(1, att.t / (att.dur * 0.7));
    },
    // per l'HUD del Boss: le manopole girate (riposo = dopo il «coupe le son» non si girano per un po')
    get potards() { return fase === 'sella' ? { girate, di: potards.length, riposo: riposo > 0 } : null; },
    get attivo() { return fase === 'race' || fase === 'scappa'; },
    get attaccabile() { return fase === 'race'; },
    // per il pilota automatico: un'onda sta per partire o è in volo e non è ancora passata → para
    get minaccia() { return (att.tipo === 'onda' || att.tipo === 'bottone') && att.t > att.dur - 0.6 || (!!onda && !onda.passata); },
    get vita() { return o.health / DJ.vita; },
    get pronto() { return pronti >= 2; },
    // per l'HUD: la mossa annunciata
    get avviso() {
      if (fase === 'sella') return { onda: { testo: 'COUPE LE BASS', lato: 0, parabile: true, consiglio: 'PARA QUANDO TORNANO' },
                                     bottone: { testo: 'TAPE LE BOUTON', lato: 0, parabile: true, consiglio: 'PARA AL DROP' } }[att.tipo] || null;
      if (!att.tipo) return vento > 0 ? { testo: 'MANOPOLINE', lato: ventoDir, parabile: false, consiglio: 'TIENI LA STRADA' } : null;
      return { onda: { testo: 'METTI I BASSI', lato: 0, parabile: true, consiglio: 'PARA A TEMPO' },
               manopole: { testo: 'GIRA LE MANOPOLINE', lato: att.dir, parabile: false, consiglio: 'TIENI LA STRADA' },
               bottone: { testo: 'BOTTONE DELLA MAGIA', lato: 0, parabile: true, consiglio: 'PARA AL DROP' } }[att.tipo];
    },
    get stato() { return { fase, piano: { ...piano }, att: { ...att }, onda: onda && { ...onda }, vento, vita: o.health, gap: Math.round(gapTo(o.pos)),
                           girate, silenzio, riposo, orologi: { ...orologi } }; },
    // per le prove: una mossa a comando
    prova(tipo) { if (fase === 'race' || fase === 'sella') avvia(tipo); },
  };
}
