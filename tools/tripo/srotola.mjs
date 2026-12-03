// SROTOLA UN GLB DI TRIPO: Tripo consegna i modelli compressi con EXT_meshopt_compression (+ KHR_mesh_quantization), che
// l'importatore glTF di Blender non legge («Extension EXT_meshopt_compression is not available»). Questo script li riscrive
// in chiaro: geometria decompressa e de-quantizzata, texture intatte. Poi si passa a tools/tripo/prepara-oggetto.py.
//
// uso:  MODULI=<cartella con node_modules> node tools/tripo/srotola.mjs <entrata.glb> <uscita.glb>
//   in MODULI: npm install @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
import { createRequire } from 'node:module';
import path from 'node:path';

const [entrata, uscita] = process.argv.slice(2);
if (!entrata || !uscita || !process.env.MODULI) { console.error('uso: MODULI=<cartella> node srotola.mjs <entrata.glb> <uscita.glb>'); process.exit(1); }
const richiedi = createRequire(path.join(path.resolve(process.env.MODULI), 'node_modules', 'x.js'));
const { NodeIO } = richiedi('@gltf-transform/core');
const { ALL_EXTENSIONS } = richiedi('@gltf-transform/extensions');
const { dequantize } = richiedi('@gltf-transform/functions');
const { MeshoptDecoder } = await import(richiedi.resolve('meshoptimizer'));

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(entrata);
await doc.transform(dequantize());
for (const e of doc.getRoot().listExtensionsUsed())
  if (['EXT_meshopt_compression', 'KHR_mesh_quantization'].includes(e.extensionName)) e.dispose();
await io.write(uscita, doc);
const r = doc.getRoot();
console.log('srotolato', path.basename(uscita), '·', r.listMeshes().length, 'mesh ·', r.listTextures().length, 'texture · estensioni rimaste:',
  r.listExtensionsUsed().map(e => e.extensionName).join(', ') || 'nessuna');
