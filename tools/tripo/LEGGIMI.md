# Oggetti di scena con Tripo e Blender

Gli oggetti presi dalle canzoni (vedi `assets/live/canzoni-e-tappe.md`) nascono su **Tripo Studio** e si sistemano in **Blender**.

Ogni oggetto ha due file:
- `assets/models/<nome>/src/<nome>-tripo.glb`: l'originale di Tripo, in LFS;
- `assets/models/<nome>/<nome>.glb`: la versione per il gioco, con le onde del cartone cotte in Blender.

I testi mandati a Tripo sono in `richieste.md`.

## Gli oggetti delle canzoni (2 dic 2026)

Uno per tappa. Nel gioco li piazza e li fa ballare `3d/scenografie.js`; l'elenco, con quanti e dove, è in `assets/live/canzoni-e-tappe.md`. La motosega ancora no: è un'arma.

| Tappa · canzone | Oggetto | Misure (m) | Triangoli | Onde | Note |
|---|---|---|---|---|---|
| 1 · Mongolfiero | `mongolfiera` | alta 22 | 8.000 | tonda, 60, `--da 0.22 --fino 0.50` | **metà e metà**: sopra telo Gore-Tex vero, sotto una fascia di cartone; 0,52 MB |
| 2 · Hanno fallito | `scivolo` | 4,5 × 2,4, alto 2,6 | 8.000 | scatola | rosso; il giallo si vede poco |
| 3 · Odore del buongiorno | `sterco` | alto 0,7 | 4.000 | tonda, 40, forza 0,35 | cartapesta a spirale; vuoto sotto |
| 4 · Cantiere | `ruspa` | 5,2 di lunghezza, alta 3,2 | 9.000 | scatola, `--metallo colore`, `GIRA=-90` | **metà e metà**: cingoli e benna d'acciaio, cabina e motore di cartone giallo; il bordo arrugginito della benna è preso per cartone; 0,87 MB |
| 5 · Stalla alla messicana | `stalla` | 5 × 3,5, alta 4 | 9.000 | scatola, `GIRA=-90` | cactus e sombrero; il terracotta e bianco si vedono poco |
| 6 · Bulloncino | `bullone` | alto 3 | 6.000 | tonda, 40 | **metà acciaio e metà cartone** (rifatto, vedi sotto) |
| 7 · Pluriball | — | — | — | — | c'è già nel gioco (rotoli e barra) |
| 8 · Il segreto del rap | `ventilatore` | alto 5 | 8.000 | scatola, `GIRA=-90` | il celeste quasi non c'è; le pale sono saldate alla gabbia |
| 9 · Quindi se è come tu dici | `geyser` | 2,8 di diametro, alto 1,4 | 6.000 | tonda, 40, forza 0,4 | vulcanetto col buco; acqua e vapore vanno fatti nel gioco |
| 10 · Il tuffo | `trampolino` | 3,1 di lunghezza, alto 2,5 | 7.000 | scatola | scaletta bianca e azzurra |
| 11 · Diggiei | `casse` | alte 3 | 8.000 | scatola | 4 casse nere storte e un mixer in cima |
| 12 · Tronçonneuse | `armi/motosega` | lunga 0,9 | 15.000 | scatola, `--metallo colore` | **metà e metà**: lama e catena d'acciaio scuro, corpo di cartone arancione; è un'arma (`assets/models/armi/LEGGIMI.md`); 0,95 MB |

Il comando per ogni oggetto, tutto di fila: `porta-in-gioco.sh` (vedi «Comandi»).

### Metà e metà: materiale vero e cartone

Non tutto deve essere di cartone. Il bullone (2 dic 2026, richiesta dell'utente) ha la testa e la parte alta del gambo in acciaio vero e graffiato; il resto del gambo e il dado sono di cartone, con un bordo strappato in mezzo.

Come si fa:
- **Su Tripo**, il testo dice quale parte è del materiale vero e quale di cartone, e dove passa il confine. Va chiesto con **`pbr` attivo** (+5 crediti): così arrivano anche la mappa normale e la ORM (occlusione, rugosità, metallo), e il metallo luccica davvero.
- **In Blender** non serve dire dove sta il metallo: `ondula-cartone.py` legge la mappa del metallo.
  - Mette onde e scrostature solo dove non è metallo.
  - Porta il cartone a rugosità 0,92. Tripo gli dava circa 0,5 e alla luce vera sembrava plastica.
  - **Tripo non compila sempre la mappa del metallo.** Il bullone ce l'aveva (metallo sul 40% della texture), la ruspa quasi vuota (5%), la motosega vuota del tutto, anche se la lama era dipinta di grigio. Con `--metallo colore` lo script tratta come metallo anche ciò che è grigio: poco saturo e né nero né quasi bianco. Poi riscrive la mappa ORM, così il grigio luccica.
    - Le soglie sono su valori lineari, perché i nodi non vedono l'sRGB dello schermo.
    - Il nastro nero delle maniglie resta non metallo.
    - La ruggine arancione viene presa per cartone.
  - **Per materiali non metallici**, come il telo Gore-Tex della mongolfiera, la mappa non aiuta: si dice a che altezza smettere con `--fino` (frazione dell'altezza). La fascia di sfumatura è 0,08.
  - Per sapere se Tripo ha compilato la mappa: media del canale B della texture ORM (è nel foglio di analisi solo come «collegati: Metallic»).
- **Le anteprime Workbench** fanno vedere il metallo come grigio piatto. Per giudicarlo serve una luce vera, con un cielo che si rifletta.
- **Nel gioco** c'è già il riflesso del cielo (`scene.environment` in `horse-racing-3d.html`), quindi l'acciaio rifletterà.

Le prime versioni tutte di cartone di bullone, ruspa, motosega e mongolfiera restano nell'account Tripo, ma non sono più nel progetto.

Il «davanti» è verso la camera: -Y in Blender, +Z nel glTF. Tripo a volte consegna l'oggetto girato di lato, col davanti verso +X: in quel caso si usa `GIRA=-90`.

## Chi fa cosa

### Su Tripo: la forma e la texture di partenza

È la parte che a mano costerebbe giorni e che Tripo fa in poco più di un minuto. La mongolfiera ci ha messo 76 secondi.

- **Da testo**, con il connettore di Claude: `tripo_text_to_model`.
  - Impostazioni usate: HD v3.1, triangoli, `face_limit` 20000, texture 2K, `delight` attivo.
  - Costo di riferimento: circa 25 crediti (15 il modello, 10 la texture 2K).
- **Chiedere subito poche facce.** Con `face_limit` 20000 (il minimo per HD a triangoli) arriva un file da 1 MB.
  - Le armi, scaricate dal sito con le impostazioni di serie, erano da 2 milioni di triangoli e 65 MB.
- **`delight` sempre attivo.** Toglie le luci cotte nella texture: la luce la mette il gioco, diversa per ogni tappa.
- **Da immagine** (`tripo_image_to_model`) quando c'è un riferimento preciso, per esempio un disegno della band o una foto.
- **Le cose che costano e servono solo a volte:**
  - pezzi separati (`generate_parts` 30 crediti, `segment_model` 40);
  - scheletro e animazioni (`rig_model` 20, `retarget_model` 10): da provare sui personaggi umani, come il bagnino o Maria;
  - riduzione «pulita» delle facce (`smart_low_poly`, 30 crediti, solo con un piano a pagamento).

  Per un oggetto che si vede da lontano Blender fa lo stesso gratis.

### In Blender: tutto quello che deve essere uguale ogni volta

È gratis, si ripete con uno script ed è dove si decide come l'oggetto entra nel gioco.

1. **Srotolare il file.** Tripo comprime i GLB (EXT_meshopt_compression), e l'importatore di Blender non li legge: `srotola.mjs`.
2. **Misura, origine, verso.** Altezza vera in metri, origine al centro della base, Y in su: `prepara-oggetto.py --alto`.
3. **Peso da gioco.** Decimazione e texture a 1024 (`--tris`, `--tex`).
   - Mongolfiera: da circa 19.400 a 8.000 triangoli, 0,45-0,52 MB con le texture in JPEG.
   - Da lontano non si vede differenza; da vicino l'involucro diventa un po' bitorzoluto.
4. **Tagliare i pezzi da muovere.** Tripo consegna un pezzo unico: la mongolfiera è tutta saldata, involucro, corde, bruciatore e cesta. Se la cesta deve dondolare, o serve sapere dov'è il bruciatore per la fiammata, si taglia in Blender con un piano all'altezza giusta. È più economico del `segment_model` di Tripo.
5. **Il «cartone» che Tripo non fa.** Le onde del cartone ondulato e la vernice scrostata si cuociono nella texture con `ondula-cartone.py`: gratis, ripetibile, e lascia intatti i colori di Tripo. Vedi «Più cartone» qui sotto.
6. **Scritte e loghi.** Tripo le scrive storpiate, perciò nel testo della richiesta c'è sempre «no text, no logos». Le scritte (FALLITO, BUSINESS PLAN, OLTRE IL FRONTIERO) vanno messe dopo: in Blender come decalcomania, o nel gioco disegnate su canvas, come lo striscione della partenza.
7. **Varianti di colore.** Tutte le copie escono identiche. Per variarle conviene girare la tinta in Blender, o tingere ogni copia nel gioco, piuttosto che pagare una ritexture su Tripo.
8. **Anteprime e prove di scena**, prima di toccare il gioco.

### Nel gioco (quando si deciderà di toccarlo)

Le tappe non si toccano finché non lo decide l'utente. Quando si farà, toccheranno al gioco:

- il piazzamento lungo la pista;
- il dondolio;
- la fiammata col nitro;
- tutto quello che batte a tempo, sempre attraverso la centralina (regola del livello 0).

Il GLB che esce da Blender è in chiaro: il `GLTFLoader` del gioco lo legge senza decoder meshopt.

## Comandi

Tutto di fila, dall'URL firmato di Tripo (o da un GLB già scaricato) al file per il gioco:

```sh
MODULI=<cartella con node_modules> ANTEPRIMA=<cartella> [GIRA=-90] \
  tools/tripo/porta-in-gioco.sh <nome> <url | file.glb> <tonda|scatola> <altezza m> <triangoli> [opzioni di ondula-cartone]
# es.: tools/tripo/porta-in-gioco.sh sterco sterco-tripo.glb tonda 0.7 4000 --onde 40 --forza 0.35
```

Un passo alla volta:

```sh
# una volta sola, in una cartella qualsiasi (qui: lo scratchpad)
npm install @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer

# 1. srotola il GLB scaricato da Tripo
MODULI=<cartella con node_modules> node tools/tripo/srotola.mjs mongolfiera-tripo.glb mongolfiera-chiaro.glb

# 2. solo analisi e anteprima (triangoli, pezzi staccati, texture; 4 viste con texture e 4 con la sola forma)
blender -b -P tools/tripo/prepara-oggetto.py -- mongolfiera-chiaro.glb --anteprima <cartella>

# 3. (oggetti di cartone tondi) onde del cartone e vernice scrostata, cotte nella texture a 2K
#    --forma tonda (onde attorno all'asse) o scatola (onde lungo le pareti); --da 0.22 lascia stare la cesta
blender -b -P tools/tripo/ondula-cartone.py -- mongolfiera-chiaro.glb mongolfiera-ondulata.glb --forma tonda --onde 60 --scrosta 0.12 --da 0.22 --fino 0.50

# 4. versione per il gioco (texture in JPEG)
blender -b -P tools/tripo/prepara-oggetto.py -- mongolfiera-ondulata.glb assets/models/mongolfiera/mongolfiera.glb \
    --alto 22 --tris 8000 --tex 1024 --anteprima <cartella>
```

Ondulare prima di decimare: la cottura usa la texture a 2K e la geometria piena, poi `prepara-oggetto.py` riduce tutte e due.

## La richiesta della mongolfiera

Il testo mandato a Tripo, da riusare come modello per gli altri oggetti:

> A hot air balloon handmade from brown corrugated cardboard, like a school craft project: the round envelope is built from curved cardboard panels joined with strips of beige packing tape, painted with wide faded blue and orange vertical stripes in poster paint, with visible cardboard edges and seams. Underneath hangs a small square basket made from a cardboard box, tied to the envelope with string ropes, and a tin-can burner above the basket. Chunky, thick, toy-like shapes, matte paper texture, no text, no logos, isolated object.

Testo negativo: `realistic fabric, glossy, shiny plastic, text, letters, logo, people, ground, base, stand`.

Cosa è uscito:
- un pezzo unico, con l'involucro aperto sotto;
- una sola texture di colore a 2K, opaca (rugosità 0,9), senza ombre cotte;
- il nastro adesivo, la cesta di cartone e il bruciatore si leggono bene.

Cosa non è uscito: il cartone ondulato sull'involucro si vede poco, sembra più carta dipinta.

## Più cartone

Due strade provate sulla mongolfiera, il 2 dic 2026.

**Su Tripo, solo la texture rifatta: bocciata.**
- Strumento: `tripo_texture_model` sullo stesso modello, solo testo, 2K, `delight`.
- Testo: tutto in cartone kraft, onde a vista lungo i pannelli, bordi ondulati sulle cuciture, strisce blu e arancio a pennello con il cartone che traspare.
- Ci ha messo 32 secondi.
- Il costo non è documentato: la skill dà solo i 10 crediti della texture 2K, e il compito è andato sul motore texture v3.5.
- Risultato: un marrone uniforme e sfocato. Le strisce blu e arancio sono sparite, le onde non ci sono.
- Il modello resta nell'account Tripo, ma non è nel progetto.

**In Blender, onde e vernice scrostata cotte nella texture: tenuta.**
- `ondula-cartone.py` sulla texture originale di Tripo, che conserva le strisce.
- Le onde corrono in verticale attorno all'asse dell'involucro.
  - Valori scelti: 60 onde per giro, forza 0,55.
  - 180 onde o forza 0,25 non si vedono già nelle anteprime.
- Le chiazze di vernice mancante sono grandi come una mano.
  - Valore scelto: `--scrosta 0.12`.
  - Con 0,35 le strisce quasi spariscono.
- Cesta, corde e bruciatore restano com'erano: sotto il 22% dell'altezza non si tocca niente.
- Versione per il gioco: 8.000 triangoli, 0,45 MB con la texture in JPEG.

La regola che ne esce: a Tripo si chiedono forma e colori. Il materiale «da cartone» si aggiunge dopo in Blender, sempre uguale per tutti gli oggetti di scena: così sembrano tutti fatti con lo stesso cartone.

## Personaggi con scheletro: il boscaiolo (3 dic 2026)

I nemici a piedi della tappa 12. Si fanno così, ed è anche la strada per il bagnino o Maria.

1. **Su Tripo, il modello.** `tripo_text_to_model`, come gli oggetti, ma il testo chiede:
   - una **posa a T**, braccia aperte e gambe un po' divaricate;
   - **mani vuote**, «no tools, no chainsaw». L'attrezzo si aggancia dopo nel gioco: se è fuso nella mano, lo scheletro lo deforma.
   Testo in `richieste.md`.
2. **Su Tripo, lo scheletro.** `tripo_rig_model` con `topology: biped` e `spec: mixamo`, 20 crediti, pronto in 10 secondi. Le ossa hanno i nomi standard: `mixamorig:RightHand`, `mixamorig:Hips`…
3. **Su Tripo, l'animazione.** `tripo_retarget_model` con un preset, 10 crediti, pronto in 4 secondi.
   - I preset si elencano con `tripo_list_motion_presets`: `preset:biped:run`, `slash`, `hurt`, `jump`, `idle`…
   - L'animazione arriva in un GLB a parte, con le sole ossa.
4. **Unire.** `unisci-animazioni.mjs` copia le animazioni dentro il modello, collegandole per nome d'osso, e scrive un GLB in chiaro.
   - **`--sulposto` è indispensabile per le corse.** Il bacino di Tripo avanza di ~2,5 m a ciclo; nel gioco la strada scorre già, e l'omino scatterebbe indietro a ogni giro.
   ```sh
   MODULI=<node_modules> node tools/tripo/unisci-animazioni.mjs boscaiolo-tripo-rig.glb assets/models/boscaiolo/boscaiolo.glb --sulposto Run=corsa-tripo.glb
   ```
5. **Nel gioco.** Si dà a `HorseActor` come modello (`{ url, yaw, template, clips, clip }`, come il protagonista).
   - La corsa la trova per nome (`/gallop|run|canter/`).
   - Le ossa da cavallo che non trova le ignora.
   - Il GLB di Tripo guarda verso +X: `yaw: -π/2` lo gira come i cavalli.
   - L'attrezzo si aggancia all'osso della mano, nello spazio mondo, a ogni fotogramma (`3d/boscaioli.js`).

**Da sapere:**
- Gli originali stanno in `assets/models/boscaiolo/src/`, in LFS.
- Lo slancio della corsa porta il braccio fino all'orizzontale: nelle foto può sembrare una posa a T, ma non lo è (misurato).
- Non si usa `prepara-oggetto.py` sui personaggi con scheletro: applicare scala e trasformazioni romperebbe lo skinning.

**Il secondo: il DJ della tappa 11** (`assets/models/dj/dj.glb`). Stessa ricetta, con il ballo `preset:biped:dance_02` al posto della corsa.
- Il ballo si unisce **senza** `--sulposto`: si sposta poco e resta sul carro.
- Nel gioco non passa da `HorseActor`: `3d/dj.js` lo carica da sé, lo mette sulla pedana del carro e fa girare la clip «Dance» con un suo mixer.
- Altezza: a 1450 unità spariva dietro la consolle del carro; a 1900 se ne vede il busto.
