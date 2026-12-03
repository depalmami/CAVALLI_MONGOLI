// I BOSCAIOLI — i nemici a tema della tappa 12 (Karakorum, di notte ↔ «Tronçonneuse»), con la MOTOSEGA
// (assets/models/armi/motosega.glb, la stessa che poi passa al giocatore: «te la presto»). Due tipi di attore:
//   UOMINI (dal 3 dic 2026, idea dell'utente: «perché non sostituiamo i cavalli con degli umani che ci inseguono con le motoseghe?»):
//     boscaioli di cartone che corrono a piedi (assets/models/boscaiolo/boscaiolo.glb: Tripo + scheletro mixamo + corsa «run»),
//     motosega nella mano destra puntata in avanti verso il giocatore. Li sceglie la pagina, se il modello c'è.
//   CAVALLI (la prima versione, «Motosega in bocca»): i rivali di sempre scuriti, motosega fra i denti. Restano di ripiego.
//
// Il modulo non decide chi è un boscaiolo: il gioco gli dice a ogni fotogramma se il tema è attivo (`attivi`). Qui solo
// l'aspetto: la motosega fra i denti (impugnatura nel muso, lama verso il giocatore), il motore che vibra e sputa scintille,
// i cavalli scuriti. Le regole (inseguono da dietro, colpiscono più forte, lasciano la motosega) stanno nella pagina.
//
// DOVE STA LA PRESA (una volta per attore, nella posa di riposo): per il cavallo il vertice pesato sull'osso Head più lontano
// dall'osso (la punta del muso); per l'uomo un punto fra il polso (mixamorig:RightHand) e la base del medio. A ogni fotogramma:
// matrice mondo dell'osso × quel punto.
//
// REGOLA DEL LIVELLO 0: il motore acceso (vibrazione, scintille rade) è il suo stato, non musica; le scintille in più sulla
// cassa passano dalla centralina (`a` = centralina.v['mondo.scenografie']).

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const BOSCAIOLI = {
  tappa: 11,                          // indice di tappa: 11 = la dodicesima, Karakorum
  url: 'assets/models/armi/motosega.glb',
  lungo: 0.62,                        // lunghezza della motosega in altezze di cavallo (HORSE_HEIGHT)
  avanti: 0.55,                       // la lama punta verso il giocatore ma anche un po' avanti (0 = di traverso)
  dentro: 0.82,                       // l'impugnatura sta a questa frazione fra l'osso Head e la punta del muso
  scuro: 0x6a5048,                    // i cavalli si scuriscono (moltiplica il colore)
  davanti: 0.15,                      // probabilità che compaia davanti (i rivali normali: 0,65): ti inseguono
  rincorsa: 1.3,                      // velocità di chi compare dietro, rispetto alla tua (normali: 1,15)
  danno: 1.6,                         // il colpo di motosega fa più male
  scintille: 0.22,                    // secondi medi fra uno sputo di scintille e l'altro (motore acceso)
  arancio: 0xffa040,
  mano: 0.85,                         // l'uomo la tiene un po' più corta che in bocca al cavallo (in proporzione a lui)
  umano: { url: 'assets/models/boscaiolo/boscaiolo.glb', yaw: -Math.PI / 2 },   // il GLB guarda +X: girato verso +Z come i cavalli
};

export function creaBoscaioli({ scene, opponents, HORSE_HEIGHT, scintille = () => {} }) {
  let modello = null, lunghezza = 1;
  new GLTFLoader().load(BOSCAIOLI.url, gltf => {
    modello = gltf.scene;
    modello.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    const sz = new THREE.Box3().setFromObject(modello).getSize(new THREE.Vector3());
    lunghezza = Math.max(sz.x, sz.y, sz.z) || 1;
    console.log('Boscaioli: motosega caricata ·', lunghezza.toFixed(2), 'm');
  }, undefined, () => console.warn('Boscaioli: motosega non trovata', BOSCAIOLI.url));

  const su = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), b = new THREE.Vector3(), zc = new THREE.Vector3(), xc = new THREE.Vector3();
  const testa = new THREE.Vector3(), presa = new THREE.Vector3(), avanti = new THREE.Vector3(), verso = new THREE.Vector3(), vib = new THREE.Vector3();
  const stati = opponents.map(o => ({ o, sega: null, prossima: Math.random(), ultimo: new THREE.Vector3(1, 0, 0) }));
  const attori = new Map();                     // attore → { osso, punta, umano, base, scuri }

  // una volta per attore, quando il suo modello c'è: l'osso della presa e il punto nello spazio dell'osso
  function prepara(a) {
    if (attori.has(a)) return attori.get(a);
    if (!a.model) return null;
    let sk = null; a.model.traverse(x => { if (x.isSkinnedMesh && !sk) sk = x; });
    if (!sk) return null;
    const ossa = sk.skeleton.bones, mano = ossa.findIndex(x => /RightHand$/.test(x.name));
    let c = null;
    if (mano >= 0) {                                                       // un uomo: la presa nella mano destra
      const medio = ossa[mano].children.find(x => /RightHandMiddle1$/.test(x.name));
      c = { osso: ossa[mano], punta: medio ? medio.position.clone().multiplyScalar(0.55) : new THREE.Vector3(), umano: true };
    } else {                                                               // un cavallo: la punta del muso
      const i = ossa.findIndex(x => x.name === 'Head');
      if (i < 0) return null;
      const g = sk.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      const A = new THREE.Matrix4().copy(sk.skeleton.boneInverses[i]).multiply(sk.bindMatrix), v = new THREE.Vector3();
      let meglio = null, dMax = -1;
      for (let k = 0; k < pos.count; k++) {
        let w = 0; for (let j = 0; j < 4; j++) if (si.getComponent(k, j) === i) w += sw.getComponent(k, j);
        if (w < 0.5) continue;
        v.fromBufferAttribute(pos, k).applyMatrix4(A);
        const d = v.length(); if (d > dMax) { dMax = d; meglio = v.clone(); }
      }
      if (!meglio) return null;
      c = { osso: ossa[i], punta: meglio.multiplyScalar(BOSCAIOLI.dentro), umano: false };
    }
    c.base = []; a.model.traverse(x => { if (x.isMesh) c.base.push([x.material, x.material.color.clone()]); }); c.scuri = false;
    attori.set(a, c); return c;
  }
  function scurisci(c, si) {                    // solo i cavalli: gli uomini hanno già i loro colori
    if (c.umano || c.scuri === si) return;
    const k = new THREE.Color(BOSCAIOLI.scuro);
    for (const [m, col] of c.base) { m.color.copy(col); if (si) m.color.multiply(k); }
    c.scuri = si;
  }

  // a ogni fotogramma (dopo l'aggiornamento degli attori): attivi = siamo nella tappa dei boscaioli
  function aggiorna(dt, { attivi, giocatore, a = 0, musica = null }) {
    const inPista = new Set(stati.map(s => s.o.actor));
    for (const [x, cx] of attori) if (!inPista.has(x)) scurisci(cx, false);    // l'attore a riposo torna dei suoi colori
    for (const s of stati) {
      const o = s.o, attore = o.actor, c = prepara(attore);
      if (!c) { if (s.sega) s.sega.visible = false; continue; }
      const vivo = attivi && o.state !== 'fuori' && attore.group.visible;
      scurisci(c, attivi && o.state !== 'fuori');
      if (!vivo || !modello) { if (s.sega) s.sega.visible = false; continue; }
      if (!s.sega) { s.sega = modello.clone(); scene.add(s.sega); }
      s.sega.visible = true;
      // la presa nel mondo, e il davanti dell'attore (in orizzontale)
      c.osso.updateWorldMatrix(true, false);
      presa.copy(c.punta).applyMatrix4(c.osso.matrixWorld);
      if (c.umano) avanti.set(Math.sin(attore.heading || 0), 0, Math.cos(attore.heading || 0));
      else { testa.setFromMatrixPosition(c.osso.matrixWorld); avanti.subVectors(presa, testa).setY(0); }
      if (avanti.lengthSq() < 1e-6) continue;
      avanti.normalize();
      // la lama: verso il giocatore (la parte di traverso) e in avanti; l'uomo la tiene più dritta davanti a sé e un po' alzata
      verso.subVectors(giocatore, presa).setY(0);
      verso.addScaledVector(avanti, -verso.dot(avanti));
      if (verso.lengthSq() > 1e-4) s.ultimo.copy(verso.normalize()); else verso.copy(s.ultimo);
      if (c.umano) b.copy(avanti).addScaledVector(verso, 0.45).addScaledVector(su, 0.3).normalize();
      else b.copy(verso).addScaledVector(avanti, BOSCAIOLI.avanti).normalize();
      // assi della motosega: lunghezza (+Y) = b, faccia piatta (+Z) di traverso alla lama, +X = verso l'alto
      zc.crossVectors(su, b).normalize(); xc.crossVectors(b, zc).normalize();
      M.makeBasis(xc, b, zc);
      s.sega.quaternion.setFromRotationMatrix(M);
      const L = BOSCAIOLI.lungo * HORSE_HEIGHT * (c.umano ? BOSCAIOLI.mano : 1), v = 12;   // il motore acceso: trema
      s.sega.position.copy(presa).add(vib.set((Math.random() - 0.5) * v, (Math.random() - 0.5) * v, (Math.random() - 0.5) * v));
      s.sega.scale.setScalar(L / lunghezza);
      // scintille dalla punta della lama: rade col motore acceso, di più sulla cassa quando c'è la festa
      s.prossima -= dt;
      const festa = a > 0.001 && musica ? a * musica.cassa : 0;
      if (s.prossima <= 0 || festa > 0.6) {
        s.prossima = BOSCAIOLI.scintille * (0.5 + Math.random());
        const p = s.sega.position;
        scintille(p.x + b.x * L * 0.95, p.y + b.y * L * 0.95, p.z + b.z * L * 0.95, BOSCAIOLI.arancio, festa > 0.6 ? 6 : 2);
      }
    }
  }
  function spegni() { for (const s of stati) if (s.sega) s.sega.visible = false; for (const c of attori.values()) scurisci(c, false); }

  return { aggiorna, spegni, stati, get pronto() { return !!modello; } };
}
