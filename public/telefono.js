// Il telecomando di ogni giocatore
const leggi = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const salva = (k, v) => { try { localStorage.setItem(k, v); } catch { /* navigazione privata */ } };
let id = leggi('natale-id');
if (!id) { id = Array.from({ length: 16 }, () => Math.floor(Math.random() * 36).toString(36)).join(''); salva('natale-id', id); }

const app = $('#app');
let stato = null, firma = '', rientrato = false;

function avviso(r) {
  const t = r && (r.errore || r.ok);
  if (!t) return;
  document.querySelector('.avviso')?.remove();
  const d = document.createElement('div');
  d.className = 'avviso';
  d.textContent = t;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 2500);
}
const azione = async (dati) => avviso(await invia('/azione', { id, ...dati }));
const vibra = (ms) => navigator.vibrate?.(ms);

// Telefono in orizzontale: .oriz = schermo basso e largo, .ruotata = la gara girata da noi quando il telefono ha la rotazione bloccata
let gira = leggi('natale-gira') === 'si';
const dito = matchMedia('(pointer: coarse)').matches, coricato = matchMedia('(orientation: landscape)'), basso = matchMedia('(orientation: landscape) and (max-height: 560px) and (min-width: 540px)');
function verso() {
  const h = document.documentElement.classList, ruota = gira && !coricato.matches && !!app.querySelector('.corsa');
  h.toggle('ruotata', ruota); h.toggle('oriz', basso.matches); h.toggle('largo', coricato.matches || ruota);
}
for (const m of [coricato, basso]) m.addEventListener('change', verso);
verso();
// in gara, dove si può (Android), via anche la barra del browser
const pieno = () => { if (dito && (gira || coricato.matches) && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {}); };
const nonPieno = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };

const testata = (s) => `<header class="testata">${faccia(s.io.faccia)}<b>${esc(s.io.nome)}</b><span>${s.io.punti} <small>punti</small></span></header>`;
// messaggio a tutto schermo mentre si aspetta: figura (svg), titolo, sottotitolo
const attesa = (figura, testo, sotto = '', tono = '') => `<div class="messaggio ${tono}">${figura}<h1>${testo}</h1>${sotto ? `<p>${sotto}</p>` : ''}</div>`;
const mia = () => faccia(stato.io.faccia);
const numerone = (t) => `<strong class="numerone">${t}</strong>`;

const FAMIGLIA = ['Nonno Natale', 'Nonna Stella', 'Zia Perla', 'Zio Bruno', 'Marco', 'Chiara', 'Gaia', 'Noè',
  'Romeo', 'Gloria', 'Pietro', 'Viola', 'Aurora'];

function moduloNome() {
  app.innerHTML = `${LOGO}<h2>Chi sei?</h2>
    <div class="nomi">${FAMIGLIA.map((n) => `<button type="button" data-nome="${esc(n)}">${esc(n)}</button>`).join('')}</div>
    <form><input name="nome" maxlength="14" placeholder="Un altro nome" aria-label="Un altro nome" autocomplete="off" required><button>Entra</button></form>`;
  const f = app.querySelector('form');
  f.onsubmit = (e) => {
    e.preventDefault();
    entra(f.nome.value.trim());
  };
}
async function entra(nome) {
  const r = await invia('/entra', { id, nome });
  if (!r.errore) salva('natale-nome', nome);
  avviso(r);
}

const bottoni = (v, ferme) => `<div class="risposte">${v.opzioni.map((o, i) => {
  const svelata = v.fase === 'risposta';
  return `<button class="c${i} ${v.scelta === i ? 'scelto' : ''} ${svelata && v.giusta !== null ? (v.giusta === i ? 'giusta' : 'spenta') : ''}" data-scelta="${i}" ${ferme ? 'disabled' : ''}><b class="lettera">${svelata && v.giusta === i ? SPUNTA : LETTERE[i]}</b><span>${esc(o)}</span></button>`;
}).join('')}</div>`;

const schermi = {
  quiz(v) {
    const esito = v.fase === 'risposta' ? `<p class="esito-tel">${v.p ? `Esatto! <b>+${v.p}</b>` : v.scelta === null ? 'Tempo scaduto!' : 'Stavolta no'}</p>` : v.scelta !== null ? '<p class="esito-tel">Risposta inviata</p>' : '';
    return `${v.doppia ? '<p class="guida forte">Ultima domanda: vale doppio!</p>' : ''}<h2>${esc(v.testo)}</h2>${bottoni(v, v.fase !== 'domanda' || v.scelta !== null)}${esito}`;
  },
  conosci(v) {
    const nome = esc(v.protagonista.nome);
    const guida = v.mio ? 'Tocca a te: rispondi la verità!' : `Cosa risponderà ${nome}?`;
    let esito = '';
    if (v.fase === 'risposta') {
      if (v.giusta === null) esito = v.mio ? 'Non hai risposto: niente punti' : `${nome} non ha risposto`;
      else if (v.mio) esito = v.p ? `Ti conoscono! <b>+${v.p}</b>` : 'Sei un mistero per tutti';
      else esito = v.p ? `Indovinato! <b>+${v.p}</b>` : 'Stavolta no';
    } else if (v.scelta !== null) esito = v.mio ? 'Fatto! Ora fai la faccia seria' : 'Risposta inviata';
    return `<p class="guida ${v.mio ? 'forte' : ''}">${guida}</p><h2>${esc(v.testo)}</h2>${bottoni(v, v.fase !== 'domanda' || v.scelta !== null)}${esito ? `<p class="esito-tel">${esito}</p>` : ''}`;
  },
  bugia(v) {
    if (v.fase === 'scrivi') {
      if (v.mia) return attesa(icona('bugia'), 'Bugia consegnata', `«${esc(v.mia)}»`);
      return `<h2>${esc(v.testo)}</h2><p>Inventa una risposta falsa ma credibile</p>
        <form data-testo><input name="t" maxlength="50" autocomplete="off" placeholder="La tua bugia…" aria-label="La tua bugia"><button>Consegna</button></form>`;
    }
    if (v.fase === 'vota') {
      if (v.scelta !== null) return attesa(icona('bugia'), 'Voto inviato', 'Vediamo chi ci casca…');
      return `<p class="guida forte">Qual è la verità?</p><h2>${esc(v.testo)}</h2><div class="risposte">${v.opzioni.map((o) => `<button class="foglietto" data-scelta="${o.i}"><span>${esc(o.testo)}</span></button>`).join('')}</div>`;
    }
    return attesa(icona('bugia'), 'Guarda la TV!', 'Si scoprono le bugie');
  },
  probabile(v) {
    if (v.fase === 'svela') {
      const punti = (v.eletto ? 200 : 0) + (v.indovinato ? 500 : 0);
      return attesa(mia(), v.eletto ? 'Hanno scelto te!' : v.indovinato ? 'Come la maggioranza!' : 'Fuori dal coro', punti ? `+${punti} punti` : 'Niente punti, ma che carattere');
    }
    if (v.voto) return attesa(icona('probabile'), 'Voto segreto registrato');
    return `<h2>${esc(v.testo)}</h2><div class="candidati">${v.scelte.map((p) => `<button data-voto="${p.id}">${faccia(p.faccia)}<span>${esc(p.nome)}</span></button>`).join('')}</div>`;
  },
  mimo(v) {
    const nome = esc(v.autore.nome);
    if (v.fase === 'svela') return attesa(numerone(v.indovinate), v.indovinate === 1 ? 'parola indovinata' : 'parole indovinate', v.mio ? 'Che interpretazione!' : '');
    if (v.fase === 'pronti') return v.mio ? attesa(mia(), 'Tocca a te!', 'Mettiti in piedi davanti a tutti. Niente parole e niente suoni') : attesa(faccia(v.autore.faccia), `Mima ${nome}`, v.tocca ? 'Preparati a gridare la risposta' : 'Questa volta tocca agli avversari: silenzio!');
    if (!v.mio) return attesa(faccia(v.autore.faccia), v.tocca ? 'Grida la risposta!' : 'Silenzio!', v.tocca ? `Guarda ${nome}, non il telefono` : `Indovina solo la squadra di ${nome}`);
    return `<p class="guida forte">Mima questo, senza parlare</p><h1 class="da-mimare">${esc(v.parola)}</h1>
      ${v.scelte ? `<p><b>Chi ha indovinato?</b></p><div class="candidati">${v.scelte.map((p) => `<button data-indovina="${p.id}">${faccia(p.faccia)}<span>${esc(p.nome)}</span></button>`).join('')}</div>` : '<button data-indovina="squadra" class="indovinata">Indovinata!</button>'}
      <button data-passo class="leggero" ${v.passi ? '' : 'disabled'}>${v.passi ? `Passo (ancora ${v.passi})` : 'Passi finiti'}</button>`;
  },
  kart(v) {
    if (v.fase === 'scelta') return `<h2>${v.mio === null ? 'Scegli il tuo pilota' : `Guidi con ${PISTA.PILOTI[v.mio]}!`}</h2><div class="scelte-gara"><button data-facile class="facile ${facile ? 'acceso' : ''}">${testoFacile()}</button><button data-gira class="facile gira ${gira ? 'acceso' : ''}">${testoGira()}</button></div><div class="piloti">${PISTA.PILOTI.map((n, i) => `<button data-pilota="${i}" class="${v.mio === i ? 'scelto' : ''}">${pilotaSvg(i, PISTA.COLORI[i])}<span>${n}</span></button>`).join('')}</div><p>I piloti vanno tutti alla stessa velocità</p>`;
    if (v.io === null) return attesa(icona('kart'), 'Gara in corso', 'Guarda la TV, corri alla prossima!');
    const g = v.griglia[v.io];
    if (v.fase === 'podio') return attesa(pilotaSvg(g.pilota, PISTA.COLORI[g.colore]), `${v.posto}° posto!`, v.tempo ? `Il tuo tempo: ${tempoGara(v.tempo)}` : 'Tempo scaduto prima del traguardo', v.posto === 1 ? 'primo' : '');
    return `<canvas class="corsa"></canvas><div class="gara-alto"><b id="posto"></b><span id="giro"></span></div><p id="grido"></p><p id="notizia"></p>
      <div class="volante"><button data-sterza="sx" aria-label="Sinistra"><svg viewBox="0 0 60 60"><path d="M40 10L16 30L40 50Z" fill="currentColor"/></svg></button><button data-usa aria-label="Usa l’oggetto"></button><button data-sterza="dx" aria-label="Destra"><svg viewBox="0 0 60 60"><path d="M20 10L44 30L20 50Z" fill="currentColor"/></svg></button></div>`;
  },
  intruso(v) {
    if (!v.dentro) return attesa(mia(), 'Guarda la TV', 'Entri in gioco dal prossimo giro');
    // l'intruso ha una schermata uguale a quella degli altri: chi sbircia non deve accorgersene da lontano
    const carta = `<div class="segreto"><p>${v.io ? 'Non sai la parola. Categoria:' : 'La parola segreta è'}</p><h1>${esc(v.io ? v.categoria : v.parola)}</h1><p>${v.io ? '<b>Sei l’intruso!</b> Ascolta e bluffa' : 'Non farla vedere a nessuno'}</p></div>`;
    if (v.fase === 'leggi') return `${carta}<p class="esito-tel">Copri lo schermo!</p>`;
    if (v.fase === 'indizi') return `${carta}${v.mio ? '<p class="guida forte">Tocca a te: di’ UNA parola ad alta voce</p><button data-detto class="indovinata">Detto!</button>' : `<p class="esito-tel">Sta parlando ${esc(v.parla.nome)}</p>`}`;
    if (v.fase === 'vota') {
      if (v.voto) return attesa(icona('intruso'), 'Voto segreto registrato', 'Vediamo chi viene smascherato…');
      return `<h2>Chi è l’intruso?</h2><div class="candidati">${v.scelte.map((p) => `<button data-voto="${p.id}">${faccia(p.faccia)}<span>${esc(p.nome)}</span></button>`).join('')}</div>`;
    }
    if (v.fase === 'ultima') return v.io ? `<p class="guida forte">Ti hanno scoperto! Ultima possibilità</p><h2>Qual era la parola?</h2><div class="risposte">${v.opzioni.map((o, i) => `<button class="foglietto" data-scelta="${i}"><span>${esc(o)}</span></button>`).join('')}</div>` : attesa(faccia(v.intruso.faccia), `Era ${esc(v.intruso.nome)}!`, 'Può ancora salvarsi, se indovina la parola');
    const titolo = v.io ? (v.scoperto ? (v.p ? 'Scoperto, ma furbo!' : 'Ti hanno smascherato!') : 'Li hai fregati tutti!') : v.p ? 'Che fiuto!' : 'Non l’avevi capito';
    return attesa(faccia(v.intruso.faccia), titolo, `${v.io ? '' : `L’intruso era ${esc(v.intruso.nome)}. `}${v.p ? `<b>+${v.p} punti</b>` : 'Niente punti stavolta'}`);
  },
  canzone(v) {
    const esito = v.fase === 'risposta' ? `<p class="esito-tel">${v.p ? `Che orecchio! <b>+${v.p}</b>` : v.scelta === null ? 'Tempo scaduto!' : 'Stavolta no'}</p>` : v.scelta !== null ? '<p class="esito-tel">Risposta inviata</p>' : '';
    return `${v.doppia ? '<p class="guida forte">Ultima canzone: vale doppio!</p>' : ''}<h2>Che canzone suona la TV?</h2>${bottoni(v, v.fase !== 'domanda' || v.scelta !== null)}${esito}`;
  },
  luci(v) {
    if (v.fase === 'guarda') contate = { giro: 0, n: 0 };
    if (v.fase === 'guarda') return attesa(icona('luci'), 'Guarda la TV!', `Ricorda l’ordine di ${v.lunga} luci`);
    if (v.fase === 'svela') return `${attesa(numerone(v.esito ? `+${v.esito}` : 'Ops!'), v.esito ? 'Tutte giuste!' : v.esito === 0 ? 'Una era sbagliata' : 'Tempo scaduto!', v.numero < v.totale ? 'Ora se ne aggiunge una' : '')}${filaLuci(v.sequenza)}`;
    if (v.esito !== null) return attesa(numerone(v.esito ? `+${v.esito}` : 'Ops!'), v.esito ? 'Tutte giuste!' : 'Hai sbagliato luce', 'Aspetta gli altri');
    if (contate.giro !== v.numero) contate = { giro: v.numero, n: v.fatte };
    return `<div class="puntini" id="puntini">${puntini(v.lunga)}</div><div class="lampade">${[0, 1, 2, 3].map((i) => `<button data-luce="${i}" class="l${i}">${luce(i)}</button>`).join('')}</div>`;
  },
  slitte(v) {
    if (v.fase === 'pronti') return attesa(icona('slitte'), 'Pronti…', 'Al via tocca SINISTRA e DESTRA, una alla volta');
    if (v.posto) return attesa(numerone(v.posto + '°'), v.posto === 1 ? 'Hai vinto la corsa!' : 'Traguardo!');
    if (v.fase === 'podio') return attesa(icona('slitte'), 'Corsa finita!');
    return '<div class="zampe"><button data-lato="sx">SINISTRA</button><button data-lato="dx">DESTRA</button></div>';
  },
  stella(v) {
    if (v.fase === 'pronti') return attesa(icona('stella'), 'Un, due, tre… stella!', 'Tocca per correre. Quando diventa rosso non toccare: torni indietro!');
    if (v.posto) return attesa(numerone(v.posto + '°'), v.posto === 1 ? 'Primo posto!' : v.fase === 'podio' ? 'Gara finita!' : 'Traguardo!');
    if (v.beccato) return attesa(mia(), 'Ti ho visto!', 'Torni indietro. Aspetta il verde');
    return `<div class="zampe una"><button data-lato="passo">${v.fase === 'via' ? 'CORRI!' : 'STOP!'}</button></div>`;
  },
  bomba(v) {
    const nome = esc(v.tiene.nome), cat = `<p class="guida forte">${esc(v.categoria)}</p>`;
    if (v.fase === 'scoppio') return attesa(v.mia ? '<strong class="numerone">BUM!</strong>' : mia(), v.mia ? 'Ti è scoppiata in mano!' : 'Scampata!', v.mia ? 'Niente punti, e ricominci tu' : `È scoppiata a ${nome}: +300 punti`);
    if (!v.mia) return cat + attesa(faccia(v.tiene.faccia), v.fase === 'pronti' ? `Comincia ${nome}` : `Ce l’ha ${nome}`, 'Pensa già a cosa dire!');
    if (v.fase === 'pronti') return cat + attesa(icona('bomba'), 'Cominci tu!', 'Di’ una cosa ad alta voce, poi passa la bomba');
    vibra(180);
    return `${cat}<p><b>Dilla ad alta voce, poi passa!</b></p><button data-passa class="passa">${icona('bomba')}PASSA!</button>`;
  },
  stima(v) {
    if (v.fase === 'svela') return attesa(numerone(cifre(v.giusto)).replace('numerone', `numerone ${v.giusto > 9999 ? 'lungo' : v.giusto > 999 ? 'medio' : ''}`), v.p ? `+${v.p} punti!` : v.mio === null ? 'Tempo scaduto!' : 'Stavolta no', v.mio === null ? '' : `Avevi scritto ${cifre(v.mio)}`);
    if (v.mio !== null) return attesa(icona('stima'), cifre(v.mio), 'Risposta inviata');
    return `${v.doppia ? '<p class="guida forte">Ultima domanda: vale doppio!</p>' : ''}<h2>${esc(v.testo)}</h2><form data-testo><input name="t" inputmode="numeric" maxlength="12" autocomplete="off" placeholder="${v.unita ? 'Numero di ' + esc(v.unita) : 'Un numero'}" aria-label="La tua stima"><button>Invia</button></form><p>Vai a occhio: vince chi ci va più vicino</p>`;
  },
  tombola(v) {
    const segnati = new Set(v.segnati);
    const carte = v.cartelle.map((g) => `<div class="cartella">${g.flat().map((n) => n === null ? '<span></span>' : `<button data-numero="${n}" class="${segnati.has(n) ? 'segnato' : ''}">${n}</button>`).join('')}</div>`).join('');
    return `<div class="estratto"><strong>${v.ultimo ?? '?'}</strong><p>${v.fase === 'fine' ? 'Partita finita!' : `Si gioca per <b>${v.prossimo}</b>`}${v.vinti.length ? `<br>Hai vinto: <b>${v.vinti.join(', ')}</b>` : ''}</p></div>${carte}
      <p>Tocca i numeri usciti: vince chi segna per primo</p>`;
  },
};

// Le luci dell'albero: i tocchi partono in fila, uno alla volta, così arrivano nell'ordine giusto
let contate = { giro: 0, n: 0 }, codaLuci = Promise.resolve();
const puntini = (lunga) => Array.from({ length: lunga }, (_, i) => `<i class="${i < contate.n ? 'fatto' : ''}"></i>`).join('');
app.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-luce]');
  if (!b || contate.n >= stato.v.lunga) return;
  vibra(25);
  b.classList.remove('accesa'); void b.offsetWidth; b.classList.add('accesa');
  contate.n++;
  $('#puntini').innerHTML = puntini(stato.v.lunga);
  codaLuci = codaLuci.then(() => azione({ luce: +b.dataset.luce }));
});

// Scarabocchio: la tela resta in piedi mentre arrivano gli aggiornamenti
const COLORI = { '#1b1026': 'nero', '#e3291b': 'rosso', '#2a35d8': 'blu', '#139a5b': 'verde', '#ffb400': 'giallo', '#8b4a20': 'marrone', '#ff7eb6': 'rosa', '#ffffff': 'gomma' };
function schermoDisegno(s) {
  const v = s.v;
  if (v.fase === 'svela') return testata(s) + attesa(icona('disegno'), esc(v.parola), 'Ecco cos’era!');
  if (!v.mio) {
    if (v.indovinato) return testata(s) + attesa(mia(), 'Indovinato!', 'Aspetta gli altri');
    return `${testata(s)}${barraTempo(s)}<h2>Cosa disegna ${esc(v.autore.nome)}?</h2><p class="parola">${v.aiuto}</p>
      <form data-testo><input name="t" maxlength="40" autocomplete="off" placeholder="Scrivi qui…" aria-label="Cos’è?"><button>Prova</button></form><p>Puoi provare quante volte vuoi</p>`;
  }
  return `${testata(s)}${barraTempo(s)}<h2>Disegna: <b>${esc(v.parola)}</b></h2><canvas width="800" height="600"></canvas>
    <div class="colori">${Object.entries(COLORI).map(([c, n]) => `<button data-colore="${c}" class="${c === colore ? 'attivo' : ''} ${n === 'gomma' ? 'gomma' : ''}" style="background:${c}" aria-label="${n}">${n === 'gomma' ? 'gomma' : ''}</button>`).join('')}</div><button data-pulisci class="leggero">Cancella tutto</button>`;
}

// Gran Premio Panettone: qui si guida
let facile = leggi('natale-facile') === 'si';
const testoFacile = () => `<b>Guida facile: ${facile ? 'SÌ' : 'NO'}</b><span>${facile ? 'Il kart segue la strada e usa gli oggetti da solo' : 'Tocca qui se è la prima volta: il kart ti aiuta'}</span>`;
const testoGira = () => `<b>Orizzontale: ${gira ? 'SÌ' : 'NO'}</b><span>${gira ? 'Alla partenza gira il telefono verso sinistra' : 'Tocca qui per guidare col telefono di lato'}</span>`;
const mostraFacile = () => { const b = app.querySelector('[data-facile]'); b.innerHTML = testoFacile(); b.classList.toggle('acceso', facile); };
const volante = { sx: false, dx: false };
let guida = null;
function accendiKart(tela) {
  const c = tela.getContext('2d'), v = stato.v, tasto = app.querySelector('[data-usa]'), posto = $('#posto'), giri = $('#giro'), grido = $('#grido');
  const g = (guida = creaGuida(v.io, v.ripresa, volante, (d) => invia('/azione', { id, ...d }), facile));
  const notizia = $('#notizia');
  let finoA = 0, ruota = 0, avvisato = false;
  const annuncia = (t, sec = 2) => { notizia.textContent = t; notizia.classList.remove('su'); void notizia.offsetWidth; notizia.classList.toggle('su', !!t); finoA = performance.now() / 1000 + sec; };
  const griglia0 = v.griglia;
  let prima = performance.now(), mostrato = '', partita = 0;
  const scrivi = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  volante.sx = volante.dx = false;
  (function giro(adesso) {
    if (!tela.isConnected || guida !== g) return;
    requestAnimationFrame(giro);
    const dt = Math.min(0.05, Math.max(0, (adesso - prima) / 1000)), ora = adesso / 1000, via = stato.v?.fase === 'gara';
    prima = adesso;
    if (via && !partita) { partita = ora; vibra(200); annuncia(g.k.spinta || g.razzo() ? 'Partenza a razzo!' : ''); }
    if (!via && !notizia.textContent) annuncia(facile ? 'Guida facile: tu rilassati e sterza' : 'Tocca il tasto tondo quando esce l’1: partenza a razzo!', 9);
    if (!via && g.presto() && _fine - Date.now() > 1300 && !avvisato) { avvisato = true; annuncia('Troppo presto! Niente razzo', 9); }
    mondoPasso(dt);
    g.passo(dt, ora, via);
    if (via) g.spedisci(adesso);
    for (const [tipo, da, a] of mondo.fatti.splice(0)) {
      const chi = (i) => griglia0[i]?.nome;
      if (a === v.io) annuncia(tipo === 'parata' ? 'Parata! Lo scudo ti salva' : tipo === 'bufera' ? `Bufera di ${chi(da)}!` : da === v.io || da < 0 ? 'Era il tuo carbone…' : `Ti ha colpito ${chi(da)}!`);
      else if (da === v.io && tipo === 'botta') { vibra(40); annuncia(`Preso ${chi(a)}!`); }
    }
    const mira = mondo.palle.some((p) => p.a === v.io);
    tela.parentElement.classList.toggle('pericolo', mira);
    if (mira && via && ora > finoA - 1.2) annuncia('Palla di neve in arrivo!', 1.4);
    if (ora > finoA && notizia.textContent) annuncia('');
    const [W, H] = misura(tela, qualita(dt, 1100));
    iniziaQuadro(tela, W, H, ora, g.k);
    dipingi(c, W, H, g.k, stato.v.griglia || v.griglia, ora, { regali: g.regali });
    davantiAllOcchio(c, W, H, ora, g.k);
    const o = g.dono || '';
    if (o && !mostrato && !ruota) ruota = ora + 0.7; // la pesca: gli oggetti girano prima di fermarsi
    if (ruota > ora) { const tanti = Object.keys(PISTA.OGGETTI).filter((x) => x !== 'bis'), k = tanti[Math.floor(ora * 14) % tanti.length]; if (tasto.dataset.k !== k) { tasto.dataset.k = k; tasto.innerHTML = oggettoSvg(k); } }
    else if (o !== mostrato) { ruota = 0; mostrato = o; tasto.innerHTML = o ? `${oggettoSvg(o)}<small>${PISTA.OGGETTI[o]}</small>` : ''; tasto.classList.toggle('pieno', !!o); }
    if (g.k.posto && posto.textContent !== g.k.posto + '°') { posto.className = parseInt(posto.textContent, 10) > g.k.posto ? 'meglio' : ''; scrivi(posto, g.k.posto + '°'); }
    scrivi(giri, `Giro ${Math.min(PISTA.GIRI, Math.max(1, Math.floor(g.k.z / PISTA.LUNGA) + 1))}/${PISTA.GIRI}`);
    const n = contoAllaRovescia();
    scrivi(grido, g.k.arrivato ? 'Arrivato!' : !via ? (n > 3 ? 'Pronti…' : String(Math.max(1, n))) : ora - partita < 1 ? 'VIA!' : g.k.z > PISTA.LUNGA * (PISTA.GIRI - 1) && g.k.z < PISTA.LUNGA * (PISTA.GIRI - 1) + 110 ? 'Ultimo giro!' : '');
  })(prima);
}
const sterza = (e, giu) => { const b = e.target.closest?.('[data-sterza]'); if (b) { e.preventDefault(); volante[b.dataset.sterza] = giu; b.classList.toggle('giu', giu); if (giu) b.setPointerCapture?.(e.pointerId); } };
app.addEventListener('pointerdown', (e) => { sterza(e, true); if (e.target.closest('[data-usa]')) guida?.usa(); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) app.addEventListener(t, (e) => sterza(e, false));
app.addEventListener('contextmenu', (e) => { if (e.target.closest('.volante')) e.preventDefault(); });
// dal computer: frecce (o A e D) e barra spaziatrice
const TASTI = { ArrowLeft: 'sx', a: 'sx', ArrowRight: 'dx', d: 'dx' };
for (const t of ['keydown', 'keyup']) document.addEventListener(t, (e) => {
  if (!app.querySelector('.corsa')) return;
  if (TASTI[e.key]) volante[TASTI[e.key]] = t === 'keydown';
  else if (e.key === ' ' && t === 'keydown' && !e.repeat) { e.preventDefault(); guida?.usa(); }
});

let colore = '#1b1026';
function attivaTela(tela) {
  let punti = [], giu = false, ultimoInvio = 0, coda = Promise.resolve();
  const dove = (e) => {
    const r = tela.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) * 800 / r.width), Math.round((e.clientY - r.top) * 600 / r.height)];
  };
  const spedisci = () => {
    if (!punti.length) return;
    const t = { punti, colore, spessore: colore === '#ffffff' ? 30 : 7 };
    punti = giu ? [punti.at(-1)] : [];
    ultimoInvio = Date.now();
    coda = coda.then(() => azione(t)); // in ordine, uno alla volta
  };
  tela.onpointerdown = (e) => { giu = true; tela.setPointerCapture(e.pointerId); punti = [dove(e)]; disegnaTratto(tela, { punti, colore, spessore: colore === '#ffffff' ? 30 : 7 }); };
  tela.onpointermove = (e) => {
    if (!giu) return;
    punti.push(dove(e));
    disegnaTratto(tela, { punti: punti.slice(-2), colore, spessore: colore === '#ffffff' ? 30 : 7 });
    if (Date.now() - ultimoInvio > 120 || punti.length > 150) spedisci();
  };
  tela.onpointerup = tela.onpointercancel = () => { if (giu) { giu = false; spedisci(); } };
}

function disegna() {
  if (stato?.gioco?.chiave === 'kart' && stato.schermata === 'gioco') MONDO3D.prepara(); else nonPieno();
  const s = stato;
  _anelli = s.anelli;
  const tema = s.io && ['gioco', 'spiega'].includes(s.schermata) ? s.gioco.chiave : s.io ? s.schermata : 'attesa';
  if (document.body.dataset.tema !== tema) document.querySelector('.avviso')?.remove();
  document.body.dataset.tema = tema;
  document.body.dataset.fase = s.v?.fase || '';
  if (!s.io) {
    // se il server si è riavviato rientriamo da soli con lo stesso nome
    const nome = leggi('natale-nome');
    if (nome && !rientrato) { rientrato = true; invia('/entra', { id, nome }).then(avviso); }
    if (firma !== 'nome') { firma = 'nome'; moduloNome(); }
    app.className = 'accesso';
    const presi = new Set((s.presi || []).map((n) => n.toLowerCase()));
    app.querySelectorAll('[data-nome]').forEach((b) => { b.disabled = presi.has(b.dataset.nome.toLowerCase()); });
    return;
  }
  if (s.schermata === 'spiega') s.v = { pronto: s.pronti.includes(s.io.id), presenti: 0 };
  // ridisegna solo se è cambiato qualcosa (così non sparisce quello che stai scrivendo)
  const v = s.v;
  const nuova = JSON.stringify([s.schermata, s.io.punti, s.io.faccia, s.io.nome, s.schermata === 'gioco' ? 0 : [s.io.posto, s.io.su, s.io.sq, s.squadre], v, s.gioco?.chiave, ['domanda', 'vota', 'scrivi'].includes(v?.fase) ? s.turno : 0]);
  if (nuova === firma) return;
  const chiaveTela = s.gioco?.chiave === 'disegno' && v?.fase === 'disegna' ? `d${v.numero}${v.mio}${v.indovinato}` : s.gioco?.chiave === 'kart' && ['pronti', 'gara'].includes(v?.fase) && v.io !== null ? 'kart' : null;
  if (chiaveTela && app.dataset.tela === chiaveTela) { firma = nuova; return; }
  app.dataset.tela = chiaveTela || '';
  firma = nuova;
  app.className = s.schermata === 'gioco' ? 'g-' + s.gioco.chiave : s.schermata;

  const mq = s.squadre?.find((q) => q.i === s.io.sq);
  if (s.schermata === 'attesa') app.innerHTML = `${LOGO}${attesa(mia(), `Ciao ${esc(s.io.nome)}!`, mq ? `Giochi nella squadra <b>${esc(mq.nome)}</b>` : 'Sei sull’albero: guarda la TV, si parte tra poco')}<button data-faccia>Cambia faccia</button>`;
  else if (s.schermata === 'spiega') {
    app.innerHTML = `${testata(s)}<div class="regole">${icona(s.gioco.chiave)}<h1>${s.gioco.nome}</h1><ol>${s.gioco.regole.map((r, i) => `<li><b>${i + 1}</b><span>${r}</span></li>`).join('')}</ol></div>${v.pronto ? '<p class="esito-tel">Aspettiamo gli altri…</p>' : '<button data-pronto class="indovinata">Ho capito!</button>'}`;
  } else if (s.schermata === 'squadre') {
    app.innerHTML = `${testata(s)}<h2>Scegli la tua squadra</h2><div class="scegli">${[...s.squadre].sort((a, b) => a.i - b.i).map((q) => `<button data-sq="${q.i}" style="--sq:${SQUADRE[q.i]}" class="${q === mq ? 'mia' : ''}"><b>${esc(q.nome)}${q === mq ? SPUNTA : ''}</b><span>${q.membri.map((g) => esc(g.nome)).join(', ') || 'Ancora nessuno'}</span></button>`).join('')}</div>`;
  } else if (mq && (s.schermata === 'classifica' || s.schermata === 'finale')) {
    const p = s.squadre.indexOf(mq) + 1;
    app.innerHTML = testata(s) + attesa(numerone(p + '°'), `Squadra ${esc(mq.nome)}`, `${mq.punti} punti di squadra. Tu sei ${s.io.posto}° su ${s.io.su}${s.io.titolo ? `<br><b>${s.io.titolo}</b>` : ''}`, p === 1 ? 'primo' : '');
  } else if (s.schermata === 'classifica' || s.schermata === 'finale') {
    app.innerHTML = testata(s) + attesa(numerone(s.io.posto + '°'), s.schermata === 'finale' ? s.io.titolo : s.io.posto === 1 ? 'In testa a tutti!' : `su ${s.io.su} in gara`, s.schermata === 'finale' ? `Il tuo titolo di stasera, con ${s.io.punti} punti. Buon Natale!` : [s.io.extra > 0 ? `<b>+${s.io.extra}</b> in questo gioco` : '', s.io.salto > 0 ? `sali di ${s.io.salto}!` : s.io.salto < 0 ? `scendi di ${-s.io.salto}, rifatti!` : ''].filter(Boolean).join(', ') || 'Il prossimo gioco parte dalla TV', s.io.posto === 1 ? 'primo' : '');
  } else if (s.gioco.chiave === 'disegno') app.innerHTML = schermoDisegno(s);
  else if (chiaveTela) { barraTempo(s); app.innerHTML = schermi.kart(v); }
  else app.innerHTML = testata(s) + barraTempo(s) + schermi[s.gioco.chiave](v);

  verso();
  const tela = app.querySelector('canvas');
  if (tela) (chiaveTela === 'kart' ? accendiKart : attivaTela)(tela);
}

app.addEventListener('submit', async (e) => {
  if (!e.target.matches('[data-testo]')) return;
  e.preventDefault();
  const campo = e.target.t;
  const testo = campo.value;
  if (!testo.trim()) return;
  if (stato.gioco.chiave === 'disegno') campo.value = '';
  azione({ testo });
});

// pointerdown: reagisce subito e accetta più dita nella corsa
app.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-lato]');
  if (b) { vibra(10); b.classList.remove('giu'); void b.offsetWidth; b.classList.add('giu'); invia('/azione', { id, lato: b.dataset.lato }); }
});
app.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.scelta !== undefined) azione({ scelta: +d.scelta });
  else if (d.voto) azione({ voto: d.voto });
  else if (d.pronto !== undefined) { vibra(20); azione({ pronto: true }); }
  else if (d.facile !== undefined) { facile = !facile; salva('natale-facile', facile ? 'si' : 'no'); mostraFacile(); }
  else if (d.gira !== undefined) { gira = !gira; salva('natale-gira', gira ? 'si' : 'no'); b.innerHTML = testoGira(); b.classList.toggle('acceso', gira); if (gira) pieno(); else nonPieno(); }
  else if (d.pilota) { vibra(20); pieno(); azione({ pilota: +d.pilota }); }
  else if (d.nome) entra(d.nome);
  else if (d.sq !== undefined) invia('/squadra', { id, sq: +d.sq });
  else if (d.indovina) { vibra(30); azione({ chi: d.indovina, k: stato.v.k }); }
  else if (d.detto !== undefined) { vibra(20); azione({ detto: true, k: stato.v.k }); }
  else if (d.passa !== undefined) azione({ passa: true, k: stato.v.k });
  else if (d.passo !== undefined) azione({ passo: true, k: stato.v.k });
  else if (d.faccia !== undefined) invia('/faccia', { id });
  else if (d.numero) { vibra(30); azione({ numero: +d.numero }); }
  else if (d.colore) { colore = d.colore; app.querySelectorAll('[data-colore]').forEach((x) => x.classList.toggle('attivo', x === b)); }
  else if (d.pulisci !== undefined) { disegnaTratto(app.querySelector('canvas'), { pulisci: true }); azione({ pulisci: true }); }
});

// Il collegamento col PC: se cade lo si dice, e si riprova finché non torna
let flusso = null, caduta = null;
function collega() {
  flusso?.close();
  flusso = new EventSource('/eventi?id=' + id);
  flusso.addEventListener('stato', (e) => { stato = JSON.parse(e.data); if (stato.restanti != null) _fine = Date.now() + stato.restanti; disegna(); });
  flusso.addEventListener('kart', (e) => mondoRicevi(JSON.parse(e.data)));
  flusso.onopen = () => { rientrato = false; clearTimeout(caduta); caduta = null; document.body.classList.remove('scollegato'); };
  flusso.onerror = () => {
    caduta ||= setTimeout(() => document.body.classList.add('scollegato'), 1500);
    if (flusso.readyState === EventSource.CLOSED) setTimeout(collega, 2000);
  };
}
collega();
// tornando dal blocco schermo certi telefoni lasciano il collegamento morto: si rifà
let nascosto = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) nascosto = Date.now(); else if (Date.now() - nascosto > 4000) collega(); });

// prova a tenere acceso lo schermo (funziona solo su alcuni browser)
document.addEventListener('click', () => navigator.wakeLock?.request('screen').catch(() => {}), { once: true });
