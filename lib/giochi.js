'use strict';
const C = require('./contenuti');
const PISTA = require('../public/pista');

// Ogni gioco riceve un "ctx" dalla regia:
//   ctx.giocatori()  elenco {id,nome,faccia,online,sq} (sq = numero della squadra, null se si gioca da soli)
//   ctx.punti(id,n)  assegna punti
//   ctx.timer(ms,fn) scadenza della fase corrente (una sola alla volta); con {segreto:true} nessuno vede il conto
//   ctx.aggiorna()   manda il nuovo stato a tutti
//   ctx.fine()       chiude il gioco e mostra la classifica
//   ctx.ogni(ms,fn)  ripete finché il gioco è aperto; ctx.kart(dati) li manda a tutti
//   ctx.effetto(e)   suoni/animazioni sul tabellone
// e restituisce { avvia, azione(id,msg), tv(), tel(id), pausa?, uscito? (qualcuno si è scollegato), salta? (Avanti, se non è la fine della fase) }

const mescola = (a) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

// Pesca senza ripetizioni finché il mazzo non è finito.
const mazzi = new Map();
const pesca = (lista, n, adatta = () => true) => {
  const prese = (mazzi.get(lista) || mescola(lista)).filter(adatta).slice(0, n);
  let resto = (mazzi.get(lista) || lista).filter((x) => !prese.includes(x));
  if (prese.length < n) { // mazzo finito: si rimescola, ma senza ridare subito le stesse
    const altre = mescola(lista.filter((x) => adatta(x) && !prese.includes(x))).slice(0, n - prese.length);
    prese.push(...altre);
    resto = lista.filter((x) => !prese.includes(x));
  }
  mazzi.set(lista, mescola(resto));
  return prese;
};
const aCaso = (lista) => lista[Math.floor(Math.random() * lista.length)];

const online = (ctx) => ctx.giocatori().filter((g) => g.online);
const tuttiHanno = (ctx, mappa, escluso) => {
  const attesi = online(ctx).filter((g) => g.id !== escluso);
  return attesi.length > 0 && attesi.every((g) => mappa.has(g.id));
};
const squadra = (ctx, id) => ctx.giocatori().find((g) => g.id === id)?.sq ?? null;
const perSquadra = (ctx, ids) => {
  const q = new Map();
  for (const id of ids) {
    const s = squadra(ctx, id);
    if (s !== null) q.set(s, [...(q.get(s) || []), id]);
  }
  return [...q.values()];
};
const compagni = (ctx, a, b) => squadra(ctx, a) !== null && squadra(ctx, a) === squadra(ctx, b);
const avversari = (ctx, a, b) => squadra(ctx, a) !== squadra(ctx, b);
const chi = (ctx, id) => {
  const g = ctx.giocatori().find((x) => x.id === id);
  return g ? { id, nome: g.nome, faccia: g.faccia } : { id, nome: '???', faccia: 0 };
};

const normalizza = (s) =>
  String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\b(il|lo|la|i|gli|le|l|un|uno|una|di|da)\b/g, ' ')
    .replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------- QUIZ
// Domande sui nomi di chi è collegato adesso (gli assenti restano fuori).
function domandeNomi(ctx, quante) {
  const nomi = online(ctx).map((g) => g.nome);
  const semplici = nomi.map((x) => C.FAMIGLIA[x]).filter(Boolean);
  return pesca(C.QUIZ_NOMI, quante, ([chi]) => chi.some((x) => nomi.includes(x))).map(([, testo, ok]) => {
    const altri = [...mescola(semplici), ...mescola(Object.values(C.FAMIGLIA))].filter((x) => x !== ok);
    return [testo, ok, ...[...new Set(altri)].slice(0, 3)];
  });
}

function quiz(ctx, { domande = 8 } = {}) {
  const nostre = domandeNomi(ctx, 3);
  const serie = mescola([...nostre, ...pesca(C.QUIZ, domande - nostre.length)]);
  let n = -1, fase, opzioni, giusta, risposte, inizio, guadagni;
  const DURATA = 25000;

  function prossima() {
    if (++n >= serie.length) return ctx.fine();
    const [, ok, ...no] = serie[n];
    opzioni = mescola([ok, ...no]);
    giusta = opzioni.indexOf(ok);
    risposte = new Map();
    fase = 'domanda';
    inizio = Date.now();
    ctx.timer(DURATA, svela);
    ctx.aggiorna();
  }
  function svela() {
    fase = 'risposta';
    guadagni = new Map();
    for (const [id, r] of risposte) {
      if (r.scelta !== giusta) continue;
      const p = (500 + Math.round(500 * Math.max(0, 1 - r.t / DURATA))) * (n === serie.length - 1 ? 2 : 1);
      guadagni.set(id, p);
      ctx.punti(id, p);
    }
    ctx.effetto('svela');
    ctx.timer(6000, prossima);
    ctx.aggiorna();
  }
  const base = () => ({ doppia: n === serie.length - 1, fase, testo: serie[n][0], opzioni, numero: n + 1, totale: serie.length });
  return {
    avvia: prossima,
    azione(id, m) {
      if (fase !== 'domanda' || risposte.has(id)) return;
      if (!Number.isInteger(m.scelta) || m.scelta < 0 || m.scelta > 3) return;
      risposte.set(id, { scelta: m.scelta, t: Date.now() - inizio });
      if (tuttiHanno(ctx, risposte)) svela();
      else ctx.aggiorna();
    },
    tv() {
      const v = { ...base(), risposto: [...risposte.keys()].map((id) => chi(ctx, id)) };
      if (fase === 'risposta') {
        v.giusta = giusta;
        v.scelte = opzioni.map((_, i) => [...risposte].filter(([, r]) => r.scelta === i).map(([id]) => chi(ctx, id)));
        v.guadagni = [...guadagni].map(([id, p]) => ({ ...chi(ctx, id), p })).sort((a, b) => b.p - a.p);
      }
      return v;
    },
    tel(id) {
      const v = { ...base(), scelta: risposte.get(id)?.scelta ?? null };
      if (fase === 'risposta') { v.giusta = giusta; v.p = guadagni.get(id) || 0; }
      return v;
    },
  };
}

// ---------------------------------------------------------------- QUANTO MI CONOSCI?
// Se siete in pochi si fanno due giri, se siete in tanti al massimo 8 turni.
// A squadre i turni si alternano e sono gli stessi per tutte, anche se una ha meno persone.
const turni = (ctx, max = 8) => {
  const ids = mescola(online(ctx).map((g) => g.id));
  const squadre = mescola(perSquadra(ctx, ids));
  if (squadre.length > 1) {
    const giri = Math.min(Math.round(max / squadre.length), Math.max(2, ...squadre.map((q) => q.length)));
    return Array.from({ length: giri }, (_, r) => squadre.map((q) => q[r % q.length])).flat();
  }
  return (ids.length <= 4 ? [...ids, ...ids] : ids).slice(0, max);
};

function conosci(ctx) {
  const ordine = turni(ctx);
  const serie = pesca(C.CONOSCI, ordine.length);
  let n = -1, fase, risposte, testo, opzioni, giusta, guadagni;

  function prossima() {
    do { n++; } while (n < ordine.length && !online(ctx).some((g) => g.id === ordine[n]));
    if (n >= ordine.length) return ctx.fine();
    fase = 'domanda';
    risposte = new Map();
    testo = serie[n][0].replaceAll('{nome}', chi(ctx, ordine[n]).nome);
    opzioni = serie[n].slice(1);
    ctx.timer(35000, svela);
    ctx.aggiorna();
  }
  function svela() {
    fase = 'risposta';
    giusta = risposte.get(ordine[n]) ?? null; // null = il protagonista non ha risposto
    guadagni = new Map();
    const bravi = [...risposte].filter(([id, r]) => id !== ordine[n] && r === giusta).map(([id]) => id);
    for (const id of bravi) guadagni.set(id, 700);
    // a squadre il protagonista guadagna solo se lo conoscono i suoi
    const amici = bravi.filter((id) => !avversari(ctx, id, ordine[n]));
    if (amici.length) guadagni.set(ordine[n], 200 * amici.length);
    for (const [id, p] of guadagni) ctx.punti(id, p);
    ctx.effetto('svela');
    ctx.timer(8000, prossima);
    ctx.aggiorna();
  }
  const base = () => ({ fase, testo, opzioni, numero: n + 1, totale: ordine.length, protagonista: chi(ctx, ordine[n]) });
  return {
    avvia: prossima,
    azione(id, m) {
      if (fase !== 'domanda' || risposte.has(id) || !Number.isInteger(m.scelta) || m.scelta < 0 || m.scelta > 3) return;
      risposte.set(id, m.scelta);
      if (tuttiHanno(ctx, risposte)) svela(); else ctx.aggiorna();
    },
    tv() {
      const v = { ...base(), risposto: [...risposte.keys()].map((id) => chi(ctx, id)) };
      if (fase === 'risposta') {
        v.giusta = giusta;
        v.scelte = opzioni.map((_, i) => [...risposte].filter(([id, r]) => r === i && id !== ordine[n]).map(([id]) => chi(ctx, id)));
        v.guadagni = [...guadagni].map(([id, p]) => ({ ...chi(ctx, id), p })).sort((a, b) => b.p - a.p);
      }
      return v;
    },
    tel(id) {
      const v = { ...base(), mio: id === ordine[n], scelta: risposte.get(id) ?? null };
      if (fase === 'risposta') { v.giusta = giusta; v.p = guadagni.get(id) || 0; }
      return v;
    },
  };
}

// ---------------------------------------------------------------- LA BUGIA DI BABBO NATALE
function bugia(ctx, { giri = 4 } = {}) {
  const serie = pesca(C.BUGIE, giri);
  let n = -1, fase, bugie, voti, opzioni, esiti, rivelata;

  function prossima() {
    if (++n >= serie.length) return ctx.fine();
    fase = 'scrivi';
    bugie = new Map();
    voti = new Map();
    ctx.timer(60000, vota);
    ctx.aggiorna();
  }
  function vota() {
    fase = 'vota';
    const gruppi = new Map();
    for (const [id, testo] of bugie) {
      const k = normalizza(testo);
      if (!gruppi.has(k)) gruppi.set(k, { testo, autori: [], vera: false });
      gruppi.get(k).autori.push(id);
    }
    gruppi.set('__vera', { testo: serie[n][1], autori: [], vera: true });
    opzioni = mescola([...gruppi.values()]);
    ctx.timer(35000, svela);
    ctx.aggiorna();
  }
  function svela() {
    fase = 'svela';
    esiti = opzioni.map((o) => ({ testo: o.testo, vera: o.vera, autori: o.autori, votanti: [] }));
    for (const [id, i] of voti) {
      esiti[i].votanti.push(id);
      if (esiti[i].vera) ctx.punti(id, 1000);
      else for (const a of esiti[i].autori) if (!compagni(ctx, a, id)) ctx.punti(a, 500); // ingannare i propri compagni non vale
    }
    // prima le bugie che hanno ingannato qualcuno, la verità per ultima
    rivelata = esiti.filter((e) => !e.vera && e.votanti.length).concat(esiti.filter((e) => e.vera));
    ctx.effetto('svela');
    ctx.timer(6000 + rivelata.length * 3000, prossima);
    ctx.aggiorna();
  }
  const base = () => ({ fase, testo: serie[n][0], numero: n + 1, totale: serie.length });
  return {
    avvia: prossima,
    azione(id, m) {
      if (fase === 'scrivi' && typeof m.testo === 'string') {
        const testo = m.testo.trim().slice(0, 50);
        if (!testo) return;
        // vale anche la traduzione tra parentesi, es. "sleigh (slitta)"
        const vere = serie[n][1].split(/[()]/).map(normalizza).filter(Boolean);
        if (vere.includes(normalizza(testo))) return { errore: 'Ehi, questa è quella vera! Inventane un’altra 😉' };
        bugie.set(id, testo);
        if (tuttiHanno(ctx, bugie)) vota(); else ctx.aggiorna();
      } else if (fase === 'vota' && !voti.has(id) && opzioni[m.scelta]) {
        if (opzioni[m.scelta].autori.includes(id)) return;
        voti.set(id, m.scelta);
        if (tuttiHanno(ctx, voti)) svela(); else ctx.aggiorna();
      }
    },
    tv() {
      const v = base();
      if (fase === 'scrivi') v.risposto = [...bugie.keys()].map((id) => chi(ctx, id));
      if (fase === 'vota') { v.opzioni = opzioni.map((o) => o.testo); v.risposto = [...voti.keys()].map((id) => chi(ctx, id)); }
      if (fase === 'svela') {
        v.esiti = rivelata.map((e) => ({ testo: e.testo, vera: e.vera, autori: e.autori.map((i) => chi(ctx, i)), votanti: e.votanti.map((i) => chi(ctx, i)) }));
      }
      return v;
    },
    tel(id) {
      const v = base();
      if (fase === 'scrivi') v.mia = bugie.get(id) || null;
      if (fase === 'vota') {
        v.opzioni = opzioni.map((o, i) => ({ i, testo: o.testo, mia: o.autori.includes(id) })).filter((o) => !o.mia);
        v.scelta = voti.get(id) ?? null;
      }
      return v;
    },
  };
}

// ---------------------------------------------------------------- CHI È IL PIÙ PROBABILE
function probabile(ctx, { giri = 7 } = {}) {
  const serie = mescola([...pesca(C.CHI_PRESENTI, 3), ...pesca(C.CHI, giri - 3)]);
  let n = -1, fase, voti, conteggio, vincitori, testo, candidati;

  function prossima() {
    if (++n >= serie.length) return ctx.fine();
    fase = 'vota';
    voti = new Map();
    // si votano solo i presenti; chi è citato nella domanda resta fuori dal voto
    const presenti = online(ctx);
    const citato = serie[n].includes('{nome}') && presenti.length ? aCaso(presenti) : null;
    testo = 'Secondo voi, chi ' + serie[n].replaceAll('{nome}', citato?.nome);
    candidati = presenti.filter((g) => g !== citato).map((g) => g.id);
    ctx.timer(25000, svela);
    ctx.aggiorna();
  }
  function svela() {
    fase = 'svela';
    const c = new Map();
    for (const v of voti.values()) c.set(v, (c.get(v) || 0) + 1);
    const max = Math.max(0, ...c.values());
    conteggio = [...c].map(([id, voti]) => ({ ...chi(ctx, id), voti })).sort((a, b) => b.voti - a.voti);
    vincitori = conteggio.filter((x) => x.voti === max).map((x) => x.id);
    // punti a chi indovina il pensiero della famiglia, e un premio di consolazione all’eletto
    for (const [id, v] of voti) if (vincitori.includes(v)) ctx.punti(id, 500);
    for (const id of vincitori) ctx.punti(id, 200);
    ctx.effetto('svela');
    ctx.timer(8000, prossima);
    ctx.aggiorna();
  }
  const base = () => ({ fase, testo, numero: n + 1, totale: serie.length });
  return {
    avvia: prossima,
    azione(id, m) {
      if (fase !== 'vota' || voti.has(id) || !candidati.includes(m.voto)) return;
      voti.set(id, m.voto);
      if (tuttiHanno(ctx, voti)) svela(); else ctx.aggiorna();
    },
    tv() {
      const v = base();
      if (fase === 'vota') v.risposto = [...voti.keys()].map((id) => chi(ctx, id));
      else { v.conteggio = conteggio; v.vincitori = vincitori; }
      return v;
    },
    tel(id) {
      const v = base();
      if (fase === 'vota') {
        v.scelte = candidati.map((x) => chi(ctx, x));
        v.voto = voti.get(id) ?? null;
      } else {
        v.indovinato = vincitori.includes(voti.get(id));
        v.eletto = vincitori.includes(id);
      }
      return v;
    },
  };
}

// ---------------------------------------------------------------- SCARABOCCHIO
// Tollera un errore di battitura nelle parole lunghe ("panetone").
function quasiUguali(a, b) {
  a = normalizza(a).replaceAll(' ', '');
  b = normalizza(b).replaceAll(' ', '');
  if (a === b) return true;
  if (b.length < 6 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, x = a.length, y = b.length;
  while (i < x && a[i] === b[i]) i++;
  while (x > i && y > i && a[x - 1] === b[y - 1]) { x--; y--; }
  return x - i <= 1 && y - i <= 1;
}

function disegno(ctx) {
  const ordine = turni(ctx);
  const parole = pesca(C.PAROLE, ordine.length);
  // un turno a partita si disegna una persona presente
  const ritratto = ordine.length > 2 ? 1 + Math.floor(Math.random() * (ordine.length - 1)) : -1;
  let valide = [];
  let n = -1, fase, indovinato, ultimi, tratti = [], inizio;
  const DURATA = 75000;

  function prossimo() {
    do { n++; } while (n < ordine.length && !online(ctx).some((g) => g.id === ordine[n]));
    if (n >= ordine.length) return ctx.fine();
    fase = 'disegna';
    indovinato = new Map();
    ultimi = [];
    tratti = [];
    valide = [parole[n]];
    const modelli = online(ctx).filter((g) => g.id !== ordine[n]);
    if (n === ritratto && modelli.length) {
      parole[n] = aCaso(modelli).nome;
      valide = [parole[n], C.FAMIGLIA[parole[n]] || parole[n]];
    }
    inizio = Date.now();
    ctx.tratto({ pulisci: true });
    ctx.timer(DURATA, svela);
    ctx.aggiorna();
  }
  function svela() {
    fase = 'svela';
    ctx.effetto('svela');
    ctx.timer(6000, prossimo);
    ctx.aggiorna();
  }
  const aiuto = () => (n === ritratto ? 'È qualcuno di voi!' : parole[n].split(/[ ’]/).map((p) => '_ '.repeat(p.length).trim()).join('   '));
  const base = () => ({ fase, numero: n + 1, totale: ordine.length, autore: chi(ctx, ordine[n]) });
  return {
    avvia: prossimo,
    tratti: () => tratti,
    azione(id, m) {
      if (fase !== 'disegna') return;
      if (id === ordine[n]) {
        if (m.pulisci) { tratti = []; ctx.tratto({ pulisci: true }); return; }
        if (!Array.isArray(m.punti) || tratti.length > 4000) return;
        const punti = m.punti.slice(0, 200).filter((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
        if (!punti.length) return;
        const t = { punti, colore: /^#[0-9a-f]{6}$/i.test(m.colore) ? m.colore : '#222222', spessore: Math.min(30, Math.max(2, +m.spessore || 6)) };
        tratti.push(t);
        ctx.tratto(t);
        return;
      }
      if (typeof m.testo !== 'string' || indovinato.has(id)) return;
      const testo = m.testo.trim().slice(0, 40);
      if (!testo) return;
      const giusto = valide.some((p) => quasiUguali(testo, p));
      if (giusto) {
        const p = 400 + Math.round(600 * Math.max(0, 1 - (Date.now() - inizio) / DURATA));
        indovinato.set(id, p);
        ctx.punti(id, p);
        if (!avversari(ctx, id, ordine[n])) ctx.punti(ordine[n], 250);
        ctx.effetto('bravo');
      } else {
        ultimi = [...ultimi, { ...chi(ctx, id), testo }].slice(-6);
      }
      if (tuttiHanno(ctx, indovinato, ordine[n])) svela(); else ctx.aggiorna();
      return giusto ? { ok: 'Indovinato! 🎉' } : { errore: 'Acqua… riprova!' };
    },
    tv() {
      return { ...base(), aiuto: aiuto(), parola: fase === 'svela' ? parole[n] : null, ultimi,
        risposto: [...indovinato.keys()].map((i) => chi(ctx, i)) };
    },
    tel(id) {
      const mio = id === ordine[n];
      return { ...base(), mio, aiuto: aiuto(), indovinato: indovinato.has(id),
        parola: mio || fase === 'svela' ? parole[n] : null };
    },
  };
}

// ---------------------------------------------------------------- IL MIMO
// Da soli: chi mima tocca il nome di chi ha indovinato. A squadre: indovinano solo i compagni.
function mimo(ctx, { durata = 45000 } = {}) {
  const ordine = turni(ctx);
  let n = -1, fase, parola, fatte, passi, sq;

  function prossimo() {
    do { n++; } while (n < ordine.length && !online(ctx).some((g) => g.id === ordine[n]));
    if (n >= ordine.length) return ctx.fine();
    fase = 'pronti';
    fatte = [];
    passi = 3;
    // se in squadra non c’è nessun altro collegato, per questo turno indovinano tutti
    sq = online(ctx).some((g) => g.id !== ordine[n] && compagni(ctx, g.id, ordine[n])) ? squadra(ctx, ordine[n]) : null;
    ctx.timer(8000, via);
    ctx.aggiorna();
  }
  function via() {
    fase = 'mima';
    [parola] = pesca(C.MIMI, 1);
    ctx.effetto('via');
    ctx.timer(durata, svela);
    ctx.aggiorna();
  }
  function svela() {
    fase = 'svela';
    fatte.push({ parola, chi: null });
    ctx.effetto('svela');
    ctx.timer(8000, prossimo);
    ctx.aggiorna();
  }
  const indovinate = () => fatte.filter((f) => f.chi).length;
  const base = () => ({ fase, numero: n + 1, totale: ordine.length, autore: chi(ctx, ordine[n]), sq, indovinate: indovinate() });
  return {
    avvia: prossimo,
    azione(id, m) {
      // m.k = numero della parola: un doppio tocco non ne brucia due
      if (fase !== 'mima' || id !== ordine[n] || m.k !== fatte.length) return;
      if (m.passo) {
        if (passi < 1) return;
        passi--;
        fatte.push({ parola, chi: null });
      } else if (sq !== null) {
        fatte.push({ parola, chi: 'squadra' });
        for (const g of online(ctx)) if (g.sq === sq) ctx.punti(g.id, 300);
        ctx.effetto('bravo');
      } else {
        if (m.chi === id || !online(ctx).some((g) => g.id === m.chi)) return;
        fatte.push({ parola, chi: m.chi });
        ctx.punti(m.chi, 400);
        ctx.punti(id, 300);
        ctx.effetto('bravo');
      }
      [parola] = pesca(C.MIMI, 1);
      ctx.aggiorna();
    },
    tv: () => ({ ...base(), fatte: fatte.map((f) => ({ parola: f.parola, chi: f.chi === null ? null : f.chi === 'squadra' ? true : chi(ctx, f.chi) })) }),
    tel(id) {
      const mio = id === ordine[n];
      const v = { ...base(), mio, tocca: sq === null || squadra(ctx, id) === sq };
      if (mio && fase === 'mima') Object.assign(v, { parola, passi, k: fatte.length, scelte: sq === null ? online(ctx).filter((g) => g.id !== id).map((g) => chi(ctx, g.id)) : null });
      return v;
    },
  };
}

// ---------------------------------------------------------------- CORSA DELLE SLITTE
// Premi di una gara: prima chi è arrivato, poi gli altri per strada fatta.
function premiaGara(ctx, arrivi, passi) {
  const premi = [1500, 1000, 700, 600, 500, 450, 400, 350]; // poi 300 a tutti
  const altri = online(ctx).map((g) => g.id).filter((id) => !arrivi.includes(id))
    .sort((a, b) => (passi.get(b) || 0) - (passi.get(a) || 0));
  const ordine = arrivi.concat(altri);
  ordine.forEach((id, i) => ctx.punti(id, premi[i] ?? 300));
  return ordine;
}

function slitte(ctx, { traguardo = 80 } = {}) {
  let fase = 'pronti', passi = new Map(), ultimo = new Map(), arrivi = [];

  function via() {
    fase = 'corsa';
    ctx.effetto('via');
    ctx.timer(60000, podio);
    ctx.aggiorna();
  }
  function podio() {
    fase = 'podio';
    arrivi = premiaGara(ctx, arrivi, passi);
    ctx.effetto('svela');
    ctx.timer(8000, ctx.fine);
    ctx.aggiorna();
  }
  const corsia = (g) => ({ id: g.id, nome: g.nome, faccia: g.faccia, x: Math.min(1, (passi.get(g.id) || 0) / traguardo), posto: arrivi.indexOf(g.id) + 1 });
  return {
    avvia() { ctx.timer(5000, via); ctx.aggiorna(); },
    azione(id, m) {
      if (fase !== 'corsa' || (m.lato !== 'sx' && m.lato !== 'dx')) return;
      if (ultimo.get(id) === m.lato || arrivi.includes(id)) return; // bisogna alternare!
      ultimo.set(id, m.lato);
      passi.set(id, (passi.get(id) || 0) + 1);
      if (passi.get(id) >= traguardo) {
        arrivi.push(id);
        ctx.effetto('bravo');
        if (online(ctx).every((g) => arrivi.includes(g.id))) return podio();
      }
      ctx.aggiornaPiano();
    },
    tv: () => ({ fase, corsie: ctx.giocatori().filter((g) => g.online || passi.has(g.id)).map(corsia) }),
    tel: (id) => ({ fase, posto: arrivi.indexOf(id) + 1 }),
  };
}

// ---------------------------------------------------------------- UN, DUE, TRE… STELLA!
function stella(ctx, { traguardo = 70, massimo = 90000 } = {}) {
  let fase = 'pronti', passi = new Map(), arrivi = [], beccati = new Set(), inizio, da;
  const TOLLERANZA = 400; // il tempo di accorgersene (e del Wi-Fi)

  function via() {
    inizio ??= Date.now();
    if (Date.now() - inizio > massimo) return podio();
    fase = 'via';
    beccati = new Set();
    ctx.effetto({ voce: 'Un, due, tre…' });
    ctx.timer(2500 + Math.random() * 3500, ferma, { segreto: true });
    ctx.aggiorna();
  }
  function ferma() {
    fase = 'ferma';
    da = Date.now();
    ctx.effetto({ voce: 'Stella!', ferma: true });
    ctx.timer(2200 + Math.random() * 1600, via, { segreto: true });
    ctx.aggiorna();
  }
  function podio() {
    fase = 'podio';
    arrivi = premiaGara(ctx, arrivi, passi);
    ctx.effetto('svela');
    ctx.timer(8000, ctx.fine);
    ctx.aggiorna();
  }
  const corsia = (g) => ({ id: g.id, nome: g.nome, faccia: g.faccia, x: Math.min(1, (passi.get(g.id) || 0) / traguardo), posto: arrivi.indexOf(g.id) + 1, beccato: beccati.has(g.id) });
  return {
    avvia() { ctx.timer(7000, via); ctx.aggiorna(); },
    azione(id, m) {
      if (m.lato !== 'passo' || arrivi.includes(id) || beccati.has(id)) return;
      if (fase === 'ferma') {
        if (Date.now() - da < TOLLERANZA) return;
        beccati.add(id);
        passi.set(id, Math.max(0, (passi.get(id) || 0) - 12));
        ctx.effetto('beccato');
        return ctx.aggiorna();
      }
      if (fase !== 'via') return;
      passi.set(id, (passi.get(id) || 0) + 1);
      if (passi.get(id) >= traguardo) {
        arrivi.push(id);
        ctx.effetto('bravo');
        if (online(ctx).every((g) => arrivi.includes(g.id))) return podio();
      }
      ctx.aggiornaPiano();
    },
    tv: () => ({ fase, corsie: ctx.giocatori().filter((g) => g.online || passi.has(g.id)).map(corsia) }),
    tel: (id) => ({ fase, posto: arrivi.indexOf(id) + 1, beccato: beccati.has(id) }),
    salta: () => (fase === 'via' || fase === 'ferma' ? (podio(), true) : false), // Avanti chiude la gara
  };
}

// ---------------------------------------------------------------- LA BOMBA
function bomba(ctx, { giri = 6, minimo = 18000, massimo = 45000 } = {}) {
  const serie = pesca(C.CATEGORIE, giri);
  let n = -1, fase, cerchio, tiene, k = 0;
  const presente = (id) => online(ctx).some((g) => g.id === id);

  // a squadre ci si alterna: così la bomba gira sempre tra avversari
  function siediti() {
    const ids = mescola(online(ctx).map((g) => g.id));
    const q = perSquadra(ctx, ids);
    if (q.length < 2) return ids;
    return ids.map((id) => ({ id, p: (q.find((x) => x.includes(id)).indexOf(id) + Math.random() * 0.01) / q.find((x) => x.includes(id)).length }))
      .sort((a, b) => a.p - b.p).map((x) => x.id);
  }
  function prossimo() {
    if (++n >= serie.length || !online(ctx).length) return ctx.fine();
    fase = 'pronti';
    const prima = tiene;
    cerchio = siediti();
    tiene = cerchio.includes(prima) ? prima : cerchio[0]; // riparte da chi è saltato
    ctx.timer(6000, accendi);
    ctx.aggiorna();
  }
  function accendi() {
    fase = 'passa';
    if (!presente(tiene)) avanza();
    ctx.effetto('via');
    ctx.timer(minimo + Math.random() * (massimo - minimo), scoppia, { segreto: true });
    ctx.aggiorna();
  }
  function avanza() {
    // chi è arrivato dopo si siede in fondo
    for (const g of online(ctx)) if (!cerchio.includes(g.id)) cerchio.push(g.id);
    const i = cerchio.indexOf(tiene);
    const giro = [...cerchio.slice(i + 1), ...cerchio.slice(0, i)].filter(presente);
    if (giro.length) tiene = giro[0];
    k++;
  }
  function scoppia() {
    fase = 'scoppio';
    for (const g of online(ctx)) if (g.id !== tiene) ctx.punti(g.id, 300);
    ctx.effetto('scoppio');
    ctx.timer(6000, prossimo);
    ctx.aggiorna();
  }
  const base = () => ({ fase, numero: n + 1, totale: serie.length, categoria: serie[n], tiene: chi(ctx, tiene) });
  return {
    avvia: prossimo,
    azione(id, m) {
      if (fase !== 'passa' || id !== tiene || m.k !== k || !m.passa) return;
      avanza();
      ctx.aggiorna();
    },
    uscito() {
      if (fase === 'passa' && !presente(tiene)) { avanza(); ctx.aggiorna(); }
    },
    tv: () => ({ ...base(), k }),
    tel: (id) => ({ ...base(), mia: id === tiene, k: id === tiene ? k : null }),
  };
}

// ---------------------------------------------------------------- A OCCHIO
function stima(ctx, { domande = 6 } = {}) {
  const serie = pesca(C.STIME, domande);
  let n = -1, fase, risposte, esiti;

  function prossima() {
    if (++n >= serie.length) return ctx.fine();
    fase = 'scrivi';
    risposte = new Map();
    ctx.timer(35000, svela);
    ctx.aggiorna();
  }
  function svela() {
    fase = 'svela';
    const giusto = serie[n][1], premi = [1000, 600, 300];
    esiti = [...risposte].map(([id, numero]) => ({ id, numero, scarto: Math.abs(numero - giusto) })).sort((a, b) => a.scarto - b.scarto);
    for (const e of esiti) {
      // a pari distanza stesso premio; il numero esatto vale 500 in più
      e.p = (premi[esiti.findIndex((x) => x.scarto === e.scarto)] || 0) + (e.scarto ? 0 : 500);
      if (n === serie.length - 1) e.p *= 2;
      if (e.p) ctx.punti(e.id, e.p);
    }
    ctx.effetto('svela');
    ctx.timer(9000, prossima);
    ctx.aggiorna();
  }
  const base = () => ({ doppia: n === serie.length - 1, fase, testo: serie[n][0], unita: serie[n][2], numero: n + 1, totale: serie.length });
  return {
    avvia: prossima,
    azione(id, m) {
      if (fase !== 'scrivi' || risposte.has(id) || typeof m.testo !== 'string') return;
      const cifre = m.testo.replace(/[.\s]/g, '').replace(/,\d*$/, '');
      if (!/^\d{1,9}$/.test(cifre)) return { errore: 'Scrivi solo un numero' };
      risposte.set(id, +cifre);
      if (tuttiHanno(ctx, risposte)) svela(); else ctx.aggiorna();
    },
    tv() {
      const v = base();
      if (fase === 'scrivi') v.risposto = [...risposte.keys()].map((id) => chi(ctx, id));
      else { v.giusto = serie[n][1]; v.esiti = esiti.slice(0, 6).map((e) => ({ ...chi(ctx, e.id), n: e.numero, p: e.p })); }
      return v;
    },
    tel(id) {
      const v = { ...base(), mio: risposte.get(id) ?? null };
      if (fase === 'svela') { v.giusto = serie[n][1]; v.p = esiti.find((e) => e.id === id)?.p || 0; }
      return v;
    },
  };
}

// ---------------------------------------------------------------- GRAN PREMIO PANETTONE
// Ogni telefono guida il proprio kart e dice dov’è; qui si tengono i piloti finti,
// gli oggetti, i colpi e l’ordine d’arrivo.
function kart(ctx, { inGara = 6, massimo = 210000 } = {}) {
  const FINE = PISTA.GIRI * PISTA.LUNGA;
  let fase = 'scelta', scelte = new Map(), corridori = [], arrivi = [], carboni = [], palle = [], petardi = [], fatti = [], conta = 0, inizio = 0, prima = 0, chiusura = false;
  const di = (id) => corridori.find((c) => c.id === id);
  const collegato = (c) => online(ctx).some((g) => g.id === c.id);
  const classifica = () => [...corridori].sort((a, b) => (arrivi.indexOf(a) + 1 || 99) - (arrivi.indexOf(b) + 1 || 99) || b.z - a.z);

  function schiera() {
    const umani = mescola(online(ctx));
    if (!umani.length) return ctx.fine();
    const presi = new Set(scelte.values());
    const liberi = mescola(PISTA.PILOTI.map((_, i) => i)).sort((a, b) => presi.has(a) - presi.has(b));
    const nuovo = (dati) => ({ v: 0, s: 0, f: 0, colpi: 0, presi: 0, giri: 0, daGiro: 0, veloce: null, scudo: 0, bufera: 0, dono: null, ...dati });
    corridori = umani.map((g) => nuovo({ id: g.id, nome: g.nome, faccia: g.faccia, pilota: scelte.get(g.id) ?? liberi.shift() ?? 0 }));
    // se siete in pochi si aggiungono piloti guidati dal computer, davanti in griglia
    const finti = Array.from({ length: Math.max(0, inGara - umani.length) }, (_, i) => { const p = liberi.shift() ?? i; return nuovo({ bot: true, nome: PISTA.PILOTI[p], pilota: p, passo: 55.5 + i * 1.2, estro: Math.random() * 9, prossimo: 9000 + Math.random() * 9000 }); });
    corridori = [...finti, ...corridori];
    // il colore del pilota scelto, se è libero; altrimenti uno mai usato
    const colori = new Set();
    for (const c of [...corridori].reverse()) {
      c.colore = colori.has(c.pilota) ? [8, 9, 10, 11, 12, 13, 14, 15, 0, 1, 2, 3, 4, 5, 6, 7].find((k) => !colori.has(k)) ?? c.pilota : c.pilota;
      colori.add(c.colore);
    }
    corridori.forEach((c, i) => { c.i = i; c.z = -8 - Math.floor(i / 3) * 8; c.x = [-0.6, 0, 0.6][i % 3]; });
    fase = 'pronti';
    ctx.timer(6000, via);
    ctx.aggiorna();
    ctx.ogni(100, tic);
  }
  function via() {
    fase = 'gara';
    inizio = prima = Date.now();
    ctx.effetto({ kart: 'via' });
    ctx.timer(massimo, podio);
    ctx.aggiorna();
  }
  function colpisci(c, da) {
    if (arrivi.includes(c) || c.slitta > Date.now()) return;
    if (c.scudo > Date.now()) { c.scudo = 0; fatti.push(['parata', da ? da.i : -1, c.i]); ctx.effetto({ kart: 'scudo' }); return; }
    c.colpi++;
    c.fermo = Date.now() + 1300;
    if (da && da !== c) da.presi++;
    fatti.push(['botta', da ? da.i : -1, c.i]);
    ctx.effetto({ kart: 'botta' });
  }
  function taglia(c) {
    if (c.z >= (c.giri + 1) * PISTA.LUNGA && c.giri < PISTA.GIRI) { // tempo sul giro
      const t = Date.now() - inizio;
      c.veloce = Math.min(c.veloce ?? Infinity, t - c.daGiro);
      c.daGiro = t;
      c.giri++;
    }
    if (c.z < FINE || arrivi.includes(c)) return;
    arrivi.push(c);
    c.tempo = Date.now() - inizio;
    if (c.bot) return;
    ctx.effetto({ kart: 'arrivo', nome: c.nome, posto: arrivi.length });
    if (!finita() && arrivi.filter((x) => !x.bot).length === 1) ctx.timer(Math.min(45000, Math.max(1000, massimo - c.tempo)), podio);
    ctx.aggiorna();
  }
  function finita() {
    if (chiusura || fase !== 'gara') return chiusura;
    const umani = corridori.filter((c) => !c.bot);
    if (!umani.every((c) => arrivi.includes(c) || !collegato(c))) return false;
    chiusura = true;
    ctx.timer(3000, podio);
    return true;
  }
  const seFa = (c) => { const n = corridori.length, p = classifica().indexOf(c) / Math.max(1, n - 1); return aCaso(p === 0 ? ['scudo', 'carbone', 'carbone', 'cioccolata'] : p < 0.6 ? ['neve', 'neve', 'tris', 'petardo', 'cioccolata', 'carbone', 'scudo'] : p < 1 ? ['cioccolata', 'cioccolata', 'tris', 'neve', 'petardo', 'bufera'] : ['slitta', 'slitta', 'cioccolata', 'tris', 'petardo', 'bufera']); };
  const alleati = (a, b) => a.id && b.id && compagni(ctx, a.id, b.id);
  function usa(c, cosa) {
    const ora = Date.now();
    if (cosa === 'scudo') c.scudo = ora + 9000;
    if (cosa === 'carbone') { carboni.push({ da: c, id: ++conta, z: PISTA.nelGiro(c.z - 7), x: c.x }); if (carboni.length > 25) carboni.shift(); }
    if (cosa === 'slitta') { c.slitta = ora + 3500; c.fermo = 0; }
    if (cosa === 'petardo') petardi.push({ z: c.z + 6, x: c.x, da: c, scoppia: ora + 1300 });
    if (cosa in PISTA.DOPO || cosa === 'neve') {
      const davanti = classifica().filter((x) => x !== c && !arrivi.includes(x) && x.z > c.z && !alleati(c, x)).at(-1);
      palle.push({ z: c.z + 5, x: c.x, a: davanti, da: c, fino: ora + 5000 });
    }
    if (cosa === 'bufera') for (const x of corridori) if (x.z > c.z && !arrivi.includes(x) && !alleati(c, x)) { if (x.scudo > ora) x.scudo = 0; else { x.bufera = ora + 4500; fatti.push(['bufera', c.i, x.i]); } }
    ctx.effetto({ kart: cosa in PISTA.DOPO ? 'neve' : cosa });
  }
  const r1 = (n) => +n.toFixed(1);
  function tic() {
    if (fase === 'gara') {
      const ora = Date.now(), dt = Math.min(0.4, (ora - prima) / 1000);
      prima = ora;
      const primo = Math.max(...corridori.filter((c) => !c.bot).map((c) => c.z));
      for (const c of corridori.filter((x) => x.bot)) {
        const scarto = c.z - primo, fermo = c.fermo > ora;
        let punta = fermo ? 4 : c.passo * (scarto > 45 ? 0.88 : scarto < -60 ? 1.1 : 1) * (c.bufera > ora ? 0.86 : 1);
        if (arrivi.includes(c)) punta = 30;
        c.v += (punta - c.v) * Math.min(1, dt * (fermo ? 6 : 1.1));
        const era = c.z, vuole = 0.62 * Math.sin(c.z / 85 + c.estro);
        c.z += c.v * dt;
        const dx = Math.max(-0.9 * dt, Math.min(0.9 * dt, vuole - c.x));
        c.x += dx;
        c.s = Math.max(-1, Math.min(1, PISTA.segmento(c.z).c * 0.8));
        c.f = fermo ? 2 : 0;
        if (PISTA.altezza(c.z) < 0.3) for (const o of [...carboni]) if (PISTA.nelGiro(PISTA.nelGiro(c.z) - o.z) < c.z - era && Math.abs(c.x - o.x) < 0.25) { carboni.splice(carboni.indexOf(o), 1); colpisci(c, o.da); }
        if (ora - inizio > c.prossimo && !arrivi.includes(c)) { c.prossimo += 13000 + Math.random() * 12000; usa(c, aCaso(['neve', 'carbone', 'scudo', 'petardo'])); }
        taglia(c);
      }
      for (const p of palle) {
        p.z += 130 * dt;
        if (p.a) { p.x += (p.a.x - p.x) * Math.min(1, dt * 5); if (p.z >= p.a.z) { p.via = true; colpisci(p.a, p.da); } }
        if (ora > p.fino) p.via = true;
      }
      palle = palle.filter((p) => !p.via);
      // il petardo rotola avanti e scoppia vicino a un avversario, o quando finisce la miccia
      for (const p of petardi) {
        p.z += 95 * dt;
        const bersagli = corridori.filter((x) => x !== p.da && !alleati(p.da, x) && !arrivi.includes(x));
        if (ora < p.scoppia && !bersagli.some((x) => Math.abs(x.z - p.z) < 6)) continue;
        p.via = true;
        fatti.push(['scoppio', p.da.i, -1, r1(PISTA.nelGiro(p.z)), p.x]);
        ctx.effetto({ kart: 'scoppio' });
        for (const x of bersagli) if (Math.abs(x.z - p.z) < 15) colpisci(x, p.da);
      }
      petardi = petardi.filter((p) => !p.via);
    }
    manda();
  }
  function manda() {
    const ora = Date.now(), ordine = classifica(), r = (n, d) => +n.toFixed(d);
    ctx.kart({
      k: corridori.map((c) => [c.i, r(c.z, 1), r(c.x, 2), r(c.v, 1), r(c.s, 1), c.f | (c.scudo > ora ? 4 : 0) | (c.bufera > ora ? 8 : 0) | (arrivi.includes(c) ? 16 : 0) | (c.slitta > ora ? 32 : 0), ordine.indexOf(c) + 1, c.colpi]),
      o: carboni.map((o) => [o.id, o.z, r(o.x, 2)]),
      p: palle.map((p) => [r(p.z, 1), r(p.x, 2), p.a ? p.a.i : -1]),
      b: petardi.map((p) => [r(p.z, 1), r(p.x, 2)]),
      e: fatti, // chi ha fatto cosa a chi, dall’ultima volta
    });
    fatti = [];
  }
  function podio() {
    fase = 'podio';
    arrivi = classifica();
    const umani = arrivi.filter((c) => !c.bot && (c.tempo || collegato(c)));
    premiaGara(ctx, umani.map((c) => c.id), new Map());
    ctx.effetto('svela');
    ctx.timer(14000, ctx.fine);
    ctx.aggiorna();
  }
  function premiSpeciali() {
    const umani = corridori.filter((c) => !c.bot), top = (nome, f, testo) => { const [c] = [...umani].filter((x) => f(x) > 0 && Number.isFinite(f(x))).sort((a, b) => f(b) - f(a)); return c && { ...chiE(c), premio: nome, testo: testo(c) }; };
    return [
      top('Giro più veloce', (c) => (c.veloce ? 1e9 - c.veloce : 0), (c) => ({ tempo: c.veloce })),
      top('Mira infallibile', (c) => c.presi, (c) => `${c.presi} ${c.presi === 1 ? 'colpo a segno' : 'colpi a segno'}`),
      top('Calamita per guai', (c) => c.colpi, (c) => `${c.colpi} ${c.colpi === 1 ? 'botta presa' : 'botte prese'}`),
    ].filter(Boolean);
  }
  const chiE = (c) => ({ i: c.i, id: c.id, nome: c.nome, pilota: c.pilota, colore: c.colore, bot: !!c.bot });
  return {
    avvia() { ctx.timer(30000, schiera); ctx.aggiorna(); },
    azione(id, m) {
      if (fase === 'scelta') {
        if (!Number.isInteger(m.pilota) || !PISTA.PILOTI[m.pilota]) return;
        scelte.set(id, m.pilota);
        if (tuttiHanno(ctx, scelte)) schiera(); else ctx.aggiorna();
        return;
      }
      const c = di(id);
      if (!c || fase !== 'gara') return;
      if (m.dono) { if (c.dono || arrivi.includes(c)) return; c.dono = seFa(c); return { oggetto: c.dono }; }
      if (m.usa) { const o = c.dono; c.dono = PISTA.DOPO[o] || null; if (o && !arrivi.includes(c)) usa(c, o); return; }
      if (m.urto) { const o = carboni.find((x) => x.id === m.urto); if (o) { carboni = carboni.filter((x) => x !== o); colpisci(c, o.da); } return; }
      if (![m.z, m.x, m.v, m.s].every(Number.isFinite)) return;
      // nessuno può andare più veloce di un kart col turbo (con un po’ di margine per il Wi-Fi)
      const ora = Date.now(), dt = (ora - (c.visto || inizio)) / 1000;
      c.scorta = Math.min(60, (c.scorta ?? 25) + dt * 85);
      const z = Math.max(c.z, Math.min(m.z, c.z + Math.max(c.scorta, 0)));
      c.scorta -= z - c.z;
      Object.assign(c, { visto: ora, z, x: Math.max(-1.6, Math.min(1.6, m.x)), v: Math.max(0, Math.min(85, m.v)), s: Math.max(-1, Math.min(1, m.s)), f: m.f & 3 });
      taglia(c);
    },
    uscito() { if (fase === 'gara') finita(); else if (fase === 'scelta' && tuttiHanno(ctx, scelte)) schiera(); },
    tv() {
      if (fase === 'scelta') return { fase, risposto: [...scelte].map(([id, pilota]) => ({ ...chi(ctx, id), pilota })) };
      const v = { fase, griglia: corridori.map(chiE) };
      if (fase === 'podio') v.arrivi = arrivi.map((c) => ({ ...chiE(c), tempo: c.tempo || null }));
      if (fase === 'podio') v.premi = premiSpeciali();
      return v;
    },
    tel(id) {
      if (fase === 'scelta') return { fase, mio: scelte.get(id) ?? null };
      const c = di(id), v = { fase, griglia: corridori.map(chiE), io: c ? c.i : null };
      if (c) v.ripresa = { z: c.z, x: c.x, dono: c.dono };
      if (fase === 'podio' && c) Object.assign(v, { posto: arrivi.indexOf(c) + 1, tempo: c.tempo || null });
      return v;
    },
  };
}

// ---------------------------------------------------------------- TOMBOLA
function cartella() {
  // 3 righe × 9 colonne, 5 numeri per riga, nessuna colonna vuota
  let righe;
  do {
    righe = [0, 1, 2].map(() => mescola([...Array(9).keys()]).slice(0, 5));
  } while (new Set(righe.flat()).size < 9);
  const griglia = [0, 1, 2].map(() => Array(9).fill(null));
  for (let c = 0; c < 9; c++) {
    const da = c === 0 ? 1 : c * 10, a = c === 8 ? 90 : c * 10 + 9;
    const dove = [0, 1, 2].filter((r) => righe[r].includes(c));
    const numeri = mescola([...Array(a - da + 1).keys()].map((i) => i + da)).slice(0, dove.length).sort((x, y) => x - y);
    dove.forEach((r, i) => { griglia[r][c] = numeri[i]; });
  }
  return griglia;
}

const PREMI = [
  { nome: 'Ambo', quanti: 2, punti: 300 },
  { nome: 'Terno', quanti: 3, punti: 500 },
  { nome: 'Quaterna', quanti: 4, punti: 700 },
  { nome: 'Cinquina', quanti: 5, punti: 1000 },
  { nome: 'Tombola', quanti: 15, punti: 2500 },
];

function tombola(ctx, { ritmo = 6000 } = {}) {
  const sacchetto = mescola([...Array(90).keys()].map((i) => i + 1));
  const usciti = [], cartelle = new Map(), segnati = new Map(), vinti = [];
  let premio = 0, fase = 'gioco', inPausa = false;

  const dai = (id) => {
    if (!cartelle.has(id)) { cartelle.set(id, [cartella(), cartella()]); segnati.set(id, new Set()); }
    return cartelle.get(id);
  };
  function estrai() {
    if (!sacchetto.length) return ctx.fine();
    usciti.push(sacchetto.pop());
    ctx.effetto({ numero: usciti.at(-1), detto: C.SMORFIA[usciti.at(-1) - 1] });
    ctx.timer(ritmo, estrai);
    ctx.aggiorna();
  }
  function controlla(id) {
    const s = segnati.get(id);
    const p = PREMI[premio];
    const ok = dai(id).some((g) => {
      const pieni = (riga) => riga.filter((x) => x !== null && s.has(x)).length;
      return p.quanti === 15 ? g.reduce((t, r) => t + pieni(r), 0) === 15 : g.some((r) => pieni(r) >= p.quanti);
    });
    if (!ok) return false;
    ctx.punti(id, p.punti);
    vinti.push({ premio: p.nome, ...chi(ctx, id) });
    ctx.effetto({ premio: p.nome, nome: chi(ctx, id).nome });
    premio++;
    if (premio === PREMI.length) {
      fase = 'fine';
      ctx.timer(10000, ctx.fine);
    }
    return true;
  }
  return {
    avvia() {
      online(ctx).forEach((g) => dai(g.id));
      ctx.timer(5000, estrai);
      ctx.aggiorna();
    },
    azione(id, m) {
      if (fase !== 'gioco' || !usciti.includes(m.numero)) return;
      const tutte = dai(id);
      if (!tutte.some((g) => g.some((r) => r.includes(m.numero)))) return;
      segnati.get(id).add(m.numero);
      // un premio per volta: il primo che completa e tocca lo vince
      if (premio < PREMI.length) controlla(id);
      ctx.aggiorna();
    },
    pausa() {
      if (fase !== 'gioco') return;
      inPausa = !inPausa;
      if (inPausa) ctx.timer(null); else ctx.timer(1500, estrai);
      ctx.aggiorna();
    },
    tv: () => ({ fase, usciti, ultimo: usciti.at(-1) || null, detto: usciti.length ? C.SMORFIA[usciti.at(-1) - 1] : null,
      vinti, prossimo: PREMI[premio]?.nome || null, inPausa }),
    tel(id) {
      return { fase, cartelle: dai(id), segnati: [...segnati.get(id)], ultimo: usciti.at(-1) || null,
        prossimo: PREMI[premio]?.nome || null, vinti: vinti.filter((v) => v.id === id).map((v) => v.premio) };
    },
  };
}

// ---------------------------------------------------------------- L'INTRUSO
// Tutti sanno la parola tranne uno, che conosce solo la categoria. Un indizio a testa, poi si vota.
function intruso(ctx, { giri = 3 } = {}) {
  const serie = pesca(C.INTRUSO, giri);
  const giaStati = new Set();
  let n = -1, fase, dentro, colpevole, parola, opzioni, turno, voti, scoperto, salvo, guadagni;
  const qui = (id) => online(ctx).some((g) => g.id === id);

  function prossimo() {
    const presenti = online(ctx);
    if (++n >= serie.length || presenti.length < 3) return ctx.fine();
    dentro = mescola(presenti.map((g) => g.id));
    const freschi = dentro.filter((id) => !giaStati.has(id));
    colpevole = aCaso(freschi.length ? freschi : dentro);
    giaStati.add(colpevole);
    // l'intruso non apre mai il giro: non avrebbe nessun indizio a cui appoggiarsi
    if (dentro[0] === colpevole) { const j = 1 + Math.floor(Math.random() * (dentro.length - 1)); [dentro[0], dentro[j]] = [dentro[j], dentro[0]]; }
    opzioni = mescola(serie[n].parole).slice(0, 4);
    parola = aCaso(opzioni);
    voti = new Map();
    guadagni = new Map();
    turno = -1;
    scoperto = salvo = null;
    fase = 'leggi';
    ctx.timer(10000, parla);
    ctx.aggiorna();
  }
  function parla() {
    do { turno++; } while (turno < dentro.length && !qui(dentro[turno]));
    if (turno >= dentro.length) return vota();
    fase = 'indizi';
    ctx.effetto('bravo');
    ctx.timer(25000, parla);
    ctx.aggiorna();
  }
  function vota() {
    fase = 'vota';
    ctx.timer(45000, conta);
    ctx.aggiorna();
  }
  function conta() {
    const c = new Map();
    for (const v of voti.values()) c.set(v, (c.get(v) || 0) + 1);
    const suoi = c.get(colpevole) || 0;
    // scoperto solo se è il più votato da solo: in caso di pareggio la fa franca
    scoperto = suoi > 0 && [...c].every(([id, k]) => id === colpevole || k < suoi);
    if (!scoperto) return svela();
    fase = 'ultima';
    ctx.effetto('beccato');
    ctx.timer(20000, svela);
    ctx.aggiorna();
  }
  function svela() {
    fase = 'svela';
    for (const [id, v] of voti) if (v === colpevole) guadagni.set(id, 500);
    if (!scoperto) guadagni.set(colpevole, 1000);
    else if (salvo === parola) guadagni.set(colpevole, 500);
    for (const [id, p] of guadagni) ctx.punti(id, p);
    ctx.effetto('svela');
    ctx.timer(9000, prossimo);
    ctx.aggiorna();
  }
  const base = () => ({ fase, categoria: serie[n].categoria, numero: n + 1, totale: serie.length,
    parla: fase === 'indizi' ? chi(ctx, dentro[turno]) : null,
    intruso: ['ultima', 'svela'].includes(fase) ? chi(ctx, colpevole) : null, scoperto });
  const finito = () => { const votano = dentro.filter(qui); return votano.length > 0 && votano.every((id) => voti.has(id)); };
  return {
    avvia: prossimo,
    azione(id, m) {
      if (!dentro.includes(id)) return;
      if (fase === 'indizi' && m.detto && m.k === turno && id === dentro[turno]) return parla();
      if (fase === 'vota' && !voti.has(id) && m.voto !== id && dentro.includes(m.voto)) {
        voti.set(id, m.voto);
        if (finito()) conta(); else ctx.aggiorna();
      } else if (fase === 'ultima' && id === colpevole && salvo === null && opzioni[m.scelta]) {
        salvo = opzioni[m.scelta];
        svela();
      }
    },
    uscito() { if (fase === 'vota' && finito()) conta(); },
    tv() {
      const v = { ...base(), dentro: dentro.map((id) => chi(ctx, id)), fatti: fase === 'indizi' ? dentro.slice(0, turno).map((id) => chi(ctx, id)) : [],
        risposto: [...voti.keys()].map((id) => chi(ctx, id)) };
      if (fase === 'ultima') v.opzioni = opzioni;
      if (fase === 'svela') Object.assign(v, { parola, salvo, votanti: [...voti].filter(([, x]) => x === colpevole).map(([id]) => chi(ctx, id)) });
      return v;
    },
    tel(id) {
      const io = id === colpevole, v = { ...base(), dentro: dentro.includes(id), io: false };
      if (!v.dentro) return v;
      v.io = io;
      v.parola = io && fase !== 'svela' ? null : parola;
      if (fase === 'indizi') { v.mio = dentro[turno] === id; v.k = turno; }
      if (fase === 'vota') { v.scelte = dentro.filter((x) => x !== id).map((x) => chi(ctx, x)); v.voto = voti.get(id) ?? null; }
      if (fase === 'ultima' && io) v.opzioni = opzioni;
      if (fase === 'svela') v.p = guadagni.get(id) || 0;
      return v;
    },
  };
}

// ---------------------------------------------------------------- CHE CANZONE È?
// La melodia va solo alla TV: sui telefoni ci sono i titoli.
function canzone(ctx, { giri = 8 } = {}) {
  const serie = mescola([...pesca(C.CANZONI, giri / 2, (c) => c.gruppo === 'natale'), ...pesca(C.CANZONI, giri / 2, (c) => c.gruppo !== 'natale')]);
  let n = -1, fase, opzioni, giusta, risposte, inizio, guadagni;
  const DURATA = 30000;

  function prossima() {
    if (++n >= serie.length) return ctx.fine();
    const c = serie[n];
    opzioni = mescola([c.titolo, ...mescola(C.CANZONI.filter((x) => x.gruppo === c.gruppo && x !== c)).slice(0, 3).map((x) => x.titolo)]);
    giusta = opzioni.indexOf(c.titolo);
    risposte = new Map();
    fase = 'domanda';
    inizio = Date.now();
    ctx.timer(DURATA, svela);
    ctx.aggiorna();
  }
  function svela() {
    fase = 'risposta';
    guadagni = new Map();
    for (const [id, r] of risposte) {
      if (r.scelta !== giusta) continue;
      const p = (500 + Math.round(500 * Math.max(0, 1 - r.t / DURATA))) * (n === serie.length - 1 ? 2 : 1);
      guadagni.set(id, p);
      ctx.punti(id, p);
    }
    ctx.effetto('svela');
    ctx.timer(6000, prossima);
    ctx.aggiorna();
  }
  const base = () => ({ doppia: n === serie.length - 1, fase, opzioni, numero: n + 1, totale: serie.length });
  return {
    avvia: prossima,
    azione(id, m) {
      if (fase !== 'domanda' || risposte.has(id) || !Number.isInteger(m.scelta) || m.scelta < 0 || m.scelta > 3) return;
      risposte.set(id, { scelta: m.scelta, t: Date.now() - inizio });
      if (tuttiHanno(ctx, risposte)) svela(); else ctx.aggiorna();
    },
    tv() {
      const v = { ...base(), risposto: [...risposte.keys()].map((id) => chi(ctx, id)) };
      if (fase === 'domanda') v.brano = { bpm: serie[n].bpm, note: serie[n].note };
      else {
        v.giusta = giusta;
        v.autore = serie[n].autore;
        v.scelte = opzioni.map((_, i) => [...risposte].filter(([, r]) => r.scelta === i).map(([id]) => chi(ctx, id)));
        v.guadagni = [...guadagni].map(([id, p]) => ({ ...chi(ctx, id), p })).sort((a, b) => b.p - a.p);
      }
      return v;
    },
    tel(id) {
      const v = { ...base(), scelta: risposte.get(id)?.scelta ?? null };
      if (fase === 'risposta') { v.giusta = giusta; v.p = guadagni.get(id) || 0; }
      return v;
    },
  };
}

// ---------------------------------------------------------------- LE LUCI DELL'ALBERO
// La sequenza si allunga di una luce ogni giro; la vede solo la TV. Chi sbaglia riprova al giro dopo.
function luci(ctx, { giri = 7 } = {}) {
  const sequenza = [];
  let n = -1, fase, fatte, esiti, vuoti = 0, passo;

  const accendi = () => {
    let l;
    do { l = Math.floor(Math.random() * 4); } while (l === sequenza.at(-1) && l === sequenza.at(-2)); // mai tre uguali di fila
    sequenza.push(l);
  };
  function prossimo() {
    if (++n >= giri || vuoti >= 2) return ctx.fine();
    while (sequenza.length < n + 3) accendi();
    fase = 'guarda';
    fatte = new Map();
    esiti = new Map();
    passo = Math.max(560, 860 - n * 45);
    ctx.timer(1200 + sequenza.length * passo + 300, ripeti);
    ctx.aggiorna();
  }
  function ripeti() {
    fase = 'ripeti';
    ctx.timer(6000 + sequenza.length * 1300, svela);
    ctx.aggiorna();
  }
  function svela() {
    fase = 'svela';
    vuoti = [...esiti.values()].some((e) => e > 0) ? 0 : vuoti + 1;
    ctx.effetto('svela');
    ctx.timer(5500, prossimo);
    ctx.aggiorna();
  }
  const base = () => ({ fase, numero: n + 1, totale: giri, lunga: sequenza.length });
  return {
    avvia: prossimo,
    azione(id, m) {
      if (fase !== 'ripeti' || esiti.has(id) || !Number.isInteger(m.luce) || m.luce < 0 || m.luce > 3) return;
      const k = fatte.get(id) || 0;
      if (m.luce !== sequenza[k]) esiti.set(id, 0);
      else {
        fatte.set(id, k + 1);
        if (k + 1 < sequenza.length) return;
        // 100 punti a luce, e qualcosa in più ai primi tre che finiscono
        const p = sequenza.length * 100 + ([150, 100, 50][[...esiti.values()].filter((e) => e > 0).length] || 0);
        esiti.set(id, p);
        ctx.punti(id, p);
      }
      if (tuttiHanno(ctx, esiti)) svela(); else ctx.aggiorna();
    },
    uscito() { if (fase === 'ripeti' && tuttiHanno(ctx, esiti)) svela(); },
    tv() {
      const v = { ...base(), passo, esiti: [...esiti].map(([id, p]) => ({ ...chi(ctx, id), p })) };
      if (fase !== 'ripeti') v.sequenza = [...sequenza];
      return v;
    },
    tel(id) { return { ...base(), fatte: fatte.get(id) || 0, esito: esiti.get(id) ?? null, sequenza: fase === 'svela' ? [...sequenza] : null }; },
  };
}

const GIOCHI = {
  slitte: { nome: 'Corsa delle slitte', minimo: 1, crea: slitte, come: 'Tocca SINISTRA e DESTRA alternandole, più veloce che puoi!' },
  conosci: { nome: 'Quanto mi conosci?', minimo: 2, crea: conosci, come: 'A turno uno risponde la verità su di sé, gli altri provano a indovinarla.' },
  quiz: { nome: 'Quiz di Natale', minimo: 1, crea: quiz, come: 'Risposta giusta = punti. Più veloce rispondi, più ne fai.' },
  mimo: { nome: 'Il mimo', minimo: 2, crea: mimo, come: 'Uno mima senza parlare, gli altri gridano la risposta. Più parole in 45 secondi!' },
  bomba: { nome: 'La bomba', minimo: 2, crea: bomba, come: 'Di’ ad alta voce una cosa della categoria e passa la bomba. Non farti trovare con lei in mano!' },
  stima: { nome: 'A occhio', minimo: 2, crea: stima, come: 'Scrivi un numero: punti a chi ci va più vicino, 500 in più se è esatto.' },
  stella: { nome: 'Un, due, tre… stella!', minimo: 1, crea: stella, come: 'Tocca per correre. Quando senti “stella!” fermati, o torni indietro.' },
  kart: { nome: 'Gran Premio Panettone', minimo: 1, crea: kart, come: 'Tre giri nella Valle dello Zucchero. Rompi i box, usa le armi e taglia il traguardo!' },
  luci: { nome: 'Le luci dell’albero', minimo: 1, crea: luci, come: 'Guardate in che ordine si accendono, poi rifatelo sul telefono.' },
  canzone: { nome: 'Che canzone è?', minimo: 1, crea: canzone, come: 'Ascoltate la melodia e trovate il titolo. Più veloci siete, più punti fate.' },
  intruso: { nome: 'L’intruso', minimo: 3, crea: intruso, come: 'Uno di voi non conosce la parola segreta. Una parola a testa, poi si vota!' },
  probabile: { nome: 'Chi di noi?', minimo: 3, crea: probabile, come: 'Vota in segreto. Fai punti se voti come la maggioranza.' },
  disegno: { nome: 'Scarabocchio', minimo: 2, crea: disegno, come: 'Uno disegna col dito, gli altri indovinano scrivendo.' },
  bugia: { nome: 'La bugia di Babbo Natale', minimo: 3, crea: bugia, come: 'Inventa una risposta falsa ma credibile. +1000 se trovi la vera, +500 per ogni parente che inganni.' },
  tombola: { nome: 'Tombola', minimo: 2, crea: tombola, come: 'Tocca i numeri usciti sulle tue cartelle. Il primo che completa vince!' },
};

module.exports = { GIOCHI, cartella, normalizza, quasiUguali };
