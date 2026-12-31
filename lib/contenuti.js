'use strict';
// Tutti i testi del gioco: aggiungete pure le vostre domande e frasi!
// Dove c’è {nome} il gioco mette da solo il nome di una persona collegata in quel momento.

// [domanda, risposta giusta, sbagliata, sbagliata, sbagliata]
const QUIZ = [
  // Natale
  ['Come si chiama la renna dal naso rosso?', 'Rudolph', 'Cometa', 'Fulmine', 'Ballerina'],
  ['Il pandoro viene da…', 'Verona', 'Torino', 'Bologna', 'Genova'],
  ['Chi ha scritto “Canto di Natale”?', 'Charles Dickens', 'Mark Twain', 'Gianni Rodari', 'Victor Hugo'],
  ['Come si chiama il vecchio avaro di “Canto di Natale”?', 'Scrooge', 'Grinch', 'Geppetto', 'Arpagone'],
  ['Chi porta i regali il 13 dicembre in alcune zone d’Italia?', 'Santa Lucia', 'Santa Chiara', 'Santa Rita', 'Santa Barbara'],
  ['Quale NON è uno dei doni dei Re Magi?', 'Argento', 'Oro', 'Incenso', 'Mirra'],
  ['Chi realizzò il presepe di Greccio, nel 1223?', 'San Francesco', 'San Nicola', 'San Gennaro', 'Dante'],
  ['Da quale santo deriva Babbo Natale?', 'San Nicola', 'San Giuseppe', 'San Martino', 'San Silvestro'],
  ['Rovaniemi, “la città di Babbo Natale”, è in…', 'Finlandia', 'Norvegia', 'Islanda', 'Canada'],
  ['Quale pianta, appesa in casa, invita a darsi un bacio?', 'Vischio', 'Agrifoglio', 'Pungitopo', 'Rosmarino'],
  ['Quante punte ha di solito un fiocco di neve?', 'Sei', 'Cinque', 'Otto', 'Quattro'],
  ['Nella smorfia napoletana, che numero è Natale?', '25', '24', '12', '90'],
  ['Nella smorfia napoletana, il 90 è…', 'La paura', 'La fortuna', 'La suocera', 'Il panettone'],
  ['Quanti numeri ci sono su una cartella della tombola?', '15', '10', '20', '25'],
  ['Chi ha scritto “Tu scendi dalle stelle”?', 'Sant’Alfonso de’ Liguori', 'Giuseppe Verdi', 'Domenico Modugno', 'San Francesco'],
  ['In quale regione nascono gli struffoli?', 'Campania', 'Veneto', 'Piemonte', 'Sardegna'],
  ['Il torrone è fatto con miele, zucchero, frutta secca e…', 'Albume d’uovo', 'Burro', 'Farina', 'Panna'],
  // film e canzoni
  ['In “Mamma, ho perso l’aereo” come si chiama il bambino?', 'Kevin', 'Billy', 'Charlie', 'Timmy'],
  ['In “Mamma, ho perso l’aereo” dove va in vacanza la famiglia?', 'Parigi', 'Roma', 'Londra', 'Miami'],
  ['In “Frozen” come si chiama il pupazzo di neve?', 'Olaf', 'Sven', 'Kristoff', 'Hans'],
  ['Chi canta “All I Want for Christmas Is You”?', 'Mariah Carey', 'Madonna', 'Beyoncé', 'Whitney Houston'],
  ['“Last Christmas” è una canzone degli…', 'Wham!', 'ABBA', 'Queen', 'Europe'],
  ['Di che colore è il Grinch?', 'Verde', 'Blu', 'Viola', 'Grigio'],
  ['In “Una poltrona per due” con cosa si arricchiscono alla fine?', 'Succo d’arancia', 'Petrolio', 'Oro', 'Caffè'],
  ['Come si chiama l’elefantino volante della Disney?', 'Dumbo', 'Bambi', 'Pongo', 'Baloo'],
  // un po’ di tutto
  ['Quanti cuori ha un polpo?', 'Tre', 'Uno', 'Due', 'Otto'],
  ['Qual è la capitale dell’Australia?', 'Canberra', 'Sydney', 'Melbourne', 'Perth'],
  ['In che anno l’uomo ha messo piede sulla Luna?', '1969', '1959', '1975', '1981'],
  ['Qual è il pianeta più grande del Sistema Solare?', 'Giove', 'Saturno', 'Nettuno', 'Terra'],
  ['In quale città si trova il Ponte di Rialto?', 'Venezia', 'Firenze', 'Roma', 'Verona'],
  ['Quante volte l’Italia ha vinto i Mondiali di calcio maschili?', 'Quattro', 'Tre', 'Cinque', 'Due'],
  ['Quale formaggio va nel tiramisù?', 'Mascarpone', 'Ricotta', 'Stracchino', 'Robiola'],
  ['Quale di questi NON va nella carbonara?', 'Panna', 'Uova', 'Guanciale', 'Pecorino'],
  ['Quante corde ha un violino?', 'Quattro', 'Sei', 'Cinque', 'Tre'],
  ['Qual è l’animale terrestre più veloce?', 'Il ghepardo', 'Il leone', 'Il cavallo', 'La lepre'],
  ['Dove tiene le uova il pinguino imperatore?', 'Sulle zampe', 'In un nido di sassi', 'Sotto la neve', 'In bocca'],
  ['Quanti lati ha un esagono?', 'Sei', 'Cinque', 'Otto', 'Sette'],
  ['Qual è l’osso più lungo del corpo?', 'Il femore', 'La tibia', 'L’omero', 'La colonna'],
  ['Qual è il vulcano attivo più alto d’Europa?', 'Etna', 'Vesuvio', 'Stromboli', 'Vulcano'],
  ['Quale eroe dei videogiochi fa l’idraulico?', 'Super Mario', 'Sonic', 'Pac-Man', 'Pikachu'],
];

// [frase con ___, la verità]
const BUGIE = [
  ['In Giappone, per Natale, moltissime famiglie mangiano ___.', 'pollo fritto'],
  ['Nel 1965 la prima canzone suonata nello spazio è stata ___.', 'Jingle Bells'],
  ['Il primo SMS della storia, nel 1992, diceva: “___”.', 'Buon Natale'],
  ['In Norvegia, la vigilia di Natale, c’è chi nasconde ___ per paura delle streghe.', 'le scope'],
  ['In Ucraina si decora l’albero di Natale anche con finte ___.', 'ragnatele'],
  ['In Catalogna, a Natale, i bambini prendono a bastonate ___ per farne uscire i dolci.', 'un tronco'],
  ['In Islanda si racconta di un gatto gigante che mangia chi a Natale non riceve ___.', 'vestiti nuovi'],
  ['A Caracas, in Venezuela, c’è chi va alla messa di Natale ___.', 'sui pattini'],
  ['A Gävle, in Svezia, ogni Natale costruiscono un’enorme capra di paglia che spesso finisce ___.', 'bruciata'],
  ['In Svezia, la vigilia, moltissime famiglie si fermano alle tre per guardare in TV ___.', 'Paperino'],
  ['A Oaxaca, in Messico, il 23 dicembre c’è una gara di sculture fatte con ___.', 'i ravanelli'],
  ['Alcuni dei primi alberi di Natale artificiali erano fatti con piume di ___.', 'oca'],
  ['La renna Rudolph fu inventata nel 1939 per la pubblicità di ___.', 'un grande magazzino'],
  ['Negli Stati Uniti c’è chi nasconde nell’albero un addobbo a forma di ___: chi lo trova vince.', 'cetriolo'],
  ['In Repubblica Ceca la carpa di Natale, prima di finire in pentola, veniva tenuta ___.', 'nella vasca da bagno'],
  ['In Danimarca, a Capodanno, contro le porte degli amici si lanciano ___.', 'piatti'],
  ['In Finlandia, la vigilia di Natale, è tradizione fare ___.', 'la sauna'],
  ['Il wombat fa la cacca a forma di ___.', 'cubo'],
  ['L’animale nazionale della Scozia è ___.', 'l’unicorno'],
  ['Le lontre marine, per non perdersi mentre dormono, si tengono ___.', 'per mano'],
  ['In Svizzera è vietato tenere da solo, senza un compagno, un ___.', 'porcellino d’India'],
  ['I gatti non sentono il sapore ___.', 'dolce'],
];

// Si leggono dopo “Secondo voi, chi…”
const CHI = [
  'si addormenta sul divano prima del dolce?',
  'ricicla i regali degli altri?',
  'dice “sono a dieta” e poi fa il terzo bis?',
  'bara a tombola?',
  'compra i regali all’ultimo minuto?',
  'piange guardando i film di Natale?',
  'brucerebbe l’arrosto?',
  'canta a squarciagola stonando?',
  'si perde anche con il navigatore?',
  'dice “arrivo tra 5 minuti” ed è ancora in pigiama?',
  'toglie i canditi dal panettone?',
  'sopravvivrebbe più a lungo a un’apocalisse zombie?',
  'parla con animali, piante o elettrodomestici?',
  'cerca il telefono mentre ce l’ha in mano?',
  'racconta sempre la stessa storia?',
  'si arrabbia di più quando perde?',
  'sarebbe perfetto come Babbo Natale?',
  'finisce tutta l’acqua calda?',
  'nasconde il cioccolato per non dividerlo?',
  'manda i vocali da sette minuti?',
  'vincerebbe un reality show?',
  'ride nei momenti meno opportuni?',
  'dice “non mi serve niente” e poi ci resta male?',
  'sparisce quando c’è da lavare i piatti?',
  'porterebbe a casa una renna?',
  'spenderebbe tutta una vincita in un giorno?',
  'chiede “quando si mangia?” ogni dieci minuti?',
  'legge i messaggi e risponde dopo tre giorni?',
  'porta a casa più avanzi?',
  'fa la foto di gruppo con il dito davanti?',
];
// {nome} è una persona collegata, che in quel giro non si può votare
const CHI_PRESENTI = [
  'straccerebbe {nome} a carte?',
  'resisterebbe una settimana in tenda con {nome}?',
  'farebbe la migliore imitazione di {nome}?',
  'darebbe a {nome} l’ultima fetta di dolce?',
  'convincerebbe {nome} a fare karaoke?',
  'farebbe uno scherzo a {nome} senza farsi scoprire?',
  'indovinerebbe subito cosa sta pensando {nome}?',
  'ruberebbe una patatina dal piatto di {nome}?',
  'partirebbe domani per un viaggio con {nome}?',
  'sarebbe il complice perfetto di {nome} in una rapina?',
];

// “Quanto mi conosci?”: {nome} risponde la verità, gli altri indovinano
const CONOSCI = [
  ['{nome} vince 1000 euro da spendere oggi. Cosa fa?', 'Shopping', 'Un viaggio', 'Una cena per tutti', 'Li mette da parte'],
  ['Cosa mangerebbe {nome} di nascosto a mezzanotte?', 'Qualcosa di dolce', 'Qualcosa di salato', 'Gli avanzi della cena', 'Niente, dorme'],
  ['Qual è la vacanza ideale di {nome}?', 'Mare', 'Montagna', 'Una grande città', 'Il divano di casa'],
  ['Quale superpotere sceglierebbe {nome}?', 'Volare', 'Essere invisibile', 'Leggere nel pensiero', 'Fermare il tempo'],
  ['Panettone o pandoro? {nome} sceglie…', 'Panettone', 'Pandoro', 'Tutti e due', 'Nessuno dei due'],
  ['Cosa fa innervosire di più {nome}?', 'Chi arriva in ritardo', 'Chi mastica rumorosamente', 'Chi non ascolta', 'Il telefono scarico'],
  ['Quale animale terrebbe in casa {nome}?', 'Un cane', 'Un gatto', 'Un animale strano', 'Nessuno, per carità'],
  ['Qual è il momento della giornata preferito da {nome}?', 'La mattina presto', 'Il pomeriggio', 'La sera', 'La notte fonda'],
  ['C’è un ragno in camera. Cosa fa {nome}?', 'Urla', 'Lo porta fuori con calma', 'Chiama rinforzi', 'Ci dorme insieme'],
  ['Cosa si porterebbe {nome} su un’isola deserta?', 'Il telefono', 'Un buon libro', 'Cibo a volontà', 'Una persona di questa stanza'],
  ['Di cosa ha più paura {nome}?', 'Altezza', 'Insetti e serpenti', 'Buio', 'Restare senza connessione'],
  ['Se fosse un pezzo del pranzo di Natale, {nome} sarebbe…', 'L’antipasto', 'Il primo', 'Il dolce', 'Il caffè'],
  ['Che voto si dà {nome} come ballerino o ballerina?', 'Da 1 a 3', 'Da 4 a 6', 'Da 7 a 9', '10 e lode'],
  ['Film stasera: cosa sceglie {nome}?', 'Uno da ridere', 'Uno da piangere', 'Uno d’azione', 'Uno di paura'],
  ['Cosa ordina {nome} in pizzeria?', 'Una margherita', 'Una piccante', 'Una con mille cose sopra', 'Non prende la pizza'],
  ['Cosa cambierebbe {nome} del Natale?', 'Meno parenti', 'Più regali', 'Più giorni di festa', 'Niente, è perfetto'],
  ['{nome} riceve un regalo orribile. Cosa fa?', 'Finge entusiasmo', 'Lo dice in faccia', 'Lo ricicla', 'Scoppia a ridere'],
  ['Quale lavoro da film farebbe {nome}?', 'Astronauta', 'Spia', 'Cantante famoso', 'Chef stellato'],
  ['Dove tornerebbe {nome} con la macchina del tempo?', 'All’infanzia', 'All’antica Roma', 'Ai dinosauri', 'Andrebbe nel futuro'],
  ['Come si sveglia {nome}?', 'Subito, senza sveglia', 'Alla prima sveglia', 'Alla decima sveglia', 'Solo con le cannonate'],
  ['Quale faccenda odia di più {nome}?', 'Lavare i piatti', 'Stirare', 'Riordinare', 'Portare giù la spazzatura'],
  ['Cosa fa {nome} quando si perde per strada?', 'Chiede a qualcuno', 'Guarda il telefono', 'Va avanti a caso', 'Dà la colpa agli altri'],
  ['Qual è la stagione preferita di {nome}?', 'Primavera', 'Estate', 'Autunno', 'Inverno'],
  ['Quanto resiste {nome} senza telefono?', 'Un’ora', 'Mezza giornata', 'Una settimana', 'Per sempre'],
];

const PAROLE = [
  'babbo natale', 'renna', 'slitta', 'pupazzo di neve', 'albero di natale', 'panettone', 'befana',
  'calza', 'camino', 'regalo', 'stella cometa', 'presepe', 'angelo', 'candela', 'campana', 'elfo',
  'igloo', 'pinguino', 'orso polare', 'sciatore', 'guanti', 'sciarpa', 'cioccolata calda',
  'brindisi', 'fuochi d’artificio', 'ghirlanda', 'omino di pan di zenzero', 'tavolata', 'piatti da lavare',
  'mandarino', 'divano', 'telecomando', 'aspirapolvere', 'nonno che dorme', 'foto di famiglia',
  'gatto', 'elefante', 'giraffa', 'bicicletta', 'aereo', 'dinosauro', 'pizza', 'ombrello', 'pirata',
  'sirena', 'astronauta', 'vulcano', 'castello', 'chitarra', 'dentista', 'fantasma', 'spaghetti',
  'squalo', 'polpo', 'unicorno', 'robot', 'lumaca', 'torre di pisa', 'semaforo', 'doccia',
];

// ---------------- LA FAMIGLIA (nomi inventati: metteteci i vostri) ----------------
// Domande sui nomi: [persona, domanda, risposta]. Escono solo se la persona è collegata;
// le risposte sbagliate sono altri nomi di famiglia, prima di tutto quelli dei presenti.
const QUIZ_NOMI = [
  [['Nonno Natale'], 'Quale nome di famiglia si festeggia il 25 dicembre?', 'Natale'],
  [['Nonna Stella'], 'Chi ha il nome giusto per stare in cima all’albero?', 'Stella'],
  [['Zia Perla'], 'Quale nome di famiglia si può trovare dentro un’ostrica?', 'Perla'],
  [['Zio Bruno'], 'Quale nome di famiglia è anche un colore di capelli?', 'Bruno'],
  [['Marco'], 'Chi si chiama come il Polo che arrivò fino in Cina?', 'Marco'],
  [['Chiara'], 'Quale nome di famiglia è il contrario di “scura”?', 'Chiara'],
  [['Gaia'], 'Quale nome di famiglia vuol dire “allegra”?', 'Gaia'],
  [['Noè'], 'Chi si chiama come quello dell’arca?', 'Noè'],
  [['Romeo'], 'Chi ha lo stesso nome dell’innamorato di Giulietta?', 'Romeo'],
  [['Gloria'], 'Quale nome di famiglia viene prima di “in excelsis Deo”?', 'Gloria'],
  [['Pietro'], 'Chi ha il nome del santo con le chiavi del Paradiso?', 'Pietro'],
  [['Viola'], 'Quale nome di famiglia è anche uno strumento musicale?', 'Viola'],
  [['Aurora'], 'Chi si chiama come la Bella Addormentata di Disney?', 'Aurora'],
];
// Come siete entrati nel gioco → nome semplice
const FAMIGLIA = {
  'Nonno Natale': 'Natale', 'Nonna Stella': 'Stella', 'Zia Perla': 'Perla', 'Zio Bruno': 'Bruno',
  'Marco': 'Marco', 'Chiara': 'Chiara', 'Gaia': 'Gaia', 'Noè': 'Noè',
  'Romeo': 'Romeo', 'Gloria': 'Gloria', 'Pietro': 'Pietro', 'Viola': 'Viola', 'Aurora': 'Aurora',
};

// La smorfia (in versione da tavola con i bambini presenti)
const SMORFIA = `L’Italia|La bambina|La gatta|Il maiale|La mano|Quella che guarda per terra|Il vaso|La Madonna|La figliata|I fagioli|I topolini|Il soldato|Sant’Antonio|L’ubriaco|Il ragazzo|Il sedere|La disgrazia|Il sangue|La risata|La festa|La donna|Il pazzo|Lo scemo|Le guardie|Natale!|Nanninella|Il vaso da notte|Il seno|Il papà dei bambini|Le palle del tenente|Il padrone di casa|Il capitone|Gli anni di Cristo|La testa|L’uccellino|Le castagnole|Il monaco|Le mazzate|La corda al collo|L’ernia|Il coltello|Il caffè|La pettegola al balcone|Il carcere|Il vino buono|I soldi|Il morto|Il morto che parla|Il pezzo di carne|Il pane|Il giardino|La mamma|Il vecchio|Il cappello|La musica|La caduta|Il gobbo|Il pacco|I peli|Il lamento|Il cacciatore|Il morto ammazzato|La sposa|La marsina|Il pianto|Le due zitelle|Il totano nella chitarra|La zuppa cotta|Sottosopra|Il palazzo|L’uomo da poco|La meraviglia|L’ospedale|La grotta|Pulcinella|La fontana|I diavoli|La bella ragazza|Il ladro|La bocca|I fiori|La tavola imbandita|Il maltempo|La chiesa|Le anime del purgatorio|La bottega|I pidocchi|I caciocavalli|La vecchia|La paura`.split('|');

// Il mimo: cose che si fanno capire senza parlare
const MIMI = `Babbo Natale|la renna|il pupazzo di neve|la Befana|l’elfo|scartare un regalo|un regalo che non piace|addobbare l’albero|mettere la stella in cima all’albero|scendere dal camino|tirare palle di neve|sciare|pattinare sul ghiaccio|la slitta|il presepe|cantare in coro|giocare a tombola|vincere a carte|stappare lo spumante|mangiare il torrone duro|tagliare il panettone|il cenone infinito|dormire sul divano dopo pranzo|slacciarsi la cintura dopo mangiato|sparecchiare|lavare i piatti|impastare la pizza|mangiare gli spaghetti|bere un caffè bollente|mangiare un gelato|mangiare il peperoncino|cucinare una frittata|il gatto|il cane|la gallina|la scimmia|l’elefante|il pinguino|il coccodrillo|il serpente|il canguro|la giraffa|la zanzara|il ragno|il cavallo|il granchio|la farfalla|il leone|l’orso|il dentista|il parrucchiere|il vigile urbano|il pizzaiolo|il portiere di calcio|l’arbitro|il direttore d’orchestra|il fotografo|il pompiere|l’astronauta|il mago|il pirata|il robot|il fantasma|la statua|il vampiro|il supereroe|la sposa|il neonato|guidare nel traffico|parcheggiare|andare in moto|andare in bicicletta|remare|pescare|nuotare|fare surf|giocare a tennis|giocare a basket|tirare un rigore|sollevare pesi|saltare la corda|fare yoga|ballare il valzer|ballare il tango|suonare la chitarra|suonare il pianoforte|suonare la batteria|suonare il violino|farsi un selfie|cercare gli occhiali|cercare il telefono|perdere il treno|dormire e russare|svegliarsi tardi|lavarsi i denti|fare la doccia|farsi la barba|mettersi il rossetto|stirare|passare l’aspirapolvere|cambiare un pannolino|montare un mobile|appendere un quadro|cambiare una lampadina|aprire l’ombrello col vento|camminare sul ghiaccio|pestare una cacca|avere il singhiozzo|starnutire|avere freddo|avere caldissimo|innamorarsi|litigare al telefono|guardare un film horror|guardare un film triste|la statua della Libertà|la torre di Pisa|Pinocchio|Cappuccetto Rosso|Titanic|Spider-Man|Harry Potter|King Kong`.split('|');

// Le squadre “per famiglie” (chi ha un altro nome va dove sono di meno)
const FAMIGLIE = [
  { nome: 'Casa Abete', chi: ['Marco', 'Chiara', 'Gaia', 'Noè'] },
  { nome: 'Casa Vischio', chi: ['Nonno Natale', 'Nonna Stella', 'Zia Perla', 'Zio Bruno'] },
  { nome: 'Casa Cannella', chi: ['Romeo', 'Gloria', 'Pietro', 'Viola', 'Aurora'] },
];

// A occhio: [domanda, numero giusto, unità]. Vince chi ci va più vicino.
const STIME = [
  ['Quante ossa ha un adulto?', 206, 'ossa'],
  ['Quanto è alta la Torre Eiffel, antenne comprese?', 330, 'metri'],
  ['Quanto è lungo il Po?', 652, 'km'],
  ['Quanto è alto l’Everest?', 8849, 'metri'],
  ['Quanto dista in media la Luna dalla Terra?', 384400, 'km'],
  ['Quanti tasti ha un pianoforte?', 88, 'tasti'],
  ['Quanto fa la somma di tutti i numeri della tombola, da 1 a 90?', 4095, ''],
  ['Quante ore ci sono nel mese di dicembre?', 744, 'ore'],
  ['Quanti minuti ci sono in un giorno?', 1440, 'minuti'],
  ['Quante ore ci sono in una settimana?', 168, 'ore'],
  ['Quanti giorni mancano a Natale il giorno di Ferragosto?', 132, 'giorni'],
  ['Quanto era lungo il Titanic?', 269, 'metri'],
  ['Quanto è lunga una maratona?', 42195, 'metri'],
  ['A che altezza è il canestro del basket?', 305, 'cm'],
  ['Quanto è larga una porta da calcio?', 732, 'cm'],
  ['Quanti gradini ci sono per salire sulla cupola del Duomo di Firenze?', 463, 'gradini'],
  ['Quanti Stati fanno parte dell’ONU?', 193, 'Stati'],
  ['In che anno sono iniziate le trasmissioni della TV italiana?', 1954, ''],
  ['In che anno è nata la Vespa?', 1946, ''],
  ['In che anno è uscita la Nuova Fiat 500, quella piccolina?', 1957, ''],
  ['In che anno è arrivata la Nutella?', 1964, ''],
  ['In che anno si è tenuto il primo Festival di Sanremo?', 1951, ''],
  ['In che anno è affondato il Titanic?', 1912, ''],
  ['In che anno è uscito al cinema “Mamma, ho perso l’aereo”?', 1990, ''],
  ['In che anno è uscito al cinema “Una poltrona per due”?', 1983, ''],
  ['In che anno è uscito al cinema “Il re leone”?', 1994, ''],
  ['In che anno è uscito al cinema il primo “Frozen”?', 2013, ''],
  ['In che anno è uscita al cinema la “Biancaneve” di Disney?', 1937, ''],
  ['In che anno è stato pubblicato “Canto di Natale” di Dickens?', 1843, ''],
  ['In che anno è uscito il primo iPhone?', 2007, ''],
  ['In che anno è nato WhatsApp?', 2009, ''],
  ['In che anno le monete in euro sono arrivate nelle nostre tasche?', 2002, ''],
  ['In che anno si sono tenute le Olimpiadi di Roma?', 1960, ''],
];

// La bomba: si dice una cosa ad alta voce e si passa
const CATEGORIE = `Cose che si trovano in frigo|Dolci di Natale|Animali con quattro zampe|Città italiane|Squadre di calcio|Cose che si mettono in valigia|Gusti di gelato|Cartoni animati|Cose rosse|Cose verdi|Cose rotonde|Cose che pungono|Cose che fanno rumore|Verdure|Frutti|Formaggi|Tipi di pasta|Pizze|Cose che stanno in bagno|Cose che si trovano al mare|Cose che si trovano in montagna|Mestieri|Sport|Strumenti musicali|Parti del corpo|Vestiti|Cantanti italiani|Film di Natale|Canzoni di Natale|Cose da mettere sull’albero|Scuse per arrivare in ritardo|Regali da non fare alla nonna|Cose che si dicono ai bambini|Cose che fanno arrabbiare la mamma|Animali che volano|Animali che vivono nell’acqua|Nomi che iniziano con la M|Nomi che iniziano con la A|Parole che finiscono in “ino”|Paesi del mondo|Mezzi di trasporto|Cose che si trovano a scuola|Personaggi delle fiabe|Cose che costano meno di un euro|Marche di automobili|Cose che si fanno a Capodanno`.split('|');

// L'intruso: una categoria e le parole possibili (una è quella segreta, tre fanno da trappola)
const INTRUSO = `Dolci di Natale: panettone, pandoro, torrone, struffoli, panforte
Sulla tavola della vigilia: lenticchie, capitone, tortellini, spumante, mandarini
Addobbi: presepe, albero, ghirlanda, stella cometa, calza della Befana
Animali della fattoria: mucca, gallina, maiale, pecora, cavallo
Animali selvatici: leone, elefante, giraffa, orso, coccodrillo
Animali del mare: delfino, squalo, polpo, medusa, granchio
In cucina: forno, frigorifero, padella, moka, lavastoviglie
In bagno: doccia, specchio, spazzolino, asciugamano, bilancia
In salotto: divano, telecomando, tappeto, lampadario, camino
Piatti italiani: pizza, lasagne, carbonara, risotto, parmigiana
Frutta: anguria, banana, fragola, ananas, uva
Gelati: pistacchio, cioccolato, limone, stracciatella, nocciola
Città: Roma, Venezia, Napoli, Milano, Firenze
Luoghi di vacanza: spiaggia, montagna, campeggio, crociera, agriturismo
Edifici: ospedale, scuola, chiesa, stadio, supermercato
Mestieri: dentista, pompiere, parrucchiere, cuoco, vigile urbano
Sport: calcio, nuoto, tennis, sci, pallavolo
Mezzi di trasporto: aereo, treno, bicicletta, traghetto, trattore
Strumenti musicali: chitarra, pianoforte, tamburo, violino, tromba
Vestiti: cravatta, pigiama, costume da bagno, cappotto, calzini
Personaggi di fantasia: Pinocchio, Cenerentola, Cappuccetto Rosso, Babbo Natale, Dracula
Feste: Capodanno, Carnevale, Pasqua, Ferragosto, Halloween
Occasioni: matrimonio, compleanno, laurea, battesimo, trasloco
Che tempo fa: neve, temporale, nebbia, arcobaleno, vento
Oggetti in tasca: telefono, chiavi, portafoglio, fazzoletto, occhiali
Giochi: tombola, scacchi, nascondino, carte, puzzle
Cose della scuola: zaino, lavagna, pagella, compiti, ricreazione
Nel cielo: luna, sole, stella cadente, nuvola, mongolfiera
Colazione: cappuccino, cornetto, biscotti, marmellata, spremuta
Attrezzi: martello, trapano, scala, cacciavite, pennello`.split('\n').map((r) => { const [categoria, parole] = r.split(': '); return { categoria, parole: parole.split(', ') }; });

// Che canzone è? Solo melodie libere da diritti. Una nota è "E4" (un tempo) o "E4*1.5"; "-" è una pausa.
// Le risposte sbagliate si pescano dallo stesso gruppo.
const CANZONI = [
  ['natale', 'Jingle Bells', 'James Pierpont', 210, 'E4 E4 E4*2 E4 E4 E4*2 E4 G4 C4*1.5 D4*.5 E4*4 F4 F4 F4*1.5 F4*.5 F4 E4 E4 E4*.5 E4*.5 E4 D4 D4 E4 D4*2 G4*2'],
  ['natale', 'Astro del ciel', 'Franz Xaver Gruber', 108, 'G4*1.5 A4*.5 G4 E4*3 G4*1.5 A4*.5 G4 E4*3 D5*2 D5 B4*3 C5*2 C5 G4*3'],
  ['natale', 'Adeste fideles', 'canto tradizionale', 160, 'G4 G4*2 D4 G4 A4*2 D4*2 B4 A4 B4 C5 B4*2 A4 G4 G4*2 F#4 E4 F#4 G4 A4 B4 F#4*3 E4 D4*4'],
  ['natale', 'We Wish You a Merry Christmas', 'canto inglese', 150, 'D4 G4 G4*.5 A4*.5 G4*.5 F#4*.5 E4 E4 E4 A4 A4*.5 B4*.5 A4*.5 G4*.5 F#4 D4 D4 B4 B4*.5 C5*.5 B4*.5 A4*.5 G4 E4 D4*.5 D4*.5 E4 A4 F#4 G4*3'],
  ['natale', 'O Tannenbaum (L’albero di Natale)', 'canto tedesco', 100, 'C4*.5 F4*.75 F4*.25 F4*1.5 G4*.5 A4*.75 A4*.25 A4*1.5 A4*.5 G4*.5 A4*.5 A#4 E4 G4 F4*2'],
  ['natale', 'Deck the Halls (Fa la la la la)', 'canto gallese', 160, 'G4*1.5 F4*.5 E4 D4 C4 D4 E4 C4 D4*.5 E4*.5 F4*.5 D4*.5 E4*1.5 D4*.5 C4 B3 C4*2'],
  ['natale', 'Joy to the World', 'Lowell Mason', 130, 'D5*2 C#5*1.5 B4*.5 A4*3 G4 F#4*2 E4*2 D4*3 A4 B4*3 B4 C#5*3 C#5 D5*4'],
  ['natale', 'Carol of the Bells', 'Mykola Leontovyč', 190, 'A#4 A4*.5 A#4*.5 G4 A#4 A4*.5 A#4*.5 G4 A#4 A4*.5 A#4*.5 G4 A#4 A4*.5 A#4*.5 G4 D5 C5*.5 D5*.5 A#4 D5 C5*.5 D5*.5 A#4'],
  ['classica', 'Per Elisa', 'Ludwig van Beethoven', 260, 'E5 D#5 E5 D#5 E5 B4 D5 C5 A4*3 C4 E4 A4 B4*3 E4 G#4 B4 C5*3'],
  ['classica', 'Inno alla gioia', 'Ludwig van Beethoven', 140, 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4*1.5 D4*.5 D4*2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4*1.5 C4*.5 C4*2'],
  ['classica', 'La primavera', 'Antonio Vivaldi', 125, 'C4 E4 E4 E4 D4*.5 C4*.5 G4*3 G4*.5 F4*.5 E4 E4 E4 D4*.5 C4*.5 G4*3'],
  ['classica', 'Quinta sinfonia', 'Ludwig van Beethoven', 180, '-*.5 G4*.5 G4*.5 G4*.5 D#4*3 -*.5 F4*.5 F4*.5 F4*.5 D4*3'],
  ['classica', 'Piccola serenata notturna', 'Wolfgang Amadeus Mozart', 140, 'G4 -*.5 D4*.5 G4 -*.5 D4*.5 G4*.5 D4*.5 G4*.5 B4*.5 D5*2 C5 -*.5 A4*.5 C5 -*.5 A4*.5 C5*.5 A4*.5 F#4*.5 A4*.5 D4*2'],
  ['classica', 'Sul bel Danubio blu', 'Johann Strauss', 170, 'C4 C4 E4 G4 G4*2 G5 G5*2 E5 E5*2 C4 C4 E4 G4 G4*2 G5 G5*2 F5 F5*2'],
  ['classica', 'Can-can', 'Jacques Offenbach', 220, 'C4*2 D4*.5 F4*.5 E4*.5 D4*.5 G4 G4 G4*.5 A4*.5 E4*.5 F4*.5 D4 D4 D4*.5 F4*.5 E4*.5 D4*.5 C4*2'],
  ['classica', 'Ninna nanna di Brahms', 'Johannes Brahms', 92, 'E4*.5 E4*.5 G4*2 E4*.5 E4*.5 G4*2 E4*.5 G4*.5 C5 B4*1.5 A4*.5 A4 G4*2'],
  ['festa', 'Tanti auguri a te', 'canto popolare', 130, 'G4*.75 G4*.25 A4 G4 C5 B4*2 G4*.75 G4*.25 A4 G4 D5 C5*2 G4*.75 G4*.25 G5 E5 C5 B4 A4'],
  ['festa', 'Fra Martino campanaro', 'canto popolare', 160, 'C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4*2 E4 F4 G4*2 G4*.5 A4*.5 G4*.5 F4*.5 E4 C4'],
  ['festa', 'Brilla brilla la stellina', 'melodia francese', 150, 'C4 C4 G4 G4 A4 A4 G4*2 F4 F4 E4 E4 D4 D4 C4*2'],
  ['festa', 'La cucaracha', 'canto messicano', 190, 'C4*.5 C4*.5 C4*.5 F4*1.5 A4 C4*.5 C4*.5 C4*.5 F4*1.5 A4*2 F4*1.5 F4*.5 E4 E4 D4 D4 C4*2'],
  ['festa', 'When the Saints Go Marching In', 'canto gospel', 180, 'C4 E4 F4 G4*5 C4 E4 F4 G4*5 C4 E4 F4 G4*2 E4*2 C4*2 E4*2 D4*4'],
  ['festa', 'Oh! Susanna', 'Stephen Foster', 200, 'C4*.5 D4*.5 E4 G4 G4*1.5 A4*.5 G4 E4 C4*1.5 D4*.5 E4 E4 D4 C4 D4*3'],
  ['festa', 'La marcia nuziale (Arriva la sposa)', 'Richard Wagner', 80, 'C4 F4*.75 F4*.25 F4*2 C4 G4*.75 E4*.25 F4*2'],
  ['festa', 'La Marsigliese', 'Rouget de Lisle', 120, 'D4*.25 D4*.75 D4*.25 G4 G4 A4 A4 D5*1.5 B4*.5 G4*2'],
].map(([gruppo, titolo, autore, bpm, note]) => ({ gruppo, titolo, autore, bpm, note }));

// Le regole mostrate prima di ogni gioco (tre passi, corti)
const REGOLE = {
  slitte: ['Tocca SINISTRA e poi DESTRA, sempre alternando', 'Due volte lo stesso lato non vale', 'Vince chi arriva prima in fondo'],
  conosci: ['A turno esce una domanda su uno di voi', 'Il protagonista risponde la verità, in segreto', 'Gli altri indovinano: +700 a chi ci prende'],
  bomba: ['Di’ ad alta voce una cosa della categoria', 'Poi tocca PASSA!, più in fretta che puoi', 'Se ti scoppia in mano, niente punti'],
  quiz: ['Leggi la domanda in TV e rispondi sul telefono', 'Più sei veloce, più punti fai', 'L’ultima domanda vale doppio'],
  mimo: ['Chi è di turno legge la parola e la mima', 'Vietato parlare e fare versi', 'Gli altri gridano: più parole in 45 secondi'],
  stima: ['La risposta è sempre un numero', 'Non lo sai? Spara a occhio!', 'Punti a chi ci va più vicino, l’ultima vale doppio'],
  probabile: ['Esce una frase: chi di voi ci somiglia di più?', 'Vota in segreto, anche te stesso', 'Fai punti se voti come la maggioranza'],
  luci: ['Guarda in TV in che ordine si accendono le luci', 'Poi rifallo uguale sul telefono', 'Ogni volta c’è una luce in più'],
  canzone: ['La TV suona una melodia: orecchie aperte', 'Scegli il titolo sul telefono, più in fretta che puoi', 'L’ultima canzone vale doppio'],
  intruso: ['Tutti ricevono la stessa parola segreta, tranne uno', 'A turno dite UNA parola che c’entra, senza farvi scoprire', 'Poi si vota: chi è l’intruso?'],
  stella: ['Verde: tocca più veloce che puoi', 'Rosso: fermo! Chi tocca torna indietro', 'Vince chi arriva prima in fondo'],
  kart: ['Il kart va da solo: tu sterza con ◀ e ▶', 'Rompi i box di vetro: dentro c’è un’arma, si usa col tasto tondo', 'Tre giri: vince chi taglia per primo il traguardo'],
  disegno: ['Uno disegna col dito la parola segreta', 'Gli altri scrivono cosa vedono, quante volte vogliono', 'Prima indovini, più punti fai'],
  bugia: ['Inventa una risposta falsa ma credibile', 'Poi cerca quella vera: +1000', '+500 per ogni parente che casca nella tua'],
  tombola: ['Hai due cartelle: tocca i numeri quando escono', 'Ambo, terno, quaterna, cinquina e tombola', 'Vince chi completa e tocca per primo'],
};

// I titoli della premiazione: uno a testa, secondo il gioco in cui si è andati meglio
const TITOLI = { slitte: 'Renna supersonica', conosci: 'Detective di famiglia', bomba: 'Sangue freddo', quiz: 'Enciclopedia vivente', mimo: 'Star del cinema muto', stima: 'Occhio di falco', probabile: 'Voce del popolo', stella: 'Statua di ghiaccio', kart: 'Asso del volante', disegno: 'Mano d’artista', bugia: 'Faccia di bronzo', tombola: 'Fortuna sfacciata', intruso: 'Agente segreto', canzone: 'Orecchio assoluto', luci: 'Memoria d’elefante' };
const TITOLI_EXTRA = ['Anima della festa', 'Spirito natalizio', 'Cuore di panna', 'Risata contagiosa', 'Riserva di torrone', 'Maestà del divano', 'Tifo da stadio', 'Eleganza da cenone', 'Bontà di panettone', 'Luce dell’albero', 'Passo di renna', 'Pancia felice', 'Sorriso da foto', 'Regalo più bello', 'Energia da elfo', 'Dolcezza di pandoro'];

module.exports = { INTRUSO, CANZONI, REGOLE, TITOLI, TITOLI_EXTRA, STIME, CATEGORIE, MIMI, FAMIGLIE, QUIZ, BUGIE, CHI, CHI_PRESENTI, CONOSCI, PAROLE, QUIZ_NOMI, FAMIGLIA, SMORFIA };
