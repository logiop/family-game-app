'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { creaServer } = require('../server');
const { cartella, GIOCHI } = require('../lib/giochi');

async function tavolata(t, quanti = 4) {
  const server = creaServer({ porta: 0 });
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const stop = new AbortController();
  t.after(() => { stop.abort(); server.closeAllConnections(); server.close(); });
  const post = async (url, dati) => (await fetch(base + url, { method: 'POST', body: JSON.stringify(dati) })).json();

  // apre un flusso eventi e tiene l'ultimo stato ricevuto
  async function ascolta(query) {
    const r = await fetch(`${base}/eventi?${query}`, { signal: stop.signal });
    const c = { stato: null };
    let buf = '';
    (async () => {
      try {
        for await (const pezzo of r.body.pipeThrough(new TextDecoderStream())) {
          buf += pezzo;
          let i;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const blocco = buf.slice(0, i);
            buf = buf.slice(i + 2);
            if (blocco.startsWith('event: stato')) c.stato = JSON.parse(blocco.split('data: ')[1]);
          }
        }
      } catch { /* chiuso a fine test */ }
    })();
    return c;
  }
  const attendi = () => new Promise((r) => setTimeout(r, 40));
  const tv = await ascolta('tv=1');
  const g = [];
  for (let i = 0; i < quanti; i++) {
    const id = `giocatore${i}`;
    const c = await ascolta('id=' + id);
    assert.deepStrictEqual(await post('/entra', { id, nome: 'Nome' + i }), {});
    g.push({ id, c, fai: (m) => post('/azione', { id, ...m }) });
  }
  await attendi();
  const regia = async (m) => { const r = await post('/regia', m); await attendi(); return r; };
  return { tv, g, regia, post, attendi };
}

test('cartelle della tombola sempre valide', () => {
  for (let i = 0; i < 2000; i++) {
    const c = cartella();
    c.forEach((r) => assert.strictEqual(r.filter((x) => x !== null).length, 5));
    for (let col = 0; col < 9; col++) {
      const n = c.map((r) => r[col]).filter((x) => x !== null);
      assert.ok(n.length >= 1);
      assert.deepStrictEqual(n, [...n].sort((a, b) => a - b));
      n.forEach((x) => assert.ok(x >= (col === 0 ? 1 : col * 10) && x <= (col === 8 ? 90 : col * 10 + 9)));
    }
  }
});

test('nomi doppi e comandi da altri siti respinti', async (t) => {
  const { post, regia, tv } = await tavolata(t, 1);
  assert.ok((await post('/entra', { id: 'altrotelefono', nome: 'nome0' })).errore);
  assert.ok((await regia({ cmd: 'gioco', chiave: 'bugia' })).errore);
  assert.strictEqual(tv.stato.schermata, 'attesa');
});

test('quiz completo fino alla classifica', async (t) => {
  const { tv, g, regia, attendi } = await tavolata(t);
  await regia({ cmd: 'gioco', chiave: 'quiz' });
  for (let n = 0; n < 8; n++) {
    assert.strictEqual(tv.stato.v.fase, 'domanda');
    for (const p of g) await p.fai({ scelta: 0 });
    await attendi();
    assert.strictEqual(tv.stato.v.fase, 'risposta');
    await regia({ cmd: 'avanti' });
  }
  assert.strictEqual(tv.stato.schermata, 'classifica');
});

test('bugia: verità +1000, inganno +500', async (t) => {
  const { tv, g, regia, attendi } = await tavolata(t, 3);
  await regia({ cmd: 'gioco', chiave: 'bugia' });
  for (const [i, p] of g.entries()) await p.fai({ testo: 'balla numero ' + i });
  await attendi();
  assert.strictEqual(tv.stato.v.fase, 'vota');
  assert.strictEqual(g[0].c.stato.v.opzioni.length, 3, 'la propria bugia non si vede');
  const sceglie = (p, testo) => p.fai({ scelta: p.c.stato.v.opzioni.find((o) => o.testo === testo).i });
  const verita = g[0].c.stato.v.opzioni.find((o) => !o.testo.startsWith('balla')).testo;
  await sceglie(g[0], verita);
  await sceglie(g[1], 'balla numero 0');
  await sceglie(g[2], 'balla numero 0');
  await attendi();
  const punti = Object.fromEntries(tv.stato.giocatori.map((x) => [x.id, x.punti]));
  assert.strictEqual(punti.giocatore0, 2000);
  assert.strictEqual(punti.giocatore1, 0);
});

test('chi è più probabile: premiata la maggioranza', async (t) => {
  const { tv, g, regia, attendi } = await tavolata(t, 3);
  await regia({ cmd: 'gioco', chiave: 'probabile' });
  const [a, b] = g[0].c.stato.v.scelte.map((x) => x.id); // chi è citato nella domanda non si può votare
  await g[0].fai({ voto: a });
  await g[1].fai({ voto: a });
  await g[2].fai({ voto: b });
  await attendi();
  assert.deepStrictEqual(tv.stato.v.vincitori, [a]);
});

test('scarabocchio: la parola resta segreta e si indovina', async (t) => {
  const { tv, g, regia, attendi } = await tavolata(t, 3);
  await regia({ cmd: 'gioco', chiave: 'disegno' });
  for (let turno = 0; turno < 6; turno++) { // in tre: due giri a testa
    const autore = g.find((p) => p.c.stato.v.mio);
    const altri = g.filter((p) => p !== autore);
    assert.strictEqual(altri[0].c.stato.v.parola, null);
    assert.strictEqual(tv.stato.v.parola, null);
    await autore.fai({ punti: [[1, 1], [5, 5]], colore: '#222222', spessore: 7 });
    for (const p of altri) assert.ok((await p.fai({ testo: 'Il ' + autore.c.stato.v.parola.toUpperCase() })).ok);
    await attendi();
    assert.strictEqual(tv.stato.v.fase, 'svela');
    await regia({ cmd: 'avanti' });
  }
  assert.strictEqual(tv.stato.schermata, 'classifica');
});

test('slitte: bisogna alternare, vince chi arriva', async (t) => {
  const { tv, g, regia, attendi } = await tavolata(t, 2);
  await regia({ cmd: 'gioco', chiave: 'slitte' });
  await regia({ cmd: 'avanti' });
  for (let i = 0; i < 20; i++) await g[1].fai({ lato: 'sx' });
  for (let i = 0; i < 80; i++) await g[0].fai({ lato: i % 2 ? 'dx' : 'sx' });
  await new Promise((r) => setTimeout(r, 150));
  const c = Object.fromEntries(tv.stato.v.corsie.map((x) => [x.id, x]));
  assert.strictEqual(c.giocatore0.posto, 1);
  assert.strictEqual(c.giocatore1.x, 1 / 80);
  await regia({ cmd: 'avanti' });
  await attendi();
  assert.strictEqual(tv.stato.v.fase, 'podio');
});

test('tombola: tutti i premi fino alla fine', async (t) => {
  const { tv, g, regia, attendi } = await tavolata(t, 2);
  await regia({ cmd: 'gioco', chiave: 'tombola' });
  for (let i = 0; i < 90 && tv.stato.v.fase === 'gioco'; i++) {
    await regia({ cmd: 'avanti' });
    const n = tv.stato.v.ultimo;
    for (const p of g) await p.fai({ numero: n });
    await attendi();
  }
  assert.deepStrictEqual(tv.stato.v.vinti.map((v) => v.premio), ['Ambo', 'Terno', 'Quaterna', 'Cinquina', 'Tombola']);
});

test('intruso: la parola resta segreta, chi vota bene fa punti, pareggio = la fa franca', async (t) => {
  const { tv, g, regia, attendi } = await tavolata(t, 4);
  await regia({ cmd: 'gioco', chiave: 'intruso' });
  const punti = () => Object.fromEntries(tv.stato.giocatori.map((x) => [x.id, x.punti]));
  const colpevoli = new Set();
  for (let giro = 0; giro < 3; giro++) {
    const lui = g.find((p) => p.c.stato.v.io), altri = g.filter((p) => p !== lui), parola = altri[0].c.stato.v.parola;
    colpevoli.add(lui.id);
    assert.ok(parola && altri.every((p) => p.c.stato.v.parola === parola) && lui.c.stato.v.parola === null);
    assert.ok(!JSON.stringify([tv.stato.v, lui.c.stato.v]).includes(`"${parola}"`) && tv.stato.v.intruso === null);
    await regia({ cmd: 'avanti' });
    for (let i = 0; i < 4; i++) {
      const io = g.find((p) => p.c.stato.v.mio), k = io.c.stato.v.k;
      if (i === 0) assert.notStrictEqual(io, lui);
      await g.find((p) => p !== io).fai({ detto: true, k }); // non tocca a lui: ignorato
      await io.fai({ detto: true, k });
      await io.fai({ detto: true, k }); // doppio tocco
      await attendi();
    }
    assert.strictEqual(tv.stato.v.fase, 'vota');
    const prima = punti();
    await altri[0].fai({ voto: altri[0].id }); // non ci si vota da soli
    await altri[0].fai({ voto: lui.id });
    await altri[1].fai({ voto: giro === 2 ? altri[0].id : lui.id });
    await altri[2].fai({ voto: giro === 2 ? altri[0].id : lui.id });
    await lui.fai({ voto: giro === 2 ? altri[1].id : altri[0].id });
    await attendi();
    if (giro < 2) {
      assert.strictEqual(tv.stato.v.fase, 'ultima');
      const op = lui.c.stato.v.opzioni;
      assert.ok(op.length === 4 && altri[0].c.stato.v.opzioni === undefined);
      await lui.fai({ scelta: giro === 0 ? op.indexOf(parola) : op.findIndex((x) => x !== parola) });
      await attendi();
    }
    const dopo = punti();
    assert.strictEqual(tv.stato.v.fase, 'svela');
    assert.deepStrictEqual([lui, ...altri].map((p) => dopo[p.id] - prima[p.id]), [[500, 500, 500, 500], [0, 500, 500, 500], [1000, 500, 0, 0]][giro]);
    await regia({ cmd: 'avanti' });
  }
  assert.strictEqual(colpevoli.size, 3); // ogni volta uno diverso
  assert.strictEqual(tv.stato.schermata, 'classifica');
});

test('canzoni: note leggibili, melodia solo in TV, chi indovina fa punti', async (t) => {
  const C = require('../lib/contenuti');
  for (const c of C.CANZONI) {
    assert.ok(c.note.split(' ').every((x) => /^([A-G]#?[3-5]|-)(\*\d*\.?\d+)?$/.test(x)), c.titolo);
    const secondi = c.note.split(' ').reduce((s, x) => s + +(x.split('*')[1] || 1), 0) * 60 / c.bpm;
    assert.ok(secondi > 3 && secondi < 14, `${c.titolo}: ${secondi}`);
    assert.ok(C.CANZONI.filter((x) => x.gruppo === c.gruppo).length >= 4);
  }
  assert.strictEqual(new Set(C.CANZONI.map((c) => c.titolo)).size, C.CANZONI.length);
  const { tv, g, regia, attendi } = await tavolata(t, 2);
  await regia({ cmd: 'gioco', chiave: 'canzone' });
  for (let i = 0; i < 8; i++) {
    const titolo = C.CANZONI.find((c) => c.note === tv.stato.v.brano.note).titolo, giusta = tv.stato.v.opzioni.indexOf(titolo);
    assert.ok(giusta >= 0 && new Set(tv.stato.v.opzioni).size === 4);
    assert.ok(g[0].c.stato.v.brano === undefined && g[0].c.stato.v.giusta === undefined);
    await g[0].fai({ scelta: giusta });
    await g[1].fai({ scelta: (giusta + 1) % 4 });
    await attendi();
    assert.ok(g[0].c.stato.v.p >= 500 && g[1].c.stato.v.p === 0);
    await regia({ cmd: 'avanti' });
  }
  assert.strictEqual(tv.stato.schermata, 'classifica');
});

test('luci: sequenza solo in TV, si allunga, un errore chiude il giro', async (t) => {
  const { tv, g, regia, attendi } = await tavolata(t, 2);
  await regia({ cmd: 'gioco', chiave: 'luci' });
  let vecchia = [];
  for (let giro = 0; giro < 7; giro++) {
    const seq = tv.stato.v.sequenza;
    assert.ok(seq.length === giro + 3 && vecchia.every((x, i) => x === seq[i]));
    assert.strictEqual(g[0].c.stato.v.sequenza, null);
    await g[0].fai({ luce: seq[0] }); // troppo presto: ignorato
    await regia({ cmd: 'avanti' });
    assert.strictEqual(tv.stato.v.sequenza, undefined);
    for (const l of seq) await g[0].fai({ luce: l });
    await g[1].fai({ luce: (seq[0] + 1) % 4 });
    await g[1].fai({ luce: seq[0] });
    await attendi();
    assert.deepStrictEqual([tv.stato.v.fase, g[0].c.stato.v.esito, g[1].c.stato.v.esito], ['svela', seq.length * 100 + 150, 0]);
    vecchia = seq;
    await regia({ cmd: 'avanti' });
  }
  assert.strictEqual(tv.stato.schermata, 'classifica');
  // se nessuno ne azzecca due di fila, si chiude prima
  await regia({ cmd: 'gioco', chiave: 'luci' });
  for (let i = 0; i < 6; i++) await regia({ cmd: 'avanti' });
  assert.strictEqual(tv.stato.schermata, 'classifica');
});

test('gran serata: arriva alla premiazione', async (t) => {
  const { tv, regia } = await tavolata(t, 4);
  await regia({ cmd: 'serata' });
  for (let i = 0; i < Object.keys(GIOCHI).length; i++) {
    assert.strictEqual(tv.stato.schermata, 'gioco');
    await regia({ cmd: 'menu' });
    await regia({ cmd: 'prossimo' });
  }
  assert.strictEqual(tv.stato.schermata, 'finale');
});

test('contenuti: ogni domanda ha 4 risposte diverse e la smorfia è completa', () => {
  const C = require('../lib/contenuti');
  for (const q of [...C.QUIZ, ...C.CONOSCI]) {
    assert.strictEqual(q.length, 5, q[0]);
    assert.strictEqual(new Set(q).size, 5, q[0]);
  }
  assert.ok(C.CONOSCI.every(([t]) => t.includes('{nome}')));
  assert.strictEqual(C.SMORFIA.length, 90);
  for (const l of [C.QUIZ, C.BUGIE, C.CHI, C.CHI_PRESENTI, C.CONOSCI, C.PAROLE, C.MIMI, C.STIME, C.CATEGORIE]) assert.strictEqual(new Set(l.map(String)).size, l.length);
});

test('solo i presenti: niente assenti tra domande sui nomi e voti', () => {
  const C = require('../lib/contenuti');
  const presenti = ['Marco', 'Viola', 'Zio Gino'].map((nome, i) => ({ id: 'p' + i, nome, faccia: i, online: true }));
  const tutti = [...presenti, { id: 'via', nome: 'Romeo', faccia: 9, online: false }];
  const ctx = { giocatori: () => tutti, punti() {}, timer() {}, aggiorna() {}, effetto() {}, fine() {} };
  const vietate = C.QUIZ_NOMI.filter(([chi]) => !chi.some((n) => presenti.some((p) => p.nome === n))).map((q) => q[1]);
  assert.ok(vietate.length > 0);
  for (let giro = 0; giro < 40; giro++) {
    const viste = [];
    let avanti;
    const q = GIOCHI.quiz.crea({ ...ctx, timer: (ms, fn) => { avanti = fn; } });
    q.avvia();
    for (let i = 0; i < 8; i++) { viste.push(q.tv().testo); avanti(); if (i < 7) avanti(); }
    assert.ok(!viste.some((t) => vietate.includes(t)));
    const p = GIOCHI.probabile.crea(ctx);
    p.avvia();
    assert.ok(!p.tel('p0').scelte.some((x) => x.id === 'via'));
  }
});

test('quanto mi conosci: punti a chi indovina e al protagonista', async (t) => {
  const { tv, g, regia, attendi } = await tavolata(t, 3);
  await regia({ cmd: 'gioco', chiave: 'conosci' });
  const io = g.find((p) => p.c.stato.v.mio);
  const [a, b] = g.filter((p) => p !== io);
  await io.fai({ scelta: 2 });
  await attendi();
  assert.strictEqual(a.c.stato.v.giusta, undefined); // la verità non trapela prima
  await a.fai({ scelta: 2 });
  await b.fai({ scelta: 1 });
  await attendi();
  const punti = Object.fromEntries(tv.stato.giocatori.map((x) => [x.id, x.punti]));
  assert.deepStrictEqual([punti[io.id], punti[a.id], punti[b.id]], [200, 700, 0]);
});

test('scarabocchio: perdona un errore di battitura', () => {
  const { quasiUguali } = require('../lib/giochi');
  assert.ok(quasiUguali('panetone', 'Panettone'));
  assert.ok(!quasiUguali('gatto', 'Gallo'));
  assert.ok(!quasiUguali('', 'Stella'));
});

test('squadre: si formano, chi arriva va dove sono meno, alla squadra va la media', async (t) => {
  const { tv, g, regia, post, attendi } = await tavolata(t, 5);
  assert.deepStrictEqual(await regia({ cmd: 'squadre', fai: 'forma', quante: 2 }), {});
  assert.strictEqual(tv.stato.schermata, 'squadre');
  assert.deepStrictEqual(tv.stato.squadre.map((q) => q.membri.length).sort(), [2, 3]);
  const piccola = tv.stato.squadre.find((q) => q.membri.length === 2);
  await post('/entra', { id: 'giocatore9', nome: 'Tardi' });
  await attendi();
  assert.strictEqual(tv.stato.squadre.find((q) => q.i === piccola.i).membri.length, 3);
  await post('/squadra', { id: g[0].id, sq: 1 });
  await post('/squadra', { id: g[0].id, sq: 7 }); // non esiste
  for (const p of g.slice(1)) await post('/squadra', { id: p.id, sq: 0 });
  await attendi();
  await regia({ cmd: 'gioco', chiave: 'slitte' });
  await regia({ cmd: 'avanti' });
  assert.match((await regia({ cmd: 'squadre', fai: 'forma', quante: 2 })).errore, /Finite/);
  for (let i = 0; i < 80; i++) await g[0].fai({ lato: i % 2 ? 'dx' : 'sx' });
  await regia({ cmd: 'avanti' });
  await regia({ cmd: 'avanti' });
  assert.strictEqual(tv.stato.schermata, 'classifica');
  const [prima, seconda] = tv.stato.squadre;
  const di = (sq) => tv.stato.giocatori.filter((x) => x.sq === sq && x.id !== 'giocatore9').reduce((s, x) => s + x.punti, 0);
  assert.deepStrictEqual([prima.i, prima.punti, seconda.punti], [1, 1500, Math.round(di(0) / 4)]);
  await regia({ cmd: 'azzera' });
  assert.ok(tv.stato.squadre.every((q) => q.punti === 0));
  await regia({ cmd: 'squadre', fai: 'sciogli' });
  assert.ok(tv.stato.squadre === null && tv.stato.giocatori.every((x) => x.sq === null));
});

test('squadre per famiglie: ognuno con i suoi, solo famiglie presenti', async (t) => {
  const { tv, regia, post, g, attendi } = await tavolata(t, 4);
  assert.match((await regia({ cmd: 'squadre', fai: 'famiglie' })).errore, /due famiglie/);
  const nomi = ['Marco', 'Viola', 'Pietro', 'Zio Gino'];
  for (let i = 0; i < 4; i++) await post('/entra', { id: g[i].id, nome: nomi[i] });
  await attendi();
  await regia({ cmd: 'squadre', fai: 'famiglie' });
  const q = Object.fromEntries(tv.stato.squadre.map((x) => [x.nome, x.membri.map((m) => m.nome).sort()]));
  assert.deepStrictEqual(q, { 'Casa Abete': ['Marco', 'Zio Gino'], 'Casa Cannella': ['Pietro', 'Viola'] });
});

test('mimo da soli: punti a chi indovina e a chi mima, la parola resta segreta', async (t) => {
  const { tv, g, regia, attendi } = await tavolata(t, 3);
  await regia({ cmd: 'gioco', chiave: 'mimo' });
  await regia({ cmd: 'avanti' });
  const io = g.find((p) => p.c.stato.v.mio), [a, b] = g.filter((p) => p !== io);
  const parola = io.c.stato.v.parola;
  assert.ok(parola && a.c.stato.v.parola === undefined && !JSON.stringify(tv.stato).includes(parola));
  await io.fai({ chi: a.id, k: 0 });
  await io.fai({ chi: a.id, k: 0 }); // doppio tocco
  await io.fai({ chi: io.id, k: 1 }); // non può votarsi
  await b.fai({ chi: b.id, k: 1 }); // non tocca a lui
  for (let k = 1; k < 7; k++) await io.fai({ passo: true, k });
  await attendi();
  assert.strictEqual(tv.stato.v.fatte.length, 4); // 1 indovinata + 3 passi
  const p = Object.fromEntries(tv.stato.giocatori.map((x) => [x.id, x.punti]));
  assert.deepStrictEqual([p[io.id], p[a.id], p[b.id]], [300, 400, 0]);
});

test('mimo a squadre: turni alternati e punti a tutta la squadra', async (t) => {
  const { tv, g, regia, attendi } = await tavolata(t, 5);
  await regia({ cmd: 'squadre', fai: 'forma', quante: 2 });
  await regia({ cmd: 'gioco', chiave: 'mimo' });
  const giri = [], totale = tv.stato.v.totale;
  for (let i = 0; i < totale; i++) {
    giri.push(tv.stato.v.sq);
    await regia({ cmd: 'avanti' });
    if (!i) {
      const io = g.find((p) => p.c.stato.v.mio);
      assert.strictEqual(io.c.stato.v.scelte, null);
      await io.fai({ chi: 'squadra', k: 0 });
      await attendi();
      const q = tv.stato.squadre;
      assert.deepStrictEqual([q[0].i, q[0].punti, q[1].punti], [giri[0], 300, 0]);
    }
    await regia({ cmd: 'avanti' });
    await regia({ cmd: 'avanti' });
  }
  assert.strictEqual(tv.stato.schermata, 'classifica');
  assert.ok(giri.length % 2 === 0 && giri.every((q, i) => q !== giri[i + 1]));
});

test('a occhio: premia chi va più vicino, pari distanza pari premio', async (t) => {
  const C = require('../lib/contenuti');
  assert.ok(C.STIME.every((q) => q.length === 3 && Number.isInteger(q[1]) && q[1] > 0));
  const { tv, g, regia, attendi } = await tavolata(t, 4);
  await regia({ cmd: 'gioco', chiave: 'stima' });
  const giusto = C.STIME.find((q) => q[0] === tv.stato.v.testo)[1];
  assert.match((await g[0].fai({ testo: 'boh' })).errore, /numero/);
  await g[0].fai({ testo: ` ${giusto.toLocaleString('de-DE')} ` }); // col punto delle migliaia
  await attendi();
  assert.ok(tv.stato.v.giusto === undefined && g[1].c.stato.v.giusto === undefined);
  await g[1].fai({ testo: String(giusto + 5) });
  await g[2].fai({ testo: String(giusto - 5) });
  await g[3].fai({ testo: String(giusto + 9) });
  await attendi();
  const p = Object.fromEntries(tv.stato.giocatori.map((x) => [x.id, x.punti]));
  assert.deepStrictEqual(g.map((x) => p[x.id]), [1500, 600, 600, 0]);
});

test('stella: chi tocca col rosso torna indietro, e il conto alla rovescia è segreto', async (t) => {
  const { tv, g, regia, attendi } = await tavolata(t, 2);
  await regia({ cmd: 'gioco', chiave: 'stella' });
  await regia({ cmd: 'avanti' });
  assert.deepStrictEqual([tv.stato.v.fase, tv.stato.restanti], ['via', null]);
  const arriva = async (fase) => { while (tv.stato.v.fase !== fase) await new Promise((r) => setTimeout(r, 10)); };
  for (let i = 0; i < 30; i++) await g[0].fai({ lato: 'passo' });
  await arriva('ferma');
  await g[0].fai({ lato: 'passo' }); // appena scattato il rosso: perdonato
  await attendi();
  const x = () => Math.round(tv.stato.v.corsie.find((c) => c.id === g[0].id).x * 70);
  assert.strictEqual(x(), 30);
  await new Promise((r) => setTimeout(r, 450));
  await g[0].fai({ lato: 'passo' });
  await g[0].fai({ lato: 'passo' }); // una sola penalità per volta
  await attendi();
  assert.ok(x() === 18 && g[0].c.stato.v.beccato);
  await arriva('via');
  for (const p of [g[1], g[0]]) for (let i = 0; i < 70; i++) await p.fai({ lato: 'passo' });
  await attendi();
  assert.strictEqual(tv.stato.v.fase, 'podio');
  const punti = Object.fromEntries(tv.stato.giocatori.map((q) => [q.id, q.punti]));
  assert.deepStrictEqual([punti[g[1].id], punti[g[0].id]], [1500, 1000]);
});

test('bomba: passa solo chi ce l’ha, gira tra tutti e chi la tiene non prende punti', async (t) => {
  const { tv, g, regia, attendi } = await tavolata(t, 4);
  await regia({ cmd: 'gioco', chiave: 'bomba' });
  await regia({ cmd: 'avanti' });
  assert.strictEqual(tv.stato.restanti, null);
  const visti = new Set();
  for (let i = 0; i < 4; i++) {
    const io = g.find((p) => p.c.stato.v.mia), k = io.c.stato.v.k;
    visti.add(io.id);
    await g.find((p) => p !== io).fai({ passa: true, k }); // non è sua: ignorato
    await io.fai({ passa: true, k });
    await io.fai({ passa: true, k }); // doppio tocco
    await attendi();
  }
  assert.strictEqual(visti.size, 4);
  const ultimo = tv.stato.v.tiene.id;
  await regia({ cmd: 'avanti' });
  assert.ok(tv.stato.giocatori.every((x) => x.punti === (x.id === ultimo ? 0 : 300)));
  await regia({ cmd: 'avanti' });
  assert.strictEqual(tv.stato.v.tiene.id, ultimo); // ricomincia chi è saltato
});

test('serata corta: 5 giochi possibili, poi la premiazione', async (t) => {
  const { tv, regia } = await tavolata(t, 2);
  await regia({ cmd: 'serata', corta: true });
  assert.strictEqual(tv.stato.serata.totale, 5);
  for (let i = 0; i < 5; i++) {
    assert.ok(!['probabile', 'bugia', 'intruso'].includes(tv.stato.gioco.chiave)); // in due non si può
    await regia({ cmd: 'menu' });
    await regia({ cmd: 'prossimo' });
  }
  assert.strictEqual(tv.stato.schermata, 'finale');
});

test('gran premio: piloti, limiti di velocità, oggetti, scudo e arrivo', () => {
  const PISTA = require('../public/pista');
  const gente = ['a', 'b'].map((id, i) => ({ id, nome: id, faccia: i, online: true, sq: null }));
  const punti = {}, frame = [], vero = Date.now;
  let ora = 1e6, timer, tic, finito = false;
  Date.now = () => ora;
  try {
    const g = GIOCHI.kart.crea({ giocatori: () => gente, punti: (id, n) => { punti[id] = (punti[id] || 0) + n; }, timer: (ms, fn) => { timer = fn; }, aggiorna() {}, effetto() {}, fine: () => { finito = true; }, kart: (d) => frame.push(d), ogni: (ms, fn) => { tic = fn; } });
    g.avvia();
    g.azione('a', { pilota: 99 });
    g.azione('a', { pilota: 3 });
    assert.strictEqual(g.tv().fase, 'scelta');
    g.azione('b', { pilota: 3 });
    const { griglia } = g.tv();
    assert.strictEqual(griglia.length, 6); // 2 persone + 4 piloti del computer
    assert.strictEqual(new Set(griglia.map((c) => c.colore)).size, 6);
    const a = griglia.find((c) => c.id === 'a').i, b = griglia.find((c) => c.id === 'b').i;
    const passa = (ms) => { for (let t = 0; t < ms; t += 100) { ora += 100; tic(); } };
    const k = (i) => { const [, z, x, v, s, f, posto, colpi] = frame.at(-1).k.find((q) => q[0] === i); return { z, x, v, s, f, posto, colpi }; };
    const va = (id, z, x = 0) => g.azione(id, { z, x, v: 50, s: 0, f: 0 });
    va('a', 500); passa(100);
    assert.ok(k(a).z < 0); // prima del via non si parte
    timer();
    va('a', 1e9); va('a', NaN); passa(100);
    assert.ok(k(a).z < 60, 'niente teletrasporto');
    // si corre: a davanti, b dietro
    let za = 0, zb = 0;
    for (let i = 0; i < 100; i++) { va('a', za += 7); va('b', zb += 5); passa(100); }
    assert.ok(k(a).z > 650 && k(b).z < k(a).z);
    const premio = (id) => g.azione(id, { dono: 1 }).oggetto;
    assert.ok(PISTA.OGGETTI[premio('a')]);
    assert.strictEqual(g.azione('a', { dono: 1 }), undefined); // uno alla volta
    // il carbone: chi lo tocca sbanda, e poi sparisce
    for (let i = 0; i < 300 && !frame.at(-1).o.length; i++) { g.azione('a', { usa: 1 }); premio('a'); passa(100); }
    assert.ok(frame.at(-1).o.length);
    const prima = k(b).colpi, resta = frame.at(-1).o[0][0];
    g.azione('b', { urto: resta }); passa(100);
    assert.ok(k(b).colpi > prima);
    assert.ok(!frame.at(-1).o.some((q) => q[0] === resta));
    // il petardo scoppia vicino a chi è davanti; la slitta a razzo non si può colpire; tre palle = tre tiri
    zb = k(b).z; za = k(a).z;
    const cerca = (id, cosa) => { for (let i = 0; i < 4000; i++) { const o = premio(id); if (o === cosa) return true; for (let n = 0; n < 3; n++) g.azione(id, { usa: 1 }); if (i % 20 === 0) passa(100); } return false; };
    assert.ok(cerca('b', 'petardo'));
    passa(11000);
    const colpiA = k(a).colpi, visti = frame.length;
    for (let i = 0; i < 80 && k(b).z < k(a).z - 60; i++) { va('b', zb += 8); passa(100); }
    g.azione('b', { usa: 1 }); passa(1600);
    assert.ok(frame.slice(visti).some((q) => q.b.length) && frame.slice(visti).some((q) => q.e.some((x) => x[0] === 'scoppio')));
    assert.ok(k(a).colpi > colpiA || frame.slice(visti).some((q) => q.e.some((x) => x[0] === 'parata')));
    assert.ok(cerca('b', 'tris'));
    assert.strictEqual(g.tel('b').ripresa.dono, 'tris'); g.azione('b', { usa: 1 });
    assert.strictEqual(g.tel('b').ripresa.dono, 'bis'); g.azione('b', { usa: 1 });
    assert.strictEqual(g.tel('b').ripresa.dono, 'neve'); g.azione('b', { usa: 1 });
    assert.strictEqual(g.tel('b').ripresa.dono, null);
    // arrivo: prima b, poi a
    const FINE = PISTA.GIRI * PISTA.LUNGA;
    zb = k(b).z; za = k(a).z;
    while (zb < FINE + 10) { va('b', zb += 8); passa(100); }
    assert.ok(k(b).f & 16);
    while (za < FINE + 10) { va('a', za += 8); passa(100); }
    timer();
    const v = g.tv();
    assert.strictEqual(v.fase, 'podio');
    assert.strictEqual(v.arrivi.length, 6);
    assert.deepStrictEqual(punti, { b: 1500, a: 1000 });
    assert.ok(g.tel('b').posto < g.tel('a').posto && g.tel('b').tempo > 0);
    timer();
    assert.ok(finito);
  } finally { Date.now = vero; }
});

async function conOpzioni(t, opzioni) {
  const server = creaServer({ porta: 0, ...opzioni });
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`, stop = new AbortController();
  const chiudi = () => { stop.abort(); server.closeAllConnections(); return new Promise((r) => server.close(r)); };
  t.after(chiudi);
  const post = async (url, dati) => (await fetch(base + url, { method: 'POST', body: JSON.stringify(dati) })).json();
  const guarda = async (q) => { // il primo stato di un nuovo collegamento
    const r = await fetch(`${base}/eventi?${q}`, { signal: stop.signal }), l = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let b = '';
    while (!/data: .*\n\n/.test(b)) b += (await l.read()).value;
    return JSON.parse(b.split('data: ')[1].split('\n\n')[0]);
  };
  return { post, guarda, chiudi };
}

test('regole prima del gioco: si parte quando hanno capito tutti, o con Avanti', async (t) => {
  const { post, guarda } = await conOpzioni(t, { intro: 60000 });
  for (const id of ['giocatorea', 'giocatoreb']) { await guarda('id=' + id); await post('/entra', { id, nome: id }); }
  await post('/regia', { cmd: 'gioco', chiave: 'quiz' });
  let s = await guarda('tv=1');
  assert.strictEqual(s.schermata, 'spiega');
  assert.ok(s.gioco.regole.length === 3 && s.v === null);
  await post('/azione', { id: 'giocatorea', pronto: true });
  s = await guarda('tv=1');
  assert.deepStrictEqual([s.schermata, s.pronti], ['spiega', ['giocatorea']]);
  await post('/azione', { id: 'giocatoreb', pronto: true });
  assert.strictEqual((await guarda('tv=1')).v.fase, 'domanda');
  await post('/regia', { cmd: 'gioco', chiave: 'tombola' });
  await post('/regia', { cmd: 'pausa' });
  await post('/regia', { cmd: 'avanti' });
  assert.strictEqual((await guarda('tv=1')).schermata, 'gioco');
  const C = require('../lib/contenuti');
  for (const k of Object.keys(GIOCHI)) assert.ok(C.REGOLE[k]?.length === 3 && C.TITOLI[k], k);
});

test('i punti sopravvivono al riavvio e ognuno riceve un titolo diverso', async (t) => {
  const file = require('node:path').join(require('node:os').tmpdir(), `natale-prova-${process.pid}.json`);
  t.after(() => require('node:fs').rmSync(file, { force: true }));
  const uno = await conOpzioni(t, { salva: file }), ids = ['giocatorea', 'giocatoreb', 'giocatorec'];
  for (const id of ids) { await uno.guarda('id=' + id); await uno.post('/entra', { id, nome: id }); }
  await uno.post('/regia', { cmd: 'gioco', chiave: 'slitte' });
  await uno.post('/regia', { cmd: 'avanti' });
  for (let i = 0; i < 80; i++) await uno.post('/azione', { id: ids[1], lato: i % 2 ? 'dx' : 'sx' });
  await uno.post('/regia', { cmd: 'avanti' });
  await uno.post('/regia', { cmd: 'avanti' });
  await uno.chiudi();
  const due = await conOpzioni(t, { salva: file });
  assert.strictEqual((await due.guarda('id=' + ids[1])).io.punti, 1500);
  await due.post('/regia', { cmd: 'finale' });
  const s = await due.guarda('tv=1');
  assert.strictEqual(s.giocatori[0].titolo, 'Renna supersonica');
  assert.strictEqual(new Set(s.giocatori.map((g) => g.titolo)).size, 3);
});
