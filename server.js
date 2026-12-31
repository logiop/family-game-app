'use strict';
// Natale in famiglia: server del gioco. Nessuna installazione: basta Node.js.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { GIOCHI } = require('./lib/giochi');
const { FAMIGLIE, REGOLE, TITOLI, TITOLI_EXTRA } = require('./lib/contenuti');

const FACCE = 40; // quante facce sa disegnare public/comune.js
const SERATA = ['slitte', 'conosci', 'bomba', 'quiz', 'mimo', 'luci', 'stima', 'probabile', 'canzone', 'stella', 'intruso', 'kart', 'disegno', 'bugia', 'tombola'];
// per la serata corta: un gioco per tipo, così il ritmo cambia sempre
const TIPI_GIOCO = [['kart', 'slitte', 'stella', 'luci'], ['quiz', 'stima', 'canzone'], ['mimo', 'disegno', 'bomba'], ['conosci', 'probabile', 'bugia', 'intruso']];
const NOMI_SQUADRE = ['Renne', 'Elfi', 'Pupazzi', 'Befane'];
const PUBBLICI = path.join(__dirname, 'public');
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };

// intro = millisecondi delle regole prima di ogni gioco (0 = si parte subito); salva = file dove tenere i punti
function creaServer({ porta = 3000, intro = 0, salva = null } = {}) {
  const giocatori = new Map();
  const storia = new Map(); // id → {gioco: punti fatti lì}, per i titoli finali
  let pronti = new Set(), titoli = null;
  const flussi = new Set(); // connessioni aperte: {res, id|null (null = tabellone)}
  let gioco = null, info = null, schermata = 'attesa', serata = null;
  let squadre = null; // [{nome, punti, prima}] oppure null = tutti contro tutti; ogni giocatore ha g.sq
  let prima = new Map(); // punti di ciascuno all’inizio dell’ultimo gioco
  let primaPosto = new Map();
  let timer = null, scadenza = null, azioneTimer = null, turno = 0, piano = null;

  const elenco = () => [...giocatori.values()].map((g) => ({ ...g, online: [...flussi].some((f) => f.id === g.id) }));

  const manda = (f, evento, dati) => f.res.write(`event: ${evento}\ndata: ${JSON.stringify(dati)}\n\n`);

  function indirizzi() {
    const p = server.address()?.port ?? porta;
    const reti = Object.entries(os.networkInterfaces())
      // le schede virtuali (VPN, macchine virtuali) in fondo
      .sort(([a], [b]) => /virtual|vmware|vbox|wsl|docker|veth|vpn|tun/i.test(a) - /virtual|vmware|vbox|wsl|docker|veth|vpn|tun/i.test(b))
      .flatMap(([, v]) => v)
      .filter((i) => i.family === 'IPv4' && !i.internal);
    return reti.length ? reti.map((i) => `http://${i.address}:${p}`) : [`http://localhost:${p}`];
  }

  // ---- squadre
  const membri = (i) => elenco().filter((g) => g.sq === i);
  function assegna(g) { // chi arriva va dove sono di meno
    if (!squadre) { g.sq = null; return; }
    if (squadre[g.sq]) return;
    const quanti = squadre.map((_, i) => [...giocatori.values()].filter((x) => x !== g && x.sq === i).length);
    g.sq = quanti.indexOf(Math.min(...quanti));
  }
  // Alla squadra va la media: così 3 contro 6 è una sfida alla pari, e chi arriva dopo non fa perdere punti.
  function punti(id, n) {
    const g = giocatori.get(id);
    if (!g) return;
    g.punti += n;
    if (info) { const s = storia.get(id) || {}; s[info.chiave] = (s[info.chiave] || 0) + n; storia.set(id, s); }
    if (squadre?.[g.sq]) squadre[g.sq].punti += n / Math.max(1, membri(g.sq).filter((x) => x.online || x.id === id).length);
  }
  function forma(nomi, scegli = () => undefined) {
    squadre = nomi.map((nome) => ({ nome, punti: 0, prima: 0 }));
    const tutti = elenco().sort(() => Math.random() - 0.5).sort((a, b) => b.online - a.online).map((x) => giocatori.get(x.id));
    tutti.forEach((g) => { g.sq = scegli(g.nome) ?? null; });
    tutti.forEach(assegna);
  }
  function regiaSquadre(m) {
    if (schermata === 'gioco') return { errore: 'Finite prima questo gioco' };
    const presenti = elenco().filter((g) => g.online);
    if (m.fai === 'sciogli') {
      squadre = null;
      giocatori.forEach((g) => { g.sq = null; });
      schermata = 'attesa';
    } else if (m.fai === 'sposta') {
      const g = giocatori.get(m.id);
      if (squadre && g) g.sq = (g.sq + 1) % squadre.length;
    } else if (m.fai === 'nome') {
      const nome = String(m.nome || '').trim().slice(0, 14);
      if (squadre?.[m.i] && nome) squadre[m.i].nome = nome;
    } else {
      if (presenti.length < 2) return { errore: 'Per le squadre servono almeno 2 giocatori collegati' };
      if (m.fai === 'famiglie') {
        const ci = FAMIGLIE.filter((f) => presenti.some((g) => f.chi.includes(g.nome)));
        if (ci.length < 2) return { errore: 'Servono almeno due famiglie collegate' };
        forma(ci.map((f) => f.nome), (nome) => { const i = ci.findIndex((f) => f.chi.includes(nome)); return i < 0 ? undefined : i; });
      } else if (m.fai === 'forma') {
        if (![2, 3, 4].includes(m.quante)) return { errore: 'Da 2 a 4 squadre' };
        if (presenti.length < m.quante) return { errore: `Per ${m.quante} squadre servono almeno ${m.quante} giocatori` };
        forma(NOMI_SQUADRE.slice(0, m.quante));
      } else if (m.fai === 'mescola' && squadre) forma(squadre.map((q) => q.nome));
      else if (!squadre) forma(NOMI_SQUADRE.slice(0, 2));
      schermata = 'squadre';
    }
    aggiorna();
    return {};
  }
  function scegliSquadra({ id, sq }) {
    const g = giocatori.get(id);
    if (!g || !squadre?.[sq] || schermata !== 'squadre') return {};
    g.sq = sq;
    aggiorna();
    return {};
  }

  // ---- i punti restano anche se il PC si riavvia
  function scrivi() {
    if (!salva) return;
    try { fs.writeFileSync(salva, JSON.stringify({ quando: Date.now(), giocatori: [...giocatori.values()], squadre, storia: [...storia] })); } catch (e) { console.error('Non riesco a salvare i punti:', e.message); }
  }
  if (salva) {
    try {
      const d = JSON.parse(fs.readFileSync(salva, 'utf8'));
      if (Date.now() - d.quando < 12 * 3600e3) {
        d.giocatori.forEach((g) => giocatori.set(g.id, g));
        d.storia.forEach(([k, v]) => storia.set(k, v));
        squadre = d.squadre;
      }
    } catch { /* nessuna partita da riprendere */ }
  }

  // un titolo a testa: prima chi ha dominato di più il suo gioco
  function assegnaTitoli() {
    const massimi = {}, prove = [];
    for (const s of storia.values()) for (const [k, n] of Object.entries(s)) massimi[k] = Math.max(massimi[k] || 0, n);
    for (const [id, s] of storia) if (giocatori.has(id)) for (const [k, n] of Object.entries(s)) if (n > 0) prove.push({ id, k, q: n / massimi[k] });
    prove.sort((a, b) => b.q - a.q);
    const presi = new Set();
    titoli = new Map();
    for (const p of prove) if (!titoli.has(p.id) && !presi.has(p.k)) { titoli.set(p.id, TITOLI[p.k]); presi.add(p.k); }
    [...giocatori.keys()].filter((id) => !titoli.has(id)).forEach((id, i) => titoli.set(id, TITOLI_EXTRA[i % TITOLI_EXTRA.length]));
  }
  function premia() {
    impostaTimer(null);
    gioco = null;
    serata = null;
    assegnaTitoli();
    schermata = 'finale';
    aggiorna();
    return {};
  }

  function stato(id) {
    const tutti = elenco().sort((a, b) => b.punti - a.punti);
    const comune = {
      schermata,
      restanti: scadenza ? Math.max(0, scadenza - Date.now()) : null,
      gioco: info ? { chiave: info.chiave, nome: info.nome, come: info.come, regole: schermata === 'spiega' ? REGOLE[info.chiave] : undefined } : null,
      serata: serata ? { fatti: serata.i, totale: serata.lista.length } : null,
      turno,
      squadre: squadre && squadre.map((q, i) => ({ i, nome: q.nome, punti: Math.round(q.punti), extra: Math.round(q.punti - q.prima), membri: tutti.filter((g) => g.sq === i).map(({ id: chi, nome, faccia, online }) => ({ id: chi, nome, faccia, online })) }))
        .sort((a, b) => b.punti - a.punti),
      anelli: squadre && Object.fromEntries(tutti.map((g) => [g.faccia, g.sq])), // il colore attorno a ogni faccia
    };
    if (schermata === 'spiega') comune.pronti = [...pronti];
    const inPiu = (g) => ({ extra: g.punti - (prima.get(g.id) || 0), salto: primaPosto.has(g.id) ? primaPosto.get(g.id) - tutti.indexOf(g) : 0, titolo: schermata === 'finale' ? titoli?.get(g.id) : undefined });
    if (id === null) {
      return { ...comune, giocatori: tutti.map((g) => ({ ...g, ...inPiu(g) })), indirizzi: indirizzi(), v: gioco ? gioco.tv() : null,
        menu: Object.entries(GIOCHI).map(([chiave, g]) => ({ chiave, nome: g.nome, minimo: g.minimo })) };
    }
    const io = tutti.find((g) => g.id === id);
    if (!io) comune.presi = tutti.filter((g) => g.online).map((g) => g.nome);
    return { ...comune, io: io ? { ...io, ...inPiu(io), posto: tutti.indexOf(io) + 1, su: tutti.length } : null, v: gioco && io ? gioco.tel(id) : null };
  }

  function aggiorna() {
    clearTimeout(piano);
    piano = null;
    for (const f of flussi) manda(f, 'stato', stato(f.id));
  }
  // per gli eventi frequentissimi (corsa delle slitte): al massimo 10 aggiornamenti al secondo
  const aggiornaPiano = () => { piano ||= setTimeout(aggiorna, 100); };

  function impostaTimer(ms, fn, { segreto = false } = {}) {
    clearTimeout(timer);
    timer = null;
    scadenza = null;
    azioneTimer = null;
    if (ms == null) return;
    azioneTimer = fn;
    scadenza = segreto ? null : Date.now() + ms;
    turno++;
    timer = setTimeout(() => { azioneTimer = null; scadenza = null; fn(); }, ms);
  }

  function chiudi() {
    impostaTimer(null);
    gioco = null;
    schermata = 'classifica';
    scrivi();
    aggiorna();
  }

  function avvia(chiave) {
    const g = GIOCHI[chiave];
    if (!g) return { errore: 'Gioco sconosciuto' };
    const presenti = elenco().filter((x) => x.online).length;
    if (presenti < g.minimo) return { errore: `${g.nome}: servono almeno ${g.minimo} giocatori collegati` };
    impostaTimer(null);
    info = { chiave, ...g };
    gioco = null;
    primaPosto = giocatori.size > 1 && [...giocatori.values()].some((x) => x.punti) ? new Map(elenco().sort((a, b) => b.punti - a.punti).map((x, i) => [x.id, i])) : new Map();
    prima = new Map([...giocatori.values()].map((x) => [x.id, x.punti]));
    squadre?.forEach((q) => { q.prima = q.punti; });
    if (!intro) return parti();
    schermata = 'spiega';
    pronti = new Set();
    impostaTimer(intro, parti);
    aggiorna();
    return {};
  }

  function parti() {
    impostaTimer(null);
    schermata = 'gioco';
    let istanza = null;
    // un gioco già chiuso non deve più poter toccare lo stato
    const vivo = (fn) => (...a) => (gioco === istanza ? fn(...a) : undefined);
    const ctx = {
      giocatori: elenco,
      punti,
      timer: vivo(impostaTimer),
      aggiorna: vivo(aggiorna),
      aggiornaPiano: vivo(aggiornaPiano),
      fine: vivo(chiudi),
      effetto: (e) => flussi.forEach((f) => f.id === null && manda(f, 'effetto', e)),
      tratto: (t) => flussi.forEach((f) => f.id === null && manda(f, 'tratto', t)),
      // dati di gara, a tutti e molto spesso: non passano dallo stato completo
      kart: (d) => { if (gioco === istanza) flussi.forEach((f) => manda(f, 'kart', d)); },
      ogni: (ms, fn) => { const t = setInterval(() => { if (gioco === istanza) fn(); else clearInterval(t); }, ms); },
    };
    istanza = gioco = info.crea(ctx);
    gioco.avvia();
    return {};
  }

  function regia(m) {
    switch (m.cmd) {
      case 'gioco': serata = null; return avvia(m.chiave);
      case 'serata': {
        // la serata corta: 5 giochi a caso tra quelli possibili in questo momento
        const quanti = elenco().filter((x) => x.online).length;
        const caso = SERATA.filter((k) => GIOCHI[k].minimo <= quanti).sort(() => Math.random() - 0.5);
        const vari = TIPI_GIOCO.map((t) => caso.find((k) => t.includes(k))).filter(Boolean);
        const possibili = [...vari, ...caso.filter((k) => !vari.includes(k))].slice(0, 5);
        const lista = m.corta && possibili.length ? SERATA.filter((k) => possibili.includes(k)) : SERATA;
        serata = { i: 0, lista };
        const r = avvia(lista[0]);
        if (r.errore) serata = null;
        return r;
      }
      case 'prossimo': {
        if (!serata) return {};
        // salta i giochi per cui non ci sono abbastanza giocatori
        while (++serata.i < serata.lista.length) if (!avvia(serata.lista[serata.i]).errore) return {};
        return premia();
      }
      case 'avanti': { if (gioco?.salta?.()) return {}; const fn = azioneTimer; if (fn) { impostaTimer(null); fn(); } return {}; }
      case 'pausa': gioco?.pausa?.(); return {};
      case 'menu': impostaTimer(null); gioco = null; info = null; schermata = 'attesa'; aggiorna(); return {};
      case 'finale': return premia();
      case 'azzera': giocatori.forEach((g) => { g.punti = 0; }); squadre?.forEach((q) => { q.punti = q.prima = 0; }); prima.clear(); primaPosto.clear(); storia.clear(); scrivi(); aggiorna(); return {};
      case 'squadre': return regiaSquadre(m);
      case 'via': giocatori.delete(m.id); storia.delete(m.id); scrivi(); aggiorna(); return {};
      default: return { errore: 'Comando sconosciuto' };
    }
  }

  function facciaLibera(da = Math.floor(Math.random() * FACCE)) {
    const usate = new Set([...giocatori.values()].map((g) => g.faccia));
    while (usate.has(da % FACCE)) da++;
    return da % FACCE;
  }
  function cambiaFaccia({ id }) {
    const g = giocatori.get(id);
    if (g) { g.faccia = facciaLibera(g.faccia + 1); aggiorna(); }
    return {};
  }

  function entra({ id, nome }) {
    nome = String(nome || '').trim().slice(0, 14);
    if (!nome) return { errore: 'Scrivi il tuo nome' };
    if (typeof id !== 'string' || !/^[a-z0-9]{8,40}$/.test(id)) return { errore: 'Ricarica la pagina' };
    const omonimo = [...giocatori.values()].find((g) => g.nome.toLowerCase() === nome.toLowerCase() && g.id !== id);
    if (omonimo) {
      // stesso nome di un telefono scollegato = è rientrato da un altro dispositivo
      if (elenco().find((g) => g.id === omonimo.id).online) return { errore: 'C’è già qualcuno con questo nome!' };
      if (gioco) return { errore: 'Aspetta la fine di questo gioco per riprendere il tuo nome' };
      giocatori.delete(omonimo.id);
      if (storia.has(omonimo.id)) { storia.set(id, storia.get(omonimo.id)); storia.delete(omonimo.id); }
    }
    const vecchio = giocatori.get(id) || omonimo;
    if (!vecchio && giocatori.size >= 30) return { errore: 'La tavolata è piena!' };
    const g = { id, nome, faccia: vecchio?.faccia ?? facciaLibera(), punti: vecchio?.punti || 0, sq: vecchio?.sq ?? null };
    assegna(g);
    giocatori.set(id, g);
    scrivi();
    aggiorna();
    return {};
  }

  // Solo il PC che fa da server può comandare la partita.
  const daQuestoPC = (req) => {
    const a = (req.socket.remoteAddress || '').replace('::ffff:', '');
    if (a === '::1' || a.startsWith('127.')) return true;
    return Object.values(os.networkInterfaces()).flat().some((i) => i.address === a);
  };
  // Impedisce che altri siti aperti nel browser mandino comandi al gioco.
  const stessaOrigine = (req) => !req.headers.origin || req.headers.origin === `http://${req.headers.host}`;

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const rispondi = (codice, dati) => { res.writeHead(codice, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(dati)); };

    if (req.method === 'GET' && url.pathname === '/eventi') {
      const tv = url.searchParams.has('tv');
      if (tv && !daQuestoPC(req)) return rispondi(403, { errore: 'Il tabellone si apre solo sul PC server' });
      const f = { res, id: tv ? null : url.searchParams.get('id') || '' };
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      res.write('retry: 1500\n\n');
      flussi.add(f);
      res.on('close', () => { flussi.delete(f); gioco?.uscito?.(); aggiornaPiano(); });
      aggiorna();
      if (tv) for (const t of gioco?.tratti?.() || []) manda(f, 'tratto', t);
      return;
    }

    if (req.method === 'POST') {
      if (!stessaOrigine(req)) return rispondi(403, { errore: 'Origine non valida' });
      let corpo = '';
      req.on('data', (d) => { corpo += d; if (corpo.length > 20000) req.destroy(); });
      req.on('end', () => {
        try {
          const m = JSON.parse(corpo);
          if (url.pathname === '/entra') return rispondi(200, entra(m));
          if (url.pathname === '/faccia') return rispondi(200, cambiaFaccia(m));
          if (url.pathname === '/squadra') return rispondi(200, scegliSquadra(m));
          if (url.pathname === '/azione') {
            if (schermata === 'spiega' && giocatori.has(m.id)) {
              pronti.add(m.id);
              if (elenco().every((g) => !g.online || pronti.has(g.id))) parti(); else aggiorna();
              return rispondi(200, {});
            }
            if (!gioco || !giocatori.has(m.id)) return rispondi(200, {});
            return rispondi(200, gioco.azione(m.id, m) || {});
          }
          if (url.pathname === '/regia') {
            if (!daQuestoPC(req)) return rispondi(403, { errore: 'Comanda solo il PC server' });
            return rispondi(200, regia(m));
          }
          rispondi(404, {});
        } catch (e) {
          console.error(e);
          rispondi(400, { errore: 'Richiesta non valida' });
        }
      });
      return;
    }

    const nome = url.pathname === '/' ? 'index.html' : url.pathname === '/tv' ? 'tv.html' : url.pathname.slice(1);
    if (!/^[\w-]+\.(html|js|css|woff2)$/.test(nome)) return rispondi(404, {});
    fs.readFile(path.join(PUBBLICI, nome), (err, dati) => {
      if (err) return rispondi(404, {});
      res.writeHead(200, { 'Content-Type': TIPI[path.extname(nome)] + (nome.endsWith('.woff2') ? '' : '; charset=utf-8'), 'Cache-Control': 'no-cache' });
      res.end(dati);
    });
  });

  const battito = setInterval(() => flussi.forEach((f) => f.res.write(': ok\n\n')), 15000);
  server.on('close', () => { gioco = null; clearInterval(battito); impostaTimer(null); clearTimeout(piano); });
  server.indirizzi = indirizzi;
  return server;
}

module.exports = { creaServer };

if (require.main === module) {
  const porta = +process.env.PORTA || 3000;
  const server = creaServer({ porta, intro: 20000, salva: path.join(__dirname, 'partita-salvata.json') });
  server.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `La porta ${porta} è occupata: il gioco è forse già aperto in un'altra finestra?` : e.message);
    process.exitCode = 1;
  });
  server.listen(porta, '0.0.0.0', () => {
    console.log('\n  NATALE PARTY è acceso!\n');
    console.log(`  Tabellone (su QUESTO PC):  http://localhost:${porta}/tv`);
    console.log('  Telefoni e altri PC (stesso Wi-Fi):');
    server.indirizzi().forEach((u) => console.log('     ' + u));
    console.log('\n  Lascia aperta questa finestra. Per spegnere: Ctrl+C\n');
    if (process.argv.includes('--apri')) {
      const cmd = process.platform === 'win32' ? `start "" "http://localhost:${porta}/tv"` : `${process.platform === 'darwin' ? 'open' : 'xdg-open'} http://localhost:${porta}/tv`;
      require('child_process').exec(cmd);
    }
  });
}
