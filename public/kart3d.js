// Gran Premio Panettone in 3D: pista, paesaggio, kart, box e armi, tutto costruito qui con Three.js (tre.js).
// Se il dispositivo non ce la fa si torna da soli al disegno 2D di kart.js.
const MONDO3D = (() => {
  const io3 = { attivo: false, prepara, quadro, vista, ritratto, spegni: () => { io3.attivo = false; tela3?.remove(); }, forza: /3d/.test(location.search) };
  const telefono = !/tv/.test(location.pathname);
  let T, R, scena, cam, tela3, stato3 = '', V, tempo = 0;
  const { N, L, LUNGA, LARGA } = PISTA;
  const giro = (i) => ((i % N) + N) % N, mix = (a, b, t) => a + (b - a) * t;
  const morbido = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const caso = (i) => { const s = Math.sin(i * 91.3 + 4.7) * 43758.5453; return s - Math.floor(s); };

  // ---------- la strada nello spazio ----------
  const PX = [], PZ = [], PY = [], PA = [], PB = [], LAGO = [];
  let cx = 0, cz = 0;
  function traccia() {
    const p = PISTA.punti;
    let giri = 0; p.forEach((a, i) => { const b = p[(i + 1) % N]; giri += Math.hypot(b[0] - a[0], b[1] - a[1]); });
    const k = LUNGA / giri;
    p.forEach(([a, b], i) => { PX[i] = a * k; PZ[i] = b * k; PY[i] = PISTA.segmenti[i].y; });
    cx = (Math.min(...PX) + Math.max(...PX)) / 2; cz = (Math.min(...PZ) + Math.max(...PZ)) / 2;
    const dritti = [];
    for (let i = 0, a = 0; i <= N; i++) { // direzione, senza salti a 360°
      const u = giro(i - 1), v = giro(i + 1); let d = Math.atan2(PZ[v] - PZ[u], PX[v] - PX[u]);
      while (d - a > Math.PI) d -= 2 * Math.PI; while (d - a < -Math.PI) d += 2 * Math.PI;
      dritti[i] = a = d;
    }
    const tutto = dritti[N] - dritti[0], leggi = (i) => dritti[giro(i)] + Math.floor(i / N) * tutto;
    for (let i = 0; i <= N; i++) { let s = 0, b = 0, l = 0; for (let j = -4; j <= 4; j++) { s += leggi(i + j); b += PISTA.segmenti[giro(i + j)].c; l += PISTA.segmenti[giro(i + j)].zona === 'lago'; } PA[i] = s / 9; PB[i] = b / 9 * 0.13; LAGO[i] = l / 9; }
  }
  const curva4 = (V4, i, t) => { const a = V4[giro(i - 1)], b = V4[giro(i)], c = V4[giro(i + 1)], d = V4[giro(i + 2)]; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); };
  // un punto della pista: z = metri percorsi, lato = metri dal centro, su = metri sopra l’asfalto
  function posa(z, lato = 0, su = 0) {
    const q = PISTA.nelGiro(z) / L, i = Math.floor(q) % N, t = q - Math.floor(q);
    const a = mix(PA[i], PA[i + 1], t), s = mix(PB[i], PB[i + 1], t), sale = Math.atan((curva4(PY, i, Math.min(1, t + 0.1)) - curva4(PY, i, Math.max(0, t - 0.1))) / (L * (Math.min(1, t + 0.1) - Math.max(0, t - 0.1))));
    const b = new T.Vector3(-Math.cos(a) * Math.cos(sale), -Math.sin(sale), -Math.sin(a) * Math.cos(sale));
    const r = new T.Vector3(-Math.sin(a) * Math.cos(s), -Math.sin(s), Math.cos(a) * Math.cos(s));
    const u = new T.Vector3().crossVectors(b, r).normalize();
    return { p: new T.Vector3(curva4(PX, i, t), curva4(PY, i, t), curva4(PZ, i, t)).addScaledVector(r, lato).addScaledVector(u, su), r, u, b, a };
  }
  const base = (o) => new T.Matrix4().makeBasis(o.r, o.u, o.b).setPosition(o.p);

  // ---------- il terreno: un campo di neve che segue la pista, con le colline e il lago di cioccolata ----------
  const ACQUA = -7.4;
  const COLORE_ZONA = { paese: [0.93, 0.93, 1], bosco: [0.85, 0.96, 0.97], grotta: [0.8, 0.9, 1], neve: [0.93, 0.93, 1], lago: [0.86, 0.68, 0.55], panna: [1, 0.87, 0.93] };
  function suolo(x, z) {
    let somma = 0, h = 0, l = 0, minimo = 1e9, vicino = 0; const col = [0, 0, 0];
    for (let i = 0; i < N; i += 2) {
      const d = (PX[i] - x) ** 2 + (PZ[i] - z) ** 2 + 1, w = 1 / (d * d);
      if (d < minimo) { minimo = d; vicino = i; }
      somma += w; h += PY[i] * w; l += LAGO[i] * w; const c = COLORE_ZONA[PISTA.segmenti[i].zona]; col[0] += c[0] * w; col[1] += c[1] * w; col[2] += c[2] * w;
    }
    h /= somma; l /= somma; const d = Math.sqrt(minimo);
    const onde = Math.sin(x * 0.021 + 1) * Math.cos(z * 0.026) * 0.5 + Math.sin(x * 0.047 + z * 0.039) * 0.3 + 0.5;
    const colline = mix(h * 0.6 + 4 + onde * 22 + Math.max(0, d - 110) * 0.16, -15 + Math.max(0, d - 95) * 0.34 + onde * 6, l);
    return { y: mix(mix(h - 2.3, -15, l), colline, morbido(24, 92, d)), d, i: vicino, l, col: col.map((c) => c / somma) };
  }
  const SPALLA = [[9.05, 0], [12, -0.12], [17, -0.7], [25, -3.4]];
  function altoLato(z, lato) { // altezza del terreno di fianco alla strada
    const a = Math.abs(lato);
    if (a > 24) { const o = posa(z, lato), s = suolo(o.p.x, o.p.z); return s.y - o.p.y; }
    for (let i = 1; i < 4; i++) if (a < SPALLA[i][0]) return mix(SPALLA[i - 1][1], SPALLA[i][1], Math.max(0, (a - SPALLA[i - 1][0]) / (SPALLA[i][0] - SPALLA[i - 1][0])));
    return -3;
  }

  // ---------- mattoncini: forme colorate da unire ----------
  // pezzo(forma, colore, {x,y,z, rx,ry,rz, s:[x,y,z]}) ; colore = '#...', ['#sotto','#sopra'] o funzione(centro del triangolo)
  function pezzo(g, colore, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 } = {}) {
    const m = new T.Group(); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s); m.updateMatrix();
    if (typeof colore === 'function') g = g.index ? g.toNonIndexed() : g.clone(); else g = g.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    const p = g.attributes.position, c = new Float32Array(p.count * 3), t = new T.Color(), t2 = new T.Color();
    if (typeof colore === 'function') for (let i = 0; i < p.count; i += 3) { const q = [0, 1, 2].map((a) => (p.array[i * 3 + a] + p.array[i * 3 + 3 + a] + p.array[i * 3 + 6 + a]) / 3); t.set(colore(...q)); for (let j = 0; j < 3; j++) t.toArray(c, (i + j) * 3); }
    else {
      g.computeBoundingBox(); const { min, max } = g.boundingBox, [a, b] = Array.isArray(colore) ? colore : [colore, colore], ca = new T.Color(a), cb = new T.Color(b);
      for (let i = 0; i < p.count; i++) t2.lerpColors(ca, cb, (p.getY(i) - min.y) / (max.y - min.y || 1)).toArray(c, i * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    return g.applyMatrix4(m.matrix);
  }
  const unisci = (lista) => T.mergeGeometries(lista);
  const scatola = (a, b, c, r = 0.12) => new T.RoundedBoxGeometry(a, b, c, 2, Math.min(r, a / 2.1, b / 2.1, c / 2.1));
  let dett = 1; // quanto sono fini i modelli: meno sul paesaggio e sui telefoni
  const fine3 = (n) => Math.max(5, Math.round(n * dett));
  const palla = (r, d = 14) => new T.SphereGeometry(r, fine3(d), Math.max(4, Math.ceil(d * 0.7 * dett)));
  const cil = (a, b, h, n = 14) => new T.CylinderGeometry(a, b, h, fine3(n));
  const cono = (r, h, n = 9) => new T.ConeGeometry(r, h, n);
  const toro = (r, t, n = 24, m = 8) => new T.TorusGeometry(r, t, Math.max(4, Math.round(m * dett)), fine3(n));
  const tornio = (punti, n = 24) => new T.LatheGeometry(punti.map((p) => new T.Vector2(...p)), n);
  const tubo = (punti, r, n = 40, m = 8) => new T.TubeGeometry(new T.CatmullRomCurve3(punti.map((p) => new T.Vector3(...p))), n, r, m);
  const righe = (a, b, passo, dir = (x, y) => y) => (x, y, z) => (Math.floor(dir(x, y, z) / passo) % 2 === 0 ? a : b);
  const fiocco = (x, y, z, s, col = '#E3291B') => [-1, 1].map((v) => pezzo(cono(0.42, 0.8, 8), col, { x: x + v * 0.42 * s, y, z, rz: v * Math.PI / 2, s: [s, s, s * 0.6] })).concat(pezzo(palla(0.2, 8), '#FFCB2E', { x, y, z, s }));

  // ogni oggetto del paesaggio: [parti illuminate dal sole, parti che fanno luce]; il davanti guarda verso +z
  const COSTRUISCI = {
    casa(muro, tetto, porta) {
      const f = new T.Shape(); f.moveTo(-5.4, 0); f.lineTo(0, 5.2); f.lineTo(5.4, 0); f.lineTo(4.6, 0); f.lineTo(0, 4.4); f.lineTo(-4.6, 0);
      const tim = new T.Shape(); tim.moveTo(-4.4, 0); tim.lineTo(0, 4.3); tim.lineTo(4.4, 0);
      const falda = (sp) => new T.ExtrudeGeometry(f, { depth: sp, bevelEnabled: true, bevelSize: 0.18, bevelThickness: 0.18, bevelSegments: 1 });
      const corpo = [
        pezzo(scatola(9, 6.6, 8, 0.3), [muro, muro], { y: 3.3 }), pezzo(new T.ExtrudeGeometry(tim, { depth: 7.8, bevelEnabled: false }), muro, { y: 6.4, z: -3.9 }),
        pezzo(falda(9.4), tetto, { y: 6.3, z: -4.7 }), pezzo(falda(9.9), '#FFFFFF', { y: 6.85, z: -4.95 }),
        pezzo(scatola(1.5, 3.4, 1.5, 0.1), '#E2447A', { x: 2.7, y: 10.2, z: -1.5 }), pezzo(scatola(1.9, 0.6, 1.9, 0.25), '#fff', { x: 2.7, y: 12, z: -1.5 }),
        pezzo(scatola(2.3, 3.6, 0.5, 0.2), porta, { y: 1.8, z: 4 }), pezzo(toro(1.35, 0.2, 14), righe('#fff', '#E3291B', 0.5, (x, y) => Math.atan2(y, x) + 9), { y: 3.5, z: 4.15 }), pezzo(palla(0.18, 6), '#FFCB2E', { x: 0.7, y: 1.8, z: 4.35 }),
        pezzo(scatola(9.6, 0.7, 8.6, 0.3), '#fff', { y: 0.2 }),
      ];
      for (const v of [-1, 1]) {
        corpo.push(pezzo(scatola(2.1, 2.1, 0.3, 0.15), '#fff', { x: v * 2.9, y: 3.5, z: 4 }), pezzo(cil(0.28, 0.28, 6.4, 8), righe('#fff', '#E3291B', 0.8, (x, y, z) => y + Math.atan2(z, x) * 0.5 + 20), { x: v * 4.5, y: 3.2, z: 4 }));
        for (let i = 0; i < 5; i++) corpo.push(pezzo(palla(0.42, 8), ['#E3291B', '#FFCB2E', '#19B7B0', '#FF7EB6', '#8A3FD1'][i], { x: v * (0.8 + i * 1.02), y: 11.5 - i * 0.99, z: 5 }));
        for (let i = 0; i < 4; i++) corpo.push(pezzo(cono(0.22, 1 + caso(i) * 0.9, 5), '#fff', { x: v * (1 + i * 1.15), y: 10 - i * 1.12, z: 5, rx: Math.PI }));
      }
      const luce = [-1, 1].flatMap((v) => [pezzo(scatola(1.6, 1.6, 0.3, 0.1), ['#FFB43A', '#FFF0A0'], { x: v * 2.9, y: 3.5, z: 4.12 }), pezzo(scatola(0.3, 1.8, 2, 0.1), ['#FFB43A', '#FFF0A0'], { x: v * 4.45, y: 3.6, z: 0 })]).concat(pezzo(cil(0.8, 0.8, 0.3, 14), ['#FFB43A', '#FFF0A0'], { y: 8, z: 3.95, rx: Math.PI / 2 }));
      return [corpo, luce];
    },
    casa0: () => COSTRUISCI.casa('#B4682F', '#7A3B1D', '#E3291B'), casa1: () => COSTRUISCI.casa('#FF8FBE', '#B5124F', '#2477F2'), casa2: () => COSTRUISCI.casa('#E0A055', '#12894F', '#8A3FD1'),
    lampione: () => [[pezzo(cil(0.2, 0.28, 5.4, 8), righe('#fff', '#E3291B', 0.7, (x, y, z) => y + Math.atan2(z, x) * 0.4 + 20), { y: 2.7 }), pezzo(cil(0.7, 0.8, 0.4, 10), '#2B2145', { y: 0.2 }), pezzo(cil(0.75, 0.5, 0.25, 8), '#2B2145', { y: 5.5 }), pezzo(cono(1, 0.7, 8), '#fff', { y: 7.2 }), ...fiocco(0, 5, 0.35, 1.1)], [pezzo(palla(0.68, 10), ['#FFC04A', '#FFF6C4'], { y: 6.3 })]],
    pinguino: () => [[pezzo(palla(1, 12), '#22316B', { y: 1.3, s: [1, 1.3, 0.9] }), pezzo(palla(0.8, 10), '#fff', { y: 1.15, z: 0.25, s: [0.95, 1.2, 0.9] }), pezzo(cono(0.24, 0.5, 6), '#FF9A2E', { y: 1.95, z: 1, rx: Math.PI / 2 }), ...[-1, 1].flatMap((v) => [pezzo(palla(0.3, 8), '#fff', { x: v * 0.32, y: 2.15, z: 0.62 }), pezzo(palla(0.15, 6), '#1B1026', { x: v * 0.32, y: 2.15, z: 0.88 }), pezzo(palla(0.5, 8), '#22316B', { x: v * 1.05, y: 1.75, rz: v * 0.9, s: [0.3, 1.1, 0.6] }), pezzo(palla(0.36, 8), '#FF9A2E', { x: v * 0.42, y: 0.1, z: 0.4, s: [1, 0.4, 1.4] })]), pezzo(toro(0.72, 0.2, 14, 6), '#E3291B', { y: 1.68, rx: Math.PI / 2 }), pezzo(tornio([[0.78, 0], [0.74, 0.4], [0.4, 0.85], [0, 0.95]], 12), '#19B7B0', { y: 2.4 }), pezzo(toro(0.76, 0.16, 14, 6), '#fff', { y: 2.45, rx: Math.PI / 2 }), pezzo(palla(0.26, 8), '#fff', { y: 3.4 })], []],
    albero: () => { const a = [pezzo(cil(0.6, 0.8, 2.4, 8), '#6B3E20', { y: 1.2 })], l = []; for (let i = 0; i < 4; i++) { const r = 4 - i * 0.85, y = 3.6 + i * 2.5; a.push(pezzo(cono(r, 4, 11), ['#0B6B4B', '#1FBE83'], { y }), pezzo(cono(r * 0.62, 2.45, 11), '#fff', { y: y + 0.88 })); for (let j = 0; j < 7 - i; j++) { const g = j * 6.283 / (7 - i) + i; l.push(pezzo(palla(0.26, 6), ['#FFE27A', '#FF6B8F', '#7CFFE0', '#FFB43A'][(i + j) % 4], { x: Math.cos(g) * r * 0.86, y: y - 1.45, z: Math.sin(g) * r * 0.86 })); } } l.push(pezzo(new T.OctahedronGeometry(0.85), '#FFE27A', { y: 14, s: [1, 1.3, 0.5] })); return [a, l]; },
    pino: () => [[pezzo(cil(0.5, 0.7, 2, 5), '#6B3E20', { y: 1 }), ...[0, 1, 2].flatMap((i) => [pezzo(cono(3.6 - i * 0.95, 4.4, 7), ['#0E6B60', '#2FB59A'], { y: 3.6 + i * 2.7 }), pezzo(cono((3.6 - i * 0.95) * 0.6, 2.6, 7), '#fff', { y: 4.6 + i * 2.7 })])], []],
    zucchero: () => { const gira = (n) => (x, y) => (Math.floor((Math.atan2(y, x) / 6.283 + Math.hypot(x, y) * 0.32) * 5 + 20) % 2 ? n : '#fff'); return [[pezzo(cil(0.28, 0.28, 6.4, 8), '#fff', { y: 3.2 }), pezzo(new T.RingGeometry(0.02, 2.9, 32, 5), gira('#FF4F8B'), { y: 8, z: 0.42 }), pezzo(new T.RingGeometry(0.02, 2.9, 32, 5), gira('#FF4F8B'), { y: 8, z: -0.42, ry: Math.PI }), pezzo(toro(2.9, 0.44, 28), '#FF4F8B', { y: 8 }), ...fiocco(0, 5, 0.3, 2, '#8A3FD1')], []]; },
    bastone: () => [[pezzo(tubo([[0, 0, 0], [0, 4, 0], [0, 8, 0], [0.6, 10, 0], [2.4, 11, 0], [4.2, 10, 0], [4.7, 8, 0]], 0.62, 54, 10), righe('#fff', '#19B7B0', 1.2, (x, y, z) => x * 1.5 + y + z * 0.8 + 30)), ...fiocco(0, 5, 0.6, 2.4, '#FFCB2E'), pezzo(palla(1.5, 10), '#fff', { s: [1, 0.5, 1] })], []],
    cristallo: () => { const c = [['#4A9BE8', '#DDF6FF', 0, 9, 1.5, 0], ['#7C6BE0', '#E9C8FF', 1.8, 6, 1.1, -0.35], ['#3E8BE0', '#B8ECFF', -1.8, 5.4, 1.1, 0.4], ['#62C8E8', '#fff', 0.5, 4, 1, 0.1]]; return [c.map(([a, b, x, h, r, i], n) => pezzo(cono(r, h, 6), [a, b], { x, y: h * 0.46, z: n === 3 ? 1.6 : 0, rz: i })), []]; },
    biscotto: () => [[pezzo(scatola(2.5, 2.3, 0.7, 0.3), '#C98544', { y: 1.1 }), pezzo(toro(0.75, 0.13, 18, 6), '#fff', { y: 1.15, z: 0.36 }), pezzo(palla(0.3, 8), '#FF4F6B', { y: 1.15, z: 0.4 })], []],
    marsh: () => [[pezzo(tornio([[0, 0], [2, 0.05], [2.4, 0.5], [2.45, 2.4], [2, 3], [0, 3.1]], 18), ['#FFB9D3', '#FFFFFF'], { y: -0.9 })], []],
    panna: () => { const p = [[0, 0]]; for (let i = 0; i <= 26; i++) { const t = i / 26; p.push([4 * (1 - t) ** 0.8 * (1 + 0.12 * Math.sin(t * 26)), t * 8.6]); } return [[pezzo(tornio(p, 18), ['#F3D9EE', '#FFFFFF']), pezzo(palla(1.1, 12), '#E3291B', { y: 9 }), pezzo(palla(0.3, 6), '#FFC9C9', { x: -0.4, y: 9.5, z: 0.75 }), pezzo(tubo([[0, 9.9, 0], [0.2, 10.8, 0], [0.9, 11.6, 0]], 0.09, 8, 5), '#2E7A36')], []]; },
    pallina: () => [[pezzo(palla(3.5, 22), (x, y) => (Math.abs(y) < 0.75 ? '#FFCB2E' : Math.abs(y) < 1.15 ? '#fff' : '#8A3FD1'), { y: 3.4, rz: 0.2 }), pezzo(cil(0.8, 0.8, 0.9, 12), '#FFCB2E', { x: -0.72, y: 7, rz: 0.2 }), pezzo(toro(0.55, 0.13, 14, 6), '#FFE27A', { x: -0.9, y: 7.9 })], []],
    doni: () => { const d = (w, h, a, b, x, y, z, ry) => { const m = [pezzo(scatola(w, h, w, 0.15), a), pezzo(scatola(w * 0.2, h * 1.02, w * 1.03, 0.05), b), pezzo(scatola(w * 1.03, h * 1.02, w * 0.2, 0.05), b), ...[-1, 1].map((v) => pezzo(toro(w * 0.17, w * 0.05, 12, 5), b, { x: v * w * 0.17, y: h * 0.58, rz: v * 0.5 }))]; return m.map((g) => { g.rotateY(ry); g.translate(x, y + h / 2, z); return g; }); }; return [[...d(3.4, 3, '#2477F2', '#FFCB2E', -1.5, 0, 0, 0.3), ...d(2.8, 2.3, '#12894F', '#fff', 1.8, 0, 0.6, -0.4), ...d(2.4, 2, '#FF6B4A', '#fff', -0.9, 3, 0, 0.7)], []]; },
    cumulo: () => [[pezzo(palla(1.6, 9), ['#C4D2F5', '#fff'], { s: [1.5, 0.8, 1] }), pezzo(palla(1.2, 8), ['#C4D2F5', '#fff'], { x: 1.9, s: [1.2, 0.7, 1] }), pezzo(palla(1, 8), ['#C4D2F5', '#fff'], { x: -2, s: [1.2, 0.6, 1] })], []],
    freccia: (v) => { const f = new T.Shape(); [[0, 0], [0.9, 0], [1.9, 1.2], [0.9, 2.4], [0, 2.4], [1, 1.2]].forEach(([x, y], i) => f[i ? 'lineTo' : 'moveTo'](x * v, y)); return [[...[-2.4, 2.4].map((x) => pezzo(cil(0.2, 0.2, 3.4, 7), '#fff', { x, y: 1.7 })), pezzo(scatola(7.2, 3.5, 0.5, 0.3), '#fff', { y: 4 }), pezzo(scatola(6.7, 3, 0.6, 0.2), '#C2185B', { y: 4 })], [-2.8, -0.95, 0.9].map((x) => pezzo(new T.ShapeGeometry(f), '#FFF3A0', { x: v > 0 ? x : -x, y: 2.8, z: 0.33 }))]; },
    destra: () => COSTRUISCI.freccia(1), sinistra: () => COSTRUISCI.freccia(-1),
    pilone: () => [[pezzo(cil(1.3, 1.6, 12, 10), righe('#fff', '#E2447A', 1.6, (x, y, z) => y + Math.atan2(z, x) * 0.6 + 40), { y: -6 })], []],
  };

  // ---------- armi e oggetti ----------
  const ARMI = {
    neve: () => [pezzo(palla(0.95, 14), ['#B8CEFA', '#fff']), ...[0, 1, 2, 3, 4].map((i) => pezzo(palla(0.28, 6), '#fff', { x: Math.cos(i * 2.2) * 0.8, y: Math.sin(i * 1.7) * 0.7, z: Math.sin(i * 2.2) * 0.75 }))],
    carbone: () => [pezzo(new T.IcosahedronGeometry(0.95, 0), (x, y, z) => ['#241F33', '#3A3452', '#5A5278'][Math.floor(caso(x * 9 + y * 5 + z) * 3)], { s: [1.1, 0.8, 1] }), pezzo(new T.IcosahedronGeometry(0.5, 0), '#FF6A1E', { x: 0.55, y: -0.3, z: 0.45 }), pezzo(new T.IcosahedronGeometry(0.5, 0), '#453E60', { x: -0.7, y: -0.35, z: 0.35 })],
    cioccolata: () => [pezzo(tornio([[0, -0.9], [0.62, -0.9], [0.72, -0.75], [0.86, 0.6], [0.76, 0.6], [0.72, 0.4], [0, 0.4]], 18), '#FF4F8B'), pezzo(toro(0.4, 0.12, 14, 6), '#fff', { x: 1, y: -0.1 }), pezzo(palla(0.42, 8), '#fff', { x: 0.2, y: 0.62 }), pezzo(palla(0.4, 8), '#fff', { x: -0.3, y: 0.6 }), pezzo(palla(0.34, 8), '#FFF3E0', { y: 0.95 })],
    scudo: () => [pezzo(palla(0.95, 16), (x, y) => (Math.abs(y) < 0.2 ? '#fff' : '#19B7E8')), pezzo(cil(0.25, 0.25, 0.35, 10), '#FFCB2E', { y: 1.05 }), pezzo(toro(0.2, 0.06, 10, 5), '#FFCB2E', { y: 1.35 })],
    bufera: () => [0, 1, 2].flatMap((i) => [pezzo(cil(0.09, 0.09, 2.1, 6), '#BFEAFF', { rz: i * Math.PI / 3 }), ...[-1, 1].flatMap((v) => [-1, 1].map((w) => pezzo(cil(0.07, 0.07, 0.55, 5), '#fff', { x: -Math.sin(i * Math.PI / 3 + w * 0.32) * v * 0.72, y: Math.cos(i * Math.PI / 3 + w * 0.32) * v * 0.72, rz: i * Math.PI / 3 + w * 0.8 * 1 })))]).concat(pezzo(new T.OctahedronGeometry(0.34), '#7CC8FF')),
    tris: () => [[-0.55, -0.4], [0.55, -0.4], [0, 0.5]].map(([x, y]) => pezzo(palla(0.58, 11), ['#B8CEFA', '#fff'], { x, y })),
    petardo: () => [pezzo(cil(0.5, 0.5, 1.6, 14), righe('#E3291B', '#FFCB2E', 0.42, (x, y) => y + 9), { rz: 0.25 }), pezzo(cono(0.62, 0.6, 14), '#8A3FD1', { x: -0.27, y: 1.05, rz: 0.25 }), pezzo(tubo([[0.2, -0.8, 0], [0.4, -1.1, 0], [0.8, -1.1, 0.1]], 0.06, 8, 5), '#fff'), pezzo(new T.OctahedronGeometry(0.24), '#FFF3A0', { x: 0.85, y: -1.05 })],
    slitta: () => [pezzo(scatola(1, 0.7, 1.7, 0.2), '#E3291B'), pezzo(scatola(1.1, 0.16, 1.8, 0.06), '#FFCB2E', { y: 0.38 }), pezzo(scatola(1, 0.9, 0.3, 0.12), '#C21B12', { y: 0.55, z: 0.75 }), ...[-0.5, 0.5].map((x) => pezzo(tubo([[x, -0.6, 1], [x, -0.65, 0], [x, -0.6, -0.9], [x, -0.1, -1.25], [x, 0.1, -1]], 0.08, 16, 6), '#FFCB2E')), pezzo(palla(0.4, 8), '#19B7B0', { y: 0.6 })],
  };
  ARMI.bis = ARMI.tris;
  const NEI_BOX = ['neve', 'cioccolata', 'petardo', 'scudo', 'tris', 'carbone', 'slitta', 'bufera'];

  // ---------- i piloti, seduti: base a y=0, davanti = -z ----------
  const faccia3 = (y, z, d = 0.34, r = 0.17, col = '#1B1026') => [-1, 1].flatMap((v) => [pezzo(palla(r, 9), col, { x: v * d, y, z: -z, s: [1, 1.3, 0.5] }), pezzo(palla(r * 0.38, 6), '#fff', { x: v * d - r * 0.25, y: y + r * 0.5, z: -z - r * 0.42 }), pezzo(palla(r * 0.9, 8), '#FF8C8C', { x: v * (d + 0.24), y: y - 0.26, z: -z + 0.1, s: [1, 0.7, 0.4] })]).concat(pezzo(new T.TorusGeometry(0.17, 0.05, 6, 12, Math.PI), col === '#1B1026' ? col : '#FF7A2E', { y: y - 0.16, z: -z - 0.03, rz: Math.PI, s: [1, 0.9, 0.6] }));
  const sciarpa = (y, r, col) => [pezzo(toro(r, 0.17, 18, 7), col, { y, rx: Math.PI / 2 }), pezzo(scatola(0.34, 0.9, 0.14, 0.06), col, { x: 0.45, y: y - 0.35, z: r + 0.05, rx: -0.5, rz: 0.25 })];
  const PILOTI3 = [
    () => [pezzo(tornio([[0, 0], [0.82, 0], [1.02, 1.05], [0, 1.05]], 22), (x, y, z) => (Math.floor(Math.atan2(z, x) * 11 / 3.1416 + 30) % 2 ? '#7A3B1D' : '#9A5228')), pezzo(palla(1.12, 20), ['#C97A2B', '#EDB25A'], { y: 1.15, s: [1, 0.92, 1] }), ...Array.from({ length: 13 }, (_, i) => { const a = i * 2.4, b = 0.25 + caso(i) * 0.95; return pezzo(i % 3 ? palla(0.12, 6) : new T.BoxGeometry(0.2, 0.2, 0.2), i % 3 ? '#4A1F2B' : ['#FF8A2E', '#4CC26A'][i % 2], { x: Math.cos(a) * Math.sin(b) * 1.12, y: 1.15 + Math.cos(b) * 1.02, z: Math.sin(a) * Math.sin(b) * 1.12 }); }), ...faccia3(1.12, 1.1)],
    () => { const g = new T.CylinderGeometry(0.62, 1.12, 2.2, 48, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1 + 0.13 * Math.cos(Math.atan2(z, x) * 8); p.setX(i, x * k); p.setZ(i, z * k); } g.computeVertexNormals(); return [pezzo(g, (x, y, z) => (y > 0.55 + 0.25 * Math.cos(Math.atan2(z, x) * 8) ? '#FFFFFF' : y > -0.2 ? '#F5BC45' : '#E39F2E'), { y: 1.1 }), pezzo(new T.OctahedronGeometry(0.34), '#FFE27A', { y: 2.5, s: [1, 1.25, 0.5] }), ...faccia3(1.15, 0.98), ...sciarpa(0.42, 1.12, '#E2447A')]; },
    () => [pezzo(palla(0.75, 14), '#B4682F', { y: 0.35 }), pezzo(palla(1.12, 20), '#C67B3B', { y: 1.35, s: [1, 0.98, 0.8] }), ...[-1, 1].map((v) => pezzo(palla(0.38, 10), '#A8602A', { x: v * 0.85, y: 2.15, s: [1, 1, 0.6] })), pezzo(toro(0.95, 0.07, 28, 6), '#fff', { y: 1.35, z: 0.52 }), pezzo(toro(0.45, 0.07, 18, 6), '#fff', { y: 1.35, z: 0.83 }), pezzo(palla(0.14, 8), '#fff', { y: 1.35, z: 0.9 }), pezzo(toro(0.95, 0.07, 28, 6), '#fff', { y: 1.35, z: -0.52 }), ...faccia3(1.42, 0.86), ...sciarpa(0.62, 0.74, '#19B7B0')],
    () => [pezzo(palla(0.92, 16), ['#C9D8FA', '#fff'], { y: 0.3 }), pezzo(palla(1.05, 20), ['#D5E1FF', '#fff'], { y: 1.5 }), ...[-1, 1].map((v) => pezzo(cil(0.42, 0.42, 0.34, 14), '#8A3FD1', { x: v * 1.08, y: 1.55, rz: Math.PI / 2 })), pezzo(toro(1.1, 0.1, 22, 6), '#8A3FD1', { y: 1.55 }), pezzo(cono(0.17, 0.75, 8), '#FF8A2E', { y: 1.42, z: -1.3, rx: -Math.PI / 2 }), ...faccia3(1.68, 0.98), ...sciarpa(0.72, 0.86, '#FFB400')],
    () => [pezzo(palla(1.18, 22), ['#F0700A', '#FFA23E'], { y: 1.1, s: [1.05, 0.95, 1.05] }), pezzo(cil(0.07, 0.1, 0.35, 6), '#5E3A1A', { y: 2.3 }), pezzo(palla(0.6, 10), '#2FA84F', { x: 0.5, y: 2.45, rz: 0.35, s: [1, 0.16, 0.55] }), pezzo(palla(0.45, 10), '#4CC26A', { x: -0.35, y: 2.42, rz: -0.4, s: [1, 0.16, 0.5] }), ...Array.from({ length: 10 }, (_, i) => { const a = i * 2.4, b = 0.7 + caso(i + 4) * 1.4; return pezzo(palla(0.05, 5), '#D95F00', { x: Math.cos(a) * Math.sin(b) * 1.24, y: 1.1 + Math.cos(b) * 1.12, z: Math.sin(a) * Math.sin(b) * 1.24 }); }), ...faccia3(1.2, 1.2)],
    () => { const g = new T.IcosahedronGeometry(1.15, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.86 + 0.25 * caso(Math.round(p.getX(i) * 50) + Math.round(p.getY(i) * 50) * 3 + Math.round(p.getZ(i) * 50) * 7); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return [pezzo(g, (x, y, z) => ['#2E2A3D', '#443D5C', '#5E557F'][Math.floor(caso(x * 7 + y * 13 + z * 3) * 3)], { y: 1.15 }), ...[0, 1, 2, 3].map((i) => pezzo(new T.OctahedronGeometry(0.2), '#FF7A2E', { x: Math.cos(i * 1.9) * 0.9, y: 0.7 + i * 0.3, z: Math.abs(Math.sin(i * 1.9)) * 0.9 })), pezzo(cono(0.34, 0.9, 7), ['#FF5A1E', '#FFE27A'], { y: 2.5 }), pezzo(cono(0.2, 0.5, 6), ['#FF7A2E', '#FFF3A0'], { x: 0.3, y: 2.3, z: 0.1 }), ...faccia3(1.25, 1.05, 0.36, 0.22, '#7CFFE0')]; },
    () => [pezzo(scatola(1.7, 2.1, 1.1, 0.2), '#FFF1D6', { y: 1.15 }), pezzo(scatola(1.78, 0.22, 1.18, 0.05), righe('#E8B873', '#D9A05A', 0.2, (x) => x + 9), { y: 2.25 }), pezzo(scatola(1.78, 0.22, 1.18, 0.05), '#E8B873', { y: 0.1 }), ...Array.from({ length: 12 }, (_, i) => pezzo(palla(0.2, 7), ['#B4682F', '#8FBF4D', '#C67B3B'][i % 3], { x: (caso(i) - 0.5) * 1.4, y: 0.4 + caso(i + 20) * 1.6, z: 0.54, rz: caso(i + 9) * 3, s: [1, 0.6, 0.35] })), ...faccia3(1.35, 0.57), ...fiocco(0, 0.65, -0.65, 0.9)],
    () => [pezzo(tornio([[0, 0], [0.72, 0], [0.86, 0.15], [1.05, 1.5], [0.92, 1.5], [0.9, 1.3], [0, 1.3]], 24), ['#1E5FD6', '#5CA4FF']), pezzo(toro(0.48, 0.14, 16, 7), '#2477F2', { x: 1.2, y: 0.8 }), pezzo(palla(0.95, 14), '#fff', { y: 1.55, s: [1, 0.55, 1] }), pezzo(palla(0.66, 12), '#fff', { y: 2, s: [1, 0.6, 1] }), pezzo(palla(0.34, 10), '#fff', { y: 2.35 }), pezzo(scatola(0.42, 0.42, 0.42, 0.1), '#FF9EC7', { x: 0.42, y: 2.25, z: 0.2, rz: 0.4 }), pezzo(cil(0.1, 0.1, 1.2, 8), righe('#fff', '#E3291B', 0.2, (x, y) => y + 9), { x: -0.45, y: 2.4, z: 0.1, rz: 0.35 }), ...faccia3(0.85, 0.98)],
  ];

  function costruisciKart(pilota, colore) {
    const lato = new T.Shape(); // il profilo, dal muso (x basso) alla coda
    lato.moveTo(-2.35, 0.35); lato.quadraticCurveTo(-2.5, 0.75, -2.05, 0.85); lato.lineTo(-0.95, 1.2); lato.quadraticCurveTo(-0.7, 1.25, -0.6, 1); lato.lineTo(0.95, 0.95); lato.quadraticCurveTo(1.1, 1.65, 1.5, 1.6); lato.lineTo(1.9, 1.5); lato.quadraticCurveTo(2.15, 1.1, 2.05, 0.35);
    const guscio = new T.ExtrudeGeometry(lato, { depth: 1.35, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.22, bevelSegments: 3, curveSegments: 6 });
    const scuro = new T.Color(colore).multiplyScalar(0.62).getStyle();
    const g = [
      pezzo(guscio, colore, { x: 0.675, ry: -Math.PI / 2, z: 0 }), pezzo(scatola(2.3, 0.3, 4.3, 0.12), '#1B1026', { y: 0.38 }),
      ...[-1, 1].flatMap((v) => [
        pezzo(scatola(0.62, 0.62, 1.8, 0.26), colore, { x: v * 1.22, y: 0.72, z: 0.1 }), pezzo(scatola(0.2, 0.24, 1.5, 0.08), '#fff', { x: v * 1.5, y: 0.78, z: 0.1 }),
        pezzo(cil(0.2, 0.24, 0.9, 12), '#D9DCE8', { x: v * 0.62, y: 0.98, z: 2.35, rx: Math.PI / 2 + 0.25 }), pezzo(cil(0.13, 0.13, 0.1, 10), '#FF7A2E', { x: v * 0.62, y: 1.09, z: 2.79, rx: Math.PI / 2 + 0.25 }),
        pezzo(cil(0.08, 0.08, 0.6, 6), '#1B1026', { x: v * 0.85, y: 1.5, z: 2.1 }), pezzo(scatola(0.14, 0.7, 0.95, 0.06), scuro, { x: v * 1.5, y: 1.85, z: 2.2 }),
        pezzo(palla(0.24, 10), '#FFF3B8', { x: v * 0.72, y: 0.82, z: -2.25 }), pezzo(scatola(0.4, 0.22, 0.12, 0.05), '#FF3B4E', { x: v * 0.55, y: 1.35, z: 2.14 }),
        pezzo(cil(0.09, 0.09, 1.3, 6), '#9AA0B8', { x: v * 1.1, y: 0.55, z: -1.45, rz: Math.PI / 2 }), pezzo(palla(0.25, 8), '#fff', { x: v * 0.42, y: 1.7, z: -0.95 }),
      ]),
      pezzo(scatola(3.05, 0.16, 0.95, 0.07), colore, { y: 1.85, z: 2.2 }), pezzo(scatola(1, 0.18, 0.97, 0.05), '#fff', { y: 1.855, z: 2.2 }),
      pezzo(scatola(2.7, 0.34, 0.42, 0.16), righe('#fff', '#E3291B', 0.45, (x, y) => x + y + 9), { y: 0.5, z: -2.55 }), pezzo(scatola(2.5, 0.34, 0.36, 0.15), '#2B2145', { y: 0.55, z: 2.2 }),
      pezzo(cil(0.48, 0.48, 0.08, 20), '#fff', { y: 1.08, z: -1.65, rx: 0.3 }), pezzo(cil(0.3, 0.3, 0.1, 5), scuro, { y: 1.1, z: -1.66, rx: 0.3 }),
      pezzo(toro(0.38, 0.08, 16, 6), '#1B1026', { y: 1.62, z: -1.05, rx: -0.8 }), pezzo(cil(0.06, 0.06, 0.9, 6), '#9AA0B8', { y: 1.35, z: -1.25, rx: -0.6 }),
      pezzo(scatola(1.5, 0.8, 0.3, 0.14), '#2B2145', { y: 1.5, z: 1.3 }),
      ...PILOTI3[pilota]().map((p) => { p.scale(1.12, 1.12, 1.12); p.translate(0, 1.25, 0.15); return p; }),
    ];
    return unisci(g);
  }
  function ruota(r, w, colore) {
    const menta = (x, y, z) => (Math.floor((Math.atan2(z, x) / 6.283 + Math.hypot(x, z) * 0.35) * 6 + 30) % 2 ? colore : '#fff');
    return unisci([pezzo(tornio([[r * 0.55, -w / 2], [r * 0.86, -w / 2], [r, -w * 0.3], [r, w * 0.3], [r * 0.86, w / 2], [r * 0.55, w / 2]], 20), (x, y, z) => (Math.floor(Math.atan2(z, x) * 20 / 6.283 + 30) % 2 ? '#1E1730' : '#352C4C'), { rz: Math.PI / 2 }), ...[-1, 1].map((v) => pezzo(new T.RingGeometry(0.01, r * 0.62, 18, 4).rotateX(-Math.PI / 2), menta, { x: v * w * 0.46, rz: -v * Math.PI / 2 }))]);
  }

  // ---------- trame disegnate ----------
  function trama(w, h, disegna, ripeti) {
    const t = document.createElement('canvas'); t.width = w; t.height = h; disegna(t.getContext('2d'), w, h);
    const x = new T.CanvasTexture(t); x.colorSpace = T.SRGBColorSpace; x.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); if (ripeti) x.wrapS = x.wrapT = T.RepeatWrapping;
    return x;
  }
  const TRAME = {
    asfalto: (c, w, h) => {
      c.fillStyle = '#B9B2D6'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 5200; i++) { c.fillStyle = ['#A79FCB', '#C9C3E4', '#9A91C2', '#D8D3EE'][i % 4]; const r = 1 + caso(i) * 2.4; c.fillRect(caso(i * 3.1) * w, caso(i * 7.7) * h, r, r * 1.6); }
      for (const x of [0.17, 0.33, 0.67, 0.83]) { const g = c.createLinearGradient(w * (x - 0.05), 0, w * (x + 0.05), 0); g.addColorStop(0, '#6A5F9A00'); g.addColorStop(0.5, '#6A5F9A55'); g.addColorStop(1, '#6A5F9A00'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
      c.fillStyle = '#FFFFFF'; c.fillRect(w * 0.022, 0, w * 0.016, h); c.fillRect(w * 0.962, 0, w * 0.016, h); c.fillRect(w * 0.493, h * 0.05, w * 0.014, h * 0.42);
      for (let i = 0; i < 46; i++) { c.fillStyle = '#FFFFFFCC'; c.beginPath(); c.arc((i % 2 ? 0.94 + caso(i) * 0.06 : caso(i) * 0.06) * w, caso(i + 50) * h, 2 + caso(i + 9) * 9, 0, 7); c.fill(); } // neve ai bordi
    },
    ghiaccio: (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#8FCBF5'); g.addColorStop(0.5, '#D8F3FF'); g.addColorStop(1, '#8FCBF5'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#FFFFFFCC'; for (let i = 0; i < 20; i++) { c.lineWidth = 1 + caso(i) * 2.5; let x = caso(i * 2) * w, y = caso(i * 5) * h; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 5; j++) c.lineTo((x += (caso(i * 9 + j) - 0.5) * 110), (y += (caso(i * 4 + j) - 0.3) * 80)); c.stroke(); }
      c.fillStyle = '#fff'; c.fillRect(w * 0.02, 0, w * 0.02, h); c.fillRect(w * 0.96, 0, w * 0.02, h);
    },
    wafer: (c, w, h) => {
      c.fillStyle = '#E2A75C'; c.fillRect(0, 0, w, h); const n = 8, q = w / n;
      for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) { const a = x * q, b = y * h / n, k = h / n; c.fillStyle = '#B97834'; c.fillRect(a + 7, b + 7, q - 14, k - 14); c.fillStyle = '#CF8F45'; c.fillRect(a + 13, b + 13, q - 20, k - 20); c.fillStyle = '#F5C985'; c.fillRect(a + 3, b + 3, q - 6, 4); c.fillRect(a + 3, b + 3, 4, k - 6); }
      c.fillStyle = '#FFF6E0'; c.fillRect(w * 0.49, h * 0.05, w * 0.02, h * 0.42);
    },
    ombra: (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#1B0F40C0'); g.addColorStop(0.55, '#1B0F4088'); g.addColorStop(1, '#1B0F4000'); c.fillStyle = g; c.fillRect(0, 0, w, w); },
    alone: (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.25, '#FFFFFF66'); g.addColorStop(1, '#FFFFFF00'); c.fillStyle = g; c.fillRect(0, 0, w, w); },
    turbo: (c, w, h) => { c.fillStyle = '#FF5A2E'; c.fillRect(0, 0, w, h); c.fillStyle = '#FFE27A'; for (const y of [0, 0.5]) { c.beginPath(); c.moveTo(0, h * (y + 0.42)); c.lineTo(w / 2, h * (y + 0.04)); c.lineTo(w, h * (y + 0.42)); c.lineTo(w, h * (y + 0.24)); c.lineTo(w / 2, h * (y - 0.14)); c.lineTo(0, h * (y + 0.24)); c.fill(); } c.fillStyle = '#fff'; c.fillRect(0, 0, w * 0.05, h); c.fillRect(w * 0.95, 0, w * 0.05, h); },
    striscione: (c, w, h) => { c.fillStyle = '#D81F2A'; c.fillRect(0, 0, w, h); c.fillStyle = '#FFCB2E'; c.fillRect(0, 0, w, h * 0.07); c.fillRect(0, h * 0.93, w, h * 0.07); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `800 ${h * 0.27}px Titoli, sans-serif`; c.fillText('GRAN PREMIO', w / 2, h * 0.4); c.font = `800 ${h * 0.4}px Titoli, sans-serif`; c.fillText('PANETTONE', w / 2, h * 0.82); },
  };

  // un nastro lungo la pista: profilo = [[lato, su], …] da sinistra a destra; tinta(z, colonna) colora ogni quadretto
  function nastro(z0, z1, passo, profilo, { tinta, uv = 0, sposta } = {}) {
    const file = Math.max(1, Math.round((z1 - z0) / passo)), m = profilo.length, pos = [], uvs = [], idx = [];
    for (let i = 0; i <= file; i++) { const z = z0 + (z1 - z0) * i / file; profilo.forEach(([a, b], j) => { const [da, db] = sposta ? sposta(z, j) : [0, 0], o = posa(z, a + da, b + db); pos.push(o.p.x, o.p.y, o.p.z); uvs.push(j / (m - 1), uv ? z / uv : 0); }); }
    for (let i = 0; i < file; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, c = a + m; idx.push(a, a + 1, c, a + 1, c + 1, c); }
    let g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uvs), 2)); g.setIndex(idx); g.computeVertexNormals();
    if (tinta) {
      g = g.toNonIndexed(); const n = g.attributes.position.count, col = new Float32Array(n * 3), t = new T.Color();
      for (let q = 0; q < n / 6; q++) { t.set(tinta(z0 + (z1 - z0) * (Math.floor(q / (m - 1)) + 0.5) / file, q % (m - 1))); for (let j = 0; j < 6; j++) t.toArray(col, (q * 6 + j) * 3); }
      g.setAttribute('color', new T.BufferAttribute(col, 3));
    }
    return g;
  }

  // ---------- si costruisce il mondo ----------
  const CORDOLI = { paese: ['#E2447A', '#fff'], bosco: ['#19B7B0', '#fff'], grotta: ['#fff', '#5B7FD0'], neve: ['#8A3FD1', '#fff'], lago: ['#7A3B1D', '#FFF1D6'], panna: ['#FF7A2E', '#fff'] };
  const VELO = { paese: '#A79BE0', bosco: '#8FA0E0', grotta: '#FFFFFF', neve: '#A79BE0', lago: '#FFFFFF', panna: '#D09BE8' };
  const velo = (z) => { // il colore dell’asfalto sfuma da una zona all’altra
    const c = new T.Color(0, 0, 0), t = new T.Color(); for (let d = -6; d <= 6; d++) { const s = VELO[PISTA.segmento(z + d * 5).zona]; t.set(s === '#FFFFFF' ? '#A79BE0' : s); c.r += t.r / 13; c.g += t.g / 13; c.b += t.b / 13; } return c;
  };
  function costruisci() {
    traccia();
    scena = new T.Scene(); scena.fog = new T.Fog('#E9A2C4', 170, 760);
    cam = new T.PerspectiveCamera(60, 1, 0.5, 1900);
    scena.add(new T.HemisphereLight('#E4DBFF', '#E7A6C8', 2.1));
    const sole = new T.DirectionalLight('#FFE2B8', 2.3); sole.position.set(-0.6, 0.75, 0.55); scena.add(sole);
    const M = {
      opaco: new T.MeshLambertMaterial({ vertexColors: true }), lucido: new T.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: '#8878A8' }), luce: new T.MeshBasicMaterial({ vertexColors: true }),
      due: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), gelo: new T.MeshLambertMaterial({ vertexColors: true, emissive: '#2F63C8' }), volta: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: '#1C3A9A' }),
      strada: Object.fromEntries(['asfalto', 'ghiaccio', 'wafer'].map((k) => [k, new (k === 'ghiaccio' ? T.MeshPhongMaterial : T.MeshLambertMaterial)({ map: trama(512, 512, TRAME[k], true), vertexColors: true })])),
      ombra: new T.MeshBasicMaterial({ map: trama(64, 64, TRAME.ombra), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    };
    M.strada.ghiaccio.shininess = 90;
    V = { M, vivi: [], kart: new Map(), visti: new Map(), scoppi: 0 };
    const fermo = (g, m) => { const x = new T.Mesh(g, m); x.matrixAutoUpdate = false; scena.add(x); return x; };

    // strada, cordoli, spalle innevate: a pezzi per zona, così si disegna solo quel che si vede
    let i0 = 0;
    while (i0 < N) {
      const zona = PISTA.segmenti[i0].zona; let i1 = i0;
      while (i1 < N && PISTA.segmenti[i1].zona === zona && i1 - i0 < 40) i1++;
      const a = i0 * L, b = i1 * L, tipo = zona === 'grotta' ? 'ghiaccio' : zona === 'lago' ? 'wafer' : 'asfalto', cord = CORDOLI[zona];
      fermo(nastro(a, b, 2, [[-8, 0], [-4, 0], [0, 0], [4, 0], [8, 0]], { uv: 16, tinta: tipo === 'asfalto' ? velo : () => '#fff' }), M.strada[tipo]);
      for (const v of [-1, 1]) { const p = [[8, 0], [8.05, 0.2], [8.95, 0.24], [9.1, -0.1]].map(([x, y]) => [x * v, y]); fermo(nastro(a, b, 2, v > 0 ? p : p.reverse(), { tinta: (z) => cord[Math.floor(z / 6) % 2] }), M.lucido); }
      if (zona === 'lago') {
        fermo(nastro(a, b, 4, [[9.1, 0.05], [9.2, -1.5], [-9.2, -1.5], [-9.1, 0.05]], { tinta: (z, j) => (j === 1 ? '#8A4A20' : ['#E0A55E', '#C98544'][Math.floor(z / 4) % 2]) }), M.due);
      } else {
        const neve = new T.Color(...COLORE_ZONA[zona]).getStyle();
        if (zona !== 'grotta') for (const v of [-1, 1]) { const p = SPALLA.map(([x, y]) => [x * v, y]); fermo(nastro(a, b, 4, v > 0 ? p : p.reverse(), { tinta: () => neve }), M.opaco); }
      }
      i0 = i1;
    }

    // la grotta di ghiaccio: volta interna sfaccettata, monte di neve fuori, due bocche
    const g0 = PISTA.segmenti.findIndex((s) => s.zona === 'grotta') * L; let g1 = g0; while (PISTA.segmento(g1).zona === 'grotta') g1 += L;
    const arco = (r, h, n, giu = -1) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [-Math.cos(a) * r, giu + Math.sin(a) ** 0.75 * h]; });
    const mosso = (k) => (z, j) => { const n = Math.round(z / 8) % 97 * 13 + j * 7; return [(caso(n) - 0.5) * k, (caso(n + 3) - 0.5) * k]; };
    const volta = nastro(g0, g1, 8, arco(16.5, 16, 12), { sposta: (z, j) => (z <= g0 + 1 || z >= g1 - 1 || j === 0 || j === 12 ? [0, 0] : mosso(2.6)(z, j)), tinta: (z, j) => ['#3F7BE0', '#4C8CEC', '#5C9DF5', '#6A8AF0', '#4A7FE6', '#7C7BEA'][Math.floor(caso(z * 1.3 + j * 17) * 6)] });
    volta.computeVertexNormals(); fermo(volta, M.volta);
    fermo(nastro(g0, g1, 4, [[-16.6, -0.3], [-12, -0.05], [-9.05, 0]], { tinta: (z) => (Math.floor(z / 4) % 2 ? '#8FC4F5' : '#9DD0FA') }), M.opaco); fermo(nastro(g0, g1, 4, [[9.05, 0], [12, -0.05], [16.6, -0.3]], { tinta: (z) => (Math.floor(z / 4) % 2 ? '#8FC4F5' : '#9DD0FA') }), M.opaco);
    fermo(nastro(g0, g1, 8, arco(34, 27, 14, -4), { sposta: (z, j) => (z <= g0 + 1 || z >= g1 - 1 || j < 2 || j > 12 ? [0, 0] : mosso(4)(z, j)), tinta: (z, j) => (caso(z + j * 5) > 0.35 ? '#F3F6FF' : '#DDE6FF') }), M.due);
    for (const [z, v] of [[g0, 1], [g1, -1]]) {
      const s = new T.Shape(arco(34, 27, 14, -4).map((p) => new T.Vector2(...p))); s.holes.push(new T.Path(arco(16.5, 16, 12).reverse().map((p) => new T.Vector2(...p))));
      const ghiaccioli = []; for (let i = 1; i < 12; i++) { const a = Math.PI * i / 12, h = 1.6 + caso(i + z) * 3; ghiaccioli.push(pezzo(cono(0.7, h, 6), ['#fff', '#9FD4FF'], { x: -Math.cos(a) * 16, y: -1 + Math.sin(a) ** 0.75 * 16 - h * 0.4, z: v * 0.6, rx: Math.PI })); }
      const anello = tubo(arco(16.7, 16.2, 12).map(([x, y]) => [x, y, v * 0.4]), 1, 50, 8);
      const bocca = unisci([pezzo(new T.ShapeGeometry(s), ['#C9D8FA', '#FFFFFF']), pezzo(anello, righe('#fff', '#E3291B', 2.4, (x, y) => Math.atan2(y, x) * 14 + 60)), ...ghiaccioli]);
      bocca.applyMatrix4(base(posa(z))); fermo(bocca, M.due);
    }

    // colline e lago
    const passo = 11, m = 210, x0 = Math.min(...PX) - m, z0 = Math.min(...PZ) - m, nx = Math.ceil((Math.max(...PX) + m - x0) / passo), nz = Math.ceil((Math.max(...PZ) + m - z0) / passo);
    const pos = [], col = [], idx = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * passo, z = z0 + j * passo, s = suolo(x, z), riva = 1 - morbido(ACQUA - 1, ACQUA + 3, s.y); pos.push(x, s.y, z); const c = new T.Color(...s.col.map((k, q) => mix(k * (0.93 + 0.07 * caso(i * 31 + j)), [0.55, 0.3, 0.18][q], riva * Math.min(1, s.l * 2)))); c.convertSRGBToLinear(); col.push(c.r, c.g, c.b); if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } }
    const terra = new T.BufferGeometry(); terra.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); terra.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3)); terra.setIndex(idx); terra.computeVertexNormals(); fermo(terra, M.opaco);
    const cioc = new T.MeshPhongMaterial({ color: '#6B2F14', shininess: 110, specular: '#FFB98A' });
    cioc.onBeforeCompile = (s) => { s.uniforms.ora = V.ora; s.vertexShader = 'uniform float ora;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(0.09*cos(position.x*.11+ora)+.05*cos(position.y*.2-ora*1.3),.09*sin(position.y*.13+ora*.8),1.));'); };
    V.ora = { value: 0 };
    const lago = new T.Mesh(new T.PlaneGeometry(nx * passo, nz * passo, 90, 70), cioc); lago.rotation.x = -Math.PI / 2; lago.position.set(cx, ACQUA, cz); scena.add(lago);

    // montagne di zucchero all’orizzonte
    const monti3 = []; for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283 + caso(i) * 0.12, d = 820 + caso(i + 5) * 170, h = 150 + caso(i + 9) * 170, r = h * (0.75 + caso(i + 2) * 0.3), x = cx + Math.cos(a) * d * 1.1, z = cz + Math.sin(a) * d; monti3.push(pezzo(cono(r, h, 7), i % 2 ? ['#E88FB4', '#8E5BC0'] : ['#DF86B8', '#7A4DB4'], { x, y: h / 2 - 25, z, ry: caso(i) * 6 }), pezzo(cono(r * 0.42, h * 0.42, 7), ['#FFD6E6', '#FFFFFF'], { x, y: h - 25 - h * 0.2, z, ry: caso(i) * 6 })); }
    const mm = new T.MeshLambertMaterial({ vertexColors: true, fog: false, flatShading: true }); fermo(unisci(monti3), mm);

    // il cielo: tramonto, stelle, aurora e una luna di biscotto
    const cielo3 = new T.Mesh(new T.SphereGeometry(1500, 32, 18), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { ora: V.ora },
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `precision highp float;varying vec3 d;uniform float ora;
        float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
        void main(){vec3 v=normalize(d);float y=v.y;
          vec3 c=mix(vec3(1.,.72,.62),vec3(.95,.45,.62),smoothstep(-.02,.14,y));c=mix(c,vec3(.47,.22,.68),smoothstep(.1,.36,y));c=mix(c,vec3(.12,.09,.36),smoothstep(.3,.85,y));
          vec3 q=floor(v*130.);float s=h(q);vec3 f=fract(v*130.)-.5;if(s>.9925)c+=smoothstep(.34,.0,length(f))*(.55+.45*sin(ora*2.+s*4000.))*smoothstep(.12,.4,y);
          float a=atan(v.z,v.x);float o=y-.34-.07*sin(a*3.+ora*.12)-.03*sin(a*9.-ora*.2);float au=smoothstep(-.01,.03,o)*smoothstep(.3,.02,o)*(.55+.45*sin(a*46.+sin(a*7.+ora*.3)*4.));
          c+=au*mix(vec3(.1,.75,.55),vec3(.55,.25,.8),clamp(o*5.,0.,1.))*.5;
          vec3 l=normalize(vec3(.62,.42,-.66));float m=dot(v,l);c+=vec3(1.,.8,.5)*pow(max(m,0.),60.)*.35;
          if(m>.9955){vec3 e=normalize(cross(l,vec3(0.,1.,0.)));vec2 u=vec2(dot(v,e),dot(v,cross(e,l)))/.095;vec3 b=vec3(1.,.92,.7);
            for(int i=0;i<5;i++){float k=float(i);vec2 z=vec2(cos(k*2.4),sin(k*2.4))*(.25+.1*k);if(length(u-z)<.1+.025*mod(k,3.))b=vec3(.78,.55,.32);}c=mix(c,b,smoothstep(.9955,.9959,m));}
          gl_FragColor=vec4(c,1.);}`,
    }));
    cielo3.renderOrder = -10; cielo3.frustumCulled = false; scena.add(cielo3); V.cielo = cielo3;

    // tutto quello che sta ai lati, raggruppato per tipo e per tratto di pista
    const posti = new Map(), ombre = [], aloni = [];
    const metti = (tipo, matrice, i, grande = 1, ombra = 0) => { const k = tipo + '|' + Math.floor(i / (telefono ? 47 : 70)); if (!posti.has(k)) posti.set(k, []); posti.get(k).push(matrice); if (ombra) { const p = new T.Vector3().setFromMatrixPosition(matrice); ombre.push([p, ombra * grande]); } };
    const OMBRE = { casa0: 8, casa1: 8, casa2: 8, albero: 5, zucchero: 3, pinguino: 1.5, bastone: 2.4, cristallo: 3.4, panna: 5, pallina: 4.4, doni: 4.6, lampione: 1.6 };
    const piazza = (tipo, z, lato, su, grande, verso, i) => { const o = posa(z, lato); o.p.y += su; const a = new T.Vector3(Math.cos(verso), 0, Math.sin(verso)), u = new T.Vector3(0, 1, 0), r = new T.Vector3().crossVectors(u, a); metti(tipo, new T.Matrix4().makeBasis(r, u, a).scale(new T.Vector3(grande, grande, grande)).setPosition(o.p), i, grande, OMBRE[tipo]); return o.p; };
    PISTA.segmenti.forEach((s, i) => {
      const z = i * L, a = PA[i];
      for (const o of s.cose) {
        const lato = o.x * LARGA, segno = Math.sign(o.x), cartello = o.tipo === 'destra' || o.tipo === 'sinistra', acqua = o.tipo === 'marsh';
        // il davanti (+z) guarda la strada; i cartelli guardano chi arriva
        const verso = cartello ? a + Math.PI : o.tipo === 'biscotto' || o.tipo === 'lampione' || o.tipo === 'pinguino' || o.tipo.startsWith('casa') ? a - segno * Math.PI / 2 : o.tipo === 'bastone' ? a + (segno < 0 ? -1 : 1) * 0 + (segno < 0 ? Math.PI : 0) : a + caso(i) * 6;
        const su = acqua ? ACQUA - PY[i] : o.tipo === 'biscotto' || s.zona === 'grotta' ? -0.1 : altoLato(z, lato) - 0.15;
        const p = piazza(o.tipo, z, o.tipo === 'biscotto' ? segno * 9.3 : s.zona === 'grotta' ? segno * 13.2 : lato, su, o.tipo === 'bastone' || o.tipo === 'biscotto' || cartello ? 1 : o.grande, verso, i);
        if (o.tipo === 'lampione') aloni.push([p.x, p.y + 6.3, p.z, 0.75, 0.5, 0.2]);
      }
      if (s.zona === 'lago' && i % 7 === 0) for (const v of [-7, 7]) piazza('pilone', z, v, -1.2, 1, a, i);
      if (s.zona === 'paese' && i % 8 === 4) for (let q = 0; q <= 14; q++) { const t = q / 14 * 2 - 1, o = posa(z, t * 10.8, 6.4 + t * t * 3); const c = [[1, 0.35, 0.45], [1, 0.85, 0.35], [0.4, 1, 0.85], [1, 0.55, 0.8]][q % 4]; aloni.push([o.p.x, o.p.y, o.p.z, ...c, 1]); }
      if (s.zona === 'grotta' && i % 3 === 0) for (const v of [-1, 1]) { const o = posa(z, v * 12.5, 9.2); aloni.push([o.p.x, o.p.y, o.p.z, ...[[1, 0.8, 0.4], [1, 0.5, 0.8], [0.45, 1, 0.9]][(i / 3) % 3], 1]); }
    });

    // il bosco sulle colline
    const alberi = telefono ? 230 : 430;
    // luoghi speciali: i punti più lontani dalla strada dentro il circuito
    const lontano = (evita) => { let meglio = null; for (let i = 0; i < 900; i++) { const x = mix(Math.min(...PX), Math.max(...PX), caso(i * 2 + 1)), z = mix(Math.min(...PZ), Math.max(...PZ), caso(i * 2 + 2)), s = suolo(x, z); if (s.l > 0.25 || !dentro(x, z) || evita.some((e) => Math.hypot(e.x - x, e.z - z) < 150)) continue; if (!meglio || s.d > meglio.d) meglio = { x, z, y: s.y, d: s.d }; } return meglio; };
    const dentro = (x, z) => { let d = false; for (let i = 0, j = N - 1; i < N; j = i++) if ((PZ[i] > z) !== (PZ[j] > z) && x < (PX[j] - PX[i]) * (z - PZ[i]) / (PZ[j] - PZ[i]) + PX[i]) d = !d; return d; };
    const speciali = []; for (let i = 0; i < 3; i++) { const p = lontano(speciali); if (p) speciali.push(p); }
    for (let i = 0, fatti = 0; i < 4000 && fatti < alberi; i++) { const x = mix(x0 + 30, x0 + nx * passo - 30, caso(i + 0.3)), z = mix(z0 + 30, z0 + nz * passo - 30, caso(i + 0.7)), s = suolo(x, z); if (s.d < 34 || s.d > 190 || s.y < ACQUA + 2 || speciali.some((e) => Math.hypot(e.x - x, e.z - z) < 42)) continue; const k = 0.8 + caso(i) * 0.9; fatti++; metti('pino', new T.Matrix4().makeRotationY(caso(i) * 6).scale(new T.Vector3(k, k * (0.9 + caso(i + 1) * 0.4), k)).setPosition(x, s.y - 0.5, z), s.i, k, 4); }

    const forme = new Map(); dett = telefono ? 0.62 : 0.8;
    for (const [k, lista] of posti) {
      const tipo = k.split('|')[0];
      if (!forme.has(tipo)) { const [a, b] = COSTRUISCI[tipo](); forme.set(tipo, [unisci(a), b.length ? unisci(b) : null]); }
      forme.get(tipo).forEach((g, q) => {
        if (!g) return; let mat = q ? M.luce : tipo === 'cristallo' ? M.gelo : ['pallina', 'bastone', 'zucchero', 'marsh'].includes(tipo) ? M.lucido : M.opaco;
        if (tipo === 'pinguino') mat = V.tifo ||= Object.assign(new T.MeshLambertMaterial({ vertexColors: true }), { onBeforeCompile: (s) => { s.uniforms.ora = V.ora; s.vertexShader = 'uniform float ora;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=vec3(position);float fz=instanceMatrix[3].x+instanceMatrix[3].z;transformed.y+=abs(sin(ora*6.5+fz))*.75;transformed.x+=sin(ora*6.5+fz)*position.y*.1;'); } }); // i tifosi saltano
        const im = new T.InstancedMesh(g, mat, lista.length); lista.forEach((x, n) => im.setMatrixAt(n, x)); im.computeBoundingSphere(); im.boundingSphere.radius += 3; scena.add(im);
      });
    }
    dett = telefono ? 0.8 : 1;
    const disco = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), om = new T.InstancedMesh(disco, M.ombra, ombre.length);
    ombre.forEach(([p, r], i) => om.setMatrixAt(i, new T.Matrix4().makeScale(r, 1, r).setPosition(p.x + r * 0.15, p.y + 0.28, p.z - r * 0.12))); om.frustumCulled = false; om.renderOrder = 1; scena.add(om);

    // il grande albero, la ruota panoramica e il pupazzo gigante
    const [A, B, C] = speciali;
    if (A) { const parti = [pezzo(cil(6, 8, 16, 12), '#6B3E20', { y: 6 })], luci = []; for (let i = 0; i < 6; i++) { const r = 34 - i * 5.4, y = 24 + i * 13; parti.push(pezzo(cono(r, 26, 16), ['#0B5F48', '#1FBE83'], { y }), pezzo(cono(r * 0.55, 14.2, 16), '#fff', { y: y + 6.2 })); for (let j = 0; j < 14 - i; j++) { const g = j * 6.283 / (14 - i) + i, px = Math.cos(g) * r * 0.9, pz = Math.sin(g) * r * 0.9, k = (i + j) % 4; luci.push(pezzo(palla(1.7, 9), ['#FFE27A', '#FF5A7F', '#7CFFE0', '#FFA23E'][k], { x: px, y: y - 11, z: pz })); aloni.push([A.x + px, A.y + y - 11, A.z + pz, ...[[1, 0.85, 0.4], [1, 0.3, 0.45], [0.4, 1, 0.85], [1, 0.6, 0.25]][k], 3.4]); } } const st = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 3.6 : 8.5; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } luci.push(pezzo(new T.ExtrudeGeometry(st, { depth: 1.6, bevelSize: 0.8, bevelThickness: 0.8, bevelSegments: 1 }), '#FFE27A', { y: 107 })); aloni.push([A.x, A.y + 107, A.z, 1, 0.85, 0.4, 11]); for (const [p, mt] of [[parti, M.opaco], [luci, M.luce]]) { const g = unisci(p); g.translate(A.x, A.y - 2, A.z); fermo(g, mt); } }
    if (B) {
      const ruotona = [pezzo(toro(30, 0.9, 48, 7), righe('#fff', '#E3291B', 5, (x, y) => Math.atan2(y, x) * 30 + 200), { z: 3 }), pezzo(toro(30, 0.9, 48, 7), righe('#fff', '#E3291B', 5, (x, y) => Math.atan2(y, x) * 30 + 200), { z: -3 }), pezzo(cil(3, 3, 8, 16), '#FFCB2E', { rx: Math.PI / 2 }), ...Array.from({ length: 12 }, (_, i) => pezzo(cil(0.35, 0.35, 60, 6), '#FFF1D6', { rz: i * Math.PI / 12, z: i % 2 ? 3 : -3 }))];
      const g = new T.Mesh(unisci(ruotona), M.lucido), casa3 = new T.InstancedMesh(unisci([pezzo(tornio([[0, 4], [2, 3.2], [2.6, 0.4], [2.3, -1.6], [0, -2]], 14), ['#fff', '#FFFFFF']), pezzo(cil(2.7, 2.7, 0.5, 14), '#FFCB2E', { y: 0.2 })]), new T.MeshPhongMaterial({ vertexColors: true, shininess: 60 }), 12);
      const tinte = ['#E3291B', '#FFCB2E', '#19B7B0', '#FF7EB6', '#8A3FD1', '#9BD21F']; for (let i = 0; i < 12; i++) casa3.setColorAt(i, new T.Color(tinte[i % 6]));
      const gr = new T.Group(); gr.position.set(B.x, B.y + 36, B.z); gr.lookAt(cx, B.y + 36, cz + 1); gr.add(g, casa3); scena.add(gr); casa3.frustumCulled = false;
      const gambe = unisci([-1, 1].flatMap((v) => [-1, 1].map((w) => pezzo(cil(0.8, 1.3, 42, 8), '#8A3FD1', { x: v * 9, y: -18, z: w * 5, rz: v * 0.45 })))); gr.add(new T.Mesh(gambe, M.opaco));
      V.vivi.push((t) => { g.rotation.z = t * 0.12; for (let i = 0; i < 12; i++) { const a = t * 0.12 + i * Math.PI / 6; casa3.setMatrixAt(i, new T.Matrix4().makeTranslation(Math.cos(a) * 30, Math.sin(a) * 30 - 2, 0)); } casa3.instanceMatrix.needsUpdate = true; });
    }
    if (C) { const g = unisci([pezzo(palla(16, 20), ['#C9D8FA', '#fff'], { y: 11 }), pezzo(palla(11.5, 20), ['#C9D8FA', '#fff'], { y: 31 }), pezzo(palla(8.4, 20), ['#D5E1FF', '#fff'], { y: 46 }), pezzo(cono(1.5, 8, 10), '#FF8A2E', { y: 46, z: 11, rx: Math.PI / 2 }), pezzo(toro(8, 2, 24, 8), '#E3291B', { y: 39.5, rx: Math.PI / 2 }), pezzo(cil(6, 6.4, 10, 18), '#2B2145', { y: 57 }), pezzo(cil(10, 10, 1.4, 20), '#2B2145', { y: 52.5 }), pezzo(cil(6.5, 6.5, 2, 18), '#E3291B', { y: 54 }), ...[-1, 1].map((v) => pezzo(palla(1.3, 10), '#1B1026', { x: v * 3, y: 48, z: 7.4 })), ...[24, 30, 36].map((y) => pezzo(palla(1.2, 9), '#1B1026', { y, z: y === 24 ? 11 : 11.2 }))]); g.lookAt(new T.Vector3(cx - C.x, 0, cz - C.z + 0.1)); g.translate(C.x, C.y - 3, C.z); fermo(g, M.opaco); }

    // il castello di marzapane, fuori dal paese
    { const o = posa(26 * L, -78), s = suolo(o.p.x, o.p.z), torre = (x, z, r, h, c) => [pezzo(cil(r, r * 1.05, h, 14), ['#D98A4B', '#F0B070'], { x, y: h / 2, z }), pezzo(cil(r * 1.2, r * 1.1, 2, 14), '#fff', { x, y: h, z }), pezzo(cono(r * 1.35, r * 2.8, 14), c, { x, y: h + r * 1.4 + 1, z }), pezzo(cono(r * 0.6, r * 1.25, 14), '#fff', { x, y: h + r * 2.25 + 1, z }), pezzo(palla(r * 0.24, 8), '#FFE27A', { x, y: h + r * 3, z })], luci = [];
      const g = [pezzo(scatola(34, 20, 18, 1), ['#D98A4B', '#F0B070'], { y: 10 }), ...torre(-17, 8, 6, 30, '#E2447A'), ...torre(17, 8, 6, 30, '#8A3FD1'), ...torre(0, -2, 8, 44, '#E3291B'), ...torre(-17, -9, 5, 24, '#19B7B0'), ...torre(17, -9, 5, 24, '#FFB400'), ...Array.from({ length: 8 }, (_, i) => pezzo(scatola(2.6, 3, 2.6, 0.4), '#fff', { x: -14 + i * 4, y: 21, z: 8 })), pezzo(tornio([[4.4, 0], [4.4, 1.4]], 20), '#fff', { y: 7, z: 9, rx: Math.PI / 2 }), pezzo(scatola(8, 10, 1, 0.4), '#7A3B1D', { y: 5, z: 9.2 })];
      for (const [x, y, z] of [[-17, 18, 13.8], [17, 18, 13.8], [0, 28, 5.8], [0, 36, 5.8], [-9, 13, 9], [9, 13, 9]]) luci.push(pezzo(scatola(2, 3.4, 0.6, 0.3), ['#FFB43A', '#FFF0A0'], { x, y, z }));
      const mt = new T.Matrix4().makeRotationY(-PA[26]).setPosition(o.p.x, s.y - 1.5, o.p.z); [[g, M.opaco], [luci, M.luce]].forEach(([p, q]) => fermo(unisci(p).applyMatrix4(mt), q)); }

    // arrivo: arco, striscione e scacchi
    const sc = nastro(0, 8, 2, Array.from({ length: 11 }, (_, i) => [-8 + i * 1.6, 0.04]), { tinta: (z, j) => ((Math.floor(z / 2) + j) % 2 ? '#1B1026' : '#fff') }); fermo(sc, M.opaco);
    const arcoG = unisci([...[-1, 1].flatMap((v) => [pezzo(cil(0.9, 1.1, 13, 14), righe('#fff', '#12894F', 1.7, (x, y, z) => y + Math.atan2(z, x) * 0.6 + 40), { x: v * 10.6, y: 6.5 }), pezzo(palla(1.5, 12), '#FFCB2E', { x: v * 10.6, y: 13.8 }), pezzo(palla(2.2, 10), '#fff', { x: v * 10.6, s: [1, 0.5, 1] }), ...fiocco(v * 10.6, 9, 1.1, 2.6)]), ...Array.from({ length: 12 }, (_, i) => pezzo(palla(1.15, 9), '#fff', { x: -9.4 + i * 1.7, y: 13.1, s: [1.1, 0.6, 0.9] }))]); arcoG.applyMatrix4(base(posa(0))); fermo(arcoG, M.lucido);
    const str = trama(1024, 224, TRAME.striscione), telo = new T.MeshBasicMaterial({ map: str }); for (const v of [0, Math.PI]) { const g = new T.PlaneGeometry(20, 4.4); g.rotateY(v); g.translate(0, 10.9, v ? -0.25 : 0.25); g.applyMatrix4(base(posa(0))); fermo(g, telo); }

    // strisce turbo e trampolini
    const tt = trama(128, 256, TRAME.turbo, true); V.turbo = tt; const mt = new T.MeshBasicMaterial({ map: tt, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const p of PISTA.SPINTE) { fermo(nastro(p.z, p.z + 16, 2, [[p.x * 8 - 2.6, 0.07], [p.x * 8 + 2.6, 0.07]], { uv: 8 }), mt); const o = posa(p.z + 8, p.x * 8, 1); aloni.push([o.p.x, o.p.y, o.p.z, 1, 0.5, 0.2, 4]); }
    for (const z of PISTA.SALTI) { const g = nastro(z, z + 5.5, 0.5, Array.from({ length: 13 }, (_, i) => [-8 + i * 16 / 12, 0.05]), { sposta: (q) => [0, PISTA.altezza(q)], tinta: (q, j) => (j % 2 ? '#fff' : '#E2447A') }); fermo(g, M.due); fermo(nastro(z + 5.45, z + 5.5, 0.05, [[-8, 0], [-8, 1.5], [8, 1.5], [8, 0]], { tinta: () => '#8A3FD1' }), M.due); for (const v of [-1, 1]) piazza(v < 0 ? 'zucchero' : 'zucchero', z, v * 10.6, 0, 0.8, PA[Math.floor(z / L)] + Math.PI, Math.floor(z / L)); }

    // luci e bagliori
    { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(aloni.flatMap((a) => a.slice(0, 3))), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(aloni.flatMap((a) => a.slice(3, 6))), 3)); g.setAttribute('grande', new T.BufferAttribute(new Float32Array(aloni.map((a) => a[6] ?? 3)), 1));
      V.schermo = { value: 700 };
      const p = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { tr: { value: trama(64, 64, TRAME.alone) }, alto: V.schermo, ora: V.ora }, vertexShader: 'attribute vec3 color;attribute float grande;uniform float alto;uniform float ora;varying vec3 c;void main(){vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(alto*.3,grande*alto*projectionMatrix[1][1]*.62/max(1.,-q.z));c=color*(.75+.25*sin(ora*4.+position.x*3.+position.z))*(grande>3.2?smoothstep(900.,300.,-q.z):smoothstep(260.,40.,-q.z))*.8;}', fragmentShader: 'uniform sampler2D tr;varying vec3 c;void main(){gl_FragColor=vec4(c*texture2D(tr,gl_PointCoord).a*.9,1.);}' })); p.frustumCulled = false; p.renderOrder = 5; scena.add(p); }

    // mongolfiere-pallina e la slitta che vola in tondo
    for (const [i, [x, y, z, c1, c2]] of [[-0.25, 95, 0.1, '#E3291B', '#FFCB2E'], [0.3, 120, -0.35, '#19B7B0', '#fff'], [0.1, 105, 0.42, '#FFCB2E', '#E2447A'], [-0.42, 135, -0.3, '#8A3FD1', '#FF9EC7']].entries()) { const g = new T.Mesh(unisci([pezzo(palla(12, 22), (a, b, c) => (Math.abs(b) < 2.6 ? c2 : Math.floor(Math.atan2(c, a) * 8 / 3.1416 + 30) % 2 ? c1 : new T.Color(c1).multiplyScalar(0.8).getStyle())), pezzo(cil(2.6, 2.6, 3, 12), '#FFCB2E', { y: 12.6 }), pezzo(scatola(5, 3.6, 5, 0.6), '#B4682F', { y: -19 }), ...[-2, 2].flatMap((a) => [-2, 2].map((b) => pezzo(cil(0.12, 0.12, 8, 4), '#fff', { x: a, y: -14, z: b })))]), M.lucido); g.position.set(cx + x * 760, y, cz + z * 520); scena.add(g); V.vivi.push((t) => { g.position.y = y + Math.sin(t * 0.5 + i) * 5; g.rotation.y = t * 0.1; }); }
    const renna = () => [pezzo(palla(0.7, 10), '#A8602A', { y: 1.5, s: [0.85, 0.85, 1.6] }), pezzo(palla(0.5, 10), '#B97038', { y: 2.5, z: -1.25, s: [0.9, 1, 1.15] }), pezzo(cil(0.25, 0.35, 1, 7), '#A8602A', { y: 2, z: -0.95, rx: -0.5 }), pezzo(palla(0.2, 8), '#FF2E3E', { y: 2.45, z: -1.85 }), ...[-1, 1].flatMap((v) => [pezzo(cil(0.1, 0.1, 1.4, 5), '#7A3B1D', { x: v * 0.35, y: 0.6, z: 0.75, rx: 0.3 }), pezzo(cil(0.1, 0.1, 1.4, 5), '#7A3B1D', { x: v * 0.35, y: 0.6, z: -0.75, rx: -0.3 }), pezzo(tubo([[v * 0.2, 2.9, -1.2], [v * 0.6, 3.5, -1.1], [v * 0.6, 4.1, -1.3]], 0.07, 8, 5), '#FFE2B0'), pezzo(tubo([[v * 0.5, 3.4, -1.1], [v * 1, 3.8, -1.2]], 0.06, 5, 5), '#FFE2B0')]), pezzo(toro(0.42, 0.12, 12, 5), '#E3291B', { y: 1.95, z: -0.85, rx: 1 })];
    V.renne = unisci([-1.1, 1.1].flatMap((x) => renna().map((g) => (g.translate(x, 0, -5.2), g))).concat([-0.9, 0.9].map((x) => pezzo(cil(0.05, 0.05, 3.6, 4), '#FFCB2E', { x, y: 1.4, z: -3.2, rx: Math.PI / 2 }))));
    { const g = new T.Mesh(unisci([...[0, 1, 2].flatMap((n) => [-1.2, 1.2].flatMap((x) => renna().map((q) => (q.translate(x, 0, -7 - n * 4), q)))), ...ARMI.slitta().map((q) => (q.scale(2.6, 2.6, 2.6), q.translate(0, 2, 0), q)), pezzo(palla(1.5, 10), '#8A4A20', { y: 4.2, z: 1.4 })]), M.opaco); g.scale.setScalar(2.2); scena.add(g); V.vivi.push((t) => { const a = t * 0.07; g.position.set(cx + Math.cos(a) * 330, 120 + Math.sin(a * 3) * 14, cz + Math.sin(a) * 250); g.rotation.y = -a - Math.PI; }); }

    // box: un cubo di vetro con la cornice di zucchero e dentro l’arma che gira
    const quanti = PISTA.DONI.length * 4, bordo = []; for (const a of [-1.25, 1.25]) for (const b of [-1.25, 1.25]) { const c = righe('#fff', '#FF4F8B', 0.42, (x, y) => y + 9); bordo.push(pezzo(cil(0.11, 0.11, 2.5, 6), c, { x: a, z: b }), pezzo(cil(0.11, 0.11, 2.5, 6), c, { x: a, y: b, rx: Math.PI / 2 }), pezzo(cil(0.11, 0.11, 2.5, 6), c, { y: a, z: b, rz: Math.PI / 2 })); for (const d of [-1.25, 1.25]) bordo.push(pezzo(palla(0.24, 6), '#FFCB2E', { x: a, y: b, z: d })); }
    bordo.push(...fiocco(0, 1.7, 0, 1.5, '#FFCB2E'));
    const copie = (g, mt) => { const x = new T.InstancedMesh(g, mt, quanti); x.frustumCulled = false; x.count = 0; scena.add(x); return x; };
    const arma = new T.MeshPhongMaterial({ vertexColors: true, shininess: 80, specular: '#8878A8', emissive: '#3A3044' });
    V.cornice = copie(unisci(bordo), M.lucido); V.dentro = Object.fromEntries(NEI_BOX.map((k) => [k, copie(unisci(ARMI[k]()), arma)]));
    V.vetro = copie(new T.BoxGeometry(2.4, 2.4, 2.4), new T.MeshPhongMaterial({ color: '#5FD0FF', emissive: '#4A2FD8', transparent: true, opacity: 0.3, shininess: 120, specular: '#fff', depthWrite: false })); V.vetro.renderOrder = 3;
    const sfuso = (k, n, s) => { const x = new T.InstancedMesh(V.dentro[k].geometry, M.lucido, n); x.frustumCulled = false; x.count = 0; x.userData.s = s; scena.add(x); return x; };
    V.carboni = sfuso('carbone', 40, 1.15); V.palle = sfuso('neve', 40, 1.25); V.petardi = sfuso('petardo', 20, 1.3);

    // briciole: neve, scintille, vetro, coriandoli
    V.briciole = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial(), 320); V.briciole.frustumCulled = false; V.briciole.setColorAt(0, new T.Color('#fff')); scena.add(V.briciole); V.volano = [];
    V.fiamma = unisci([-1, 1].flatMap((v) => [pezzo(cono(0.34, 1.9, 9), ['#FF5A1E', '#FFB43A'], { x: v * 0.62, y: 1.15, z: 3.6, rx: Math.PI / 2 }), pezzo(cono(0.19, 1.2, 8), '#FFF3A0', { x: v * 0.62, y: 1.17, z: 3.35, rx: Math.PI / 2 })]));
    V.bolla = new T.MeshPhongMaterial({ color: '#BFF0FF', emissive: '#2A6FD0', transparent: true, opacity: 0.32, shininess: 140, specular: '#fff', depthWrite: false }); V.sfera = palla(3, 22);
    V.disco = disco; V.M = M;
  }

  // ---------- un kart in scena ----------
  const forme3 = new Map();
  function forma(p, c) { const k = p + '|' + c; if (!forme3.has(k)) { const col = PISTA.COLORI[c]; forme3.set(k, { corpo: costruisciKart(p, col), dietro: ruota(0.78, 0.8, col), davanti: ruota(0.62, 0.6, col) }); } return forme3.get(k); }
  function monta(pilota, colore) {
    const f = forma(pilota, colore), g = new T.Group(), dentro = new T.Group(), M = V.M; g.matrixAutoUpdate = false;
    const corpo = new T.Mesh(f.corpo, M.lucido); dentro.add(corpo);
    const ruote = [[-1.62, 0.78, 1.5, 1], [1.62, 0.78, 1.5, 1], [-1.6, 0.62, -1.55, 0], [1.6, 0.62, -1.55, 0]].map(([x, y, z, d]) => { const p = new T.Group(), m = new T.Mesh(d ? f.dietro : f.davanti, M.lucido); p.position.set(x, y, z); p.add(m); dentro.add(p); return { p, m, d }; });
    const fuoco = new T.Mesh(V.fiamma, M.luce), bolla = new T.Mesh(V.sfera, V.bolla), renne = new T.Mesh(V.renne, M.opaco); bolla.position.y = 1.9; dentro.add(fuoco, bolla, renne); bolla.renderOrder = 4; fuoco.visible = bolla.visible = renne.visible = false;
    g.add(dentro); return { g, dentro, ruote, fuoco, bolla, renne, corpo };
  }

  function spruzza(p, n, colori, { forza = 6, su = 5, vita = 0.7, grande = 0.22, v = null, peso = 14 } = {}) {
    for (let i = 0; i < n && V.volano.length < 320; i++) { const a = Math.random() * 6.283, f = forza * (0.4 + Math.random() * 0.6); V.volano.push({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * f + (v ? v.x : 0), vy: su * (0.3 + Math.random()), vz: Math.sin(a) * f + (v ? v.z : 0), t: 0, vita: vita * (0.6 + Math.random() * 0.6), r: grande * (0.6 + Math.random() * 0.8), peso, c: colori[Math.floor(Math.random() * colori.length)] }); }
  }

  // ---------- una volta per fotogramma: tempo, scoppi, briciole ----------
  let ultima = 0, lenti = 0; const nuovoColore = {};
  const tinta3 = (c) => (nuovoColore[c] ||= new T.Color(c));
  function quadro(tela, W, H, ora, mio) {
    if (tela3.nextSibling !== tela) tela.before(tela3);
    if (tela3.width !== W || tela3.height !== H) R.setSize(W, H, false);
    // troppi fotogrammi lentissimi di fila (non le pause di chi blocca lo schermo): si torna al 2D
    const vero = ora - ultima; lenti = vero > 0.11 && vero < 1.5 ? lenti + 1 : 0; if (lenti > 12 && !io3.forza) return io3.spegni();
    const dt = Math.min(0.05, Math.max(0, vero)); ultima = ora; tempo += dt; V.ora.value = tempo; V.dt = dt;
    V.vivi.forEach((f) => f(tempo)); V.turbo.offset.y = -tempo * 1.6;
    for (const s of mondo.scoppi.splice(0)) { const o = posa(s.z, s.x * LARGA, 1); spruzza(o.p, 46, ['#FFCB2E', '#FF5A2E', '#fff', '#FF7EB6', '#7CFFE0'], { forza: 17, su: 13, vita: 1, grande: 0.42 }); }
    const tutti = mio ? [mio, ...[...mondo.kart.values()].filter((k) => k.i !== mio.i)] : [...mondo.kart.values()];
    for (const k of tutti) {
      const v = V.visti.get(k.i) || { z: k.z }, q = PISTA.nelGiro(k.z);
      if (k.z - v.z > 0 && k.z - v.z < 30) PISTA.DONI.forEach((z, r) => { const d = PISTA.nelGiro(q - z); if (d < k.z - v.z) PISTA.FILE.forEach((x, c) => { if (Math.abs(k.x - x) < 0.27 && !(v['r' + r + c] > tempo)) { v['r' + r + c] = tempo + 2; V.rotti[r * 4 + c] = tempo; const o = posa(z, x * LARGA, 2.2); spruzza(o.p, 20, ['#8FE6FF', '#fff', '#FF7EB6', '#FFCB2E'], { forza: 9, su: 9, vita: 0.8, grande: 0.3, v: o.b.multiplyScalar(-k.v * 0.5) }); } }); });
      if (k.arrivato && v.arrivato === false) for (let i = 0; i < 4; i++) setTimeout(() => io3.attivo && spruzza(posa(0, (i - 1.5) * 9, 17 + (i % 2) * 5).p, 34, [['#FFCB2E', '#fff'], ['#FF5A7F', '#fff'], ['#7CFFE0', '#fff'], ['#D9A5FF', '#fff']][i], { forza: 15, su: 9, vita: 1.4, grande: 0.45, peso: 8 }), i * 260);
      const alto = PISTA.altezza(k.z);
      if (v.alto > 0.3 && alto <= 0.3) spruzza(posa(k.z, k.x * LARGA, 0.3).p, 14, ['#fff', '#E3ECFF'], { forza: 8, su: 5 });
      if (k.v > 14 && alto < 0.3 && Math.random() < dt * (k.carica || Math.abs(k.x) > 1.08 ? 60 : 16)) { const o = posa(k.z - 2, k.x * LARGA + (Math.random() < 0.5 ? -1.6 : 1.6), 0.25); spruzza(o.p, 1, k.carica >= 1 ? ['#FFCB2E', '#FFF3A0'] : k.carica ? ['#7CFFE0', '#fff'] : ['#fff'], { forza: 2.4, su: 4, vita: 0.5, grande: k.carica ? 0.26 : 0.3, v: o.b.multiplyScalar(-k.v * 0.6) }); }
      v.z = k.z; v.alto = alto; v.arrivato = !!k.arrivato; V.visti.set(k.i, v);
    }
    V.volano = V.volano.filter((b) => (b.t += dt) < b.vita); const m = new T.Matrix4();
    V.volano.forEach((b, i) => { b.vy -= b.peso * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const r = b.r * (1 - (b.t / b.vita) ** 2); m.makeRotationY(b.t * 9).scale(new T.Vector3(r, r, r)).setPosition(b.x, b.y, b.z); V.briciole.setMatrixAt(i, m); V.briciole.setColorAt(i, tinta3(b.c)); });
    V.briciole.count = V.volano.length; V.briciole.instanceMatrix.needsUpdate = true; V.briciole.instanceColor.needsUpdate = true;
  }

  function sistemaKart(g, k, ora) {
    let K = V.kart.get(g.i);
    if (!K || K.chi !== g.pilota + '|' + g.colore) { if (K) { scena.remove(K.g, K.ombra); } K = monta(g.pilota, g.colore); K.chi = g.pilota + '|' + g.colore; K.ombra = new T.Mesh(V.disco, V.M.ombra); K.ombra.matrixAutoUpdate = false; K.ombra.renderOrder = 2; scena.add(K.g, K.ombra); V.kart.set(g.i, K); }
    const su = PISTA.altezza(k.z), o = posa(k.z, k.x * LARGA, su), t = posa(k.z, k.x * LARGA, 0.1), s = k.s || 0, pende = su ? (PISTA.altezza(k.z + 1) - su) * 0.8 : 0;
    K.g.matrix.copy(base(o)); K.g.matrixWorldNeedsUpdate = true;
    const omb = 2.7 * (1 - Math.min(0.5, su / 9)); K.ombra.matrix.copy(base(t)).scale(new T.Vector3(omb, 1, omb * 1.15)); K.ombra.matrixWorldNeedsUpdate = true;
    K.dentro.rotation.set(pende - (k.spinta ? 0.05 : 0), -s * (k.carica ? 0.42 : 0.24) + (k.giro || 0), s * 0.07);
    K.dentro.position.y = k.v > 5 && !su ? Math.sin(ora * 37 + g.i) * 0.035 : 0;
    K.dentro.position.x = 0; K.corpo.rotation.z = -s * 0.06; K.corpo.scale.y = 1 + (su ? 0.04 : 0);
    for (const r of K.ruote) { r.m.rotation.x = -(PISTA.nelGiro(k.z) / (r.d ? 0.78 : 0.62)) % 6.283; if (!r.d) r.p.rotation.y = -s * 0.5; }
    K.fuoco.visible = (!!k.spinta || !!k.slitta) && !k.gira; if (K.fuoco.visible) { const f = 0.85 + Math.sin(ora * 60 + g.i) * 0.25; K.fuoco.scale.set(1, 1, 1); K.fuoco.scale.z = f + (k.slitta ? 0.5 : 0); K.fuoco.position.z = (1 - K.fuoco.scale.z) * 2.6; }
    K.bolla.visible = !!k.scudo; if (k.scudo) K.bolla.scale.setScalar(1 + Math.sin(ora * 6) * 0.02);
    K.renne.visible = !!k.slitta; if (k.slitta) K.renne.position.y = 0.3 + Math.abs(Math.sin(ora * 11)) * 0.5;
    K.g.visible = K.ombra.visible = true; return o;
  }

  // ---------- la vista di una persona, dentro un riquadro della tela ----------
  function vista(c, w, h, k, griglia, ora, { regali = null, vx = 0, vy = 0, W = w, H = h } = {}) {
    const M4 = new T.Matrix4(), teste = [];
    V.kart.forEach((K) => { K.g.visible = K.ombra.visible = false; });
    for (const g of griglia) { const s = g.i === k.i ? k : mondo.kart.get(g.i); if (s) {
      const dietroZ = s.z - k.z; if (g.i !== k.i && dietroZ < -3.6 && dietroZ > -17 && Math.abs(s.x * 0.95 - k.x * 0.9) * LARGA < 4.6) continue; // chi sta tra noi e la macchina da presa non si disegna
      const o = sistemaKart(g, s, ora); if (g.i !== k.i) teste.push([g, s, o]); } }
    // box
    let n = 0; const conta3 = Object.fromEntries(NEI_BOX.map((q) => [q, 0]));
    PISTA.DONI.forEach((z, r) => { const d = PISTA.nelGiro(z - k.z + 60); if (d > 420) return; PISTA.FILE.forEach((x, q) => {
      const id = r * 4 + q; if (regali && regali[id] > ora) return;
      const cresce = regali ? Math.min(1, 1 - Math.max(0, (regali[id] || 0) + 0.3 - ora) / 0.3) : V.rotti[id] === undefined ? 1 : morbido(0.7, 1.1, tempo - V.rotti[id]);
      if (cresce <= 0) return;
      const o = posa(z, x * LARGA, 2.25 + Math.sin(ora * 2.6 + q * 1.3) * 0.25), b = base(o), s = cresce;
      M4.copy(b).multiply(new T.Matrix4().makeRotationY(ora * 1.1 + q)).scale(new T.Vector3(s, s, s)); V.cornice.setMatrixAt(n, M4); V.vetro.setMatrixAt(n, M4); n++;
      const tipo = NEI_BOX[(Math.floor(ora * 0.9 + q * 0.35) + q * 3 + r) % NEI_BOX.length], e = Math.min(1, ((ora * 0.9 + q * 0.35) % 1) * 5) * s * 1.08;
      M4.copy(b).multiply(new T.Matrix4().makeRotationY(-ora * 2.4)).scale(new T.Vector3(e, e, e)); V.dentro[tipo].setMatrixAt(conta3[tipo]++, M4);
    }); });
    V.cornice.count = V.vetro.count = n; V.cornice.instanceMatrix.needsUpdate = V.vetro.instanceMatrix.needsUpdate = true; for (const q of NEI_BOX) { V.dentro[q].count = conta3[q]; V.dentro[q].instanceMatrix.needsUpdate = true; }
    const spargi = (im, lista, su, gira) => { lista = lista.slice(0, im.instanceMatrix.count); lista.forEach((o, i) => { M4.copy(base(posa(o.z, o.x * LARGA, su(o)))).multiply(gira(o)).scale(new T.Vector3(im.userData.s, im.userData.s, im.userData.s)); im.setMatrixAt(i, M4); }); im.count = lista.length; im.instanceMatrix.needsUpdate = true; };
    spargi(V.carboni, mondo.carboni.filter((o) => !o.via), () => 0.85, (o) => new T.Matrix4().makeRotationY(o.id * 2));
    spargi(V.palle, mondo.palle, () => 1.2 + Math.abs(Math.sin(ora * 9)) * 0.7, () => new T.Matrix4().makeRotationX(-ora * 16));
    spargi(V.petardi, mondo.petardi, () => 1.4 + Math.abs(Math.sin(ora * 8)) * 1.2, () => new T.Matrix4().makeRotationX(-ora * 10));

    // la macchina da presa: dietro e sopra, guarda un po’ dentro la curva
    k.zoom = (k.zoom ?? 0) + (((k.spinta || k.slitta) ? 1 : 0) - (k.zoom ?? 0)) * Math.min(1, V.dt * 5);
    const largo = w > h, salto = PISTA.altezza(k.z), dietro = (largo ? 10.2 : 11.5) - k.zoom * 1.4, q = posa(k.z - dietro, k.x * LARGA * 0.86, (largo ? 5.1 : 5.9) + salto * 0.6), a = posa(k.z + 13, k.x * LARGA * 0.62, (largo ? 1.6 : -0.6) + salto * 0.5);
    cam.position.copy(q.p); if (k.gira) { cam.position.y += Math.sin(ora * 60) * 0.16; cam.position.x += Math.sin(ora * 71) * 0.16; }
    cam.up.set(q.u.x * 0.6, 1, q.u.z * 0.6).normalize(); cam.lookAt(a.p); cam.aspect = w / h; cam.fov = (largo ? 58 : 68) + k.zoom * 13; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    V.cielo.position.copy(cam.position); V.schermo.value = h;
    R.setViewport(vx, H - vy - h, w, h); R.setScissor(vx, H - vy - h, w, h); R.setScissorTest(true); R.clear(); R.render(scena, cam);

    // sopra, in 2D: i nomi
    c.clearRect(0, 0, w, h); c.textAlign = 'center';
    teste.map(([g, s, o]) => { const p = o.p.clone().addScaledVector(o.u, s.scudo ? 5.6 : 4.7), d = p.distanceTo(cam.position); return { g, d, v: p.project(cam) }; }).filter((t) => t.d < 130 && t.d > 6 && t.v.z < 1 && Math.abs(t.v.x) < 1.1).sort((x, y) => y.d - x.d).forEach(({ g, d, v }) => {
      const p = Math.max(Math.min(w, h) * 0.021, Math.min(Math.min(w, h) * 0.042, h * 0.9 / d)), x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
      c.font = `800 ${p}px Testo, sans-serif`; const l = c.measureText(g.nome).width + p, col = PISTA.COLORI[g.colore];
      c.globalAlpha = d > 95 ? (130 - d) / 35 : 1; c.fillStyle = g.bot ? '#1B1026AA' : col; c.beginPath(); c.roundRect ? c.roundRect(x - l / 2, y - p * 1.1, l, p * 1.45, p) : c.rect(x - l / 2, y - p * 1.1, l, p * 1.45); c.fill();
      c.fillStyle = !g.bot && ['#FFB400', '#9BD21F', '#7CC8FF', '#F2EDE4', '#D9A5FF', '#FF7EB6'].includes(col) ? '#1B1026' : '#fff'; c.fillText(g.nome, x, y); c.globalAlpha = 1;
    });
  }

  // ---------- fotografie dei piloti, per la scelta e il podio ----------
  const foto = new Map(); let studio = null;
  function ritratto(pilota, colore) {
    const k = pilota + '|' + colore; if (foto.has(k)) return foto.get(k);
    if (!studio) { const s = new T.Scene(), c = new T.PerspectiveCamera(30, 1, 0.1, 60); s.add(new T.HemisphereLight('#FFFFFF', '#E7C6E8', 2.4)); const l = new T.DirectionalLight('#FFF1D8', 2.6); l.position.set(-3, 5, -6); s.add(l); c.position.set(-4.6, 4.3, -11.6); c.lookAt(0, 1.75, 0); studio = { s, c }; }
    const K = monta(pilota, colore); K.g.matrix.identity(); studio.s.add(K.g);
    const w = tela3.width, h = tela3.height; R.setSize(384, 384, false); R.setViewport(0, 0, 384, 384); R.setScissorTest(false); R.setClearColor(0, 0); R.clear(); R.render(studio.s, studio.c);
    const t = document.createElement('canvas'); t.width = t.height = 384; t.getContext('2d').drawImage(tela3, 0, 0); studio.s.remove(K.g); if (w > 1) R.setSize(w, h, false);
    const u = t.toDataURL('image/png'); foto.set(k, u); return u;
  }
  function incornicia() { // i disegni dei piloti diventano fotografie 3D
    if (io3.attivo) document.querySelectorAll('svg.pilota[data-p]').forEach((s) => { const c = PISTA.COLORI.indexOf(s.dataset.c); if (c < 0) return; const i = new Image(); i.className = 'pilota'; i.alt = ''; i.src = ritratto(+s.dataset.p, c); s.replaceWith(i); });
  }

  // ---------- accensione ----------
  function prepara() {
    if (stato3) return; stato3 = 'carico';
    const t = document.createElement('script'); t.src = 'tre.js'; t.onerror = () => { stato3 = ''; };
    t.onload = async () => {
      try {
        T = window.TRE || TRE; tela3 = document.createElement('canvas'); tela3.className = 'corsa'; tela3.width = tela3.height = 2;
        const ctx = tela3.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !io3.forza });
        if (!ctx) throw new Error('niente WebGL veloce');
        const info = ctx.getExtension('WEBGL_debug_renderer_info'), scheda = String(ctx.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : ctx.RENDERER));
        if (!io3.forza && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(scheda)) throw new Error('grafica senza scheda: ' + scheda);
        R = new T.WebGLRenderer({ canvas: tela3, context: ctx, antialias: true, alpha: true }); R.autoClear = false; R.setPixelRatio(1); R.setClearColor(0, 0);
        tela3.addEventListener('webglcontextlost', (e) => { e.preventDefault(); io3.attivo = false; tela3.remove(); }); tela3.addEventListener('webglcontextrestored', () => { io3.attivo = true; });
        await document.fonts?.load('800 60px Titoli').catch(() => {});
        const da = performance.now(); costruisci(); V.rotti = {}; R.compile(scena, cam); io3.tempo = Math.round(performance.now() - da);
        // prova di velocità, prima di accendere: tre fotogrammi veri (il primo prepara la scheda e non conta)
        if (!io3.forza) {
          const px = new Uint8Array(4), prova = () => { const t0 = performance.now(), o = posa(100, 0, 5), a = posa(120, 0, 1); R.setSize(960, 540, false); cam.aspect = 16 / 9; cam.updateProjectionMatrix(); cam.position.copy(o.p); cam.lookAt(a.p); R.clear(); R.render(scena, cam); ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px); return performance.now() - t0; };
          prova(); io3.prova = Math.min(prova(), prova()); if (io3.prova > 60) throw new Error(`troppo lento: ${Math.round(io3.prova)} ms a fotogramma`);
        }
        io3.attivo = true; new MutationObserver(incornicia).observe(document.getElementById('app'), { childList: true, subtree: true }); incornicia();
      } catch (e) { console.warn('3D non disponibile, si usa il disegno 2D:', e.message); io3.errore = e.message; tela3?.remove(); }
    };
    document.head.append(t);
  }
  io3.conti = () => R.info.render;
  io3.pesi = () => { const o = {}; scena.traverse((m) => { if (!m.geometry?.index) return; if (m.isInstancedMesh) { const k = m.geometry.uuid.slice(0, 4), t = m.geometry.index.count / 3; o[k] = o[k] || [t, 0]; o[k][1] += m.instanceMatrix.count; } else if (m.isMesh && m.geometry.index) (o.fissi ||= [0, 0])[0] += m.geometry.index.count / 3; }); return o; };
  return io3;
})();
