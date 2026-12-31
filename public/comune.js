// Funzioni condivise da telefono e tabellone
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const invia = async (dove, dati) => {
  try {
    const r = await fetch(dove, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dati) });
    return await r.json();
  } catch {
    return { errore: 'Connessione persa, riprova' };
  }
};

// La barra del tempo riparte da dove deve anche se la pagina viene ridisegnata.
let _turno = null, _fine = 0, _durata = 1;
function barraTempo(s) {
  if (s.restanti == null) { _turno = null; return ''; }
  if (s.turno !== _turno) { _turno = s.turno; _durata = Math.max(1, s.restanti); }
  _fine = Date.now() + s.restanti;
  const passato = _durata - s.restanti;
  return `<div class="timer"><i style="animation-duration:${_durata}ms;animation-delay:-${passato}ms"></i></div>`;
}

function disegnaTratto(tela, t) {
  const c = tela.getContext('2d');
  if (t.pulisci) return c.clearRect(0, 0, tela.width, tela.height);
  c.strokeStyle = t.colore;
  c.lineWidth = t.spessore;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  t.punti.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
  if (t.punti.length === 1) c.lineTo(t.punti[0][0] + 0.1, t.punti[0][1]);
  c.stroke();
}


// ---------- facce: ogni giocatore è una pallina diversa, disegnata qui ----------
const N = '#1B1026', B = '#FFF8EC';
const PELLI = [['#2A35D8', '#FFD23F'], ['#FFCB2E', '#FF6B4A'], ['#E3291B', '#7CC8FF'], ['#00565B', '#FF9EC7'], ['#FF9EC7', '#4FD8A4'], ['#0B6B43', '#FFE3C2'], ['#7CC8FF', '#B58CFF'], ['#56219B', '#F2A66B']];
const CAPPELLI = [
  // Babbo Natale
  `<path d="M22 42Q28 8 62 12Q84 16 86 40L78 42Q74 30 66 28L76 42Z" fill="#D5201A"/><circle cx="83" cy="44" r="8" fill="${B}"/><rect x="17" y="36" width="63" height="13" rx="6.5" fill="${B}"/>`,
  // renna
  '<g fill="none" stroke="#7A4322" stroke-width="6" stroke-linecap="round"><path d="M36 36Q30 22 20 10M28 23L14 24M64 36Q70 22 80 10M72 23L86 24"/></g>',
  // elfo
  '<path d="M20 60L4 50L22 46ZM80 60L96 50L78 46Z" fill="#FFE3C2"/><path d="M22 42Q40 30 52 2Q62 30 78 42Z" fill="#139A5B"/><path d="M20 44Q50 30 80 44L78 50Q50 38 22 50Z" fill="#FFCB2E"/><circle cx="52" cy="6" r="6" fill="#FFCB2E"/>',
  // berretto di lana
  `<path d="M22 44Q22 14 50 14Q78 14 78 44Z" fill="#2A35D8"/><path d="M24 32Q50 22 76 32L77 38Q50 29 23 38Z" fill="#FF6B4A"/><rect x="18" y="38" width="64" height="11" rx="5.5" fill="${B}"/><circle cx="50" cy="12" r="9" fill="${B}"/>`,
  // stella cometa
  `<path d="M50 2L56.500 17L73 18L60.500 28.500L64.500 44L50 35.500L35.500 44L39.500 28.500L27 18L43.500 17Z" fill="#FFCB2E" stroke="${N}" stroke-width="2.5" stroke-linejoin="round"/>`,
  // fiocco
  '<path d="M50 28L22 12Q14 28 22 44ZM50 28L78 12Q86 28 78 44Z" fill="#D5201A"/><circle cx="50" cy="28" r="8" fill="#8F0F0B"/>',
  // corona di carta
  '<path d="M20 44L17 14L34 28L50 8L66 28L83 14L80 44Q50 34 20 44Z" fill="#FFCB2E"/><circle cx="50" cy="29" r="4.5" fill="#D5201A"/><circle cx="31" cy="35" r="3.5" fill="#139A5B"/><circle cx="69" cy="35" r="3.5" fill="#139A5B"/>',
  // paraorecchie
  '<path d="M20 58Q18 22 50 22Q82 22 80 58" fill="none" stroke="#D5201A" stroke-width="7"/><circle cx="18" cy="61" r="12" fill="#FF6B4A"/><circle cx="82" cy="61" r="12" fill="#FF6B4A"/>',
];
const OCCHI = [
  `<circle cx="39" cy="60" r="4.5"/><circle cx="61" cy="60" r="4.5"/>`,
  `<g fill="none" stroke="${N}" stroke-width="4" stroke-linecap="round"><path d="M33 61Q39 53 45 61M55 61Q61 53 67 61"/></g>`,
  `<circle cx="39" cy="60" r="8" fill="#fff"/><circle cx="61" cy="60" r="8" fill="#fff"/><circle cx="41" cy="61" r="4"/><circle cx="59" cy="61" r="4"/>`,
  `<circle cx="39" cy="60" r="4.5"/><path d="M55 60H67" stroke="${N}" stroke-width="4" stroke-linecap="round"/>`,
  `<path d="M27 54H73V58Q71 68 62 68Q54 68 52 59H48Q46 68 38 68Q29 68 27 58Z"/>`,
];
const BOCCHE = [
  `<path d="M40 74Q50 84 60 74" fill="none" stroke="${N}" stroke-width="4" stroke-linecap="round"/>`,
  `<path d="M38 72H62Q61 86 50 86Q39 86 38 72Z"/><path d="M43 81Q50 76 57 81Q54 86 50 86Q46 86 43 81Z" fill="#FF6B4A"/>`,
  `<circle cx="50" cy="77" r="5.5"/>`,
  `<path d="M38 72H62Q61 84 50 84Q39 84 38 72Z" fill="#fff" stroke="${N}" stroke-width="3" stroke-linejoin="round"/>`,
  `<path d="M42 77Q52 80 60 72" fill="none" stroke="${N}" stroke-width="4" stroke-linecap="round"/>`,
];
// Le squadre: ogni faccia ha attorno il colore della sua (si aggiorna a ogni stato)
const SQUADRE = ['#E3291B', '#12894F', '#2477F2', '#8A3FD1'];
let _anelli = null;
function faccia(n = 0) {
  const giro = Math.floor(n / 8);
  const [fondo, pelle] = PELLI[(n * 3 + giro * 3) % 8];
  const naso = n % 8 === 1 ? '<circle cx="50" cy="68" r="6" fill="#D5201A"/>' : '';
  const q = _anelli?.[n];
  const bordo = q == null ? `<circle cx="50" cy="50" r="52" fill="${B}"/><circle cx="50" cy="50" r="47" fill="${fondo}"/>`
    : `<circle cx="50" cy="50" r="54" fill="${B}"/><circle cx="50" cy="50" r="50.5" fill="${SQUADRE[q]}"/><circle cx="50" cy="50" r="42" fill="${fondo}"/>`;
  return `<svg class="faccia" viewBox="-4 -4 108 108" aria-hidden="true">${bordo}
    <g transform="translate(9 11) scale(.82)" fill="${N}"><circle cx="50" cy="62" r="33" fill="${pelle}"/>${CAPPELLI[n % 8]}${OCCHI[(n + giro) % 5]}${naso}${BOCCHE[(n * 2 + giro) % 5]}</g></svg>`;
}

// ---------- un'icona per ogni gioco ----------
const ICONE = {
  slitte: `<path d="M22 30Q30 56 48 54H78V36Q90 36 88 52Q86 70 66 70H38Q20 70 14 34Z" fill="#E3291B"/><path d="M34 70V82M68 70V82M14 82H78Q92 82 92 70" fill="none" stroke="${N}" stroke-width="6" stroke-linecap="round"/><rect x="46" y="24" width="26" height="30" rx="3" fill="#FFCB2E"/><path d="M59 24V54M46 38H72" stroke="#0B6B43" stroke-width="5"/>`,
  conosci: `<path d="M10 14H64Q72 14 72 22V48Q72 56 64 56H34L18 70V56H12Q4 56 4 48V22Q4 14 10 14Z" fill="#FFCB2E"/><path d="M42 40H88Q96 40 96 48V72Q96 80 88 80H84V94L68 80H42Q34 80 34 72V48Q34 40 42 40Z" fill="#FF6B4A"/><path d="M65 73Q50 63 53 54Q58 47 65 54Q72 47 77 54Q80 63 65 73Z" fill="${B}"/>`,
  quiz: `<rect x="42" y="4" width="16" height="13" rx="3" fill="#FFCB2E"/><circle cx="50" cy="55" r="40" fill="#E3291B"/><path d="M38 47Q38 34 50 34Q63 34 63 45Q63 53 51 57V64" fill="none" stroke="${B}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="51" cy="78" r="5.5" fill="${B}"/>`,
  mimo: `<path d="M14 98Q14 72 50 72Q86 72 86 98Z" fill="${B}"/><path d="M18 84H82M15 94H85" stroke="${N}" stroke-width="5"/><circle cx="50" cy="46" r="30" fill="${B}"/><path d="M18 34Q20 6 50 6Q80 6 82 34Z" fill="${N}"/><path d="M50 6V1" stroke="${N}" stroke-width="5" stroke-linecap="round"/><path d="M38 40V54M62 40V54" stroke="${N}" stroke-width="5" stroke-linecap="round"/><circle cx="38" cy="47" r="4.500" fill="${N}"/><circle cx="62" cy="47" r="4.500" fill="${N}"/><path d="M42 63Q50 69 58 63" fill="none" stroke="#E3291B" stroke-width="5" stroke-linecap="round"/><circle cx="9" cy="62" r="8" fill="${B}" stroke="${N}" stroke-width="3"/><circle cx="91" cy="62" r="8" fill="${B}" stroke="${N}" stroke-width="3"/>`,
  bomba: `<path d="M64 26Q70 8 84 16" fill="none" stroke="#C98A4B" stroke-width="6" stroke-linecap="round"/><path d="M86 2L89 11L98 12L91 18L94 27L86 22L78 27L81 18L74 12L83 11Z" fill="#FFCB2E"/><rect x="50" y="22" width="20" height="14" rx="3" transform="rotate(20 60 29)" fill="#7A6F8A"/><circle cx="46" cy="60" r="34" fill="#4A3D63"/><path d="M14 52Q46 70 78 50L80 60Q46 82 13 64Z" fill="#E3291B"/><path d="M26 44Q30 34 40 32" fill="none" stroke="${B}" stroke-width="6" stroke-linecap="round"/>`,
  stima: `<rect x="2" y="54" width="96" height="30" rx="5" fill="#FFCB2E"/><path d="M14 54V68M26 54V63M38 54V68M50 54V63M62 54V68M74 54V63M86 54V68" stroke="${N}" stroke-width="4"/><path d="M8 28Q50 -10 92 28Q50 66 8 28Z" fill="${B}" stroke="${N}" stroke-width="4"/><circle cx="50" cy="28" r="14" fill="#2A35D8"/><circle cx="50" cy="28" r="6" fill="${N}"/>`,
  stella: `<path d="M50 4L64 34L97 38L72 60L79 93L50 76L21 93L28 60L3 38L36 34Z" fill="#FFCB2E" stroke="${B}" stroke-width="4" stroke-linejoin="round"/><circle cx="40" cy="50" r="5" fill="${N}"/><circle cx="60" cy="50" r="5" fill="${N}"/><path d="M40 62Q50 70 60 62" fill="none" stroke="${N}" stroke-width="4" stroke-linecap="round"/>`,
  kart: `<rect x="2" y="60" width="22" height="34" rx="8" fill="${N}"/><rect x="76" y="60" width="22" height="34" rx="8" fill="${N}"/><path d="M24 40Q22 8 50 8Q78 8 76 40Q50 48 24 40Z" fill="#C97A2B"/><path d="M24 36Q50 46 76 36L73 64H27Z" fill="#7A3B1D"/><circle cx="41" cy="45" r="4" fill="${B}"/><circle cx="59" cy="45" r="4" fill="${B}"/><circle cx="38" cy="22" r="3.500" fill="${N}"/><circle cx="58" cy="18" r="3.500" fill="#FF8A2E"/><path d="M18 62Q50 52 82 62L86 86Q50 94 14 86Z" fill="#E3291B"/><circle cx="29" cy="74" r="5" fill="#FFE98A"/><circle cx="71" cy="74" r="5" fill="#FFE98A"/><rect x="40" y="66" width="20" height="18" rx="4" fill="${B}"/>`,
  sorpresa: `<rect x="12" y="44" width="76" height="50" rx="5" fill="#E3291B"/><rect x="6" y="30" width="88" height="20" rx="5" fill="#FF6B4A"/><rect x="42" y="30" width="16" height="64" fill="#FFCB2E"/><path d="M50 30Q20 28 24 12Q36 2 50 30Q64 2 76 12Q80 28 50 30Z" fill="none" stroke="#FFCB2E" stroke-width="7" stroke-linejoin="round"/>`,
  probabile: `<circle cx="22" cy="40" r="13" fill="#7CC8FF"/><circle cx="78" cy="40" r="13" fill="#4FD8A4"/><path d="M2 88Q2 58 22 58Q42 58 42 88ZM58 88Q58 58 78 58Q98 58 98 88Z" fill="${N}"/><circle cx="50" cy="42" r="17" fill="#FF6B4A"/><path d="M22 94Q22 62 50 62Q78 62 78 94Z" fill="#E3291B"/><path d="M34 28L31 6L42 15L50 3L58 15L69 6L66 28Z" fill="#56219B"/>`,
  disegno: `<path d="M8 84Q24 60 36 78T66 84T94 76" fill="none" stroke="#2A35D8" stroke-width="8" stroke-linecap="round"/><g transform="rotate(38 56 40)"><rect x="46" y="-4" width="20" height="14" rx="4" fill="#E3291B"/><rect x="46" y="8" width="20" height="46" fill="#FFCB2E"/><path d="M46 54H66L56 74Z" fill="${B}"/><path d="M52.500 67H59.500L56 74Z" fill="${N}"/></g>`,
  intruso: `<path d="M20 98Q18 66 50 66Q82 66 80 98Z" fill="#C98A4B"/><path d="M50 70L38 98H62Z" fill="${B}"/><path d="M50 74L45 80L50 98L55 80Z" fill="#E3291B"/><circle cx="50" cy="46" r="24" fill="#FFE3C2"/><path d="M22 36Q24 8 50 8Q76 8 78 36Z" fill="${N}"/><rect x="10" y="32" width="80" height="9" rx="4.500" fill="${N}"/><path d="M26 28H74" stroke="#E3291B" stroke-width="7"/><path d="M28 42H48V50Q38 58 29 50ZM52 42H72V50Q62 58 52 50Z" fill="${N}"/><path d="M42 62Q50 66 58 60" fill="none" stroke="${N}" stroke-width="4" stroke-linecap="round"/>`,
  canzone: `<path d="M34 74V20L84 10V64" fill="none" stroke="${B}" stroke-width="9" stroke-linejoin="round"/><path d="M34 32L84 22" stroke="${B}" stroke-width="9"/><ellipse cx="22" cy="76" rx="18" ry="14" transform="rotate(-18 22 76)" fill="#FFCB2E"/><ellipse cx="72" cy="66" rx="18" ry="14" transform="rotate(-18 72 66)" fill="#FF9EC7"/>`,
  luci: `<path d="M2 16Q50 52 98 16" fill="none" stroke="#4FD8A4" stroke-width="6" stroke-linecap="round"/><g stroke="${B}" stroke-width="3"><path d="M10 34Q24 26 34 40Q36 62 18 72Q4 54 10 34Z" fill="#FF6B4A"/><path d="M40 46Q50 40 60 46Q68 66 50 84Q32 66 40 46Z" fill="#FFD23F"/><path d="M90 34Q76 26 66 40Q64 62 82 72Q96 54 90 34Z" fill="#7CC8FF"/></g><path d="M50 90V98M34 86L29 93M66 86L71 93" stroke="#FFD23F" stroke-width="5" stroke-linecap="round"/>`,
  bugia: `<circle cx="42" cy="58" r="32" fill="#FFE3C2"/><path d="M10 44Q14 6 50 10Q70 14 74 44Z" fill="#E3291B"/><rect x="6" y="38" width="72" height="13" rx="6.5" fill="${B}"/><circle cx="58" cy="10" r="9" fill="${B}"/><circle cx="32" cy="60" r="4.5" fill="${N}"/><circle cx="52" cy="60" r="4.5" fill="${N}"/><path d="M44 65L98 60Q100 66 98 72L44 75Z" fill="#FF9EC7"/><path d="M32 80Q42 84 50 80" fill="none" stroke="${N}" stroke-width="4" stroke-linecap="round"/>`,
  tombola: `<rect x="4" y="38" width="68" height="54" rx="7" fill="${B}"/><path d="M27 42V88M49 42V88M8 65H68" stroke="${N}" stroke-width="3"/><circle cx="16" cy="77" r="7" fill="#E3291B"/><circle cx="38" cy="53" r="7" fill="#E3291B"/><circle cx="68" cy="33" r="29" fill="#FFCB2E"/><circle cx="68" cy="33" r="18" fill="${B}"/><path d="M59 26H75L66 43" fill="none" stroke="${N}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
};
const icona = (chiave) => `<svg class="icona" viewBox="0 0 100 100" aria-hidden="true">${ICONE[chiave] || ''}</svg>`;
const LOGO = '<h1 class="logo"><span>Natale</span><b>Party</b></h1>';
const SPUNTA = '<svg class="spunta" viewBox="0 0 24 24" aria-label="giusta"><path d="M4 13L10 19L21 6" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const LETTERE = 'ABCD';
// le quattro luci: ognuna ha colore e forma, così si distinguono anche senza vedere bene i colori
const FORME = ['<path d="M50 8L62 37L94 39L69 59L78 91L50 73L22 91L31 59L6 39L38 37Z"/>', '<circle cx="50" cy="50" r="38"/>', '<rect x="15" y="15" width="70" height="70" rx="10"/>', '<path d="M50 88Q6 56 13 31Q22 8 50 30Q78 8 87 31Q94 56 50 88Z"/>'];
const luce = (i) => `<svg class="forma" viewBox="0 0 100 100" fill="currentColor" aria-label="${['stella rossa', 'cerchio giallo', 'quadrato verde', 'cuore azzurro'][i]}">${FORME[i]}</svg>`;
const filaLuci = (s) => `<div class="fila-luci">${s.map((i) => `<span class="l${i}">${luce(i)}</span>`).join('')}</div>`;
const tempoGara = (ms) => `${Math.floor(ms / 60000)}:${(ms / 1000 % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;
const cifre = (n) => Number(n).toLocaleString('it-IT');
