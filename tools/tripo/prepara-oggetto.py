# PREPARA UN OGGETTO DI SCENA GENERATO CON TRIPO (mongolfiere, ruspe, bulloni... vedi assets/live/canzoni-e-tappe.md).
#
# Le armi hanno il loro script (tools/armi/prepara-arma.py: impugnatura, lunghezza). Gli oggetti di scena invece stanno IN PIEDI:
# qui si porta l'origine al centro della BASE (dove l'oggetto tocca terra o, per la mongolfiera, il fondo della cesta), l'altezza
# a quella vera in metri, le texture a una misura da gioco e, se serve, si decima. Prima di tutto stampa un'ANALISI del file
# (triangoli, pezzi staccati, materiali, texture) e salva un'anteprima: in alto con la texture, in basso la sola forma.
#
# Uso (Blender in background):
#   blender -b -P tools/tripo/prepara-oggetto.py -- <entrata.glb> [<uscita.glb>] [--alto 22] [--tris 12000] [--tex 1024]
#                                                [--gira 0] [--anteprima <cartella>]
#   senza <uscita.glb> fa solo analisi e anteprima
#   --alto       altezza finale in metri (il gioco: 1 m = ~800 unità); senza, resta quella del file
#   --tris       decima fino a tanti triangoli (senza attraversare le cuciture UV); senza, non decima
#   --tex        lato massimo delle texture (default 1024)
#   --gira       gradi attorno alla verticale, per scegliere il davanti
#
# Convenzione di uscita: glTF Y in su (Blender Z in su), origine al centro della base, davanti verso +Z glTF (-Y Blender).

import bpy, sys, os, argparse, math
import numpy as np
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('entrata'); ap.add_argument('uscita', nargs='?')
ap.add_argument('--alto', type=float); ap.add_argument('--tris', type=int); ap.add_argument('--tex', type=int, default=1024)
ap.add_argument('--gira', type=float, default=0.0); ap.add_argument('--anteprima')
a = ap.parse_args(argv)
nome = os.path.splitext(os.path.basename(a.uscita or a.entrata))[0]

def triangoli(ob): return sum(len(p.vertices) - 2 for p in ob.data.polygons)

def posizioni(ob):
    n = len(ob.data.vertices); co = np.empty(n * 3); ob.data.vertices.foreach_get('co', co); return co.reshape(n, 3)

def pezzi(ob):
    """Quanti pezzi staccati (gruppi di vertici collegati da spigoli) e quanti vertici ha ciascuno. L'import glTF sdoppia i vertici
    sulle cuciture UV: senza saldarli per posizione, ogni isola UV sembrerebbe un pezzo a sé (la cassa ne contava 1261)."""
    V = posizioni(ob); _, uguale = np.unique(np.round(V / (np.ptp(V, 0).max() * 1e-5)), axis=0, return_inverse=True)
    uguale = uguale.ravel(); n = uguale.max() + 1
    ed = np.empty(len(ob.data.edges) * 2, np.int64); ob.data.edges.foreach_get('vertices', ed)
    ed = uguale[ed.reshape(-1, 2)]; p = np.arange(n)
    def radice(i):
        while p[i] != i: p[i] = p[p[i]]; i = p[i]
        return i
    for u, v in ed:
        ru, rv = radice(u), radice(v)
        if ru != rv: p[ru] = rv
    r = np.array([radice(i) for i in range(n)])
    _, quanti = np.unique(r, return_counts=True)
    return np.sort(quanti)[::-1]

# importa e unisce
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a.entrata)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
print('ANALISI', os.path.basename(a.entrata), '·', len(meshes), 'mesh nel file', flush=True)
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

V = posizioni(ob); mn, mx = V.min(0), V.max(0)
pz = pezzi(ob)
print('   triangoli', triangoli(ob), '· vertici', len(V), '· pezzi staccati', len(pz), '(i più grandi, in vertici:', pz[:8].tolist(), ')')
print('   ingombro Blender x,y,z', (mx - mn).round(3), '· min', mn.round(3), '· max', mx.round(3))
print('   materiali', [m.name for m in ob.data.materials], '· UV', [u.name for u in ob.data.uv_layers])
for im in bpy.data.images: print('   texture', im.name, im.size[0], 'x', im.size[1])
for m in ob.data.materials:
    if m and m.use_nodes:
        b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if b: print('   ', m.name, 'collegati:', [i.name for i in b.inputs if i.is_linked], '· metallo', round(b.inputs['Metallic'].default_value, 2),
                    '· rugosità', round(b.inputs['Roughness'].default_value, 2))

# decima, poi origine al centro della base, altezza vera, davanti scelto
if a.tris and triangoli(ob) > a.tris:
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = a.tris / triangoli(ob); m.delimit = {'UV'}
    bpy.ops.object.modifier_apply(modifier='d')
    print('   decimato a', triangoli(ob), 'triangoli')
V = posizioni(ob); mn, mx = V.min(0), V.max(0)
k = a.alto / (mx[2] - mn[2]) if a.alto else 1.0
base = Vector(((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]))
ob.matrix_world = Matrix.Rotation(math.radians(a.gira), 4, 'Z') @ Matrix.Scale(k, 4) @ Matrix.Translation(-base)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for im in bpy.data.images:
    if max(im.size) > a.tex:
        f = a.tex / max(im.size); im.scale(max(1, int(im.size[0] * f)), max(1, int(im.size[1] * f)))
V = posizioni(ob); mn, mx = V.min(0), V.max(0); dim = mx - mn

# anteprima: 4 viste (davanti, lato, 3/4 dall'alto, da sotto come la vede chi corre) con la texture, e le stesse con la sola forma
if a.anteprima:
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; px = 512
    sc.render.resolution_x = sc.render.resolution_y = px
    sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True
    w = bpy.data.worlds.new('w'); w.color = (0.62, 0.66, 0.72); sc.world = w
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = float(dim.max()) * 1.15; cam.data.clip_end = float(dim.max()) * 40
    centro = Vector((0, 0, dim[2] / 2))
    righe = []
    for colore in ('TEXTURE', 'SINGLE'):
        sc.display.shading.color_type = colore
        riga = []
        for d in ((0, -1, 0), (1, 0, 0), (1, -1, 0.6), (0.5, -1, -0.8)):
            d = Vector(d).normalized(); cam.location = centro + d * float(dim.max()) * 10
            cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
            p = os.path.join(bpy.app.tempdir, 'v.png'); sc.render.filepath = p; bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(p); riga.append(np.array(im.pixels[:]).reshape(px, px, 4)); bpy.data.images.remove(im)
        righe.append(np.hstack(riga))
    f = np.vstack(righe[::-1])                                 # pixel di Blender dal basso: la riga con la texture finisce in alto
    im = bpy.data.images.new('foglio', f.shape[1], f.shape[0], alpha=True); im.pixels = f.flatten().tolist()
    os.makedirs(a.anteprima, exist_ok=True)
    im.filepath_raw = os.path.join(a.anteprima, nome + '-anteprima.png'); im.file_format = 'PNG'; im.save()
    print('   anteprima', im.filepath_raw)

print('   finale: triangoli', triangoli(ob), '· ingombro x,y,z (m)', dim.round(3))
if a.uscita:
    os.makedirs(os.path.dirname(os.path.abspath(a.uscita)), exist_ok=True)
    # texture in JPEG: le texture di Tripo sono opache, e una cotta in Blender uscirebbe in PNG (4 volte più pesante)
    bpy.ops.export_scene.gltf(filepath=a.uscita, export_format='GLB', export_image_format='JPEG', export_yup=True)
    print('   scritto', a.uscita, round(os.path.getsize(a.uscita) / 1048576, 2), 'MB')
