// Il tabellone: lo schermo grande che guardano tutti, con la regia in basso
const app = $('#app');
let stato = null, firma = '', muto = false, tratti = [], festeggiato = false;

// ---------- suoni e voce ----------
let audio = null;
function nota(f, quando = 0, durata = 0.18) {
  if (muto) return;
  audio ||= new AudioContext();
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + quando;
  o.type = 'triangle';
  o.frequency.value = f;
  g.gain.setValueAtTime(0.25, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + durata);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + durata);
}
const melodia = (note) => note.forEach((f, i) => f && nota(f, i * 0.14));
function di(testo) {
  if (muto || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(testo);
  u.lang = 'it-IT';
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function coriandoli() {
  const colori = ['#FF6B4A', '#FFD23F', '#4FD8A4', '#FF9EC7', '#FFF8EC', '#7CC8FF'];
  for (let i = 0; i < 110; i++) {
    const c = document.createElement('i');
    c.className = 'coriandolo';
    c.style.cssText = `left:${Math.random() * 100}vw;background:${colori[i % 6]};animation-delay:${Math.random() * 1.5}s;--giro:${Math.random() * 1400 - 700}deg;--deriva:${Math.random() * 20 - 10}vw`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 5500);
  }
}
function striscione(testo) {
  document.querySelector('.striscione')?.remove();
  const d = document.createElement('div');
  d.className = 'striscione';
  d.textContent = testo;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 3500);
}

// ---------- pezzi ----------
const persona = (g, extra = '') => `<span class="persona">${faccia(g.faccia)}<span>${esc(g.nome)}${extra}</span></span>`;
const presenti = (s) => s.giocatori.filter((g) => g.online).sort((a, b) => (a.id < b.id ? -1 : 1));
// le facce di tutti: si accendono quando hanno risposto
function chiHaRisposto(s, fatti, escluso) {
  const ids = new Set(fatti.map((g) => g.id));
  return `<div class="platea">${presenti(s).filter((g) => g.id !== escluso).map((g) => `<span class="posto ${ids.has(g.id) ? 'fatto' : ''}">${faccia(g.faccia)}<small>${esc(g.nome)}</small></span>`).join('')}</div>`;
}
const guadagni = (lista, nessuno) => `<div class="persone">${lista.map((g) => persona(g, ` <b>+${g.p}</b>`)).join('') || `<p class="grosso">${nessuno}</p>`}</div>`;
const domanda = (t) => `<h1 class="domanda ${t.length > 75 ? 'lunga' : ''}">${esc(t)}</h1>`;
const opzioni = (v) => `<div class="opzioni">${v.opzioni.map((o, i) => {
  const svelata = v.fase === 'risposta';
  return `<div class="opzione c${i} ${svelata && v.giusta !== null ? (i === v.giusta ? 'giusta' : 'spenta') : ''}"><b class="lettera">${svelata && i === v.giusta ? SPUNTA : LETTERE[i]}</b><span>${esc(o)}</span>${svelata ? `<span class="scelte">${v.scelte[i].map((g) => faccia(g.faccia)).join('')}</span>` : ''}</div>`;
}).join('')}</div>`;

const punteggi = (s) => `<div class="punteggi">${s.squadre.map((q) => `<span style="--sq:${SQUADRE[q.i]}">${esc(q.nome)} <b>${q.punti}</b></span>`).join('')}</div>`;
const facce = (q) => `<span class="facce">${q.membri.filter((g) => g.online).map((g) => faccia(g.faccia)).join('')}</span>`;
const classificaSquadre = (s) => `<div class="sfida">${s.squadre.map((q, i) => `<div style="--sq:${SQUADRE[q.i]};--i:${i}"><b class="num">${i + 1}</b><div><b>${esc(q.nome)}</b>${facce(q)}</div><strong>${q.punti}${q.extra > 0 ? `<small>+${q.extra}</small>` : ''}</strong></div>`).join('')}</div>`;

function classifica(lista, rimuovi, da = 0) {
  const max = Math.max(1, ...lista.map((g) => g.punti));
  return `<ol class="graduatoria" style="--righe:${Math.ceil(lista.length / 2)};--quanti:${lista.length}">${lista.map((g, i) => `<li class="${g.online ? '' : 'via'}" style="--i:${i};--largo:${Math.max(0, g.punti) / max * 100}%"><b class="num">${i + 1 + da}${rimuovi && g.salto ? `<i class="${g.salto > 0 ? 'su' : 'giu'}">${g.salto > 0 ? '▲' : '▼'}${Math.abs(g.salto)}</i>` : ''}</b>${faccia(g.faccia)}<span class="nome">${esc(g.nome)}${g.titolo ? `<small>${g.titolo}</small>` : ''}</span>${g.extra > 0 && rimuovi ? `<em>+${g.extra}</em>` : ''}<strong>${g.punti}</strong>${rimuovi ? `<button data-via="${g.id}" aria-label="Togli ${esc(g.nome)}" title="Togli">×</button>` : ''}</li>`).join('')}</ol>`;
}

function qr(url) {
  const q = qrcode(0, 'M');
  q.addData(url);
  q.make();
  return q.createSvgTag({ scalable: true });
}

// I giocatori appesi al filo come palline dell’albero
function filo(tutti) {
  const g = [...tutti].sort((a, b) => (a.id < b.id ? -1 : 1));
  const file = g.length > 16 ? [g.slice(0, Math.ceil(g.length / 2)), g.slice(Math.ceil(g.length / 2))] : [g];
  const curva = (x) => 4 * x * (1 - x);
  return `<div class="fili ${file.length > 1 ? 'doppio' : ''}">${file.map((r) => `<div class="filo"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0Q50 200 100 0" vector-effect="non-scaling-stroke"/></svg>
    ${r.map((p, i) => `<button class="pallina ${p.online ? '' : 'via'}" data-via="${p.id}" title="Togli ${esc(p.nome)}" style="--y:${curva((i + 0.5) / r.length).toFixed(3)};--i:${i}">${faccia(p.faccia)}<span>${esc(p.nome)}</span></button>`).join('') || '<p class="vuoto">Il primo che entra si appende qui</p>'}</div>`).join('')}</div>`;
}

const schermi = {
  quiz: (s, v) => domanda(v.testo) + opzioni(v) + (v.fase === 'domanda' ? chiHaRisposto(s, v.risposto) : guadagni(v.guadagni, 'Nessuno l’ha indovinata!')),
  conosci(s, v) {
    const p = v.protagonista;
    const sotto = v.fase === 'domanda' ? chiHaRisposto(s, v.risposto)
      : v.giusta === null ? `<p class="grosso">${esc(p.nome)} non ha risposto: niente punti!</p>` : guadagni(v.guadagni, `Nessuno conosce davvero ${esc(p.nome)}!`);
    return `<div class="protagonista">${faccia(p.faccia)}${domanda(v.testo)}</div>${opzioni(v)}${sotto}`;
  },
  bugia(s, v) {
    if (v.fase === 'scrivi') return `${domanda(v.testo)}<p class="grosso">Scrivete sul telefono una risposta falsa ma credibile</p>${chiHaRisposto(s, v.risposto)}`;
    if (v.fase === 'vota') return `${domanda(v.testo)}<div class="foglietti ${v.opzioni.length > 6 ? 'tanti' : ''}">${v.opzioni.map((o) => `<div class="foglietto">${esc(o)}</div>`).join('')}</div>${chiHaRisposto(s, v.risposto)}`;
    return `${domanda(v.testo)}<div class="esiti ${v.esiti.length > 4 ? 'tanti' : ''}">${v.esiti.map((e, i) => `<div class="esito ${e.vera ? 'vera' : ''}" style="--i:${i}">
      <div><small>${e.vera ? 'La verità' : 'Bugia di ' + e.autori.map((a) => esc(a.nome)).join(' e ')}</small><b>${esc(e.testo)}</b></div>
      <div class="persone">${e.votanti.length ? e.votanti.map((a) => persona(a)).join('') : 'Non l’ha trovata nessuno!'}</div></div>`).join('')}</div>`;
  },
  probabile(s, v) {
    if (v.fase === 'vota') return `${domanda(v.testo)}<p class="grosso">Votate in segreto sul telefono</p>${chiHaRisposto(s, v.risposto)}`;
    const eletti = v.conteggio.filter((c) => v.vincitori.includes(c.id));
    const altri = v.conteggio.filter((c) => !v.vincitori.includes(c.id));
    const voti = (n) => `${n} ${n === 1 ? 'voto' : 'voti'}`;
    if (!eletti.length) return `${domanda(v.testo)}<p class="grosso">Non ha votato nessuno!</p>`;
    return `${domanda(v.testo)}<div class="eletti ${eletti.length > 3 ? 'tanti' : ''}">${eletti.map((e) => `<div>${faccia(e.faccia)}<b>${esc(e.nome)}</b><small>${voti(e.voti)}</small></div>`).join('')}</div>
      <div class="persone">${altri.map((c) => persona(c, ` <b>${c.voti}</b>`)).join('')}</div>`;
  },
  mimo(s, v) {
    const q = s.squadre?.find((x) => x.i === v.sq);
    const nome = esc(v.autore.nome);
    const chiIndovina = q ? `Indovina solo la squadra ${esc(q.nome)}` : 'Gridate la risposta ad alta voce!';
    if (v.fase === 'pronti') return `<div class="pronti">${faccia(v.autore.faccia)}<h1 class="domanda">In piedi, ${nome}!</h1><p class="grosso">Guarda la parola sul telefono e mimala senza parlare. ${chiIndovina}</p></div>`;
    const parole = `<div class="persone">${v.fatte.map((f) => `<span class="persona parolina ${f.chi ? '' : 'passata'}">${f.chi?.nome ? faccia(f.chi.faccia) : ''}<span>${esc(f.parola)}</span></span>`).join('')}</div>`;
    if (v.fase === 'svela') return `<div class="mimo">${faccia(v.autore.faccia)}<div><h1 class="domanda">${nome}: ${v.indovinate} ${v.indovinate === 1 ? 'indovinata' : 'indovinate'}</h1></div></div>${parole}`;
    return `<div class="mimo">${faccia(v.autore.faccia)}<div><h1 class="domanda">${nome} sta mimando</h1><p class="grosso">${chiIndovina}</p></div><strong class="conto">${v.indovinate}</strong></div>${parole}`;
  },
  disegno: (s, v) => `<div class="disegno"><canvas width="800" height="600"></canvas><div class="lato">${latoDisegno(s, v)}</div></div>`,
  intruso(s, v) {
    const cat = `<h1 class="domanda categoria">${esc(v.categoria)}</h1>`;
    const platea = (fatti) => { const ids = new Set(fatti.map((g) => g.id)); return `<div class="platea">${v.dentro.map((g) => `<span class="posto ${ids.has(g.id) ? 'fatto' : ''}">${faccia(g.faccia)}<small>${esc(g.nome)}</small></span>`).join('')}</div>`; };
    if (v.fase === 'leggi') return `<div class="pronti">${icona('intruso')}<h1 class="domanda">Leggete la parola sul telefono</h1><p class="grosso">Di nascosto! Uno di voi non ce l’ha: è l’intruso. La categoria è “${esc(v.categoria)}”</p></div>`;
    if (v.fase === 'indizi') return `${cat}<div class="mimo">${faccia(v.parla.faccia)}<div><h2 class="domanda">Parla ${esc(v.parla.nome)}</h2><p class="grosso">Una parola sola: abbastanza chiara per gli amici, abbastanza vaga per l’intruso</p></div></div>${platea([...v.fatti, v.parla])}`;
    if (v.fase === 'vota') return `${cat}<div class="pronti">${icona('intruso')}<h2 class="domanda">Chi è l’intruso?</h2><p class="grosso">Discutetene, poi votate in segreto sul telefono</p></div>${platea(v.risposto)}`;
    const nome = esc(v.intruso.nome);
    if (v.fase === 'ultima') return `<div class="eletti"><div>${faccia(v.intruso.faccia)}<b>L’intruso era ${nome}!</b><small>Si salva a metà se indovina la parola</small></div></div><div class="foglietti">${v.opzioni.map((o) => `<div class="foglietto">${esc(o)}</div>`).join('')}</div>`;
    const esito = !v.scoperto ? `${nome} vi ha fregati: +1000` : v.salvo === v.parola ? `Scoperto, ma ${nome} ha indovinato la parola: +500` : `${nome} non l’ha fatta franca!`;
    return `<div class="eletti"><div>${faccia(v.intruso.faccia)}<b>L’intruso era ${nome}</b><small>${esito}</small></div></div><h1 class="domanda categoria">La parola era “${esc(v.parola)}”</h1>${guadagni(v.votanti.map((g) => ({ ...g, p: 500 })), 'Nessuno l’aveva capito!')}`;
  },
  canzone(s, v) {
    const sopra = v.fase === 'domanda' ? `<div class="giradischi">${icona('canzone')}<div class="onde">${Array.from({ length: 24 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div><button data-risenti>Risentila</button></div>${muto ? '<p class="grosso">L’audio è spento: riaccendilo qui sotto!</p>' : ''}` : `<h1 class="domanda categoria">${esc(v.opzioni[v.giusta])}</h1><p class="grosso autore-brano">${esc(v.autore)}</p>`;
    return sopra + opzioni(v) + (v.fase === 'domanda' ? chiHaRisposto(s, v.risposto) : guadagni(v.guadagni, 'Nessuno l’ha riconosciuta!'));
  },
  luci(s, v) {
    const bravi = v.esiti.filter((e) => e.p), titolo = { guarda: `Guardate bene: ${v.lunga} luci`, ripeti: 'Ora tocca a voi, sul telefono!', svela: bravi.length ? `${bravi.length === 1 ? 'Una memoria' : bravi.length + ' memorie'} di ferro!` : 'Le ha ricordate… nessuno!' }[v.fase];
    const ids = new Map(v.esiti.map((e) => [e.id, e.p]));
    return `<h1 class="domanda categoria">${titolo}</h1>${v.fase === 'svela' ? `${filaLuci(v.sequenza)}${guadagni(bravi, 'Riprovateci: la prossima è quella buona')}`
      : `<div class="lampade ${v.fase === 'ripeti' ? 'spente' : ''}">${[0, 1, 2, 3].map((i) => `<div class="l${i}" data-lampada="${i}">${luce(i)}</div>`).join('')}</div>`}
      ${v.fase === 'svela' ? '' : `<div class="platea">${presenti(s).map((g) => `<span class="posto ${ids.has(g.id) ? 'fatto' : ''} ${ids.get(g.id) === 0 ? 'sbagliato' : ''}">${faccia(g.faccia)}<small>${esc(g.nome)}</small></span>`).join('')}</div>`}`;
  },
  slitte(s, v) {
    if (v.fase === 'pronti') return `<div class="pronti">${icona('slitte')}<h1 class="domanda">Telefoni in mano!</h1><p class="grosso">Al via toccate SINISTRA e DESTRA, una alla volta, più veloci che potete</p></div>`;
    return `<div class="pista" style="--n:${v.corsie.length}">${v.corsie.map((c) => `<div class="corsia" data-id="${c.id}"><div class="slitta" style="--x:${c.x}">${icona('slitte')}${faccia(c.faccia)}<span>${esc(c.nome)}</span></div><b>${c.posto ? c.posto + '°' : ''}</b></div>`).join('')}</div>`;
  },
  stella(s, v) {
    if (v.fase === 'pronti') return `<div class="pronti">${icona('stella')}<h1 class="domanda">Un, due, tre… stella!</h1><p class="grosso">Toccate il telefono per correre. Appena lo schermo diventa rosso, fermi: chi tocca torna indietro</p></div>`;
    const grido = { via: 'Correte!', ferma: 'Stella! Fermi tutti', podio: 'Arrivo!' }[v.fase];
    return `<h1 class="grido">${grido}</h1><div class="pista" style="--n:${(v.corsie.length * 1.2).toFixed(1)}">${v.corsie.map((c) => `<div class="corsia ${c.beccato ? 'beccato' : ''}" data-id="${c.id}"><div class="slitta" style="--x:${c.x}">${icona('stella')}${faccia(c.faccia)}<span>${esc(c.nome)}</span></div><b>${c.posto ? c.posto + '°' : ''}</b></div>`).join('')}</div>`;
  },
  bomba(s, v) {
    const nome = esc(v.tiene.nome);
    const sotto = { pronti: `Comincia ${nome}: di’ una cosa ad alta voce, poi passa la bomba`, passa: `Ce l’ha ${nome}!`, scoppio: `È scoppiata in mano a ${nome}! Agli altri +300` }[v.fase];
    return `<h1 class="domanda categoria">${esc(v.categoria)}</h1><div class="miccia m-${v.fase}">${faccia(v.tiene.faccia)}${v.fase === 'scoppio' ? '<b class="bum">BUM!</b>' : icona('bomba')}</div><p class="grosso">${sotto}</p>${chiHaRisposto(s, [v.tiene])}`;
  },
  stima(s, v) {
    if (v.fase === 'scrivi') return `${domanda(v.testo)}<p class="grosso">Scrivete un numero sul telefono${v.unita ? `, in ${v.unita}` : ''}. Vince chi ci va più vicino</p>${chiHaRisposto(s, v.risposto)}`;
    return `${domanda(v.testo)}<div class="stima"><p class="giusto"><strong>${cifre(v.giusto)}</strong>${v.unita ? `<span>${esc(v.unita)}</span>` : ''}</p>
      <ol>${v.esiti.map((e, i) => `<li style="--i:${i}">${faccia(e.faccia)}<span>${esc(e.nome)}</span><b>${cifre(e.n)}</b><em>${e.p ? '+' + e.p : ''}</em></li>`).join('') || '<li>Non ha risposto nessuno!</li>'}</ol></div>`;
  },
  kart(s, v) {
    if (v.fase === 'scelta') {
      const n = (i) => v.risposto.filter((r) => r.pilota === i);
      return `<h1 class="domanda">Scegliete il pilota sul telefono</h1><div class="box">${PISTA.PILOTI.map((p, i) => `<div class="${n(i).length ? 'preso' : ''}">${pilotaSvg(i, PISTA.COLORI[i])}<b>${p}</b><span>${n(i).map((g) => esc(g.nome)).join(', ')}</span></div>`).join('')}</div>${chiHaRisposto(s, v.risposto)}`;
    }
    if (v.fase === 'podio') {
      const [a, b, c, ...altri] = v.arrivi, gradino = (g, n) => (g ? `<div class="gradino g${n}">${pilotaSvg(g.pilota, PISTA.COLORI[g.colore])}<b>${esc(g.nome)}</b><div><strong>${n}</strong><span>${g.tempo ? tempoGara(g.tempo) : ''}</span></div></div>` : '');
      return `<div class="premiazione"><div class="podio">${gradino(b, 2)}${gradino(a, 1)}${gradino(c, 3)}</div><ol class="ordine">${altri.map((g, i) => `<li><b>${i + 4}</b>${pilotaSvg(g.pilota, PISTA.COLORI[g.colore])}<span>${esc(g.nome)}</span><em>${g.tempo ? tempoGara(g.tempo) : ''}</em></li>`).join('')}</ol></div><div class="speciali">${v.premi.map((p) => `<div>${pilotaSvg(p.pilota, PISTA.COLORI[p.colore])}<p><small>${p.premio}</small><b>${esc(p.nome)}</b><span>${p.testo.tempo ? tempoGara(p.testo.tempo) : p.testo}</span></p></div>`).join('')}</div>`;
    }
    return '<canvas class="corsa"></canvas><ol class="classifica-gara" id="ordine"></ol><p id="grido"></p><ul id="cronaca"></ul>';
  },
  tombola(s, v) {
    const usciti = new Set(v.usciti);
    return `<div class="tombola"><div class="lato">
        <div class="palla"><b>${v.ultimo ?? '?'}</b></div><h2>${v.ultimo ? esc(v.detto) : 'Guardate le cartelle…'}</h2>
        <p class="premio">${v.fase === 'fine' ? 'Tombola!' : v.inPausa ? 'In pausa' : `Si gioca per <b>${v.prossimo}</b>`}</p>
        <div class="vinti">${v.vinti.map((w) => `<div><small>${w.premio}</small>${persona(w)}</div>`).join('')}</div></div>
      <div class="tabellone">${Array.from({ length: 90 }, (_, i) => `<span class="${i + 1 === v.ultimo ? 'ultimo' : usciti.has(i + 1) ? 'uscito' : ''}">${i + 1}</span>`).join('')}</div></div>`;
  },
};

function latoDisegno(s, v) {
  return `<div class="autore">${faccia(v.autore.faccia)}<p>${v.fase === 'svela' ? 'Era…' : `<b>${esc(v.autore.nome)}</b> disegna`}</p></div>
    <p class="parola ${v.fase === 'svela' ? 'svelata' : ''}">${v.fase === 'svela' ? esc(v.parola) : v.aiuto}</p>
    ${chiHaRisposto(s, v.risposto, v.autore.id)}
    <div class="tentativi">${v.ultimi.map((u) => `<p>${faccia(u.faccia)}<span>${esc(u.testo)}</span></p>`).join('')}</div>`;
}

function barra(s) {
  const b = [];
  if (s.schermata === 'squadre') b.push('<button data-cmd="menu" class="forte">Fatto, si gioca!</button>', '<button data-cmd="squadre" data-fai="sciogli">Senza squadre</button>');
  else if (s.schermata === 'spiega') b.push('<button data-cmd="avanti" class="forte">Si parte!</button>', '<button data-cmd="menu">Menu</button>');
  else if (s.schermata === 'gioco') {
    if (s.gioco.chiave === 'tombola') b.push(`<button data-cmd="pausa">${s.v?.inPausa ? 'Riprendi' : 'Pausa'}</button>`);
    b.push(`<button data-cmd="avanti" ${s.gioco.chiave === 'kart' && s.v?.fase === 'gara' ? 'data-conferma="Fermare la gara e andare al podio?">Ferma la gara' : '>Avanti'}</button>`, '<button data-cmd="menu" data-conferma="Interrompere il gioco?">Menu</button>');
  } else {
    if (s.schermata === 'classifica' && s.serata) b.push(`<button data-cmd="prossimo" class="forte">${s.serata.fatti + 1 < s.serata.totale ? 'Prossimo gioco' : 'Vai alla premiazione'}</button>`);
    if (s.schermata !== 'attesa') b.push('<button data-cmd="menu">Scegli un gioco</button>');
    if (s.schermata !== 'finale') b.push('<button data-cmd="finale">Premiazione</button>');
    b.push('<button data-cmd="azzera" data-conferma="Azzerare tutti i punti?">Azzera punti</button>');
  }
  b.push(`<button data-muto>${muto ? 'Audio spento' : 'Audio acceso'}</button>`, '<button data-intero>Schermo intero</button>');
  const html = b.join('');
  if ($('#barra').dataset.html !== html) { $('#barra').dataset.html = html; $('#barra').innerHTML = html; }
}

const testaGioco = (s, v) => `<header class="testa">${icona(s.gioco.chiave)}<div><b>${s.gioco.nome}</b>${s.squadre && v.numero > 1 ? punteggi(s) : `<p>${s.gioco.come}</p>`}</div>${v.doppia ? '<em class="doppia">Vale doppio!</em>' : ''}${v.numero ? `<span class="giro">${v.numero}<small>/${v.totale}</small></span>` : ''}<span class="secondi" id="secondi"></span></header>${barraTempo(s)}`;

let chiave = '';
function disegna() {
  if (stato?.gioco?.chiave === 'kart') MONDO3D.prepara();
  const s = stato, v = s.v;
  _anelli = s.anelli;
  barra(s);
  const nuova = JSON.stringify([s.pronti, s.schermata, s.schermata === 'gioco' ? presenti(s).map((g) => [g.id, g.faccia]) : s.giocatori, v, s.gioco, s.serata, s.schermata === 'gioco' ? 0 : s.squadre]);
  if (nuova === firma) return;
  firma = nuova;
  const nuovaChiave = [s.schermata, s.gioco?.chiave, v?.fase, v?.numero, v?.usciti?.length, s.schermata === 'gioco' && !['tombola', 'kart'].includes(s.gioco.chiave) ? s.turno : ''].join().replace(/^gioco,kart,(pronti|gara)/, 'gioco,kart,corsa');
  const cambia = nuovaChiave !== chiave;
  chiave = nuovaChiave;

  if (!cambia && s.schermata === 'gioco') {
    // le rivelazioni non si ridisegnano a metà
    if (v.fase === 'risposta' || (v.fase === 'svela' && s.gioco.chiave !== 'disegno')) return;
    if (s.gioco.chiave === 'kart' && v.fase !== 'scelta') { document.body.dataset.fase = v.fase; return; }
    if (s.gioco.chiave === 'disegno') { app.querySelector('.lato').innerHTML = latoDisegno(s, v); return; }
    const corsie = app.querySelectorAll('.corsia');
    if (v.corsie && corsie.length === v.corsie.length) {
      v.corsie.forEach((c) => {
        const r = app.querySelector(`.corsia[data-id="${c.id}"]`);
        if (!r) return;
        r.firstElementChild.style.setProperty('--x', c.x);
        r.lastElementChild.textContent = c.posto ? c.posto + '°' : '';
        r.classList.toggle('beccato', !!c.beccato);
      });
      return;
    }
  }
  if (!cambia && s.schermata === 'spiega') { $('#pronti').innerHTML = chiHaRisposto(s, s.pronti.map((id) => ({ id }))); return; }
  document.body.dataset.tema = ['gioco', 'spiega'].includes(s.schermata) ? s.gioco.chiave : s.schermata;
  document.body.dataset.fase = v?.fase || '';
  app.className = `${s.schermata} ${cambia ? 'entra' : ''} ${s.giocatori.length > 7 ? 'molti' : ''} ${s.squadre ? 'a-squadre' : ''}`;

  if (s.schermata === 'attesa') {
    const url = s.indirizzi[0];
    app.innerHTML = `${filo(s.giocatori)}
      <div class="ingresso"><section class="benvenuto">${LOGO}<div class="invito"><div id="qr">${qr(url)}</div><div>
          <p class="grosso">Inquadra col telefono</p><p>Stesso Wi-Fi del PC, oppure scrivi nel browser</p><p class="url">${url.replace('http://', '')}</p>
          ${s.indirizzi.length > 1 ? `<p class="altri">Non va? Prova ${s.indirizzi.slice(1, 3).map((u) => u.replace('http://', '')).join(' o ')}</p>` : ''}</div></div></section>
        <section class="scelta"><div class="grandi"><button data-cmd="serata" class="serata"><b>Gran Serata</b><span>Tutti e ${s.menu.length} i giochi, con premiazione finale</span></button><button data-cmd="serata" data-corta="1" class="serata corta"><b>Serata corta</b><span>5 giochi a sorpresa</span></button><button data-cmd="squadre" class="serata a-sq"><b>Squadre</b><span>${s.squadre ? s.squadre.map((q) => esc(q.nome)).join(' contro ') : 'Ora: tutti contro tutti'}</span></button></div>
          <div class="menu">${[...s.menu].sort((a, b) => (b.chiave === 'kart') - (a.chiave === 'kart')).map((g) => `<button data-tema="${g.chiave}" data-cmd="gioco" data-chiave="${g.chiave}" class="${g.chiave === 'kart' ? 'grande' : ''} ${presenti(s).length < g.minimo ? 'pochi' : ''}">${icona(g.chiave)}<b>${g.nome}</b>${presenti(s).length < g.minimo ? `<small>da ${g.minimo} in su</small>` : ''}</button>`).join('')}<button data-tema="sorpresa" data-sorpresa>${icona('sorpresa')}<b>Scegli tu!</b></button></div></section></div>`;
  } else if (s.schermata === 'squadre') {
    const k = s.squadre.length, inGara = s.squadre.some((q) => q.punti > 0) ? 'data-conferma="Rifare le squadre? I punti delle squadre ripartono da zero."' : '';
    app.innerHTML = `<h1 class="domanda">Fate le squadre</h1>
      <div class="comandi">${[2, 3, 4].map((n) => `<button data-cmd="squadre" data-fai="forma" data-quante="${n}" ${inGara}>${n} squadre</button>`).join('')}<button data-cmd="squadre" data-fai="famiglie" ${inGara}>Per famiglie</button><button data-cmd="squadre" data-fai="mescola" ${inGara}>Rimescola</button></div>
      <div class="squadre" style="--k:${k}">${[...s.squadre].sort((a, b) => a.i - b.i).map((q) => `<section style="--sq:${SQUADRE[q.i]}"><button class="titolo" data-rinomina="${q.i}" title="Cambia nome">${esc(q.nome)}</button><div>${[...q.membri].sort((a, b) => (a.id < b.id ? -1 : 1)).map((g) => `<button class="persona ${g.online ? '' : 'via'}" data-cmd="squadre" data-fai="sposta" data-id="${g.id}" title="Sposta">${faccia(g.faccia)}<span>${esc(g.nome)}</span></button>`).join('')}</div></section>`).join('')}</div>
      <p class="grosso">Scegliete dal telefono, oppure cliccate qui un nome per spostarlo. Conta la media: si può essere anche in numero diverso.</p>`;
  } else if (s.schermata === 'spiega') {
    app.innerHTML = `<div class="passi">${icona(s.gioco.chiave)}<div><h1 class="domanda">${s.gioco.nome}</h1><ol>${s.gioco.regole.map((r, i) => `<li style="--i:${i}"><b>${i + 1}</b><span>${r}</span></li>`).join('')}</ol></div></div>${barraTempo(s)}<div id="pronti">${chiHaRisposto(s, s.pronti.map((id) => ({ id })))}</div>`;
  } else if (s.schermata === 'classifica') {
    app.innerHTML = `<h1 class="domanda">Classifica</h1>${s.serata ? `<p class="grosso">Gran Serata: gioco ${s.serata.fatti + 1} di ${s.serata.totale}</p>` : ''}${s.squadre ? classificaSquadre(s) : ''}${classifica(s.giocatori, true)}`;
  } else if (s.schermata === 'finale' && s.squadre) {
    const [a, b, c, d] = s.squadre;
    const gradino = (q, n) => (q ? `<div class="gradino g${n}" style="--sq:${SQUADRE[q.i]}">${facce(q)}<b>${esc(q.nome)}</b><div><strong>${n}</strong><span>${q.punti} punti</span></div></div>` : '');
    app.innerHTML = `<h1 class="domanda">Vince la squadra ${esc(a.nome)}!</h1><div class="premiazione"><div class="podio">${gradino(b, 2)}${gradino(a, 1)}${gradino(c, 3)}</div><div class="migliori"><p class="grosso">I migliori giocatori</p>${classifica(s.giocatori.slice(0, 7), false)}</div></div><p class="grosso">${d ? `4° posto: ${esc(d.nome)}, ${d.punti} punti. ` : ''}Buon Natale a tutti!</p>`;
  } else if (s.schermata === 'finale') {
    const [a, b, c, ...altri] = s.giocatori;
    const gradino = (g, n) => (g ? `<div class="gradino g${n}">${faccia(g.faccia)}<b>${esc(g.nome)}</b><small>${g.titolo || ''}</small><div><strong>${n}</strong><span>${g.punti} punti</span></div></div>` : '');
    app.innerHTML = `<h1 class="domanda">${a ? `Vince ${esc(a.nome)}!` : 'Nessuno in gara'}</h1><div class="premiazione"><div class="podio">${gradino(b, 2)}${gradino(a, 1)}${gradino(c, 3)}</div>${altri.length ? classifica(altri, false, 3) : ''}</div><p class="grosso">Buon Natale a tutti!</p>`;
  } else {
    if (s.gioco.chiave === 'kart') barraTempo(s);
    app.innerHTML = (s.gioco.chiave === 'kart' && v.fase !== 'scelta' ? '' : testaGioco(s, v)) + `<div class="campo">${schermi[s.gioco.chiave](s, v)}</div>`;
    const tela = app.querySelector('canvas');
    if (tela?.matches('.corsa')) trasmettiGara(tela);
    else if (tela) tratti.forEach((t) => disegnaTratto(tela, t));
  }
  if (cambia) {
    fermaBrano();
    if (s.gioco?.chiave === 'canzone' && v?.fase === 'domanda') suonaBrano(v.brano);
    if (s.gioco?.chiave === 'luci' && v?.fase === 'guarda') accendiLuci(v, s.restanti);
  }
  if (cambia && s.schermata === 'spiega') { melodia([392, 523, 659, 784]); setTimeout(() => di(s.gioco.nome), 500); }
  if (cambia && s.schermata === 'classifica') melodia([523, 659, 523, 784]);
  if (s.schermata === 'finale' && !festeggiato) { coriandoli(); melodia([523, 523, 523, 0, 659, 659, 659, 0, 659, 784, 523, 587, 659]); }
  festeggiato = s.schermata === 'finale';
}

// conto alla rovescia, con il ticchettio negli ultimi 5 secondi
let ultimoSecondo = null;
setInterval(() => {
  const e = $('#secondi');
  if (!e) return;
  const n = stato?.restanti == null ? null : Math.max(0, Math.ceil((_fine - Date.now()) / 1000));
  const conta = n !== null && ['domanda', 'vota', 'scrivi', 'disegna', 'corsa', 'pronti', 'mima', 'scelta', 'leggi', 'indizi', 'ultima', 'ripeti'].includes(stato.v?.fase);
  e.textContent = conta ? n : '';
  e.classList.toggle('ultimi', conta && n <= 5);
  if (conta && n !== ultimoSecondo && n <= 5 && n > 0) nota(n % 2 ? 660 : 520, 0, 0.07);
  ultimoSecondo = n;
}, 200);

// Gran Premio Panettone: fino a 4 persone lo schermo si divide, altrimenti la regia
// segue da sola le sfide più vicine
function trasmettiGara(tela) {
  const c = tela.getContext('2d'), umani = stato.v.griglia.filter((g) => !g.bot), divisi = umani.length <= 4;
  let prima = performance.now(), segue = umani[0], cambio = 0, lista = 0, detto = 9, partita = 0;
  (function giro(adesso) {
    if (!tela.isConnected) return;
    requestAnimationFrame(giro);
    const dt = Math.min(0.05, Math.max(0, (adesso - prima) / 1000)), ora = adesso / 1000, griglia = stato.v?.griglia, via = stato.v?.fase === 'gara';
    prima = adesso;
    if (!griglia) return;
    mondoPasso(dt);
    const [W, H] = misura(tela, qualita(dt, MONDO3D.attivo ? 1920 : 1500));
    iniziaQuadro(tela, W, H, ora);
    const inGara = [...mondo.kart.values()].sort((a, b) => a.posto - b.posto);
    if (!divisi && ora > cambio) {
      // la coppia di persone più vicina tra chi corre ancora, a volte il primo
      const veri = inGara.filter((k) => !griglia[k.i].bot && !k.arrivato);
      let scelto = veri[0];
      if (Math.random() < 0.65) { let meglio = Infinity; veri.slice(1).forEach((k, n) => { const d = veri[n].z - k.z + (k.i === segue.i ? 60 : 0); if (d < meglio) { meglio = d; scelto = k; } }); }
      if (scelto) segue = griglia[scelto.i];
      cambio = ora + 7;
    }
    const viste = divisi ? umani : [segue], col = viste.length > 1 ? 2 : 1, righe = Math.ceil(viste.length / 2), w = W / col, h = H / righe;
    viste.forEach((g, n) => {
      const k = mondo.kart.get(g.i);
      if (!k) return;
      c.save(); c.translate((n % 2) * w, Math.floor(n / 2) * h); c.beginPath(); c.rect(0, 0, w, h); c.clip();
      dipingi(c, w, h, k, griglia, ora, { vx: (n % 2) * w, vy: Math.floor(n / 2) * h, W, H });
      davantiAllOcchio(c, w, h, ora, k);
      const p = h * (col > 1 ? 0.085 : 0.065);
      c.textAlign = 'left'; c.font = `800 ${p}px Titoli, sans-serif`;
      const t = `${k.posto}°  ${g.nome}`, l = c.measureText(t).width;
      c.fillStyle = P.COLORI[g.colore]; const inAlto = viste.length === 4, fuori = inAlto && n % 2, lx = fuori ? w - l - p * 1.4 : 0; // in quattro il centro è della mappa: scritte negli angoli esterni
      c.fillRect(lx, h - p * 1.7, l + p * 1.4, p * 1.7);
      c.fillStyle = ['#FFB400', '#9BD21F', '#7CC8FF', '#F2EDE4', '#D9A5FF', '#FF7EB6'].includes(P.COLORI[g.colore]) ? '#1B1026' : '#fff'; c.fillText(t, lx + p * 0.6, h - p * 0.5);
      const due = viste.length === 2; // in due i riquadri sono stretti: il giro va in alto a sinistra
      c.textAlign = due || (inAlto && !fuori) ? 'left' : 'right'; c.font = `800 ${p * 0.7}px Titoli, sans-serif`; c.lineWidth = p * 0.2; c.strokeStyle = '#1B1026'; c.lineJoin = 'round'; c.fillStyle = '#fff';
      const giri = `Giro ${Math.min(P.GIRI, Math.max(1, Math.floor(k.z / P.LUNGA) + 1))}/${P.GIRI}`;
      const gy = inAlto || due ? p * 1.1 : h - p * 0.5, gx = due || (inAlto && !fuori) ? p * 0.6 : w - p * 0.6;
      c.strokeText(giri, gx, gy); c.fillText(giri, gx, gy);
      c.restore();
    });
    if (viste.length === 3) { c.fillStyle = '#56219B'; c.fillRect(w, h, w, h); piantina(c, w + w / 2 - h * 0.42, h + h * 0.08, h * 0.84, griglia, -1); }
    else { const l = H * (viste.length === 4 ? 0.22 : 0.24); viste.length === 4 ? piantina(c, W / 2 - l * 0.72, H / 2 - l / 2, l, griglia, -1) : piantina(c, W - l * 1.55, H * 0.05, l, griglia, divisi ? -1 : segue.i); }
    if (viste.length > 1) { c.fillStyle = '#FFF8EC'; if (viste.length !== 4) c.fillRect(W / 2 - 3, 0, 6, H); if (viste.length === 3) c.fillRect(0, H / 2 - 3, W, 6); }
    if (ora > lista && !divisi) {
      lista = ora + 0.4;
      $('#ordine').innerHTML = inGara.map((k) => { const g = griglia[k.i]; return `<li class="${g.i === segue.i ? 'segue' : ''} ${g.bot ? 'finto' : ''}" style="--sq:${P.COLORI[g.colore]}"><b>${k.posto}</b><span>${esc(g.nome)}</span></li>`; }).join('');
    }
    for (const [tipo, da, a] of mondo.fatti.splice(0)) { // la telecronaca (solo quando c’entra una persona)
      const x = griglia[da], y = griglia[a];
      if (!y || tipo === 'bufera' || (y.bot && (!x || x.bot))) continue;
      const li = document.createElement('li');
      li.innerHTML = tipo === 'parata' ? `<b>${esc(y.nome)}</b> si salva con lo scudo!` : !x || x === y ? `<b>${esc(y.nome)}</b> finisce sul suo carbone!` : `<b>${esc(x.nome)}</b> colpisce <b>${esc(y.nome)}</b>!`;
      $('#cronaca').append(li);
      while ($('#cronaca').children.length > 3) $('#cronaca').firstChild.remove();
      setTimeout(() => li.remove(), 3500);
    }
    const n = contoAllaRovescia();
    if (via && !partita) partita = ora;
    if (!via && n !== detto && n <= 3 && n > 0) { detto = n; nota(440, 0, 0.25); }
    const testo = !via ? (n > 3 ? '' : String(Math.max(1, n))) : ora - partita < 1.2 ? 'VIA!' : '';
    if ($('#grido').textContent !== testo) $('#grido').textContent = testo;
  })(prima);
}
// la musica della corsa: un giro di accordi con una melodia inventata ogni volta sulle loro note
let _passo = 0, _quando = 0, _mano = 0;
const GIRO = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]];
let _fruscio = null;
function tamburo(cassa, fra) {
  const t = audio.currentTime + fra, g = audio.createGain();
  g.connect(audio.destination);
  if (cassa) { const o = audio.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.connect(g); o.start(t); o.stop(t + 0.16); return; }
  if (!_fruscio) { _fruscio = audio.createBuffer(1, 4000, 44100); const d = _fruscio.getChannelData(0); for (let i = 0; i < 4000; i++) d[i] = Math.random() * 2 - 1; }
  const s = audio.createBufferSource(), f = audio.createBiquadFilter();
  s.buffer = _fruscio; f.type = 'highpass'; f.frequency.value = 6500;
  g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); s.connect(f).connect(g); s.start(t);
}
setInterval(() => {
  if (muto || !audio || stato?.gioco?.chiave !== 'kart' || stato.v?.fase !== 'gara') { _quando = 0; return; }
  const hz = (n) => 261.63 * 2 ** (n / 12);
  if (!_quando) { _quando = audio.currentTime + 0.1; _passo = 0; }
  while (_quando < audio.currentTime + 0.4) {
    const acc = GIRO[Math.floor(_passo / 8) % 4], q = _passo % 8, fra = _quando - audio.currentTime;
    if (q % 2 === 0) nota(hz(acc[q % 4 ? 2 : 0] - 24), fra, 0.2);
    if (q % 2 === 1) nota(hz(acc[1] - 12), fra, 0.08);
    if (q !== 3 && Math.random() < 0.72) { _mano = Math.max(0, Math.min(5, _mano + Math.floor(Math.random() * 3) - 1)); nota(hz(acc[_mano % 3] + 12 * Math.floor(_mano / 3) + 12), fra, 0.13); }
    if (q % 4 === 0) tamburo(true, fra); else tamburo(false, fra);
    // all’ultimo giro la musica accelera
    const ultimo = [...mondo.kart.values()].some((k) => !stato.v.griglia[k.i]?.bot && k.z > P.LUNGA * (P.GIRI - 1));
    _passo++; _quando += ultimo ? 0.138 : 0.17;
  }
}, 120);
const SUONI_KART = { via: [523, 784, 1047], cioccolata: [330, 440, 587, 784], neve: [880, 660], scudo: [988, 1319, 1568], carbone: [196, 147], bufera: [392, 370, 349, 330], petardo: [220, 330, 494], scoppio: [98, 82, 65, 55, 49], slitta: [784, 988, 1175, 1568, 1175, 1568], botta: [180, 120, 90], arrivo: [523, 659, 784, 1047, 1319] };

// Che canzone è? Un carillon: ogni nota con la sua ottava sopra, e un basso leggero sotto
let brano = null;
const SCALA = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function fermaBrano() {
  if (!brano) return;
  clearTimeout(brano.ancora);
  brano.volume.gain.cancelScheduledValues(0);
  brano.volume.gain.setTargetAtTime(0, audio.currentTime, 0.04);
  const b = brano; brano = null;
  setTimeout(() => b.volume.disconnect(), 400);
}
function suonaBrano({ bpm, note }) {
  fermaBrano();
  if (muto) return;
  audio ||= new AudioContext();
  const b = brano = { volume: audio.createGain() }, tempo = 60 / bpm;
  b.volume.gain.value = 0.55; b.volume.connect(audio.destination);
  let t = audio.currentTime + 0.5;
  const voce = (hz, da, dura, forza, tipo) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = tipo; o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, da); g.gain.exponentialRampToValueAtTime(forza, da + 0.015); g.gain.exponentialRampToValueAtTime(forza * 0.35, da + dura * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, da + dura);
    o.connect(g).connect(b.volume); o.start(da); o.stop(da + dura + 0.02);
  };
  const volta = () => {
    for (const x of note.split(' ')) {
      const [nome, k] = x.split('*'), dura = (k ? +k : 1) * tempo;
      if (nome !== '-') {
        const m = /^([A-G])(#?)(\d)$/.exec(nome), hz = 440 * 2 ** ((SCALA[m[1]] + (m[2] ? 1 : 0) - 9) / 12 + (+m[3] - 4)), suono = Math.max(0.12, dura * 0.96);
        voce(hz, t, suono, 0.42, 'triangle'); voce(hz * 2, t, suono * 0.6, 0.12, 'sine'); voce(hz / 2, t, suono, 0.12, 'sine');
      }
      t += dura;
    }
    t += 1.3;
  };
  volta(); volta(); // due volte di fila, poi c'è il tasto per risentirla
}
// Le luci dell'albero: si accendono una alla volta, ognuna con la sua nota
let _luci = [];
function accendiLuci(v, restanti) {
  _luci.forEach(clearTimeout); _luci = [];
  const passato = 1500 + v.sequenza.length * v.passo - restanti; // se la TV viene ricaricata si riprende da dove si era
  v.sequenza.forEach((l, i) => {
    const fra = 1200 + i * v.passo - passato;
    if (fra < 0) return;
    const spegni = () => app.querySelectorAll('.lampade .accesa').forEach((x) => x.classList.remove('accesa'));
    _luci.push(setTimeout(() => { if (stato.v?.fase !== 'guarda') return; spegni(); app.querySelector(`[data-lampada="${l}"]`)?.classList.add('accesa'); nota([523, 659, 784, 1047][l], 0, 0.4); }, fra), setTimeout(spegni, fra + v.passo * 0.72));
  });
}

// la bomba ticchetta, senza far capire quanto manca
setInterval(() => { if (stato?.gioco?.chiave === 'bomba' && stato.v?.fase === 'passa') { nota(760, 0, 0.05); nota(560, 0.3, 0.05); } }, 600);

async function comando(dati) {
  const r = await invia('/regia', dati);
  if (r.errore) striscione(r.errore);
}

document.addEventListener('click', (e) => {
  audio ||= new AudioContext();
  audio.resume();
  const b = e.target.closest('[data-cmd],[data-via],[data-muto],[data-intero],[data-rinomina],[data-sorpresa],[data-risenti]');
  if (!b) return;
  if (b.dataset.risenti !== undefined) { if (stato.v?.brano) suonaBrano(stato.v.brano); return; }
  if (b.dataset.muto !== undefined) { muto = !muto; barra(stato); if (muto) fermaBrano(); else if (stato.v?.brano) suonaBrano(stato.v.brano); firma = ''; disegna(); return; }
  if (b.dataset.intero !== undefined) { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); return; }
  if (b.dataset.via) { if (confirm('Togliere questo giocatore?')) comando({ cmd: 'via', id: b.dataset.via }); return; }
  if (b.dataset.sorpresa !== undefined) {
    const possibili = stato.menu.filter((g) => g.minimo <= presenti(stato).length);
    if (possibili.length) comando({ cmd: 'gioco', chiave: possibili[Math.floor(Math.random() * possibili.length)].chiave });
    else striscione('Prima deve entrare qualcuno!');
    return;
  }
  if (b.dataset.rinomina) {
    const nome = prompt('Come si chiama la squadra?', b.textContent);
    if (nome) comando({ cmd: 'squadre', fai: 'nome', i: +b.dataset.rinomina, nome });
    return;
  }
  if (b.dataset.conferma && !confirm(b.dataset.conferma)) return;
  comando({ cmd: b.dataset.cmd, chiave: b.dataset.chiave, fai: b.dataset.fai, quante: +b.dataset.quante, id: b.dataset.id, corta: !!b.dataset.corta });
});

const flusso = new EventSource('/eventi?tv=1');
flusso.onopen = () => { tratti = []; firma = chiave = ''; };
flusso.addEventListener('stato', (e) => { stato = JSON.parse(e.data); if (stato.restanti != null) _fine = Date.now() + stato.restanti; disegna(); });
flusso.addEventListener('kart', (e) => mondoRicevi(JSON.parse(e.data)));
flusso.addEventListener('tratto', (e) => {
  const t = JSON.parse(e.data);
  if (t.pulisci) tratti = []; else tratti.push(t);
  const tela = app.querySelector('canvas');
  if (tela) disegnaTratto(tela, t);
});
flusso.addEventListener('effetto', (e) => {
  const f = JSON.parse(e.data);
  if (f === 'svela') melodia([659, 784, 1047]);
  else if (f === 'bravo') melodia([880, 1175]);
  else if (f === 'beccato') melodia([220, 165]);
  else if (f === 'scoppio') { [110, 82, 65, 98, 55].forEach((x, i) => nota(x, i * 0.05, 0.9)); setTimeout(() => di('Bum!'), 250); }
  else if (f.kart) { SUONI_KART[f.kart]?.forEach((x, i) => nota(x, i * 0.07, 0.16)); if (f.nome) striscione(`${f.nome}: ${f.posto}° al traguardo!`); }
  else if (f.voce) { if (f.ferma) nota(196, 0, 0.4); di(f.voce); }
  else if (f === 'via') { melodia([523, 523, 1047]); di('Via!'); }
  else if (f.premio) { striscione(`${f.premio}! ${f.nome}`); coriandoli(); melodia([523, 659, 784, 1047]); setTimeout(() => di(`${f.premio}! Complimenti ${f.nome}!`), 300); }
  else if (f.numero) { nota(880); di(`${f.numero}. ${f.detto}`); }
});
