// Gran Premio Panettone: il mondo in 3D (telefono e TV) e la guida (telefono)
const P = PISTA;
const VISTA = 78; // segmenti visibili

// ---------- colori di ogni zona, sfumati nella foschia ----------
const TINTE = { // [terra, terra2, strada, strada2, cordolo, cordolo2]
  paese: ['#E9EEFF', '#D9E2FF', '#6A5A9C', '#62528F', '#E2447A', '#FFFFFF'],
  bosco: ['#DDF3F5', '#CBE8EC', '#5C5E9E', '#545692', '#19B7B0', '#FFFFFF'],
  grotta: ['#6FA8E8', '#6099DC', '#A9D8FF', '#9CCBF5', '#FFFFFF', '#5B7FD0'],
  neve: ['#E9EEFF', '#D9E2FF', '#6A5A9C', '#62528F', '#8A3FD1', '#FFFFFF'],
  lago: ['#6B3218', '#612C14', '#E0A55E', '#D49750', '#8A4A20', '#FFF1D6'],
  panna: ['#FFE9F3', '#FFDCEB', '#8A5BB5', '#8053AA', '#FFCB2E', '#FFFFFF'],
};
const FOSCHIA = [255, 178, 150];
const _rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const TINTE_LONTANE = Object.fromEntries(Object.entries(TINTE).map(([k, v]) => [k, Array.from({ length: 13 }, (_, f) => v.map((h) => `rgb(${_rgb(h).map((c, i) => Math.round(c + (FOSCHIA[i] - c) * (k === 'grotta' ? 0.35 : 0.8) * (f / 12) ** 2)).join()})`))]));

// ---------- il cielo, dipinto una volta e fatto scorrere con le curve ----------
let _monti = null;
function monti() {
  if (_monti) return _monti;
  const t = document.createElement('canvas'); t.width = 2048; t.height = 300;
  const c = t.getContext('2d');
  const fila = (n, base, alto, corpo, ombra, seme) => {
    for (let i = 0; i < n; i++) for (const giro of [-2048, 0, 2048]) {
      const r = (k) => { const s = Math.sin((i + 1) * 91.7 * k + seme) * 9973; return s - Math.floor(s); };
      const x = (i + r(1) * 0.6) * 2048 / n + giro, h = alto * (0.55 + r(2) * 0.45), w = h * (0.95 + r(3) * 0.4), y = 300 - base;
      c.fillStyle = corpo; c.beginPath(); c.moveTo(x - w, 300); c.quadraticCurveTo(x - w * 0.35, y - h * 0.35, x, y - h); c.quadraticCurveTo(x + w * 0.35, y - h * 0.35, x + w, 300); c.fill();
      c.fillStyle = ombra; c.beginPath(); c.moveTo(x, y - h); c.quadraticCurveTo(x + w * 0.35, y - h * 0.35, x + w, 300); c.lineTo(x + w * 0.1, 300); c.quadraticCurveTo(x + w * 0.16, y - h * 0.4, x, y - h); c.fill();
      // la glassa che cola dalla cima
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, y - h * 1.03); const l = w * 0.27, b = y - h * 0.56;
      c.quadraticCurveTo(x - l * 0.45, y - h * 0.8, x - l, b); c.quadraticCurveTo(x - l * 0.72, b + h * 0.13, x - l * 0.45, b - h * 0.02); c.quadraticCurveTo(x - l * 0.1, b + h * 0.2, x + l * 0.2, b - h * 0.01); c.quadraticCurveTo(x + l * 0.6, b + h * 0.12, x + l, b); c.quadraticCurveTo(x + l * 0.45, y - h * 0.8, x, y - h * 1.03); c.fill();
    }
  };
  fila(9, 30, 190, '#9A5BB8', '#8449A4', 3);
  fila(13, 0, 120, '#D9709A', '#C45C8A', 7);
  return (_monti = t);
}
const STELLE = Array.from({ length: 46 }, (_, i) => [(i * 0.618) % 1, ((i * 0.377) % 1) * 0.75, 0.6 + (i % 4) * 0.5]);
function cielo(c, W, H, orizzonte, angolo, ora) {
  const g = c.createLinearGradient(0, 0, 0, orizzonte);
  g.addColorStop(0, '#1C1455'); g.addColorStop(0.45, '#6A2E9C'); g.addColorStop(0.8, '#F0608C'); g.addColorStop(1, '#FFB296');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const gira = angolo / (2 * Math.PI);
  c.fillStyle = '#fff';
  for (const [x, y, r] of STELLE) { c.globalAlpha = 0.5 + 0.4 * Math.sin(ora * 2 + x * 40); const px = ((x - gira) % 1 + 1) % 1; c.fillRect(px * W, y * orizzonte * 0.8, r * 2, r * 2); }
  // aurora
  for (let k = 0; k < 2; k++) {
    c.globalAlpha = 0.2; c.strokeStyle = k ? '#7CFFE0' : '#B58CFF'; c.lineWidth = orizzonte * 0.13; c.beginPath();
    for (let i = 0; i <= 12; i++) c.lineTo(i / 12 * W, orizzonte * (0.24 + k * 0.13) + Math.sin(i * 0.8 + ora * 0.35 + k * 2 - gira * 9) * orizzonte * 0.09);
    c.stroke();
  }
  c.globalAlpha = 1;
  // la luna è un biscotto morsicato
  const lx = (((0.72 - gira * 2) % 2 + 2) % 2) * W, lr = Math.min(W, H) * 0.075, ly = orizzonte * 0.3;
  if (lx < W + lr * 2) {
    c.fillStyle = '#FFE9B0'; c.beginPath(); c.arc(lx, ly, lr, 0, 7); c.fill();
    c.fillStyle = '#EBC67C'; for (const [a, b, r] of [[-0.35, -0.2, 0.17], [0.2, 0.35, 0.2], [0.3, -0.35, 0.12], [-0.3, 0.42, 0.11]]) { c.beginPath(); c.arc(lx + a * lr, ly + b * lr, r * lr, 0, 7); c.fill(); }
  }
  // mongolfiere a forma di pallina di Natale
  [[0.12, 0.34, 0.075, '#E3291B', '#FFCB2E'], [0.55, 0.22, 0.05, '#19B7B0', '#fff'], [0.86, 0.42, 0.04, '#FFCB2E', '#E2447A']].forEach(([a, b, r, col, fascia], i) => {
    const x = (((a - gira * 2) % 1 + 1) % 1) * (W * 1.3) - W * 0.15, y = orizzonte * b + Math.sin(ora * 0.7 + i * 2) * orizzonte * 0.015, q = orizzonte * r * 1.3;
    c.strokeStyle = '#FFF8EC'; c.lineWidth = Math.max(1, q * 0.06); c.beginPath(); c.moveTo(x - q * 0.7, y + q * 0.6); c.lineTo(x - q * 0.25, y + q * 1.6); c.moveTo(x + q * 0.7, y + q * 0.6); c.lineTo(x + q * 0.25, y + q * 1.6); c.stroke();
    c.fillStyle = col; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill();
    c.fillStyle = fascia; c.beginPath(); c.ellipse(x, y, q, q * 0.3, 0, 0, Math.PI); c.ellipse(x, y, q, q * 0.05, 0, Math.PI, 0, true); c.fill();
    c.fillStyle = '#FFFFFF66'; c.beginPath(); c.arc(x - q * 0.35, y - q * 0.45, q * 0.22, 0, 7); c.fill();
    c.fillStyle = '#8A4A20'; c.fillRect(x - q * 0.3, y + q * 1.55, q * 0.6, q * 0.42);
  });
  const m = monti(), h = orizzonte * 0.62, w = h * 2048 / 300;
  for (let x = -(((gira * 2) % 1 + 1) % 1) * w; x < W; x += w) c.drawImage(m, x, orizzonte - h + 2, w + 1, h);
}

// ---------- dove sono tutti (dagli aggiornamenti del server, 10 al secondo) ----------
const mondo = { kart: new Map(), carboni: [], palle: [], petardi: [], scoppi: [], fatti: [] };
function mondoRicevi(m) {
  const visti = new Set();
  for (const [i, z, x, v, s, f, posto, colpi] of m.k) {
    visti.add(i);
    let k = mondo.kart.get(i);
    if (!k) mondo.kart.set(i, (k = { i, z, x, giro: 0, s: 0 }));
    Object.assign(k, { tz: z, tx: x, v, ts: s, spinta: !!(f & 1), gira: !!(f & 2), scudo: !!(f & 4), bufera: !!(f & 8), arrivato: !!(f & 16), slitta: !!(f & 32), posto, colpi });
    if (Math.abs(z - k.z) > 40) { k.z = z; k.x = x; }
  }
  for (const i of mondo.kart.keys()) if (!visti.has(i)) mondo.kart.delete(i);
  mondo.carboni = m.o.map(([id, z, x]) => ({ id, z, x }));
  mondo.palle = m.p.map(([z, x, a]) => ({ z, x, a }));
  mondo.petardi = (m.b || []).map(([z, x]) => ({ z, x }));
  for (const f of m.e || []) if (f[0] === 'scoppio') mondo.scoppi.push({ z: f[3], x: f[4] });
  if (mondo.scoppi.length > 9) mondo.scoppi.splice(0, 5);
  mondo.fatti.push(...(m.e || []));
  if (mondo.fatti.length > 20) mondo.fatti.splice(0, 10);
}
function mondoPasso(dt) {
  for (const k of mondo.kart.values()) {
    k.tz += k.v * dt; k.z += k.v * dt;
    const e = Math.min(1, dt * 7);
    k.z += (k.tz - k.z) * e; k.x += (k.tx - k.x) * e; k.s += (k.ts - k.s) * e;
    k.giro = k.gira ? k.giro + dt * 13 : 0;
  }
  for (const p of mondo.palle) p.z += 130 * dt;
  for (const p of mondo.petardi) p.z += 95 * dt;
}

// ---------- la vista da dietro ----------
// in 3D (kart3d.js) se il dispositivo ha una scheda grafica, altrimenti col disegno qui sotto
function dipingi(c, W, H, occhio, griglia, ora, opzioni = {}) {
  if (MONDO3D.attivo) MONDO3D.vista(c, W, H, occhio, griglia, ora, opzioni); else dipingi2d(c, W, H, occhio, griglia, ora, opzioni);
}
function iniziaQuadro(tela, W, H, ora, mio) {
  if (MONDO3D.attivo) MONDO3D.quadro(tela, W, H, ora, mio);
  tela.classList.toggle('sopra', MONDO3D.attivo);
}
// occhio: {z, x, i} del kart da seguire; altri: i kart in pista; griglia: chi è chi
function dipingi2d(c, W, H, occhio, griglia, ora, { regali = null, coda = 7.5 } = {}) {
  // col turbo il campo visivo si allarga; quando si è colpiti lo schermo trema
  occhio.zoom = (occhio.zoom ?? 1) + ((occhio.spinta ? 0.8 : 1) - (occhio.zoom ?? 1)) * 0.08;
  const botta = occhio.gira ? H * 0.012 : 0;
  const f = Math.min(W * 0.84, H * 0.92) * occhio.zoom, cx = W / 2 + Math.sin(ora * 71) * botta, orizzonte = H * (W > H ? 0.4 : 0.36);
  const camZ = occhio.z - coda, frazione = P.nelGiro(camZ) / P.L, base = Math.floor(frazione) % P.N, resto = frazione - Math.floor(frazione);
  const sg = (i) => P.segmenti[(base + i) % P.N];
  const quota = (z) => { const q = P.nelGiro(z) / P.L, i = Math.floor(q) % P.N, t = q - Math.floor(q); return P.segmenti[i].y * (1 - t) + P.segmenti[(i + 1) % P.N].y * t; };
  const camY = quota(occhio.z) * 0.7 + quota(camZ) * 0.3 + 4.3 + P.altezza(occhio.z) * 0.6, camX = occhio.x * P.LARGA * 0.82;
  const pende = (quota(occhio.z + 14) - quota(occhio.z)) / 14;
  const hy = orizzonte + pende * f * 0.35; // in salita si guarda in su
  const angolo = P.verso[base] || 0;
  cielo(c, W, H, Math.max(H * 0.15, hy), angolo, ora);

  // punti della strada davanti a noi
  const pt = [];
  let X = 0, dX = -P.segmenti[base].curva * P.L * resto;
  for (let i = 0; i <= VISTA; i++) {
    const s = sg(i), z = Math.max(0.5, (i - resto) * P.L), k = f / z;
    pt.push({ X, Y: s.y, z, k, x: cx + (X - camX) * k, y: hy + (camY - s.y) * k, w: P.LARGA * k });
    X += dX; dX += s.curva * P.L;
  }
  const dove = (z) => { // un punto qualsiasi della pista: centro strada, altezza, scala
    const rel = P.nelGiro(z - camZ);
    const q = rel / P.L + resto, i = Math.floor(q);
    if (i >= VISTA || rel < 1.2) return null;
    const t = q - i, a = pt[i], b = pt[i + 1];
    return { i, k: f / rel, X: a.X + (b.X - a.X) * t, Y: a.Y + (b.Y - a.Y) * t };
  };
  const secchi = Array.from({ length: VISTA + 1 }, () => []);
  const poggia = (z, x, fai, su = 0) => { const d = dove(z); if (d) secchi[d.i].push({ z: d.k, fai: () => fai(cx + (d.X + x * P.LARGA - camX) * d.k, hy + (camY - d.Y - su) * d.k, d.k) }); };
  const stampa = (img, x, y, k, alto) => { if (!img) return; const h = alto * k, w = h * img.forma; if (x + w / 2 < 0 || x - w / 2 > W || h < 2) return; c.drawImage(h > 60 ? img.grande : img.piccola, x - w / 2, y - h, w, h); };

  P.DONI.forEach((z, r) => P.FILE.forEach((x, q) => { if (!(regali && regali[r * 4 + q] > ora)) poggia(z, x, (a, b, k) => stampa(cosa('dono'), a, b, k, 3), 0.5 + 0.35 * Math.sin(ora * 4 + q)); }));
  for (const o of mondo.carboni) if (!o.via) poggia(o.z, o.x, (a, b, k) => stampa(cosa('carbone'), a, b, k, 2.2));
  for (const o of mondo.palle) poggia(o.z, o.x, (a, b, k) => stampa(cosa('neve'), a, b, k, 2.4), 0.4 + Math.abs(Math.sin(ora * 9)) * 0.8);
  for (const o of mondo.petardi) poggia(o.z, o.x, (a, b, k) => stampa(cosa('petardo'), a, b, k, 2.6), 0.6);
  for (const g of griglia) {
    const io = g.i === occhio.i, k = io ? occhio : mondo.kart.get(g.i);
    if (k) poggia(k.z, k.x, (a, b, q) => disegnaKart(c, a, b, q, g, k, ora, io), 0);
  }

  const quad = (col, x1, y1, w1, x2, y2, w2) => { c.fillStyle = col; c.beginPath(); c.moveTo(x1 - w1, y1); c.lineTo(x2 - w2, y2); c.lineTo(x2 + w2, y2); c.lineTo(x1 + w1, y1); c.fill(); };
  const poligono = (col, ...p) => { c.fillStyle = col; c.beginPath(); p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.fill(); };
  const muro = (col, ...p) => { poligono(col, ...p); c.closePath(); c.strokeStyle = col; c.lineWidth = 2; c.stroke(); }; // il bordo chiude le fessure
  for (let i = VISTA - 1; i >= 0; i--) {
    const s = sg(i), n = (base + i) % P.N, a = pt[i], b = pt[i + 1], pari = Math.floor(n / 3) % 2;
    const t = TINTE_LONTANE[s.zona][Math.min(12, Math.floor(i / VISTA * 13))];
    if (b.y < a.y && b.z > 0.6) {
      const y2 = Math.floor(b.y), y1 = Math.ceil(a.y) + 1;
      c.fillStyle = t[pari]; c.fillRect(0, y2, W, Math.min(H, y1) - y2);
      if (s.zona === 'lago' && n % 4 === 0) { c.fillStyle = '#8A4A28'; for (let q = -5; q <= 5; q++) if (Math.abs(q) > 0) c.fillRect(a.x + (q * 2.3 + Math.sin(ora + n + q) * 0.6) * a.w, b.y, a.w * 0.7, Math.max(1, (a.y - b.y) * 0.4)); }
      quad(t[4 + (Math.floor(n / 2) % 2)], a.x, y1, a.w * 1.12, b.x, y2, b.w * 1.12);
      quad(t[2 + pari], a.x, y1, a.w, b.x, y2, b.w);
      if (s.zona === 'lago') { c.strokeStyle = '#B87A3A'; c.lineWidth = Math.max(0.5, a.k * 0.08); c.beginPath(); for (const q of [-0.5, 0, 0.5]) { c.moveTo(a.x + q * a.w, a.y); c.lineTo(b.x + q * b.w, b.y); } c.moveTo(b.x - b.w, b.y); c.lineTo(b.x + b.w, b.y); c.stroke(); }
      else if (pari && s.zona !== 'grotta') for (const q of [-0.34, 0.34]) quad('#FFFFFF66', a.x + q * a.w, y1, a.w * 0.018, b.x + q * b.w, y2, b.w * 0.018);
      if (n < 3) for (let q = 0; q < 10; q++) { const u = -1 + q * 0.2; poligono((q + n) % 2 ? '#1B1026' : '#fff', [a.x + u * a.w, a.y], [b.x + u * b.w, b.y], [b.x + (u + 0.2) * b.w, b.y], [a.x + (u + 0.2) * a.w, a.y]); }
      // strisce turbo: glassa luminosa a punta
      for (const p of P.SPINTE) { const q = n - p.z / P.L; if (q >= 0 && q < 4) { const w = 0.3; quad(q % 2 ? '#FFE27A' : '#FF7A2E', a.x + p.x * a.w, a.y, a.w * w, b.x + p.x * b.w, b.y, b.w * w); poligono('#fff', [a.x + (p.x - w) * a.w, a.y], [a.x + p.x * a.w, a.y - (a.y - b.y) * 0.75], [a.x + (p.x + w) * a.w, a.y], [a.x + p.x * a.w, a.y - (a.y - b.y) * 0.35]); } }
    }
    // la grotta: pareti, soffitto e lucine
    if (s.zona === 'grotta') {
      const alto = 15 + 1.5 * Math.sin(n), alto2 = 15 + 1.5 * Math.sin(n + 1), l = 2, ya = hy + (camY - a.Y - alto) * a.k, yb = hy + (camY - b.Y - alto2) * b.k;
      const lon = 1 - i / VISTA, tono = (r, g, d) => `rgb(${Math.round(r * (0.6 + 0.4 * lon))},${Math.round(g * (0.6 + 0.4 * lon))},${Math.round(d * (0.75 + 0.25 * lon))})`;
      const parete = pari ? tono(74, 120, 214) : tono(66, 108, 200);
      for (const v of [-1, 1]) {
        muro(parete, [a.x + v * l * a.w, a.y + 2], [b.x + v * l * b.w, b.y], [b.x + v * l * 0.82 * b.w, yb + (b.y - yb) * 0.25], [a.x + v * l * 0.82 * a.w, ya + (a.y - ya) * 0.25]);
        muro(pari ? tono(58, 92, 184) : tono(50, 82, 170), [a.x + v * l * 0.82 * a.w, ya + (a.y - ya) * 0.25 + 1], [b.x + v * l * 0.82 * b.w, yb + (b.y - yb) * 0.25], [b.x, yb], [a.x, ya]);
        if (n % 4 === 0) { c.fillStyle = ['#FFE27A', '#FF9EC7', '#7CFFE0'][(n / 4) % 3]; c.beginPath(); c.arc(b.x + v * l * 0.8 * b.w, yb + (b.y - yb) * 0.27, Math.max(1, 0.42 * b.k), 0, 7); c.fill(); }
      }
      if (sg((i + P.N - 1) % P.N).zona !== 'grotta' && a.z > 0.8) { // l’ingresso, visto da fuori: un monte di zucchero
        const g = (x, y) => [a.x + x * a.k, hy + (camY - a.Y - y) * a.k], traccia = (q) => q.forEach(([x, y], j) => c[j ? 'lineTo' : 'moveTo'](...g(x, y)));
        const buco = [[-15.5, -3], [-15.5, 7], [-12.500, 11.500], [-6, 14.5], [0, 15.5], [6, 14.5], [12.500, 11.500], [15.5, 7], [15.5, -3]];
        c.fillStyle = '#EAF2FF'; c.beginPath(); traccia([[-90, -3], [-62, 16], [-40, 24], [-22, 36], [0, 41], [24, 33], [42, 25], [66, 14], [90, -3]]); c.closePath(); traccia(buco); c.closePath(); c.fill('evenodd');
        c.strokeStyle = '#A9C4F5'; c.lineWidth = 2.4 * a.k; c.lineJoin = 'round'; c.beginPath(); traccia(buco); c.stroke();
        c.fillStyle = '#fff'; for (const x of [-11, -7, -3, 2, 6, 10]) { const [px, py] = g(x, 14.8 - Math.abs(x) * 0.3); c.beginPath(); c.moveTo(px - a.k, py); c.lineTo(px + a.k, py); c.lineTo(px, py + (2.5 + (x & 1) * 1.5) * a.k); c.fill(); }
      }
    }
    // trampolino di zucchero
    for (const z of P.SALTI) if (n === z / P.L && a.z > 0.8) { const h = 1.7 * a.k; poligono('#fff', [a.x - a.w, a.y], [b.x - b.w, b.y - h], [b.x + b.w, b.y - h], [a.x + a.w, a.y]); for (let q = -3; q <= 2; q++) poligono('#E2447A', [a.x + (q / 3 + 0.05) * a.w, a.y], [b.x + (q / 3 + 0.17) * b.w, b.y - h], [b.x + (q / 3 + 0.29) * b.w, b.y - h], [a.x + (q / 3 + 0.17) * a.w, a.y]); }
    for (const o of s.cose) if (a.z > 2) stampa(cosa(o.tipo), a.x + o.x * a.w, a.y + 1 - (o.tipo === 'pinguino' ? Math.abs(Math.sin(ora * 7 + n * 1.7 + o.x)) * 0.7 * a.k : 0), a.k, COSE[o.tipo][0] * o.grande);
    if (n === 0 && a.z > 2) arrivo(c, a, hy, camY, ora);
    secchi[i].sort((p, q) => p.z - q.z).forEach((o) => o.fai());
  }
}

function arrivo(c, a, hy, camY, ora) {
  const k = a.k, y = (h) => hy + (camY - a.Y - h) * k, X = P.LARGA * 1.22 * k;
  for (const v of [-1, 1]) for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#fff' : '#12894F'; c.fillRect(a.x + v * X - 0.7 * k, y(i * 1.7 + 1.7), 1.4 * k, 1.72 * k); }
  c.fillStyle = '#E3291B'; c.fillRect(a.x - X - k, y(13), 2 * X + 2 * k, 3.4 * k);
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(a.x - X - 1.4 * k, y(13)); // neve sul bordo
  for (let i = 0; i <= 8; i++) { const x = a.x - X - 1.4 * k + (2 * X + 2.8 * k) * i / 8; c.quadraticCurveTo(x - 0.6 * k, y(11.9), x, y(12.7)); }
  c.lineTo(a.x + X + 1.4 * k, y(13.8)); c.lineTo(a.x - X - 1.4 * k, y(13.8)); c.fill();
  if (k > 4) { c.font = `800 ${1.75 * k}px Titoli, sans-serif`; c.textAlign = 'center'; c.fillText('PANETTONE', a.x, y(10)); }
  for (let i = 0; i < 9; i++) { c.fillStyle = (i + Math.floor(ora * 3)) % 2 ? '#FFCB2E' : '#FF9EC7'; c.beginPath(); c.arc(a.x - X + 2 * X * (i + 0.5) / 9, y(9.2), 0.38 * k, 0, 7); c.fill(); }
}

function disegnaKart(c, x, y, k, g, s, ora, io) {
  const su = P.altezza(s.z) * k, l = 3.9 * k;
  if (l < 3) return;
  c.fillStyle = '#1B102655'; c.beginPath(); c.ellipse(x, y, l * 0.5 * (1 - su / (k * 14)), l * 0.1, 0, 0, 7); c.fill();
  const giro = Math.cos(s.giro || 0), img = kartVisto(g.pilota, g.colore, giro < 0);
  const trema = s.v > 5 && !su ? Math.sin(ora * 38 + g.i) * 0.018 * l : 0;
  c.save(); c.translate(x, y - su + trema);
  if (s.spinta && !s.gira) for (const v of [-1, 1]) { // fiammate di cioccolata calda
    const f = l * (0.24 + 0.1 * Math.sin(ora * 50 + v));
    for (const [r, col] of [[1, '#FF7A2E'], [0.6, '#FFE27A']]) { c.fillStyle = col; c.beginPath(); c.moveTo(v * l * 0.18 - l * 0.075 * r, -l * 0.11); c.quadraticCurveTo(v * l * 0.18, f * r + l * 0.05, v * l * 0.18 + l * 0.075 * r, -l * 0.11); c.fill(); }
  }
  c.rotate((s.s || 0) * 0.13);
  c.transform(1, 0, -(s.s || 0) * 0.12, 1, 0, 0);
  if (img) c.drawImage(l > 60 ? img.grande : img.piccola, -l / 2 * Math.max(0.25, Math.abs(giro)), -l * 0.97, l * Math.max(0.25, Math.abs(giro)), l);
  c.restore();
  if (s.v > 12 && !su) { // neve sollevata dalle ruote (più grossa e colorata mentre si carica la derapata)
    const pronta = s.carica >= 1;
    for (let i = 0; i < (s.carica ? 6 : 3); i++) { const t = (ora * 3.2 + i * 0.37) % 1, v = i % 2 ? 1 : -1; c.globalAlpha = 0.8 * (1 - t); c.fillStyle = pronta ? '#FFCB2E' : s.carica ? '#7CFFE0' : '#fff'; c.beginPath(); c.arc(x + v * l * (0.42 + t * 0.22), y - l * 0.05 - t * l * 0.2, l * (s.carica ? 0.055 : 0.04) * (1 - t * 0.4), 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }
  if (s.scudo) { const r = l * 0.62, cy = y - su - l * 0.5; c.fillStyle = '#BFE8FF44'; c.strokeStyle = '#fff'; c.lineWidth = l * 0.03; c.beginPath(); c.arc(x, cy, r, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.arc(x, cy, r * 0.8, 3.4, 4.3); c.stroke(); }
  if (!io && l > 20) {
    const p = Math.max(11, Math.min(26, l * 0.2)); c.font = `800 ${p}px Testo, sans-serif`; c.textAlign = 'center';
    const w = c.measureText(g.nome).width + p, ty = y - su - l * (s.scudo ? 1.25 : 1.08);
    c.fillStyle = g.bot ? '#1B102688' : P.COLORI[g.colore]; c.beginPath(); c.roundRect ? c.roundRect(x - w / 2, ty - p * 1.1, w, p * 1.45, p) : c.rect(x - w / 2, ty - p * 1.1, w, p * 1.45); c.fill();
    c.fillStyle = !g.bot && ['#FFB400', '#9BD21F', '#7CC8FF', '#F2EDE4', '#D9A5FF', '#FF7EB6'].includes(P.COLORI[g.colore]) ? '#1B1026' : '#fff'; c.fillText(g.nome, x, ty);
  }
}

// neve che cade, scie di velocità, bufera
function davantiAllOcchio(c, W, H, ora, k) {
  c.fillStyle = '#fff';
  const forte = k.bufera, n = forte ? 170 : 34, va = 0.12 + k.v / 260;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399, t = ((i * 0.317 + ora * (va + (i % 5) * 0.03)) % 1), r = (0.1 + t * t * 0.95) * Math.max(W, H) * 0.75;
    c.globalAlpha = Math.min(1, t * 1.6) * (forte ? 0.95 : 0.7);
    c.beginPath(); c.arc(W / 2 + Math.cos(a) * r, H * 0.36 + Math.sin(a) * r, (forte ? 3 : 1) + t * (forte ? 11 : 3), 0, 7); c.fill();
  }
  if (forte) { c.globalAlpha = 0.3; c.fillRect(0, 0, W, H); }
  if (k.spinta || k.slitta) { c.globalAlpha = 0.5; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 22; i++) { const a = i * 0.2856 + Math.floor(ora * 22) * 0.7, r = Math.max(W, H) * 0.42; c.moveTo(W / 2 + Math.cos(a) * r, H * 0.42 + Math.sin(a) * r); c.lineTo(W / 2 + Math.cos(a) * r * 1.5, H * 0.42 + Math.sin(a) * r * 1.5); } c.stroke(); }
  c.globalAlpha = 1;
}

// la piantina
function piantina(c, x, y, lato, griglia, io) {
  const xs = P.punti.map((p) => p[0]), ys = P.punti.map((p) => p[1]), mx = Math.min(...xs), my = Math.min(...ys), k = lato / Math.max(Math.max(...xs) - mx, Math.max(...ys) - my);
  const pos = (i) => { const p = P.punti[((i % P.N) + P.N) % P.N]; return [x + (p[0] - mx) * k, y + (p[1] - my) * k]; };
  c.lineJoin = 'round';
  for (const [col, w] of [['#1B1026', 0.085], ['#fff', 0.045]]) { c.strokeStyle = col; c.lineWidth = lato * w; c.beginPath(); for (let i = 0; i <= P.N; i += 4) c[i ? 'lineTo' : 'moveTo'](...pos(i)); c.stroke(); }
  for (const g of [...griglia].sort((a, b) => (a.i === io) - (b.i === io))) {
    const m = mondo.kart.get(g.i); if (!m) continue;
    const [px, py] = pos(Math.floor(m.z / P.L)), r = lato * (g.i === io ? 0.075 : g.bot ? 0.035 : 0.055);
    c.fillStyle = P.COLORI[g.colore]; c.strokeStyle = g.i === io ? '#FFCB2E' : '#fff'; c.lineWidth = r * 0.35; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill(); c.stroke();
  }
}

function misura(tela, massimo) { // la tela segue lo schermo, senza esagerare coi pixel
  const w = tela.clientWidth, h = tela.clientHeight, k = Math.min(window.devicePixelRatio || 1, massimo / Math.max(w, h));
  if (tela.width !== Math.round(w * k) || tela.height !== Math.round(h * k)) { tela.width = Math.round(w * k); tela.height = Math.round(h * k); }
  return [tela.width, tela.height];
}
// se il telefono (o il PC) fatica, si abbassa da solo il dettaglio invece di andare a scatti
let _lento = 0, _livello = 1;
function qualita(dt, massimo) {
  _lento = _lento * 0.97 + dt * 0.03;
  if (_lento > 0.038 && _livello > 0.45) { _livello *= 0.8; _lento = 0.02; }
  if (_livello < 0.5 && _lento > 0.045 && MONDO3D.attivo && !MONDO3D.forza) { MONDO3D.spegni(); _livello = 1; _lento = 0; } // neanche così: si torna al 2D
  return Math.round(massimo * _livello);
}
const contoAllaRovescia = () => Math.max(0, Math.ceil((_fine - Date.now()) / 1000));

// ---------- la guida, sul telefono ----------
// comandi = {sx, dx}; manda(dati) = messaggio al server
function creaGuida(io, ripresa, comandi, manda, facile = false) {
  const k = { i: io, z: ripresa.z, x: ripresa.x, v: 0, s: 0, giro: 0, gira: false, spinta: false, carica: 0, scudo: false, bufera: false };
  let slitta = 0, turbo = 0, testa = 0, tiene = 0, verso = 0, colpi = null, ultimo = 0, occupato = false, visto = ripresa.z;
  let premuto = 0, daQuando = 0, partito = false;
  const regali = {};
  const guida = {
    k, regali, dono: ripresa.dono,
    razzo: () => !partito && Date.now() - premuto < 1250, // tasto toccato quando esce l’1
    presto: () => premuto > 0,
    turbo(ms) { turbo = Math.max(turbo, ms / 1000); vibra(40); },
    passo(dt, ora, via) {
      const m = mondo.kart.get(io);
      if (m) {
        k.scudo = m.scudo; k.bufera = m.bufera; k.posto = m.posto; k.arrivato = m.arrivato;
        if (colpi !== null && m.colpi > colpi && slitta <= 0) { testa = 1.25; turbo = 0; k.v *= 0.2; vibra([120, 60, 120]); }
        colpi = m.colpi;
      }
      if (!via) { k.v = 0; return; }
      if (!partito) { if (guida.razzo() && k.z < 0) { k.v = P.VMAX * 0.7; guida.turbo(1300); } partito = true; }
      if (facile && guida.dono) { daQuando ||= ora; if (ora - daQuando > 2.5) { daQuando = 0; guida.usa(); } } else daQuando = 0;
      const seg = P.segmento(k.z), aria = P.altezza(k.z) > 0.3;
      let vuole = (comandi.dx ? 1 : 0) - (comandi.sx ? 1 : 0);
      slitta = Math.max(0, slitta - dt); k.slitta = slitta > 0;
      if (k.arrivato || k.slitta) vuole = Math.max(-1, Math.min(1, seg.c * 0.7 - k.x * 1.5)); // giro d’onore da solo
      testa = Math.max(0, testa - dt); turbo = Math.max(0, turbo - dt);
      k.gira = testa > 0; k.giro = k.gira ? k.giro + dt * 13 : 0;
      k.s += (vuole - k.s) * Math.min(1, dt * 9);
      // derapata: curvare a lungo dalla parte giusta carica un turbo
      if (vuole && vuole === verso && !aria && vuole * seg.c > 0.25 && k.v > 35) tiene += dt; else if (vuole !== verso) { if (tiene > 0.95 && !k.gira) guida.turbo(800); tiene = 0; }
      verso = vuole;
      k.carica = tiene > 0.25 ? Math.min(1, tiene / 0.95) : 0;
      if (k.slitta) k.x -= k.x * Math.min(1, dt * 1.8);
      const erba = Math.abs(k.x) > 1.08 && !aria && !k.slitta;
      let punta = P.VMAX * (k.bufera ? 0.86 : 1) * (erba ? 0.5 : 1) * (k.arrivato ? 0.6 : 1);
      // chi è in fondo ha un po’ di vento a favore
      if (m) punta *= 1 + Math.min(0.07, Math.max(0, m.posto - 2) * 0.012);
      if (turbo > 0) punta = P.VMAX * (erba ? 1 : 1.36);
      if (k.slitta) punta = P.VMAX * 1.42;
      if (k.gira) punta = 5;
      k.spinta = turbo > 0;
      k.v += (punta - k.v) * Math.min(1, dt * (k.gira ? 5 : turbo > 0 ? 4 : k.v > punta ? 2.6 : 0.95));
      const r = k.v / P.VMAX;
      if (!k.gira) k.x += k.s * dt * 1.5 * Math.min(1.1, r * 1.3) * (aria ? 0.5 : 1);
      if (!aria) k.x -= seg.c * r * r * dt * (facile ? 0.12 : 0.72);
      if (facile && !k.gira && Math.abs(k.x) > 0.6) k.x -= (k.x - 0.6 * Math.sign(k.x)) * dt * 4; // la guida facile tiene in strada
      if (Math.abs(k.x) > 1.55) { k.x = 1.55 * Math.sign(k.x); k.v *= 1 - dt * 1.2; }
      const prima = k.z;
      k.z += k.v * dt;
      // gomitate tra kart
      for (const a of mondo.kart.values()) if (a.i !== io) { const d = P.nelGiro(a.z - k.z + 50) - 50, l = k.x - a.x; if (Math.abs(d) < 3.2 && Math.abs(l) < 0.4 && !k.gira) { k.x += (l >= 0 ? 1 : -1) * dt * 2.2; if (d > 0 && turbo <= 0 && !k.slitta) k.v = Math.min(k.v, a.v + 4); } }
      if (!aria) {
        const qui = P.nelGiro(k.z), passato = (z) => { const d = P.nelGiro(qui - z); return d < k.z - prima + 0.01; };
        P.SPINTE.forEach((p) => { if (P.nelGiro(qui - p.z) < 14 && Math.abs(k.x - p.x) < 0.42) guida.turbo(900); });
        P.DONI.forEach((z, n) => { if (passato(z)) P.FILE.forEach((x, q) => { if (Math.abs(k.x - x) < 0.27 && !(regali[n * 4 + q] > ora)) { regali[n * 4 + q] = ora + 5; if (!guida.dono) { vibra(25); manda({ dono: 1 }).then((r) => { if (r.oggetto) guida.dono = r.oggetto; }); } } }); });
        for (const o of mondo.carboni) if (!o.via && passato(o.z) && Math.abs(k.x - o.x) < 0.3) { o.via = true; manda({ urto: o.id }); }
      }
    },
    spedisci(adesso) { // dieci volte al secondo, mai due richieste insieme
      if (occupato || adesso - ultimo < 95) return;
      occupato = true; ultimo = adesso;
      manda({ z: +k.z.toFixed(2), x: +k.x.toFixed(3), v: +k.v.toFixed(1), s: +k.s.toFixed(2), f: (k.spinta ? 1 : 0) | (k.gira ? 2 : 0) }).finally(() => { occupato = false; });
    },
    usa() {
      if (!partito) { premuto ||= Date.now(); return; } // conta solo il primo tocco: chi ha fretta la spreca
      const o = guida.dono;
      if (!o || k.gira) return;
      guida.dono = P.DOPO[o] || null; vibra(30);
      if (o === 'cioccolata') guida.turbo(1900);
      if (o === 'slitta') { slitta = 3.4; testa = 0; guida.turbo(3400); }
      manda({ usa: 1 });
    },
  };
  return guida;
}
