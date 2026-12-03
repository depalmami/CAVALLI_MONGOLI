// UNISCI ANIMAZIONI: Tripo consegna lo scheletro (tripo_rig_model) dentro il modello e ogni animazione (tripo_retarget_model) in un
// file a parte, solo ossa. Questo script copia le animazioni dentro il GLB del modello, collegandole alle ossa con lo stesso nome,
// e dà a ognuna il nome che si vuole (il gioco cerca la corsa per nome: /gallop|run|canter/). Poi un solo file per il gioco.
//
// uso:  MODULI=<cartella con node_modules> node tools/tripo/unisci-animazioni.mjs <modello.glb> <uscita.glb> [--sulposto] <Nome>=<clip.glb> [...]
//   --sulposto  toglie l'avanzamento del bacino (le corse di Tripo vanno avanti di ~2,5 m a ciclo: nel gioco la strada scorre già,
//               e a ogni giro l'omino scatterebbe indietro). Resta il su e giù; l'asse orizzontale che si muove di più torna fermo.
//   es. ... boscaiolo-rig.glb boscaiolo.glb Run=corsa.glb
//   i file possono essere compressi meshopt (vengono letti col decoder) e l'uscita è in chiaro.
import { createRequire } from 'node:module';
import path from 'node:path';

const argomenti = process.argv.slice(2), SUL_POSTO = argomenti.includes('--sulposto');
const [entrata, uscita, ...clip] = argomenti.filter(a => a !== '--sulposto');
if (!entrata || !uscita || !clip.length || !process.env.MODULI) { console.error('uso: MODULI=<cartella> node unisci-animazioni.mjs <modello.glb> <uscita.glb> Nome=clip.glb ...'); process.exit(1); }
const richiedi = createRequire(path.join(path.resolve(process.env.MODULI), 'node_modules', 'x.js'));
const { NodeIO } = richiedi('@gltf-transform/core');
const { ALL_EXTENSIONS } = richiedi('@gltf-transform/extensions');
const { dequantize, prune } = richiedi('@gltf-transform/functions');
const { MeshoptDecoder } = await import(richiedi.resolve('meshoptimizer'));
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const doc = await io.read(entrata);
await doc.transform(dequantize());
const root = doc.getRoot(), nodi = new Map(root.listNodes().map(n => [n.getName(), n]));
for (const voce of clip) {
  const [nome, file] = voce.split('=');
  const src = await io.read(file); await src.transform(dequantize());
  for (const a of src.getRoot().listAnimations()) {
    const nuova = doc.createAnimation(nome);
    let collegati = 0, persi = new Set();
    for (const ch of a.listChannels()) {
      const bersaglio = ch.getTargetNode() && nodi.get(ch.getTargetNode().getName());
      if (!bersaglio) { persi.add(ch.getTargetNode()?.getName()); continue; }
      const s = ch.getSampler(), copia = acc => doc.createAccessor().setType(acc.getType()).setArray(acc.getArray().slice()).setNormalized(acc.getNormalized());
      const out = copia(s.getOutput());
      if (SUL_POSTO && ch.getTargetPath() === 'translation' && /Hips$/i.test(bersaglio.getName())) {
        const a = out.getArray(), riposo = bersaglio.getTranslation(), n = a.length / 3;
        const campo = k => { let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { lo = Math.min(lo, a[i * 3 + k]); hi = Math.max(hi, a[i * 3 + k]); } return hi - lo; };
        const k = campo(0) >= campo(2) ? 0 : 2, prima = campo(k);       // l'asse orizzontale lungo cui avanza
        for (let i = 0; i < n; i++) a[i * 3 + k] = riposo[k];
        console.log(`   sul posto: il bacino non avanza più lungo ${'xyz'[k]} (avanzava di ${prima.toFixed(2)})`);
      }
      const sampler = doc.createAnimationSampler().setInput(copia(s.getInput())).setOutput(out).setInterpolation(s.getInterpolation());
      nuova.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(bersaglio).setTargetPath(ch.getTargetPath()).setSampler(sampler));
      collegati++;
    }
    const dur = Math.max(...nuova.listSamplers().map(s => s.getInput().getMax([])[0] || 0));
    console.log(`animazione «${nome}» da ${path.basename(file)} (${a.getName() || 'senza nome'}): ${collegati} canali collegati, ${dur.toFixed(2)} s` +
                (persi.size ? ` · ossa che il modello non ha: ${[...persi].slice(0, 6).join(', ')}${persi.size > 6 ? '…' : ''}` : ''));
    break;                                    // una animazione per file
  }
}
// via le animazioni vecchie senza nome e quello che non serve più
for (const e of root.listExtensionsUsed()) if (['EXT_meshopt_compression', 'KHR_mesh_quantization'].includes(e.extensionName)) e.dispose();
await doc.transform(prune());
await io.write(uscita, doc);
console.log('scritto', uscita, '· animazioni:', root.listAnimations().map(a => a.getName() || '(senza nome)').join(', '));
