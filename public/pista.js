// Gran Premio Panettone: la pista. La leggono sia il server sia telefoni e TV.
(function (fuori) {
  const L = 4; // lunghezza di un segmento, in metri
  const N = 560; // segmenti in un giro
  const LUNGA = L * N;
  const GIRI = 3;
  const LARGA = 8; // mezza carreggiata, in metri; la x dei kart va da -1 a 1 dentro la strada
  const VMAX = 58; // metri al secondo

  // Il disegno visto dall’alto: una curva chiusa che passa per questi punti
  const NODI = [[0, 0], [30, 0], [62, -3], [86, 8], [93, 32], [76, 47], [55, 46], [43, 58], [50, 78], [38, 96], [12, 93], [2, 72], [-14, 60], [-34, 66], [-53, 52], [-49, 30], [-30, 21], [-28, 6], [-14, 0]];
  const giro = (i, n) => ((i % n) + n) % n;
  const fitti = [];
  NODI.forEach((_, i) => {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => NODI[giro(i + k, NODI.length)]);
    for (let s = 0; s < 60; s++) {
      const t = s / 60;
      fitti.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
    }
  });
  const lunghi = [0];
  fitti.forEach((p, i) => { const q = fitti[(i + 1) % fitti.length]; lunghi.push(lunghi[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); });
  const totale = lunghi.at(-1);
  const punti = [];
  for (let i = 0, j = 0; i < N; i++) {
    const d = (i / N) * totale;
    while (lunghi[j + 1] < d) j++;
    const t = (d - lunghi[j]) / (lunghi[j + 1] - lunghi[j]), p = fitti[j], q = fitti[(j + 1) % fitti.length];
    punti.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
  }
  const verso = punti.map((p, i) => { const q = punti[(i + 1) % N]; return Math.atan2(q[1] - p[1], q[0] - p[0]); });
  const grezza = verso.map((a, i) => { let d = verso[(i + 1) % N] - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; });
  const svolta = grezza.map((_, i) => { let s = 0; for (let k = -5; k <= 5; k++) s += grezza[giro(i + k, N)]; return s / 11; });
  const massima = Math.max(...svolta.map(Math.abs));

  const ZONE = [['paese', 0], ['bosco', 0.15], ['grotta', 0.38], ['neve', 0.5], ['lago', 0.55], ['panna', 0.74], ['paese', 0.93]];
  const zona = (t) => ZONE.filter((z) => t >= z[1]).at(-1)[0];
  // altezza della strada lungo il giro
  const QUOTE = [[0, 0], [0.12, 0], [0.2, 9], [0.27, 2], [0.34, 8], [0.4, 0], [0.5, -2], [0.56, -5], [0.73, -5], [0.8, 14], [0.86, 22], [0.93, 3], [1, 0]];
  const quota = (t) => {
    const i = QUOTE.findIndex((q) => q[0] > t), a = QUOTE[i - 1], b = QUOTE[i];
    return a[1] + (b[1] - a[1]) * (1 - Math.cos(Math.PI * (t - a[0]) / (b[0] - a[0]))) / 2;
  };

  const caso = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const segmenti = Array.from({ length: N }, (_, i) => {
    const z = zona(i / N), cose = [], metti = (tipo, x, grande = 1) => cose.push({ tipo, x, grande });
    const c = svolta[i] / massima;
    if (z === 'paese') {
      if (i % 8 === 0) { metti('casa' + (i / 8 % 3), -2.6 - caso(i) * 0.5, 0.9 + caso(i + 1) * 0.3); metti('casa' + ((i / 8 + 1) % 3), 2.6 + caso(i + 2) * 0.5, 0.9 + caso(i + 3) * 0.3); }
      if (i % 8 === 4) { metti('lampione', -1.35); metti('lampione', 1.35); }
      if (i % 3 === 1) { metti('pinguino', -1.5 - caso(i) * 0.25, 0.85 + caso(i) * 0.3); metti('pinguino', 1.5 + caso(i + 5) * 0.25, 0.85 + caso(i + 6) * 0.3); }
    } else if (z === 'bosco') {
      if (i % 2 === 0) metti(caso(i) < 0.55 ? 'albero' : 'zucchero', (i % 4 ? 1 : -1) * (1.6 + caso(i + 9) * 3), 0.7 + caso(i + 4) * 0.6);
      if (i % 10 === 0) { metti('bastone', -1.3); metti('bastone', 1.3); }
    } else if (z === 'grotta') {
      if (i % 4 === 0) metti('cristallo', i % 8 ? 1.5 : -1.5, 0.6 + caso(i) * 0.5);
    } else if (z === 'lago') {
      if (i % 2 === 0) { metti('biscotto', -1.16); metti('biscotto', 1.16); }
      if (i % 5 === 0) metti('marsh', (i % 10 ? 1 : -1) * (1.9 + caso(i) * 4), 0.8 + caso(i + 1));
    } else {
      if (i % 5 === 0) metti(['panna', 'pallina', 'doni', 'zucchero'][Math.floor(caso(i) * 4)], (i % 10 ? 1 : -1) * (1.6 + caso(i + 3) * 2.2), 0.8 + caso(i + 8) * 0.5);
    }
    if (z !== 'grotta' && z !== 'lago' && i % 3 === 0) metti('cumulo', (i % 2 ? 1 : -1) * (1.32 + caso(i + 7) * 1.6), 0.6 + caso(i + 6) * 0.9);
    if (z === 'grotta' && i % 9 === 0) metti('cristallo', (i % 2 ? 1 : -1) * 1.7, 0.4 + caso(i + 2) * 0.4);
    if (Math.abs(c) > 0.55 && i % 5 === 0 && z !== 'grotta' && z !== 'lago') metti(c > 0 ? 'destra' : 'sinistra', c > 0 ? -1.28 : 1.28);
    cose.sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
    return { zona: z, y: quota(i / N), curva: svolta[i], c, cose };
  });

  const inSeg = (t) => Math.round(t * N) * L;
  const DONI = [0.06, 0.2, 0.33, 0.47, 0.6, 0.77, 0.9].map(inSeg);
  const FILE = [-0.66, -0.22, 0.22, 0.66]; // dove stanno i regali nella riga
  const SPINTE = [[0.115, -0.4], [0.27, 0.45], [0.43, 0], [0.7, -0.35], [0.965, 0.4]].map(([t, x]) => ({ z: inSeg(t), x }));
  const SALTI = [0.645, 0.862].map(inSeg);
  const VOLO = 52; // metri di salto
  const nelGiro = (z) => giro(z, LUNGA);
  const segmento = (z) => segmenti[Math.floor(nelGiro(z) / L) % N];
  function altezza(z) { // quanto si è in aria: dipende solo da dove ci si trova
    const p = nelGiro(z);
    for (const s of SALTI) { const t = (p - s) / VOLO; if (t > 0 && t < 1) return 16 * t * (1 - t); }
    return 0;
  }

  const PILOTI = ['Panetto', 'Dorina', 'Zenzy', 'Nevina', 'Mandarino', 'Carbonello', 'Torronzio', 'Tazzina'];
  const COLORI = ['#E3291B', '#2477F2', '#FFB400', '#12894F', '#8A3FD1', '#FF7EB6', '#19B7B0', '#FF7A2E', '#1C2B7A', '#9BD21F', '#B5124F', '#7CC8FF', '#8B4A20', '#F2EDE4', '#4A3D63', '#D9A5FF'];
  const OGGETTI = { cioccolata: 'Cioccolata calda', scudo: 'Palla di vetro', neve: 'Palla di neve', carbone: 'Carbone', bufera: 'Bufera', tris: 'Tre palle di neve', bis: 'Due palle di neve', petardo: 'Petardo', slitta: 'Slitta a razzo' };
  const DOPO = { tris: 'bis', bis: 'neve' }; // usandone una, cosa resta in mano
  const fuoriTutto = { L, N, LUNGA, GIRI, LARGA, VMAX, VOLO, punti, segmenti, verso, DONI, FILE, SPINTE, SALTI, nelGiro, segmento, altezza, PILOTI, COLORI, OGGETTI, DOPO };
  if (typeof module !== 'undefined') module.exports = fuoriTutto; else fuori.PISTA = fuoriTutto;
})(this);
