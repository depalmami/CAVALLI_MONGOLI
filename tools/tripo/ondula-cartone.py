# ONDULA IL CARTONE: cuoce nella texture di colore le onde del cartone ondulato e qualche chiazza di vernice scrostata,
# in Blender, gratis, senza ripassare da Tripo. Nato per la mongolfiera (2 dic 2026): chiedere a Tripo una ritexture «più
# cartone» (tripo_texture_model con solo testo) ha dato un marrone uniforme, senza strisce e senza onde.
#
# Come funziona: le onde corrono in verticale.
#   --forma tonda    un seno sull'angolo attorno all'asse verticale (--onde = onde per giro): mongolfiera, bidoni, bulloni, tubi.
#   --forma scatola  un seno lungo il lato di ogni parete (--onde = onde per altezza dell'oggetto): sulle pareti che guardano
#                    di lato (X) le onde scorrono lungo Y, su quelle che guardano avanti (Y) lungo X; sopra e sotto lungo X.
#                    Fra due pareti le onde si interrompono, come sugli spigoli di una scatola vera.
# Le valli scuriscono il colore verso il
# marrone kraft; dove un rumore supera una soglia la vernice manca e si vede il cartone nudo, con le sue onde. Sotto la
# quota --da (frazione dell'altezza) non si tocca niente: cesta, corde e bruciatore restano come li ha fatti Tripo.
# Si cuoce nella STESSA UV del modello, poi il materiale torna com'era con la texture nuova.
#
# uso (prima di prepara-oggetto.py, sul GLB srotolato):
#   blender -b -P tools/tripo/ondula-cartone.py -- <entrata.glb> <uscita.glb> [--forma tonda|scatola] [--onde 60] [--forza 0.55]
#                                                  [--scrosta 0.12] [--chiazze 7] [--da 0]
#   --onde     tonda: onde per giro (mongolfiera 60; 180 spariscono già nelle anteprime) · scatola: onde per altezza (30 ~ uguale)
#   --forza    quanto scuriscono le valli (0..1)
#   --scrosta  quanta vernice manca: 0 niente, 0.12 chiazze sparse, 0.35 troppa (le strisce quasi spariscono)
#   --chiazze  grana del rumore, riferita all'altezza dell'oggetto: 7 = chiazze grandi come una mano sulla mongolfiera
#   --da       sotto questa frazione dell'altezza niente onde né chiazze (sfuma fino a --da + 0.08); mongolfiera 0.22 (cesta)
#   --fino     sopra questa frazione dell'altezza niente onde né chiazze (per gli oggetti metà e metà senza mappa del metallo)
#
# Oggetti metà metallo e metà cartone: se il modello di Tripo ha la mappa del metallo (generato con pbr), onde e chiazze vanno
# solo dove NON è metallo, senza bisogno di dire dove. Il metallo resta com'è, con la sua mappa metallo/rugosità.
#   --metallo mappa   (default) il metallo è dove lo dice la mappa ORM di Tripo
#   --metallo colore  in più è metallo ciò che è GRIGIO (poco saturo, né nero né quasi bianco), e la mappa ORM viene riscritta così:
#                     serve quando Tripo dipinge il metallo ma lascia la mappa a zero (la motosega del 2 dic 2026)
#   --metallo niente  tutto è cartone
import bpy, sys, argparse, os, math

argv = sys.argv[sys.argv.index('--') + 1:]
ap = argparse.ArgumentParser(); ap.add_argument('entrata'); ap.add_argument('uscita')
ap.add_argument('--forma', choices=['tonda', 'scatola'], default='tonda')
ap.add_argument('--onde', type=float); ap.add_argument('--forza', type=float, default=0.55)
ap.add_argument('--scrosta', type=float, default=0.12); ap.add_argument('--chiazze', type=float, default=7.0)
ap.add_argument('--da', type=float, default=0.0); ap.add_argument('--fino', type=float)
ap.add_argument('--metallo', choices=['mappa', 'colore', 'niente'], default='mappa')
a = ap.parse_args(argv)
if a.onde is None: a.onde = 60 if a.forma == 'tonda' else 30

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a.entrata)
ob = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
nt = ob.data.materials[0].node_tree; N = nt.nodes; L = nt.links
bsdf = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
tex = bsdf.inputs['Base Color'].links[0].from_node
W, H = tex.image.size
co = [ob.matrix_world @ v.co for v in ob.data.vertices]
x0, x1 = min(c.x for c in co), max(c.x for c in co); y0, y1 = min(c.y for c in co), max(c.y for c in co)
z0, z1 = min(c.z for c in co), max(c.z for c in co); alto = z1 - z0
nuovi = []
def nodo(tipo, **kw):
    n = N.new(tipo); nuovi.append(n)
    for k, v in kw.items(): setattr(n, k, v)
    return n

# posizione riportata all'asse dell'oggetto e alla sua altezza: le stesse opzioni valgono per un file alto 1 o alto 22
geo = nodo('ShaderNodeNewGeometry')
centro = nodo('ShaderNodeVectorMath', operation='SUBTRACT'); centro.inputs[1].default_value = ((x0 + x1) / 2, (y0 + y1) / 2, z0)
L.new(geo.outputs['Position'], centro.inputs[0])
norm = nodo('ShaderNodeVectorMath', operation='SCALE'); norm.inputs['Scale'].default_value = 1 / alto
L.new(centro.outputs[0], norm.inputs[0])
sep = nodo('ShaderNodeSeparateXYZ'); L.new(norm.outputs[0], sep.inputs[0])

# onde: fase -> seno -> 0 valle .. 1 cresta
if a.forma == 'tonda':                               # angolo attorno all'asse verticale, onde per giro
    fase = nodo('ShaderNodeMath', operation='ARCTAN2'); L.new(sep.outputs['Y'], fase.inputs[0]); L.new(sep.outputs['X'], fase.inputs[1])
    passo = a.onde
else:                                                # coordinata lungo la parete, scelta dalla normale: |ny| > |nx| -> X, se no Y
    nrm = nodo('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], nrm.inputs[0])
    ax = nodo('ShaderNodeMath', operation='ABSOLUTE'); L.new(nrm.outputs['X'], ax.inputs[0])
    ay = nodo('ShaderNodeMath', operation='ABSOLUTE'); L.new(nrm.outputs['Y'], ay.inputs[0])
    davanti = nodo('ShaderNodeMath', operation='GREATER_THAN'); L.new(ay.outputs[0], davanti.inputs[0]); L.new(ax.outputs[0], davanti.inputs[1])
    fase = nodo('ShaderNodeMix', data_type='FLOAT'); L.new(davanti.outputs[0], fase.inputs['Factor'])
    L.new(sep.outputs['Y'], fase.inputs['A']); L.new(sep.outputs['X'], fase.inputs['B'])
    passo = a.onde * 2 * math.pi
mul = nodo('ShaderNodeMath', operation='MULTIPLY'); mul.inputs[1].default_value = passo; L.new(fase.outputs[0], mul.inputs[0])
sin = nodo('ShaderNodeMath', operation='SINE'); L.new(mul.outputs[0], sin.inputs[0])
cr = nodo('ShaderNodeMapRange'); cr.inputs['From Min'].default_value = -1; cr.inputs['From Max'].default_value = 1
L.new(sin.outputs[0], cr.inputs['Value'])
# zona di cartone: sopra --da, sotto --fino e, se il modello ha la mappa del metallo (Tripo con pbr), solo dove NON è metallo
alt = nodo('ShaderNodeMapRange'); alt.inputs['From Min'].default_value = a.da; alt.inputs['From Max'].default_value = a.da + 0.08
L.new(sep.outputs['Z'], alt.inputs['Value'])
if a.fino is not None:
    tetto = nodo('ShaderNodeMapRange'); tetto.inputs['From Min'].default_value = a.fino; tetto.inputs['From Max'].default_value = a.fino - 0.08
    L.new(sep.outputs['Z'], tetto.inputs['Value'])
    sotto = nodo('ShaderNodeMath', operation='MULTIPLY'); L.new(alt.outputs[0], sotto.inputs[0]); L.new(tetto.outputs[0], sotto.inputs[1])
    alt = sotto
mappa = bsdf.inputs['Metallic'].links[0].from_socket if bsdf.inputs['Metallic'].is_linked else None
metallo = mappa if a.metallo != 'niente' else None
if a.metallo == 'colore':                    # Tripo ha dipinto il metallo di grigio ma ha lasciato vuota la mappa (la motosega):
    # soglie su valori LINEARI (i nodi non vedono l'sRGB dello schermo): grigio medio sRGB 96,92,91 = S 0,11 V 0,12
    hsv = nodo('ShaderNodeSeparateColor', mode='HSV'); L.new(tex.outputs['Color'], hsv.inputs[0])   # metallo = grigio, cioè
    grigio = nodo('ShaderNodeMapRange'); grigio.inputs['From Min'].default_value = 0.28; grigio.inputs['From Max'].default_value = 0.18
    L.new(hsv.outputs[1], grigio.inputs['Value'])                       # poco saturo (il cartone, il kraft e il nastro beige lo sono)
    acceso = nodo('ShaderNodeMapRange'); acceso.inputs['From Min'].default_value = 0.03; acceso.inputs['From Max'].default_value = 0.06
    L.new(hsv.outputs[2], acceso.inputs['Value'])                       # e non troppo scuro (il nastro nero delle maniglie resta)
    mc = nodo('ShaderNodeMath', operation='MULTIPLY'); L.new(grigio.outputs[0], mc.inputs[0]); L.new(acceso.outputs[0], mc.inputs[1])
    if mappa is not None:
        mx = nodo('ShaderNodeMath', operation='MAXIMUM'); L.new(mappa, mx.inputs[0]); L.new(mc.outputs[0], mx.inputs[1]); metallo = mx.outputs[0]
    else: metallo = mc.outputs[0]
    if not bsdf.inputs['Roughness'].is_linked: print('   ATTENZIONE: senza mappa ORM il metallo non luccicherà (rigenerare su Tripo con pbr)')
if metallo is not None:
    duro = nodo('ShaderNodeMapRange'); duro.inputs['From Min'].default_value = 0.6; duro.inputs['From Max'].default_value = 0.3
    L.new(metallo, duro.inputs['Value'])                                 # 1 dove è cartone, 0 dove è metallo
    carta = nodo('ShaderNodeMath', operation='MULTIPLY'); L.new(alt.outputs[0], carta.inputs[0]); L.new(duro.outputs[0], carta.inputs[1])
    alt = carta
peso = nodo('ShaderNodeMath', operation='MULTIPLY'); L.new(cr.outputs[0], peso.inputs[0]); L.new(alt.outputs[0], peso.inputs[1])
f = nodo('ShaderNodeMath', operation='MULTIPLY'); f.inputs[1].default_value = a.forza; L.new(peso.outputs[0], f.inputs[0])
# valli più scure, verso il kraft
valli = nodo('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
L.new(f.outputs[0], valli.inputs['Factor']); L.new(tex.outputs['Color'], valli.inputs['A'])
valli.inputs['B'].default_value = (0.30, 0.18, 0.08, 1)

# vernice scrostata: dove il rumore supera la soglia torna fuori il cartone nudo, con le sue onde
ru = nodo('ShaderNodeTexNoise'); ru.inputs['Scale'].default_value = a.chiazze
ru.inputs['Detail'].default_value = 2; ru.inputs['Roughness'].default_value = 0.65; L.new(norm.outputs[0], ru.inputs['Vector'])
soglia = nodo('ShaderNodeMapRange'); soglia.inputs['From Min'].default_value = 0.62 - a.scrosta * 0.3
soglia.inputs['From Max'].default_value = 0.66 - a.scrosta * 0.3; L.new(ru.outputs['Fac'], soglia.inputs['Value'])
chiazza = nodo('ShaderNodeMath', operation='MULTIPLY'); L.new(soglia.outputs[0], chiazza.inputs[0])
if a.scrosta > 0: L.new(alt.outputs[0], chiazza.inputs[1])
else: chiazza.inputs[1].default_value = 0
kraft = nodo('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
kraft.inputs['A'].default_value = (0.50, 0.33, 0.17, 1); kraft.inputs['B'].default_value = (0.72, 0.62, 0.52, 1)
L.new(cr.outputs[0], kraft.inputs['Factor'])
nudo = nodo('ShaderNodeMix', data_type='RGBA', blend_type='MIX')
L.new(chiazza.outputs[0], nudo.inputs['Factor']); L.new(valli.outputs['Result'], nudo.inputs['A']); L.new(kraft.outputs['Result'], nudo.inputs['B'])

# cottura in emissione sulla stessa UV
em = nodo('ShaderNodeEmission'); L.new(nudo.outputs['Result'], em.inputs['Color'])
out = next(n for n in N if n.type == 'OUTPUT_MATERIAL')
vecchio = out.inputs['Surface'].links[0].from_socket
L.new(em.outputs[0], out.inputs['Surface'])
cotta = bpy.data.images.new('cartone-ondulato', W, H, alpha=False)
dest = nodo('ShaderNodeTexImage'); dest.image = cotta; N.active = dest; dest.select = True
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; sc.cycles.device = 'CPU'; sc.render.bake.margin = 8
bpy.ops.object.bake(type='EMIT')

# con la mappa del metallo (ORM di Tripo: R occlusione, G rugosità, B metallo) anche il cartone torna OPACO: Tripo gli dà
# una rugosità intorno a 0,5 e alla luce vera la metà di cartone luccicava come plastica. Il metallo resta com'è.
if metallo is not None and bsdf.inputs['Roughness'].is_linked:
    sepc = bsdf.inputs['Roughness'].links[0].from_node
    orm = sepc.inputs[0].links[0].from_node
    opaco = nodo('ShaderNodeMix', data_type='FLOAT'); L.new(alt.outputs[0], opaco.inputs['Factor'])
    L.new(sepc.outputs[1], opaco.inputs['A']); opaco.inputs['B'].default_value = 0.92
    comb = nodo('ShaderNodeCombineColor'); L.new(sepc.outputs[0], comb.inputs[0]); L.new(opaco.outputs[0], comb.inputs[1])
    L.new(metallo if a.metallo == 'colore' else sepc.outputs[2], comb.inputs[2]); L.new(comb.outputs[0], em.inputs['Color'])
    w2, h2 = orm.image.size
    orm2 = bpy.data.images.new('orm-cartone', w2, h2, alpha=False); orm2.colorspace_settings.name = 'Non-Color'
    dest2 = nodo('ShaderNodeTexImage'); dest2.image = orm2; N.active = dest2; dest2.select = True
    bpy.ops.object.bake(type='EMIT')
    orm.image = orm2
    print('   cartone opaco: rugosità 0,92 dove non è metallo')

L.new(vecchio, out.inputs['Surface']); tex.image = cotta
for n in nuovi: N.remove(n)
bpy.ops.export_scene.gltf(filepath=a.uscita, export_format='GLB', export_image_format='JPEG', export_yup=True)
print('ONDULATA', os.path.basename(a.uscita), f'· {a.onde:g} onde · scrosta {a.scrosta:g} ·', round(os.path.getsize(a.uscita) / 1048576, 2), 'MB')
