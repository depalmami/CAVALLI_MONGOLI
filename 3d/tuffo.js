// IL TUFFO DAI TRAMPOLINI — la regola della tappa 10 (Rovine di Khar Balgas, RAZZIA, tramonto ↔ «Il tuffo»). Scelto dall'utente
// il 3 dic 2026: «mi tuffo nella ghiaia», «mi tuffo dalle scale», «la bomba e la panciata».
//
// I trampolini stanno SULLA strada (li piazza 3d/scenografie.js, `tuffi`): una rampa di cartone sale dal suolo alla cima della
// torretta, poi l'asse va avanti fino alla punta. Chi imbocca la rampa ci resta sopra (la rampa lo tiene in corsia), corre
// sull'asse e dalla punta si tuffa: un volo di circa un secondo.
//   LA BOMBA     in aria si preme un colpo: il cavallo si raccoglie e fa la capriola. Atterrando, il rivale sotto di te è
//                abbattuto e quelli vicini prendono una botta. Anche senza nessuno sotto, è un atterraggio pulito.
//   LA PANCIATA  in aria non si fa niente: si atterra di pancia, con un po' di danno e la velocità che cala.
// In aria i rivali non ti arrivano. Chi va contro la rampa o la torretta di lato viene scostato (fanno muro); sotto l'asse si
// passa.
//
// Il modulo tiene solo lo stato del salto e la geometria; gli effetti (danni, scritte, scintille) li decide la pagina, a cui
// passo() restituisce gli eventi: 'sale', 'stacca', 'atterra' { bomba }.
//
// REGOLA DEL LIVELLO 0: qui niente va a tempo di musica. Il salto è fisica, non festa.

export const TUFFO = {
  presa: 0.3,           // per salire: quanto vicino al centro della rampa (in corsie) quando la si imbocca
  imbocco: 0.4,         // fin dove (frazione della rampa) la si può ancora imboccare; più avanti di lato è muro
  guida: 9,             // quanto in fretta la rampa ti tiene al centro (1/s)
  salto: 8000,          // la spinta in su dell'asse alla punta (unità/s)
  gravita: 20000,       // unità/s²: un volo da cartone animato, ~1 s e ~12 m a tutta
  muro: 0.06,           // margine laterale oltre la mezza larghezza, per il muro
  bomba: { centro: { gap: 1400, lat: 0.42 }, vicino: { gap: 3200, lat: 0.85 }, danno: 45 },
  panciata: { danno: 8, rallenta: 0.75 },
  cerca: 26000,         // il pilota automatico va a cercare un trampolino entro questa distanza davanti
};

export function creaTuffo({ tuffi = [], gapTo }) {
  let stato = 'terra', T = null, y = 0, vy = 0, bomba = false, giro = 0, vGiro = 0, tAria = 0;
  const lungo = t => t.punta - t.inizio;
  // la quota della superficie a distanza s dall'inizio della rampa: rampa, cima della torretta, asse che sale un filo
  function profilo(t, s) {
    const lr = t.fondo - t.inizio;
    if (s <= 0) return 0;
    if (s < lr) return t.cima * s / lr;
    if (s < t.pos0 - t.inizio) return t.cima;
    return t.cima + (t.asse - t.cima) * Math.min(1, (s - (t.pos0 - t.inizio)) / (t.punta - t.pos0));
  }

  // un passo di fisica. G = { playerX, attivo (si corre), speed }. Restituisce un evento o null.
  function passo(dt, G) {
    let ev = null;
    if (stato === 'terra' && G.attivo) {
      for (const t of tuffi) {
        const s = -gapTo(t.inizio);
        if (s < 0 || s > lungo(t)) continue;
        if (s <= (t.fondo - t.inizio) * TUFFO.imbocco && Math.abs(G.playerX - t.lat) < TUFFO.presa) { stato = 'rampa'; T = t; ev = { tipo: 'sale' }; break; }
      }
    }
    if (stato === 'rampa') {
      const s = -gapTo(T.inizio);
      y = profilo(T, s);
      if (s >= lungo(T)) { stato = 'aria'; vy = TUFFO.salto; bomba = false; giro = 0; vGiro = 0; tAria = 0; ev = { tipo: 'stacca' }; }
      else if (s < -500) { stato = 'terra'; y = 0; T = null; }          // tornato indietro (ripartenza): giù
    }
    if (stato === 'aria') {
      tAria += dt; vy -= TUFFO.gravita * dt; y += vy * dt;
      if (bomba) giro = Math.min(Math.PI * 2, giro + vGiro * dt);
      if (y <= 0) { y = 0; ev = { tipo: 'atterra', bomba, aria: tAria }; stato = 'terra'; T = null; giro = 0; bomba = false; }
    }
    return ev;
  }
  // in aria, un colpo: la bomba. La capriola dura quanto manca all'atterraggio, così finisce dritta.
  function faiBomba() {
    if (stato !== 'aria' || bomba) return false;
    const resta = (vy + Math.sqrt(vy * vy + 2 * TUFFO.gravita * Math.max(0, y))) / TUFFO.gravita;
    bomba = true; vGiro = Math.PI * 2 / Math.max(0.3, resta * 0.92);
    return true;
  }
  // il muro: chi tocca di lato la rampa (oltre l'imbocco) o la torretta viene scostato (playerX da aggiungere, come il carro del DJ)
  function muro(playerX) {
    if (stato !== 'terra') return 0;
    for (const t of tuffi) {
      const s = -gapTo(t.inizio);
      if (s < (t.fondo - t.inizio) * TUFFO.imbocco || s > t.pos0 - t.inizio) continue;
      const d = playerX - t.lat, w = t.largo + TUFFO.muro;
      if (Math.abs(d) < w) return (Math.sign(d) || 1) * (w + 0.04 - Math.abs(d));
    }
    return 0;
  }
  // per il pilota automatico: la corsia del prossimo trampolino davanti (null se non ce n'è uno vicino)
  function corsiaPerPilota() {
    if (stato !== 'terra') return null;
    let meglio = null, gMin = 1e9;
    for (const t of tuffi) { const g = gapTo(t.inizio); if (g > 300 && g < TUFFO.cerca && g < gMin) { gMin = g; meglio = t; } }
    return meglio ? meglio.lat : null;
  }
  // dove atterrerà, lungo la pista (distanza davanti al giocatore), alla velocità di adesso: per mirare a un rivale
  function atterraFra(speed) {
    if (stato !== 'aria') return null;
    const resta = (vy + Math.sqrt(vy * vy + 2 * TUFFO.gravita * Math.max(0, y))) / TUFFO.gravita;
    return speed * resta;
  }
  function azzera() { stato = 'terra'; T = null; y = 0; vy = 0; bomba = false; giro = 0; }

  return {
    TUFFO, passo, faiBomba, muro, corsiaPerPilota, atterraFra, azzera, tuffi,
    get quota() { return y; },                                   // unità di gioco sopra la strada
    get inAria() { return stato === 'aria'; },
    get suRampa() { return stato === 'rampa'; },
    get inBomba() { return bomba; },
    get vy() { return vy; },
    get guida() { return stato === 'rampa' ? T.lat : null; },    // la corsia in cui la rampa ti tiene
    get capriola() { return bomba ? giro : 0; },                 // radianti, in avanti
    // la panciata si vede arrivare: scendendo senza bomba il muso va giù, piatto
    get panciata() { return stato === 'aria' && !bomba && vy < 0 ? Math.min(0.55, -vy / TUFFO.salto * 0.55) : 0; },
    get stato() { return { stato, y: Math.round(y), vy: Math.round(vy), bomba, giro: +giro.toFixed(2), tAria: +tAria.toFixed(2), lat: T && T.lat }; },
  };
}
