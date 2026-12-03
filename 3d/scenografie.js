// SCENOGRAFIE — gli oggetti presi dalle canzoni del live, uno per tappa: le tappe diventano «tematiche»
// (vedi assets/live/canzoni-e-tappe.md; i modelli vengono da Tripo + Blender, tools/tripo/LEGGIMI.md).
//
//   piazzaScenografie()  decide DOVE, subito all'avvio (prima degli alberi, che devono girarci attorno):
//                        stesse regole di gher, ovoo e branchi — mai in strada né nei fiumi, alberi ed erba lontani
//   creaScenografie()    carica i modelli in sottofondo (il gioco parte comunque) e li disegna:
//                        UN InstancedMesh per modello, quindi una chiamata di disegno per modello, quante che siano le copie
//
// Quasi tutto è scenografia. Le regole di gioco arrivano una alla volta: la prima è lo STERCO in pista nella tappa 3,
// che rallenta chi lo pesta (il gioco chiama calpesta() e il pilota automatico legge ostacoli()); la seconda è il VAPORE dei
// geyser nella tappa 9, che spinge chi ci passa dentro mentre eruttano (vapore(), corsiaVapore()); la terza sono le STRETTOIE
// di transenne nei cantieri della tappa 4, da fare a zig-zag (urtaTransenna(), e i punti in ostacoli() per il pilota).
// La quarta sono i TRAMPOLINI della tappa 10: stanno SULLA strada con una rampa di cartone dietro; qui si piazzano e si
// disegnano, il tuffo (rampa, volo, bomba e panciata) lo fa 3d/tuffo.js con i dati di `tuffi`.
//
// FESTA: ballano a tempo con la quantità `a` = centralina.v['mondo.scenografie'] (0 a «Diretta», 1 ad «APRI TUTTO»).
// Ogni movimento a tempo è moltiplicato per `a`: a SMARMELLA 0 nessuno batte (regola del livello 0). Quello che si muove
// anche a 0 è ambiente e non segue la musica: le mongolfiere ondeggiano piano e decollano quando arrivi.
//
// Tappa per tappa (indici da 0):
//   0 Kherlen · Mongolfiero            mongolfiere: 3 a terra sulla riva che decollano, gruppetti in cielo sempre più alti
//   1 Onon · Hanno fallito             scivoli sulle rive vicino ai due ponti, con lo scivolo verso l'acqua
//   2 Burkhan Khaldun · Odore…         mucchi di sterco sul ciglio
//   3 Tuul · Cantiere                  cantieri: ruspe e file di transenne gialle e nere lungo la strada
//   4 Khustai · Stalla alla messicana  stalle accanto ai branchi di cavalli selvaggi
//   5 Dune · Bulloncino                bulloni piantati nella sabbia, storti, mezzi sepolti
//   6 Orkhon · Pluriball               (c'è già il pluriball)
//   7 Cascate · Il segreto del rap     ventilatori giganti a coppie, uno per lato, verso la strada
//   8 Khangai · Quindi se è come…      geyser fra la strada e il torrente
//   9 Khar Balgas · Il tuffo           trampolini SULLA strada, l'asse in avanti, con la rampa di cartone dietro (il tuffo)
//  10 Erdene Zuu · Diggiei             torri di casse a coppie, come un impianto da festival, più fitte verso la fine
//  11 Karakorum · Tronçonneuse         (la motosega è un'arma: va in 3d/armi.js)

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function rng(seme) { let s = (seme * 2654435761) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const M_UNITA = 800;                          // 1 m = 800 unità di gioco (i GLB di tools/tripo sono in metri veri)

// i modelli. fronte = dove guarda il davanti del modello (angolo attorno alla verticale, 0 = +Z del glTF):
// serve a girarlo verso la strada. raggio = ingombro a terra in metri (alberi ed erba stanno fuori).
// ballo (festa, tutto moltiplicato per `a`):
//   salto m (saltello sul battito) · schiaccia (squash sulla cassa) · beccheggio rad (il muso si alza sul battito)
//   vite (gira come una vite, un quarto di giro a battito, verso alternato per copia) · brandeggio rad (oscilla destra-sinistra)
//   pompa (si gonfia coi bassi) · giro (giro su se stesso al drop)
export const MODELLI = {
  mongolfiera: { url: 'assets/models/mongolfiera/mongolfiera.glb', cielo: 0.45, ombra: true, nebbia: 2.2, raggio: 8,
                 ballo: { salto: 2.2, schiaccia: 0.05, giro: 1 } },
  scivolo:     { url: 'assets/models/scivolo/scivolo.glb', fronte: Math.PI / 2, raggio: 2.6, ballo: { salto: 0.35, schiaccia: 0.1 } },
  sterco:      { url: 'assets/models/sterco/sterco.glb', raggio: 0.6, ballo: { salto: 0.12, schiaccia: 0.28 } },
  ruspa:       { url: 'assets/models/ruspa/ruspa.glb', cielo: 0.4, raggio: 3, ballo: { salto: 0.25, beccheggio: 0.14 } },
  stalla:      { url: 'assets/models/stalla/stalla.glb', raggio: 3.2, ballo: { schiaccia: 0.07, salto: 0.1 } },
  bullone:     { url: 'assets/models/bullone/bullone.glb', cielo: 0.4, raggio: 0.9, ballo: { vite: 1, salto: 0.3 } },
  ventilatore: { url: 'assets/models/ventilatore/ventilatore.glb', raggio: 1.4, ballo: { brandeggio: 0.7, schiaccia: 0.05 } },
  geyser:      { url: 'assets/models/geyser/geyser.glb', raggio: 1.6, ballo: { pompa: 0.3 } },
  // trampolino e rampa stanno sulla strada e ci si corre sopra: non ballano (la rampa del tuffo è ferma, sennò i piedi non tornano)
  trampolino:  { url: 'assets/models/trampolino/trampolino.glb', fronte: -Math.PI / 2, raggio: 1.8, ombra: true, ballo: {} },
  rampa:       { codice: true, raggio: 2, ombra: true, ballo: {} },                 // fatta qui sotto, niente GLB
  casse:       { url: 'assets/models/casse/casse.glb', fronte: Math.PI / 4, raggio: 0.9, ballo: { schiaccia: 0.14 } },
  transenna:   { codice: true, raggio: 1.1, ballo: { salto: 0.18 } },             // fatta qui sotto, niente GLB
};

// ── TAPPA 1: le mongolfiere ──
// (prima prova, 2 dic 2026: 11 palloni singoli fino a 28 larghezze di lato e 62 m di quota stavano nella foschia, pallidi
//  e lontani; a gruppetti di 2-3, più vicini alla strada e più bassi si vedono dalla camera di gioco)
export const MONGOLFIERE = {
  terra: { n: 3, da: 0.015, a: 0.09, lat: [8.5, 13] },
  cielo: { gruppi: 8, perGruppo: [2, 3], da: 0.05, a: 0.95, quota: [12, 42], sparse: 14, lat: [4, 14], sopraStrada: 30 },
  decollo: { prima: 160, durata: 28, quota: 34 },       // segmenti prima del giocatore, secondi, metri
  ondeggia: { m: 1.4, periodo: 9 },                     // su e giù lento (ambiente, non musica), metri e secondi
};

// ── TAPPA 3: lo sterco IN PISTA (la prima regola di gioco: «pesti una merda, eccomi buongiorno») ──
// pestarne uno rallenta (la velocità × rallenta) e lo schiaccia; il pilota automatico li schiva (ostacoli()).
// mai in mezzo alla corsia: al centro il cavallo lo copre fino all'ultimo (foto del 2 dic 2026), di lato si vede arrivare
export const STERCO = { inPista: 20, lat: [0.3, 0.85], distanza: 30, rallenta: 0.55, presa: 650, larghezza: 0.3, scala: [1.2, 1.6] };

// ── TAPPA 9: il VAPORE dei geyser (seconda regola: «l'acqua che bolle e che mi fa andare veloce») ──
// ogni geyser erutta a cicli (borbotta, poi spara il vapore sulla metà di strada dal suo lato); chi ci passa dentro
// mentre erutta prende una spinta. Il ciclo è AMBIENTE, non musica: non batte a tempo (regola del livello 0).
//   periodo / borbotta / erutta  secondi del ciclo · zona: quanti segmenti attorno al geyser e da che corsia a che corsia
//   spinta: per quanti secondi, quanto in più di velocità massima (frazione), quanto più forte si accelera
// (prima prova: periodo 9 ed eruzione 3,8 s = la spinta valeva un terzo del ciclo, si prendeva per caso: 2 su 5 col pilota)
export const GEYSER = { periodo: 7.5, borbotta: 1.2, erutta: 4.5, attivo: 0.15, zona: { segs: 10, lat: [0.1, 1.1] },
                        spinta: { secondi: 2.6, piuVelocita: 0.3, accel: 1.8, sfuma: 0.8 }, vista: 70000, pool: 90 };

// ── TAPPA 4: le STRETTOIE di transenne (terza regola: i lavori in corso, nemici di chi ha fretta — è la tappa contro il tempo) ──
// in ogni cantiere `file` file di transenne messe di traverso sulla strada, alternate di lato: ognuna chiude la strada da un
// bordo (copre[1], dentro la banchina) fino a poco oltre il centro (copre[0] < 0), quindi si passa solo a zig-zag. Distanza fra le file in
// segmenti: a tutta si sterza di ~2 corsie al secondo, 60 segmenti (1 s) bastano per cambiare lato senza frenare.
// Urtarne una la butta giù e rallenta (velocità × rallenta), una volta per fila.
// (prove del 3 dic 2026: a 45 segmenti il pilota prendeva la terza fila, 2 su 9; lasciando libero il centro (0,15) chi
//  andava dritto passava senza sterzare. Ora 60 segmenti e ogni fila chiude anche il centro, fino a 0,1 oltre la metà)
export const TRANSENNE = { file: 3, distanza: 60, primo: 40, copre: [-0.1, 2.3], rallenta: 0.6, presa: 450, margine: 0.12, cade: 0.35 };

// ── TAPPA 10: i TRAMPOLINI sulla strada (quarta regola: «mi tuffo nella ghiaia», «la bomba e la panciata») ──
// Il modello di Tripo (in metri, prima della scala) è una torretta col retro a x = +1,55 (la scaletta), la cima a 1,80 m fino a
// x ≈ +0,2, e l'asse che sporge fino a x = −1,55 salendo a 1,94 m in punta (misurato sui vertici il 3 dic 2026). Girato con −X in
// avanti lungo la pista; dietro, una rampa di cartone dal suolo alla cima della torretta.
//   n quanti · da/a frazioni della tappa · lat da che parte (alternati) · scala del modello · rampa lunghezza in unità di gioco
//   dorso/cima/punta/asseH misure del modello (m): retro della cima, quota della cima, punta dell'asse, quota della punta
//   largo mezza larghezza di rampa e torretta in corsie (playerX)
export const TRAMPOLINI = { n: 8, da: 0.08, a: 0.92, lat: 0.55, scala: 1.5, rampa: 8000, dorso: 1.2, cima: 1.80, punta: 1.55, asseH: 1.94, largo: 0.26 };

export function piazzaScenografie({ SEGMENT_LENGTH, ROAD_WIDTH, tappaInizio, posToWorld, groundAt, roadDist, libero, occupa, fiumeAl,
                                    branchi = [] }) {
  const P = new THREE.Vector3(), C = new THREE.Vector3(), pezzi = [], scarti = {}, strettoie = [], tuffi = [];
  const scarta = (perche) => { scarti[perche] = (scarti[perche] || 0) + 1; };
  const pendenza = (x, z) => Math.hypot(groundAt(x + 600, z) - groundAt(x - 600, z), groundAt(x, z + 600) - groundAt(x, z - 600)) / 1200;
  const tappa = k => ({ i0: tappaInizio[k] / SEGMENT_LENGTH, i1: tappaInizio[k + 1] / SEGMENT_LENGTH, L: (tappaInizio[k + 1] - tappaInizio[k]) / SEGMENT_LENGTH });
  // verso la strada: l'angolo che porta il «fronte» del modello a guardare il centro strada allo stesso segmento
  const versoStrada = (seg, x, z, fronte = 0) => { posToWorld(seg * SEGMENT_LENGTH, 0, C); return Math.atan2(C.x - x, C.z - z) - fronte; };
  const ingombro = m => MODELLI[m].raggio * M_UNITA;
  // la quota del suolo vista: sulla banchina quella della strada, sulla scarpata a scendere, poi il terreno (come l'erba)
  const suolo = (P, lat) => { const a = Math.abs(lat); return a <= 2.4 ? P.y : Math.max(groundAt(P.x, P.z), P.y - 300 - (a - 2.4) / 1.6 * 1200); };

  // prova a mettere un pezzo: controlli comuni, poi lo registra e allontana alberi ed erba
  function metti(modello, seg, lat, { r, guarda = false, yaw, s = 1, affondo = 0, inclina = 0, strada, pend = 0.35, extra = {} }) {
    if (!libero(seg, lat)) { scarta(modello + ':libero'); return false; }
    posToWorld(seg * SEGMENT_LENGTH, lat, P);
    if (roadDist(P.x, P.z) < (strada ?? ingombro(modello) * s + 2200)) { scarta(modello + ':strada'); return false; }
    if (pendenza(P.x, P.z) > pend) { scarta(modello + ':pendenza'); return false; }
    const fronte = MODELLI[modello].fronte || 0;
    pezzi.push({ modello, seg, x: P.x, y: suolo(P, lat) - 40 - affondo * M_UNITA * s, z: P.z, quota: 0,
                 yaw: guarda ? versoStrada(seg, P.x, P.z, fronte) + (r() - 0.5) * 0.35 : (yaw ?? r() * 6.283),
                 s, ph: r() * 6.283, verso: r() < 0.5 ? -1 : 1, inclina, inclinaDir: r() * 6.283, lat, pos: seg * SEGMENT_LENGTH, ...extra });
    const raggioLat = ingombro(modello) * s / ROAD_WIDTH + 0.4;
    occupa(seg, lat, raggioLat, Math.ceil(ingombro(modello) * s / SEGMENT_LENGTH) + 6);
    return true;
  }
  // sparsi lungo la tappa k: n pezzi fra le frazioni da…a, a una distanza laterale fra lat[0] e lat[1], tutti e due i lati
  function sparsi(k, modello, n, { seme, da = 0.03, a = 0.97, lat, scala = [1, 1], ...op }) {
    const r = rng(seme), { i0, L } = tappa(k);
    for (let q = 0, messi = 0; q < n * 25 && messi < n; q++) {
      const f = da + (a - da) * (op.densita ? Math.pow(r(), op.densita) : r());
      const seg = Math.floor(i0 + f * L), lt = (r() < 0.5 ? -1 : 1) * (lat[0] + r() * (lat[1] - lat[0]));
      const s = scala[0] + r() * (scala[1] - scala[0]);
      if (metti(modello, seg, lt, { r, s, ...op, affondo: op.affondo ? op.affondo * r() : 0, inclina: op.inclina ? op.inclina * r() : 0 })) messi++;
    }
  }

  // ── 0 · Kherlen: mongolfiere ──
  {
    const r = rng(1311), { i0, L } = tappa(0), M = MONGOLFIERE;
    // a terra, sulla riva: dall'altra parte del fiume rispetto alla strada se il fiume c'è, se no dove capita
    for (let q = 0, messe = 0; q < 200 && messe < M.terra.n; q++) {
      const f = M.terra.da + (M.terra.a - M.terra.da) * (messe + r()) / M.terra.n;
      const seg = Math.floor(i0 + f * L), fi = fiumeAl(seg);
      const lato = fi ? Math.sign(fi.lat) : (r() < 0.5 ? -1 : 1);
      const lat = lato * (M.terra.lat[0] + r() * (M.terra.lat[1] - M.terra.lat[0]));
      if (metti('mongolfiera', seg, lat, { r, s: 0.9 + r() * 0.2, strada: 9500, pend: 0.25, extra: { decolla: true } })) messe++;
    }
    // in cielo, a gruppetti: sempre più alte lungo la tappa; sopra la strada solo se già alte (non davanti alla camera)
    for (let g = 0; g < M.cielo.gruppi; g++) {
      const f = M.cielo.da + (M.cielo.a - M.cielo.da) * (g + 0.2 + r() * 0.6) / M.cielo.gruppi;
      const segG = i0 + f * L, latG = (r() < 0.5 ? -1 : 1) * (M.cielo.lat[0] + r() * (M.cielo.lat[1] - M.cielo.lat[0]));
      const n = M.cielo.perGruppo[0] + Math.floor(r() * (M.cielo.perGruppo[1] - M.cielo.perGruppo[0] + 1));
      for (let k = 0; k < n; k++) {
        const seg = Math.floor(segG + (r() - 0.5) * 140), lat = latG + (r() - 0.5) * 7;
        let quota = M.cielo.quota[0] + f * (M.cielo.quota[1] - M.cielo.quota[0]) + (r() - 0.5) * M.cielo.sparse;
        if (Math.abs(lat) < 3) quota = Math.max(quota, M.cielo.sopraStrada);
        posToWorld(seg * SEGMENT_LENGTH, lat, P);
        pezzi.push({ modello: 'mongolfiera', seg, x: P.x, y: Math.max(groundAt(P.x, P.z), P.y), z: P.z, quota: Math.max(10, quota),
                     decolla: false, yaw: r() * 6.283, s: 0.85 + r() * 0.3, ph: r() * 6.283, verso: r() < 0.5 ? -1 : 1, inclina: 0 });
      }
    }
  }

  // ── 1 · Onon: scivoli sulle rive vicino ai ponti, con lo scivolo verso l'acqua ──
  {
    const r = rng(2202), { i0, i1 } = tappa(1), ponti = [];
    for (let seg = Math.ceil(i0); seg < i1 - 1; seg++) {
      const a = fiumeAl(seg), b = fiumeAl(seg + 1);
      if (a && b && Math.sign(a.lat) !== Math.sign(b.lat)) ponti.push(seg);
    }
    for (const p of ponti) for (const verso of [-1, 1]) {
      for (let q = 0, messi = 0; q < 40 && messi < 2; q++) {
        const seg = Math.floor(p + verso * (45 + r() * 110)), f = fiumeAl(seg);
        if (!f) continue;
        const lato = Math.sign(f.lat), dentro = f.lat - lato * (f.mezza / ROAD_WIDTH + 1.0), fuori = f.lat + lato * (f.mezza / ROAD_WIDTH + 1.0);
        const lat = Math.abs(dentro) > 3.3 && r() < 0.6 ? dentro : fuori;
        posToWorld(seg * SEGMENT_LENGTH, f.lat, C);                     // lo scivolo scende verso l'acqua
        posToWorld(seg * SEGMENT_LENGTH, lat, P);
        const yaw = Math.atan2(C.x - P.x, C.z - P.z) - MODELLI.scivolo.fronte + (r() - 0.5) * 0.5;
        if (metti('scivolo', seg, lat, { r, yaw, s: 0.9 + r() * 0.3 })) messi++;
      }
    }
  }

  // ── 2 · Burkhan Khaldun: mucchi di sterco sul ciglio ──
  sparsi(2, 'sterco', 42, { seme: 3303, lat: [2.65, 3.4], scala: [1.6, 2.8], strada: 0, pend: 0.7 });
  {                                   // e in pista, sulla strada: questi si pestano (pos = posizione lungo pista, lat = corsia)
    const r = rng(3304), { i0, L } = tappa(2);
    let ultimo = -1e9;
    for (let q = 0, messi = 0; q < 400 && messi < STERCO.inPista; q++) {
      const seg = Math.floor(i0 + L * (0.06 + 0.9 * (messi + r()) / STERCO.inPista));
      if (seg - ultimo < STERCO.distanza) continue;
      const lat = (r() < 0.5 ? -1 : 1) * (STERCO.lat[0] + r() * (STERCO.lat[1] - STERCO.lat[0]));
      posToWorld(seg * SEGMENT_LENGTH, lat, P);
      pezzi.push({ modello: 'sterco', seg, x: P.x, y: P.y - 10, z: P.z, quota: 0, yaw: r() * 6.283, s: STERCO.scala[0] + r() * (STERCO.scala[1] - STERCO.scala[0]),
                   ph: r() * 6.283, verso: 1, inclina: 0, pista: true, pos: seg * SEGMENT_LENGTH, lat });
      ultimo = seg; messi++;
    }
  }

  // ── 3 · Tuul: cantieri con ruspe e transenne ──
  {
    const r = rng(4404), { i0, L } = tappa(3);
    for (let c = 0; c < 4; c++) {
      const segC = Math.floor(i0 + L * (0.12 + c * 0.24 + r() * 0.06)), lato = r() < 0.5 ? -1 : 1;
      // una fila di transenne lungo il ciglio, parallele alla strada
      const h = {};
      for (let t = 0; t < 9; t++) {
        const seg = segC - 24 + t * 6;
        posToWorld(seg * SEGMENT_LENGTH, lato * 2.2, P, h);       // sulla banchina, dentro i pali: si vedono (oltre, l'erba le copre)
        pezzi.push({ modello: 'transenna', seg, x: P.x, y: P.y - 20, z: P.z, quota: 0, yaw: h.heading - Math.PI / 2,
                     s: 1, ph: t * 0.4, verso: 1, inclina: 0 });
      }
      // due ruspe dietro le transenne, verso la strada
      for (let q = 0, messe = 0; q < 60 && messe < 2; q++) {
        const seg = segC + (messe ? 10 : -14) + Math.floor((r() - 0.5) * 30), lat = lato * (3.9 + r() * 2.5);
        if (metti('ruspa', seg, lat, { r, guarda: true, s: 1.05 + r() * 0.2, strada: 1500, pend: 0.45 })) messe++;
      }
      // la strettoia: file di transenne di traverso, alternate (la prima dal lato del cantiere)
      for (let f = 0; f < TRANSENNE.file; f++) {
        const seg = segC + TRANSENNE.primo + f * TRANSENNE.distanza, verso = f % 2 ? -lato : lato;
        const [a, b] = TRANSENNE.copre, n = Math.ceil((b - a) / 0.5), fila = { pos: seg * SEGMENT_LENGTH, lato: verso, da: a, a: b, colpita: false, pezzi: [] };
        posToWorld(seg * SEGMENT_LENGTH, 0, P, h);
        for (let t = 0; t < n; t++) {
          const lat = verso * (a + (t + 0.5) * (b - a) / n);
          posToWorld(seg * SEGMENT_LENGTH, lat, P);
          const pz = { modello: 'transenna', seg, x: P.x, y: P.y - 20, z: P.z, quota: 0, yaw: h.heading + (r() - 0.5) * 0.12,
                       s: 1, ph: t * 0.4, verso: 1, inclina: 0, lat, fila };
          fila.pezzi.push(pz); pezzi.push(pz);
        }
        strettoie.push(fila);
      }
    }
  }

  // ── 4 · Khustai: stalle accanto ai branchi di cavalli selvaggi ──
  {
    const r = rng(5505), { i0, i1 } = tappa(4);
    const cavalli = branchi.filter(b => b.specie === 'cavallo' && b.seg > i0 && b.seg < i1);
    let messe = 0;
    for (const b of cavalli) {
      if (messe >= 4) break;
      const lato = Math.sign(b.lat) || 1;
      for (let q = 0; q < 8; q++) {
        const seg = Math.floor(b.seg + (r() - 0.5) * 50), lat = b.lat + lato * (b.raggio / ROAD_WIDTH + 1.6 + r() * 1.5);
        if (metti('stalla', seg, lat, { r, guarda: true, s: 0.9 + r() * 0.15, pend: 0.3 })) { messe++; break; }
      }
    }
    sparsi(4, 'stalla', 6 - messe, { seme: 5506, lat: [3.6, 5.5], guarda: true, scala: [0.95, 1.1], pend: 0.35, strada: 1800 });
  }

  // ── 5 · Dune: bulloni piantati nella sabbia, storti, mezzi sepolti ──
  sparsi(5, 'bullone', 30, { seme: 6606, lat: [2.9, 8], scala: [0.8, 2.0], affondo: 0.35, inclina: 0.3, pend: 0.7, strada: 1200 });

  // ── 7 · Cascate: ventilatori giganti a coppie, uno per lato ──
  {
    const r = rng(8808), { i0, L } = tappa(7);
    for (let c = 0; c < 9; c++) {
      const seg = Math.floor(i0 + L * (0.06 + c * 0.105 + r() * 0.03));
      for (const lato of [-1, 1]) for (let q = 0; q < 6; q++)
        if (metti('ventilatore', seg + Math.floor((r() - 0.5) * 14), lato * (2.9 + r() * 0.7), { r, guarda: true, s: 0.95 + r() * 0.15, pend: 0.9, strada: 1500 })) break;
    }
  }

  // ── 8 · Khangai: geyser fra la strada e il torrente (oltre la riva lontana il bosco li nascondeva) ──
  sparsi(8, 'geyser', 10, { seme: 9909, da: 0.06, a: 0.94, lat: [2.9, 4.3], scala: [1.3, 2.0], pend: 0.7, strada: 1500 });
  {                                   // il ciclo di ogni geyser (sfasato), il suo lato, la direzione della strada, la bocca
    const r = rng(9910);
    for (const p of pezzi) if (p.modello === 'geyser') {
      posToWorld(p.seg * SEGMENT_LENGTH, 0, C);
      const dx = C.x - p.x, dz = C.z - p.z, l = Math.hypot(dx, dz) || 1;
      Object.assign(p, { ciclo: r() * GEYSER.periodo, lato: Math.sign(p.lat), rx: dx / l, rz: dz / l, dist: l, bocca: 1.25 * p.s * M_UNITA, ultima: -1 });
    }
  }

  // ── 9 · Khar Balgas: trampolini SULLA strada, alternati di lato, con la rampa dietro (prima stavano sul ciglio, decorativi) ──
  {
    const T = TRAMPOLINI, { i0, L } = tappa(9), k = T.scala * M_UNITA, h = {};
    for (let i = 0; i < T.n; i++) {
      const seg = Math.floor(i0 + L * (T.da + (T.a - T.da) * i / (T.n - 1))), lat = (i % 2 ? -1 : 1) * T.lat;
      const pos0 = seg * SEGMENT_LENGTH, fondo = pos0 - T.dorso * k;       // l'origine del modello; dove la rampa tocca la cima
      posToWorld(pos0, lat, P, h);
      pezzi.push({ modello: 'trampolino', seg, x: P.x, y: P.y - 20, z: P.z, quota: 0, yaw: h.heading + Math.PI / 2, s: T.scala,
                   ph: 0, verso: 1, inclina: 0, lat, pos: pos0 });
      posToWorld(fondo, lat, P, h);
      pezzi.push({ modello: 'rampa', seg: Math.floor(fondo / SEGMENT_LENGTH), x: P.x, y: P.y - 20, z: P.z, quota: 0, yaw: h.heading + Math.PI / 2, s: 1,
                   ph: 0, verso: 1, inclina: 0, lat, pos: fondo });
      // per 3d/tuffo.js: posizioni lungo la pista (inizio rampa, cima, origine, punta) e quote (unità di gioco)
      tuffi.push({ lat, largo: T.largo, inizio: fondo - T.rampa, fondo, pos0, punta: pos0 + T.punta * k, cima: T.cima * k, asse: T.asseH * k });
    }
  }

  // ── 10 · Erdene Zuu: torri di casse a coppie, più fitte verso la fine (verso Karakorum) ──
  {
    const r = rng(1111), { i0, L } = tappa(10);
    for (let f = 0.05; f < 0.97; f += 0.11 - 0.07 * f) {
      const seg = Math.floor(i0 + L * f);
      for (const lato of [-1, 1]) for (let q = 0; q < 5; q++)
        if (metti('casse', seg + Math.floor((r() - 0.5) * 8), lato * (2.8 + r() * 0.5), { r, guarda: true, s: 1 + r() * 0.3, pend: 0.7, strada: 1100 })) break;
    }
  }

  pezzi.sort((a, b) => a.seg - b.seg);
  const conta = {}; for (const p of pezzi) conta[p.modello] = (conta[p.modello] || 0) + 1;
  return { pezzi, scarti, conta, strettoie, tuffi };
}

// la rampa del tuffo, fatta di scatole di cartone: un piano inclinato su gambe, con le stecche scure di traverso.
// In metri; l'estremo alto sta in x = 0 (contro la cima del trampolino), quello basso in x = +lunga (dietro, lungo la pista).
function geometriaRampa(lunga, alta, larga) {
  const pezzo = (w, h, d, hex, rot, x, y, z) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); if (rot) g.rotateZ(rot); g.translate(x, y, z);
    const c = new THREE.Color(hex), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); return g;
  };
  const parti = [], ang = -Math.atan2(alta, lunga), L = Math.hypot(lunga, alta), sp = 0.16;
  // il piano: il suo lato di sopra è la linea da (lunga, 0) a (0, alta), dove corre il cavallo (abbassato di mezzo spessore)
  parti.push(pezzo(L, sp, larga, '#c49462', ang, lunga / 2, alta / 2 - sp / 2, 0));
  // le stecche: strisce scure di traverso ogni 0,9 m, e il nastro da pacchi lungo i bordi
  for (let d = 0.6; d < L - 0.3; d += 0.9) {
    const x = lunga - d * Math.cos(ang), y = d * Math.sin(-ang);
    parti.push(pezzo(0.14, 0.03, larga * 0.98, '#7a5230', ang, x, y + 0.005, 0));
  }
  for (const z of [-1, 1]) parti.push(pezzo(L, 0.035, 0.12, '#dccca4', ang, lunga / 2, alta / 2 + 0.005, z * (larga / 2 - 0.08)));
  // le gambe: scatole sotto il piano, alte quanto serve
  for (const f of [0.18, 0.42, 0.66, 0.88]) {
    const x = lunga * (1 - f), hg = alta * f - sp;
    if (hg < 0.15) continue;
    for (const z of [-1, 1]) parti.push(pezzo(0.22, hg, 0.22, '#9a7048', 0, x, hg / 2, z * (larga / 2 - 0.15)));
    parti.push(pezzo(0.12, 0.12, larga - 0.3, '#8a6238', 0, x, hg * 0.55, 0));
  }
  // la testa: un muretto di cartone contro la torretta, che chiude lo spazio sotto la cima
  parti.push(pezzo(0.2, alta - sp, larga, '#a87a4c', 0, 0.1, (alta - sp) / 2, 0));
  return mergeGeometries(parti);
}

// la transenna da cantiere, fatta di scatole: asse a strisce gialle e nere su due gambe (metri, poi scalata come i GLB)
function geometriaTransenna() {
  const pezzo = (w, h, d, x, y, z, hex) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, y, z);
    const c = new THREE.Color(hex), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); return g;
  };
  const parti = [];
  for (let i = 0; i < 8; i++) parti.push(pezzo(0.25, 0.26, 0.05, -0.875 + i * 0.25, 0.92, 0, i % 2 ? '#1c1c1c' : '#f2c230'));
  for (const x of [-0.85, 0.85]) {
    parti.push(pezzo(0.07, 1.05, 0.07, x, 0.525, 0, '#d9d2c3'));
    parti.push(pezzo(0.12, 0.06, 0.55, x, 0.03, 0, '#2a2a2a'));
  }
  return mergeGeometries(parti);
}

export function creaScenografie({ scene, posizione }) {
  const { pezzi, strettoie = [] } = posizione;
  const meshes = {}, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3();
  const su = new THREE.Vector3(0, 1, 0), asse = new THREE.Vector3(), asseBecc = new THREE.Vector3(), asseX = new THREE.Vector3(1, 0, 0);
  let pronto = false, spenta = false;
  const decollo = new Map();                  // pezzo → istante del decollo (s)
  const MG = MONGOLFIERE;

  function aggiungi(nome, geo, mat) {
    const lista = pezzi.filter(p => p.modello === nome);
    const m = new THREE.InstancedMesh(geo, mat, lista.length);
    m.castShadow = !!MODELLI[nome].ombra; m.receiveShadow = false;
    m.name = 'scenografia-' + nome; m.lista = lista; m.cfg = MODELLI[nome]; m.aRiposo = false;   // al primo giro si mette in posa
    meshes[nome] = m; if (!spenta) scene.add(m);          // la posa la prende al primo aggiorna() del gioco (aRiposo = false)
  }
  // la rampa del tuffo subito, in metri: lunga quanto TRAMPOLINI.rampa, alta fino alla cima della torretta, larga come lei
  if (pezzi.some(p => p.modello === 'rampa')) {
    const T = TRAMPOLINI, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
    mat.envMapIntensity = 0.35; mat.userData.iblDosato = true;
    aggiungi('rampa', geometriaRampa(T.rampa / M_UNITA, T.cima * T.scala, T.largo * 2 * 3000 / M_UNITA), mat);   // 3000 = ROAD_WIDTH
  }
  // la transenna subito, i modelli in sottofondo
  if (pezzi.some(p => p.modello === 'transenna')) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    mat.envMapIntensity = 0.35; mat.userData.iblDosato = true;
    aggiungi('transenna', geometriaTransenna(), mat);
  }
  const loader = new GLTFLoader();
  const nomi = [...new Set(pezzi.map(p => p.modello))].filter(n => !MODELLI[n].codice);
  Promise.all(nomi.map(n => loader.loadAsync(MODELLI[n].url).then(g => [n, g]).catch(e => { console.warn('scenografia mancante:', n, e.message); return null; })))
    .then(coppie => {
      for (const c of coppie) {
        if (!c) continue;
        const [nome, gltf] = c, cfg = MODELLI[nome];
        gltf.scene.updateMatrixWorld(true);
        let mesh = null; gltf.scene.traverse(o => { if (o.isMesh && !mesh) mesh = o; });
        const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
        const mat = mesh.material; mat.envMapIntensity = cfg.cielo ?? 0.35; mat.userData.iblDosato = true;
        if (cfg.nebbia) {          // foschia più leggera: un pallone a 40 m di quota non sta nella nebbia bassa (sennò sono fantasmi)
          mat.customProgramCacheKey = () => 'scenografia-' + nome;
          mat.onBeforeCompile = sh => {
            sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
              float fogFactor = smoothstep( fogNear, fogFar * ${cfg.nebbia.toFixed(2)}, vFogDepth );
              gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
            #endif`);
          };
        }
        aggiungi(nome, geo, mat);
      }
      pronto = true;
      console.log('Scenografie caricate:', Object.entries(meshes).map(([n, m]) => n + ' ' + m.count).join(' · '));
    });

  // a ogni frame: l'ambiente (mongolfiere) e, con la festa, il ballo
  function aggiorna({ posSeg, tempo, a = 0, musica = null }) {
    if (geyser.length) vaporeAggiorna(posSeg, tempo);
    const festa = a > 0.001 && musica;
    const cassa = festa ? musica.cassa : 0, bassi = festa ? musica.bassi : 0, drop = festa ? musica.drop : 0;
    const battiti = festa ? musica.battito + musica.fase : 0, fase = festa ? musica.fase : 0;
    for (const [nome, m] of Object.entries(meshes)) {
      const mongolfiera = nome === 'mongolfiera';
      if (!mongolfiera && !festa && m.aRiposo && tempo > (m.animaFino || 0)) continue;   // fermi e già a posto: niente lavoro
      m.aRiposo = !festa;
      const b = m.cfg.ballo || {}, fr = m.cfg.fronte || 0;
      asseBecc.set(Math.cos(fr), 0, -Math.sin(fr));                   // l'asse del beccheggio: di traverso rispetto al davanti
      m.lista.forEach((p, k) => {
        let quota = p.quota, yaw = p.yaw, sy = 1, sxz = 1, pitch = 0;
        if (mongolfiera) {                                            // ambiente: decollo e dondolio lento (non musica)
          if (p.decolla) {
            if (!decollo.has(p) && posSeg > p.seg - MG.decollo.prima && posSeg < p.seg + 400) decollo.set(p, tempo);
            if (decollo.has(p)) { const u = Math.min(1, (tempo - decollo.get(p)) / MG.decollo.durata); quota = MG.decollo.quota * u * u * (3 - 2 * u); }
          }
          if (quota > 0.5) quota += Math.sin(tempo * 2 * Math.PI / MG.ondeggia.periodo + p.ph) * MG.ondeggia.m * Math.min(1, quota / 6);
          yaw += tempo * 0.012 * p.verso;
        }
        if (festa) {
          // il battito arriva con un'onda: ogni copia un filo sfasata (ph), così la fila «ondeggia»
          const pp = (((fase - p.ph * 0.04) % 1) + 1) % 1, rimbalzo = pp < 0.5 ? Math.sin(pp / 0.5 * Math.PI) : 0;
          if (b.salto) quota += a * b.salto * rimbalzo * (p.decolla && quota < 0.5 ? 0 : 1);
          if (b.schiaccia) { sy -= a * b.schiaccia * cassa; sxz += a * b.schiaccia * 0.5 * cassa; }
          if (b.pompa) { sy += a * b.pompa * bassi; sxz += a * b.pompa * 0.4 * bassi; }
          if (b.beccheggio) pitch = a * b.beccheggio * rimbalzo;
          if (b.vite) { yaw += p.verso * a * battiti * Math.PI / 2; quota += a * 0.25 * (0.5 - 0.5 * Math.cos(battiti * Math.PI)); }
          if (b.brandeggio) yaw += a * b.brandeggio * Math.sin(battiti * Math.PI / 2 + p.ph);
          if (b.giro) yaw += a * drop * Math.PI * 2 * p.verso;
        }
        if (p.pestato) { sy *= 0.32; sxz *= 1.5; }                    // sterco pestato: una frittella
        let avanti = 0, giu = 0;
        if (p.caduta != null) {                                       // transenna urtata: cade in avanti e scivola un po'
          const u = Math.min(1, (tempo - p.caduta) / TRANSENNE.cade), e = u * u;
          giu = e * Math.PI / 2; avanti = (0.3 + 0.7 * u) * 700 * p.spinta; quota += Math.sin(u * Math.PI) * 0.35;
        }
        Q.setFromAxisAngle(su, yaw);
        if (giu) Q.multiply(Q2.setFromAxisAngle(asseX, giu));
        if (p.inclina) { asse.set(Math.cos(p.inclinaDir), 0, Math.sin(p.inclinaDir)); Q.multiply(Q2.setFromAxisAngle(asse, p.inclina)); }
        if (pitch) Q.multiply(Q2.setFromAxisAngle(asseBecc, -pitch));
        M.compose(V.set(p.x + Math.sin(yaw) * avanti, p.y + quota * M_UNITA, p.z + Math.cos(yaw) * avanti), Q, S.set(p.s * sxz * M_UNITA, p.s * sy * M_UNITA, p.s * sxz * M_UNITA));
        m.setMatrixAt(k, M);
      });
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    }
  }
  // ── il VAPORE dei geyser: un pool di nuvolette (sprite), emesse solo dai geyser vicini al giocatore ──
  const nuvolette = (() => {
    const tex = Array.from({ length: 3 }, (_, v) => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'); let sd = 91 + v * 37;
      const r = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
      for (let i = 0; i < 22; i++) {
        const R = 20 + r() * 26, x = 64 + (r() - 0.5) * 50, y = 64 + (r() - 0.5) * 40, gr = g.createRadialGradient(x, y, 0, x, y, R);
        gr.addColorStop(0, 'rgba(255,255,255,0.28)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    });
    const lista = [];
    for (let i = 0; i < GEYSER.pool; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[i % 3], color: 0xf4f7f8, transparent: true, opacity: 0, depthWrite: false, fog: true }));
      sp.material.rotation = Math.random() * 6.28; sp.visible = false; scene.add(sp);
      lista.push({ sp, age: 0, life: 1, vx: 0, vy: 0, vz: 0, size0: 0, cresce: 2, alfa: 0.6 });
    }
    let cur = 0;
    function emetti(x, y, z, vx, vy, vz, size, life, alfa = 0.65, cresce = 2.4) {
      const n = lista[cur]; cur = (cur + 1) % lista.length;
      n.sp.position.set(x, y, z); Object.assign(n, { age: 0, life, vx, vy, vz, size0: size, cresce, alfa }); n.sp.visible = !spenta;
    }
    function passo(dt) {
      for (const n of lista) {
        if (!n.sp.visible) continue;
        n.age += dt; const t = n.age / n.life;
        if (t >= 1) { n.sp.visible = false; continue; }
        const freno = Math.exp(-dt * 1.6);
        n.vx *= freno; n.vz *= freno; n.vy = n.vy * freno + 260 * dt;          // rallenta di lato, sale piano
        n.sp.position.x += n.vx * dt; n.sp.position.y += n.vy * dt; n.sp.position.z += n.vz * dt;
        const k = n.size0 * (1 + (n.cresce - 1) * Math.sqrt(t)); n.sp.scale.set(k, k, 1);
        n.sp.material.opacity = n.alfa * Math.min(1, t * 6) * (1 - t) * (1 - t * 0.3);
      }
    }
    return { emetti, passo, lista };
  })();
  const geyser = pezzi.filter(p => p.modello === 'geyser');
  // a che punto del ciclo è un geyser: 'quieto', 'borbotta' (u 0…1) o 'erutta' (u 0…1); n = numero dell'eruzione
  function eruzione(p, tempo) {
    const G = GEYSER, c = tempo + p.ciclo, n = Math.floor(c / G.periodo), t = c - n * G.periodo;
    const inizio = G.periodo - G.erutta - G.borbotta;
    if (t < inizio) return { fase: 'quieto', u: t / inizio, n };
    if (t < inizio + G.borbotta) return { fase: 'borbotta', u: (t - inizio) / G.borbotta, n };
    return { fase: 'erutta', u: (t - inizio - G.borbotta) / G.erutta, n };
  }
  let tVap = null;
  function vaporeAggiorna(posSeg, tempo) {
    const dt = tVap == null ? 0 : Math.min(0.1, Math.max(0, tempo - tVap)); tVap = tempo;
    if (!dt) return;
    for (const p of geyser) {
      const d = (p.seg - posSeg) * 200;
      if (d < -8000 || d > GEYSER.vista) continue;
      const e = eruzione(p, tempo), bx = p.x, by = p.y + p.bocca, bz = p.z;
      if (e.fase === 'borbotta' && Math.random() < dt * 7)                       // sbuffetti: sta per eruttare
        nuvolette.emetti(bx, by, bz, (Math.random() - 0.5) * 300, 500 + Math.random() * 600, (Math.random() - 0.5) * 300, 600 + Math.random() * 500, 1.2, 0.5, 2);
      if (e.fase === 'erutta') {
        const forza = e.u < 0.1 ? e.u / 0.1 : e.u > 0.85 ? (1 - e.u) / 0.15 : 1;
        for (let q = 0; q < 2; q++) if (Math.random() < dt * 26 * forza) {   // la colonna
          nuvolette.emetti(bx, by, bz, (Math.random() - 0.5) * 500, 3200 + Math.random() * 2600, (Math.random() - 0.5) * 500, 1300 + Math.random() * 900, 1.7 + Math.random() * 0.7, 0.7, 2.6);
        }
        // la tenda di vapore sulla strada: nasce già lungo la linea geyser → centro strada (lanciata dalla bocca si fermava
        // prima: il 3 dic 2026 la nuvola restava accanto al geyser e la strada, dove si prende la spinta, era pulita)
        for (let q = 0; q < 2; q++) if (Math.random() < dt * 18 * forza) {
          const f = 0.2 + Math.random() * 0.85, d = p.dist * f, lungo = (Math.random() - 0.5) * 2600;
          nuvolette.emetti(bx + p.rx * d - p.rz * lungo, by - 0.4 * p.bocca + Math.random() * 1400, bz + p.rz * d + p.rx * lungo,
                           p.rx * 900 + (Math.random() - 0.5) * 400, 300 + Math.random() * 600, p.rz * 900 + (Math.random() - 0.5) * 400,
                           1700 + Math.random() * 1100, 1.4 + Math.random() * 0.6, 0.5, 2.2);
        }
      }
    }
    nuvolette.passo(dt);
  }
  // il giocatore è nel vapore di un geyser che erutta? lo restituisce, una volta per eruzione
  function vapore(gapTo, x, tempo) {
    const G = GEYSER;
    for (const p of geyser) {
      if (Math.abs(gapTo(p.pos)) > G.zona.segs * 200) continue;
      const e = eruzione(p, tempo);
      if (e.fase !== 'erutta' || e.u < G.attivo || e.u > 0.95 || p.ultima === e.n) continue;
      const l = x * p.lato;                                                  // la corsia contata dal lato del geyser
      if (l >= G.zona.lat[0] && l <= G.zona.lat[1]) { p.ultima = e.n; return p; }
    }
    return null;
  }
  // per il pilota automatico: la corsia del prossimo geyser che sarà in eruzione quando ci arriva
  function corsiaVapore(gapTo, velocita, tempo) {
    const G = GEYSER;
    for (const p of geyser) {
      const g = gapTo(p.pos);
      if (g < 0 || g > 60000) continue;
      const e = eruzione(p, tempo + g / Math.max(velocita, 2000));
      if (e.fase === 'erutta' && e.u > G.attivo + 0.05 && e.u < 0.85 && p.ultima !== e.n) return p.lato * 0.55;
    }
    return null;
  }

  // ── regole di gioco: lo sterco in pista ──
  const inPista = pezzi.filter(p => p.pista);
  // per il pilota automatico: gli ostacoli davanti (gap = distanza lungo pista, lat = corsia)
  function ostacoli(gapTo, davanti = 9000) {
    const out = [];
    for (const p of inPista) if (!p.pestato) { const g = gapTo(p.pos); if (g > 0 && g < davanti) out.push({ g, lat: p.lat }); }
    for (const f of strettoie) {                                 // una fila di transenne = tanti punti lungo la parte chiusa
      if (f.colpita) continue;
      const g = gapTo(f.pos); if (g <= 0 || g > davanti * 3.2) continue;
      for (let l = f.da; l <= Math.min(f.a, 1.6) + 1e-6; l += 0.25) out.push({ g, lat: f.lato * l });
    }
    return out;
  }
  // il giocatore urta una fila di transenne? butta giù quelle vicine al punto d'urto e restituisce la prima (una volta per fila)
  function urtaTransenna(gapTo, x) {
    const T = TRANSENNE, l = x;
    for (const f of strettoie) {
      if (f.colpita || Math.abs(gapTo(f.pos)) > T.presa) continue;
      const dentro = l * f.lato;
      if (dentro < f.da - T.margine || dentro > f.a + T.margine) continue;
      f.colpita = true;
      const ora = performance.now() / 1000;
      const giu = f.pezzi.filter(p => Math.abs(p.lat - l) < 0.65);
      for (const p of giu) { p.caduta = ora; p.spinta = 0.8 + Math.random() * 0.6; }
      if (meshes.transenna) { meshes.transenna.aRiposo = false; meshes.transenna.animaFino = ora + T.cade + 0.2; }
      return giu[0] || f.pezzi[0];
    }
    return null;
  }
  // il giocatore ci passa sopra? lo schiaccia e lo restituisce (una volta sola per corsa)
  function calpesta(gapTo, x) {
    for (const p of inPista) {
      if (p.pestato) continue;
      if (Math.abs(gapTo(p.pos)) < STERCO.presa && Math.abs(p.lat - x) < STERCO.larghezza) {
        p.pestato = true; if (meshes[p.modello]) meshes[p.modello].aRiposo = false;
        return p;
      }
    }
    return null;
  }
  // nuova corsa: le mongolfiere a terra tornano giù e ridecollano al passaggio, lo sterco pestato torna intero
  function azzera() {
    decollo.clear(); for (const p of inPista) p.pestato = false;
    for (const f of strettoie) { f.colpita = false; for (const p of f.pezzi) p.caduta = null; }
    Object.values(meshes).forEach(m => { m.aRiposo = false; });
  }
  // ?spegni=scenografie (misure di carico): via dalla scena, anche se i modelli arrivano dopo
  function spegni() { spenta = true; Object.values(meshes).forEach(m => m.removeFromParent()); nuvolette.lista.forEach(n => n.sp.removeFromParent()); }

  return { aggiorna, azzera, spegni, ostacoli, calpesta, vapore, corsiaVapore, eruzione, urtaTransenna, strettoie, meshes, pezzi, posizione, get pronto() { return pronto; } };
}
