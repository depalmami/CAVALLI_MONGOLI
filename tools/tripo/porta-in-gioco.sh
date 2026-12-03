#!/bin/zsh
# PORTA IN GIOCO UN OGGETTO DI SCENA DI TRIPO, tutto di fila (vedi tools/tripo/LEGGIMI.md):
#   1. scarica l'originale (o lo copia, se è un file) in assets/models/<nome>/src/<nome>-tripo.glb (in LFS)
#   2. lo srotola (srotola.mjs: via la compressione meshopt che Blender non legge)
#   3. cuoce il cartone ondulato e la vernice scrostata (ondula-cartone.py)
#   4. lo prepara per il gioco (prepara-oggetto.py): altezza vera, origine alla base, decimato, texture 1024 in JPEG
#
# uso:  MODULI=<cartella con node_modules> [ANTEPRIMA=<cartella>] [GIRA=-90] \
#         tools/tripo/porta-in-gioco.sh <nome> <url firmato di Tripo | file .glb> <tonda|scatola> <altezza m> <triangoli> [opzioni di ondula-cartone]
# esempio:  tools/tripo/porta-in-gioco.sh ruspa "$URL" scatola 3.2 8000
#           GIRA=-90 porta il davanti dell'oggetto da +X verso la camera (-Y in Blender, +Z nel glTF)
# Le armi no: dopo il passo 3 passano da tools/armi/prepara-arma.py (impugnatura nell'origine).
set -e -o pipefail
[[ $# -ge 5 && -n $MODULI ]] || { sed -n '2,13p' $0; exit 1 }
foto=(); [[ -n $ANTEPRIMA ]] && foto=(--anteprima $ANTEPRIMA)
nome=$1; da=$2; forma=$3; alto=$4; tris=$5; shift 5
radice=${0:A:h:h:h}; cd $radice
B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
tmp=$(mktemp -d)
mkdir -p assets/models/$nome/src
orig=assets/models/$nome/src/$nome-tripo.glb
if [[ -f $da ]]; then cp $da $orig; else curl -sS -o $orig "$da"; fi
node tools/tripo/srotola.mjs $orig $tmp/chiaro.glb
$B -b -P tools/tripo/ondula-cartone.py -- $tmp/chiaro.glb $tmp/$nome.glb --forma $forma "$@" 2>&1 | grep -E 'ONDULATA|rror'
$B -b -P tools/tripo/prepara-oggetto.py -- $tmp/$nome.glb assets/models/$nome/$nome.glb --alto $alto --tris $tris --tex 1024 \
    --gira ${GIRA:-0} $foto 2>&1 | grep -E 'triangoli|pezzi|anteprima |scritto|rror'
rm -rf $tmp
