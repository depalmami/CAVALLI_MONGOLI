# Le richieste mandate a Tripo

I testi esatti degli oggetti delle canzoni (2 dic 2026), da riusare per rifarli o per farne di nuovi nello stesso stile.

## Impostazioni comuni

Strumento `tripo_text_to_model` con:
- `family` hd;
- `model_version` v3.1-20260211;
- `face_limit` 20000;
- `texture` sì, `texture_quality` standard (2K);
- `delight` sì.

Costo di riferimento: 25 crediti a oggetto (15 il modello, 10 la texture 2K). Ogni oggetto ci ha messo fra 50 e 95 secondi.

La chiave di idempotenza è `cm-<nome>-cartone-v1`. Per rifare un oggetto con un testo diverso serve una chiave nuova (`-v2`): con la stessa chiave Tripo restituisce il compito di prima.

## Lo stampo

Ogni testo segue lo stesso schema, in quest'ordine:
1. l'oggetto «handmade from brown corrugated cardboard, like a school craft project»;
2. le sue parti principali;
3. i colori a «poster paint» sbiadito;
4. «visible cardboard edges and seams and strips of beige packing tape»;
5. sempre in fondo: «Chunky, thick, toy-like shapes, matte paper texture, no text, no logos, isolated object.»

Il testo negativo parte sempre da: `realistic, glossy, shiny plastic, metal, text, letters, numbers, logo, people, ground, base, stand`.

Le onde del cartone non si chiedono a Tripo: le aggiunge `ondula-cartone.py` (vedi LEGGIMI).

## Gli oggetti

| Nome | Testo (dopo «… like a school craft project:») | Aggiunte al negativo |
|---|---|---|
| mongolfiera | vedi LEGGIMI, «La richiesta della mongolfiera» | `realistic fabric` |
| scivolo | a ladder with thick cardboard rungs on one side, a small square platform on top with low side walls, and a long straight slide chute going down to the ground, painted with faded red and yellow poster paint | `children` |
| sterco | (*A big cartoon pile of poop handmade from crumpled brown cardboard and papier-mache*) three lumpy stacked coils getting smaller towards a curled tip on top, painted with dark brown poster paint over the cardboard, with visible torn paper edges; no face, no eyes | `face, eyes, plate` |
| ruspa | (*A bulldozer*) a boxy driver cab with open windows, a big curved front blade, two caterpillar tracks made of bent cardboard strips, an exhaust pipe made from a paper tube, painted with faded yellow poster paint and black and yellow hazard stripes on the blade | `driver` |
| stalla | (*A small Mexican-style horse stable*) low adobe walls painted with faded terracotta and white poster paint, an open front with a half door, a sloped roof of curved cardboard roof tiles held up by thick wooden-stick posts, a tall green cactus made of painted cardboard standing next to the wall and a straw sombrero hanging on a post | `horses, animals` |
| bullone (prima versione, scartata: tozzo e arrugginito) | (*A giant bolt standing upright with its big hexagonal head on top and a hexagonal nut screwed halfway down the shaft*) a thick round shaft with the screw thread made from a spiral strip of cardboard wrapped around it, painted with faded silver-grey poster paint with rusty orange patches | `shiny metal, chrome, sand` |
| ventilatore | (*A giant standing electric fan*) a round open cage made of thin cardboard strips in front, three wide curved blades inside, a round motor housing behind the blades, a tall straight pole and a heavy round foot on the bottom, painted with faded light blue and white poster paint | — |
| geyser | (*A small geyser mound of a hot spring … and papier-mache*) a low lumpy cone of cardboard rocks with a round open hole on top, painted with faded orange, ochre and white mineral crust colors in rings, with a shallow round rim of flat cardboard stones around the base; no water, no steam | `water, steam, smoke` |
| trampolino | (*A swimming pool diving board*) a long flat springboard plank sticking far out from a sturdy boxy stand, a short ladder with two curved handrails at the back, painted with faded white and pool-blue poster paint; no water, no pool | `water, pool, tiles` |
| casse | (*A tall stack of party loudspeakers handmade from brown corrugated cardboard boxes*) four boxy speakers piled on top of each other, slightly crooked, each painted matte black with big round speaker cones made from grey paper plates, and a small DJ mixer box with round knobs and sliders sitting on top | `cables` |
| motosega | (*A chainsaw*) a chunky boxy motor body painted with faded orange poster paint, a long flat guide bar painted silver-grey with a chain of small cardboard teeth running around its edge, a curved top handle and a rear handle wrapped in black tape | `chrome, brand, hands` |

Fra parentesi e in corsivo c'è l'inizio del testo, quando non è «A <oggetto> handmade from brown corrugated cardboard».

## Metà e metà

Stesse impostazioni, più **`pbr` attivo** (+5 crediti di riferimento: 30 in tutto). La chiave è `cm-<nome>-cartone-v2-metallo`.

**Bullone** (quello nel progetto, 2 dic 2026, 82 s):

> A giant hex bolt standing upright, tall and slender, with a big hexagonal head on top, a long threaded shaft and a hexagonal nut screwed near the bottom. It is half real metal and half handmade cardboard: the upper half, the head and the top of the shaft, is real worn grey steel with scratches and a few rust spots; the lower half, the rest of the threaded shaft and the nut, is made of brown corrugated cardboard like a school craft project, with the thread made from a spiral strip of cardboard, visible cardboard edges and seams and strips of beige packing tape. The steel turns into cardboard in the middle of the shaft along a ragged torn edge. Chunky, thick, toy-like shapes, no text, no logos, isolated object.

Testo negativo: `realistic photo, glossy plastic, chrome mirror, text, letters, numbers, logo, people, ground, base, stand, sand`.

Lo schema da riusare:
1. «It is half real <materiale> and half handmade cardboard»;
2. quale parte è di quale materiale;
3. dove passa il confine («along a ragged torn edge»).

Nel negativo `glossy plastic` e `chrome mirror` al posto di `metal`.

**Motosega** (80 s). Tripo ha lasciato vuota la mappa del metallo, quindi in Blender si usa `--metallo colore`:

> A chainsaw that is half real metal and half handmade cardboard: the long guide bar and the chain with its sharp teeth are real worn steel, scratched and slightly oily; the chunky boxy motor body, the curved top handle and the rear handle are made of brown corrugated cardboard like a school craft project, painted with faded orange poster paint, with visible cardboard edges and seams and strips of beige packing tape, and the rear handle wrapped in black tape. The steel bar comes out of the cardboard body through a ragged torn hole. Chunky, thick, toy-like shapes, no text, no logos, isolated object.

Negativo: `realistic photo, glossy plastic, chrome mirror, text, letters, numbers, logo, brand, people, hands, ground, base, stand`.

**Ruspa** (105 s). Mappa del metallo quasi vuota, quindi `--metallo colore`. Il davanti esce verso +X, quindi `GIRA=-90`:

> A bulldozer that is half real metal and half handmade cardboard: the big curved front blade and the two caterpillar tracks are real heavy worn steel, scratched and dented with some rust; the boxy driver cab with open windows, the engine body and the exhaust pipe are made of brown corrugated cardboard like a school craft project, painted with faded yellow poster paint with black and yellow hazard stripes painted on the cab sides, with visible cardboard edges and seams and strips of beige packing tape. The steel parts are fixed to the cardboard body with chunky tape and big bolts. Chunky, thick, toy-like shapes, no text, no logos, isolated object.

Negativo: `realistic photo, glossy plastic, chrome mirror, text, letters, numbers, logo, brand, people, driver, ground, base, stand`.

**Mongolfiera** (77 s). La chiave è `cm-mongolfiera-cartone-v2-goretex`. La stoffa non è metallo, quindi in Blender si usa `--fino 0.50`:

> A hot air balloon that is half real fabric and half handmade cardboard: the upper half of the round envelope is real technical Gore-Tex nylon fabric in bright blue and orange vertical panels, with stitched seams and a slight synthetic sheen; the lower half of the envelope is built from curved brown corrugated cardboard panels joined with strips of beige packing tape, painted with faded blue and orange poster paint, with visible cardboard edges. The fabric is sewn onto the cardboard along a ragged line around the middle of the envelope. Underneath hangs a small square basket made from a cardboard box, tied with string ropes, and a tin-can burner above the basket. Chunky, toy-like shapes, no text, no logos, isolated object.

Negativo: `realistic photo, glossy plastic, chrome, text, letters, numbers, logo, people, ground, base, stand`.

Il cartone è venuto più basso di come era scritto: è un terzo dell'involucro, non metà.

## Personaggi

**Boscaiolo** (3 dic 2026, 73 s): HD v3.1, 20000 facce, texture 2K, `delight`. Poi `tripo_rig_model` (biped, mixamo) e `tripo_retarget_model` (`preset:biped:run`).

> A burly lumberjack man, full body, standing straight in a T-pose with both arms stretched out horizontally to the sides and legs slightly apart, empty open hands. He looks handmade from brown corrugated cardboard like a school craft project: a red and black checkered flannel shirt painted with poster paint, blue work trousers with suspenders, chunky brown work boots, a big bushy beard made of cardboard strips, a red knitted beanie hat, with visible cardboard edges and seams and strips of beige packing tape. Chunky, toy-like proportions, matte paper texture, no tools, no chainsaw, no axe, no text, no logos, isolated character.

Negativo: `realistic photo, glossy plastic, metal, chainsaw, axe, tools, weapon, text, letters, numbers, logo, ground, base, stand, horse`.

**DJ** (3 dic 2026): HD v3.1, 20000 facce, texture standard, `delight`. Poi `tripo_rig_model` (biped, mixamo) e `tripo_retarget_model` (`preset:biped:dance_02`, 12,8 s, unito senza `--sulposto`: balla sul posto).

> A flashy party DJ man, full body, standing straight in a T-pose with both arms stretched out horizontally to the sides and legs slightly apart, empty open hands. He looks handmade from brown corrugated cardboard like a school craft project: huge round headphones on his head, dark sunglasses, a baseball cap worn backwards, a shiny neon pink and electric blue tracksuit painted with poster paint, a big gold chain necklace made of cardboard, white chunky sneakers, with visible cardboard edges and seams and strips of beige packing tape. Chunky, toy-like proportions, matte paper texture, no microphone, no objects in hands, no text, no logos, isolated character.

Negativo: `realistic photo, glossy plastic, metal, microphone, turntable, objects, text, letters, numbers, logo, ground, base, stand`.

**Carro del DJ** (3 dic 2026): HD v3.1, 20000 facce, texture standard, `delight`. Usato così com'è, solo decompresso con `srotola.mjs`.

> A mobile DJ booth on a small four-wheeled cart, like a party float, handmade from brown corrugated cardboard like a school craft project: a flat open platform deck on four chunky cardboard wheels, at the front of the deck a DJ table with two turntables and a big mixer full of round knobs and one huge red button, tall stacks of loudspeakers with round speaker cones on both sides of the deck, a small arch of disco lights on top, painted with matte black, neon pink and electric blue poster paint, with visible cardboard edges and seams and strips of beige packing tape. Chunky, toy-like shapes, matte paper texture, no people, no text, no logos, isolated object.

Negativo: `realistic photo, glossy plastic, metal, people, DJ, person, text, letters, numbers, logo, ground, road`.

Il carro è venuto più largo che lungo, con la consolle che guarda +X: nel gioco è girato di 90° e messo di traverso sulla strada, con la consolle verso chi insegue.
