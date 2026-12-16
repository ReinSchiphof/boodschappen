// Weekmenu: stelt 7 avondmaaltijden voor (gezin van 4) op basis van de aanbiedingen.
// Patroon: 1-2x pasta, 1-2x rijst/bami/wraps, de rest aardappelen met groente en vlees.

const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// Welke afdelingen uit aanbiedingen.json bij een soort ingrediënt horen
const CAT = {
  vers: ['Groente & fruit'],
  groente: ['Groente & fruit', 'Diepvries & maaltijden'],
  vlees: ['Vlees, vis & vega'],
  vw: ['Vleeswaren & kaas'],
  zuivel: ['Zuivel, eieren & gekoeld'],
  kast: ['Voorraadkast & sauzen'],
  brood: ['Brood & bakkerij', 'Voorraadkast & sauzen'],
  diepvries: ['Diepvries & maaltijden'],
};
// Bij meerdere winkels met dezelfde actie: dichtbij Sint Annaparochie eerst
const VOORKEUR = ['Poiesz', 'Albert Heijn', 'ALDI', 'Lidl', 'Jumbo', 'Spar', 'Makro'];

export const TYPES = {
  P: { naam: 'Pasta', kort: 'pasta', icoon: '🍝' },
  R: { naam: 'Rijst, bami of wraps', kort: 'rijst, bami of wraps', icoon: '🍚' },
  A: { naam: 'Aardappelen, groente en vlees', kort: 'aardappelen', icoon: '🥔' },
};

// ingrediënt: naam, hoeveelheid voor 4 personen, zoekwoorden, afdeling(en), gewicht in de score, uitsluitwoorden
const ing = (naam, hoeveel, zoek, cat, w = 1, niet = []) => ({ naam, hoeveel, zoek, cat: [].concat(cat), w, niet });

const I = {
  aardappelen: ing('Aardappelen', '1,25 kg', ['aardappel'], 'vers', 1, ['zoete']),
  stamppot: ing('Kruimige aardappelen', '1,5 kg', ['aardappel'], 'vers', 1, ['zoete']),
  schijfjes: ing('Aardappelschijfjes', '1 kg', ['aardappelschijf', 'schijfjes', 'aviko', 'lamb weston'], 'diepvries', 1),
  spaghetti: ing('Spaghetti', '500 g', ['spaghetti'], 'kast', 1, ['saus', 'spaghetteria']),
  macaroni: ing('Macaroni', '500 g', ['macaroni'], 'kast', 1, ['mix', 'saus']),
  penne: ing('Penne of fusilli', '500 g', ['penne', 'fusilli', 'pasta'], 'kast', 1, ['saus', 'boterham', 'pesto', 'spaghetteria', 'salade']),
  lasagne: ing('Lasagnebladen', '250 g', ['lasagne'], 'kast', 1, ['saus']),
  rijst: ing('Rijst', '400 g', ['rijst'], 'kast', 1, ['wafel', 'drink', 'pap', 'koek']),
  bami: ing('Mie (bami)', '400 g', ['mie nest', 'mienest', 'eiermie', 'bami', 'noedel'], 'kast', 1, ['saus', 'soep', 'roerbak', 'kruiden']),
  wraps: ing('Wraps', '8 stuks', ['wrap', 'tortilla', 'santa maria', 'old el paso'], 'brood', 1, ['chips']),
  gehakt: ing('Rundergehakt', '500 g', ['gehakt'], 'vlees', 3, ['bal', 'kip', 'schotel', 'schnitzel', 'vega', 'plantaardig']),
  kip: ing('Kipfilet', '600 g', ['kipfilet', 'kipreepjes', 'kipdij'], 'vlees', 3, ['rollade', 'schnitzel', 'burger', 'plantaardig']),
  kip500: ing('Kipfilet', '500 g', ['kipfilet', 'kipreepjes', 'kipdij'], 'vlees', 3, ['rollade', 'schnitzel', 'burger', 'plantaardig']),
  shoarma: ing('Kipshoarma of gyros', '500 g', ['shoarma', 'gyros', 'kipreepjes', 'kipfilet'], 'vlees', 3, ['rollade', 'schnitzel', 'burger', 'plantaardig']),
  spekjes: ing('Spekblokjes', '200 g', ['spekblok', 'spekreep', 'spekjes'], 'vlees', 0.5),
  spekjes250: ing('Spekblokjes', '250 g', ['spekblok', 'spekreep', 'spekjes'], 'vlees', 2),
  hamblokjes: ing('Hamblokjes', '150 g', ['hamblok', 'hamreep'], ['vlees', 'vw'], 0.5),
  kaas: ing('Geraspte kaas', '150 g', ['geraspt', 'raspkaas'], ['vw', 'zuivel'], 0.5),
  ui: ing('Uien', '2 stuks', ['uien', 'sjalot'], 'vers', 0.3),
  paprika: ing('Paprika', '2 stuks', ['paprika'], 'vers', 0.7, ['chips']),
  tomatensaus: ing('Pastasaus of tomatenblokjes', '1 pot of pak', ['pastasaus', 'tomatenblok', 'tomato frito', 'tomatenfrito', 'passata', 'polpa', 'bolognese', 'gezeefde tomaten', 'gepelde tomaten', 'dolmio', 'bertolli', 'grand italia'], 'kast', 0.7),
  pesto: ing('Pesto', '1 potje', ['pesto'], 'kast', 0.5),
  tomaatjes: ing('Snoeptomaatjes', '250 g', ['snoeptomaat', 'cherrytomaat', 'tomaatjes', 'snoepgroente tomaat', 'trostomaat', 'romatomaat'], 'vers', 0.7),
  komkommer: ing('Komkommer', '1 stuk', ['komkommer'], 'vers', 0.5),
  sla: ing('Sla of rauwkost', '1 zak', ['ijsberg', 'slamix', 'slaschotel', 'rauwkost', 'veldsla', 'rucola'], 'vers', 0.7),
  courgette: ing('Courgette', '1 stuk', ['courgette'], 'vers', 0.7),
  broccoli: ing('Broccoli', '500 g', ['broccoli'], 'groente', 1),
  eieren: ing('Eieren', '4 stuks', ['eieren'], 'zuivel', 0.5, ['chocola', 'paas']),
  room: ing('Kookroom', '250 ml', ['kookroom', 'koksroom', 'creme fraiche', 'zure room'], 'zuivel', 0.5),
  bechamel: ing('Bechamelsaus (mix)', '1 pakje', ['bechamel', 'lasagnesaus', 'witte saus', 'kaassaus'], 'kast', 0.3),
  kaassaus: ing('Kaassaus (mix)', '1 pakje', ['kaassaus', 'sausmix', 'knorr sauzen', 'knorr saus'], 'kast', 0.3),
  macaronimix: ing('Mix voor macaroni', '1 zakje', ['mix voor macaroni', 'honig mix', 'maggi mix', 'maaltijdmix'], 'kast', 0.3),
  nasigroente: ing('Nasigroente', '600 g', ['nasi', 'wokgroente', 'roerbakgroente', 'roerbakmix'], 'groente', 2),
  bamigroente: ing('Bamigroente', '600 g', ['bami', 'wokgroente', 'roerbakgroente', 'roerbakmix'], 'groente', 2),
  satesaus: ing('Satésaus', '1 pot', ['satesaus'], 'kast', 0.5),
  knoflooksaus: ing('Knoflooksaus', '1 fles', ['knoflooksaus'], 'kast', 0.3),
  tacomix: ing('Tacokruiden en salsa', '1 pakje', ['taco', 'santa maria', 'old el paso', 'salsa'], 'kast', 0.5),
  mais: ing('Maïs', '1 blik', ['mais'], ['kast', 'groente'], 0.5, ['chips', 'wafel', 'popcorn', 'meel']),
  kidney: ing('Kidneybonen', '1 blik', ['kidney', 'bruine bonen', 'chilibonen'], 'kast', 0.5),
  kerrie: ing('Kerriesaus', '1 pakje', ['kerrie', 'curry'], 'kast', 0.5),
  teriyaki: ing('Teriyaki- of woksaus', '1 fles', ['teriyaki', 'woksaus', 'wok saus'], 'kast', 0.5),
  jus: ing('Jus', '1 pakje', ['jus'], 'kast', 0.3, ['gehaktbal', 'sinaas', 'orange']),
  appelmoes: ing('Appelmoes', '1 pot (710 g)', ['appelmoes'], 'kast', 0.5),
};

// Groente bij de aardappeldagen
const G = {
  stoofperen: ing('Stoofperen', '1 kg', ['stoofpe'], 'vers', 2),
  wortelen: ing('Worteltjes', '750 g', ['wortel', 'peen'], 'groente', 2, ['snack', 'soep', 'hutspot']),
  witlof: ing('Witlof', '8 stronken', ['witlof'], 'vers', 2),
  bloemkool: ing('Bloemkool', '1 stuk', ['bloemkool'], 'groente', 2),
  broccoli: ing('Broccoli', '600 g', ['broccoli'], 'groente', 2),
  sperziebonen: ing('Sperziebonen', '600 g', ['sperzieb', 'boontjes', 'haricots'], 'groente', 2),
  rodekool: ing('Rode kool', '1 pot of zak', ['rode kool', 'rodekool'], ['groente', 'kast'], 2),
  spruiten: ing('Spruitjes', '750 g', ['spruit'], 'groente', 2),
  boerenkool: ing('Boerenkool', '500 g', ['boerenkool'], 'vers', 2),
  hutspot: ing('Hutspotgroente (wortel en ui)', '1 kg', ['hutspot'], 'vers', 2),
  andijvie: ing('Andijvie', '500 g', ['andijvie'], 'vers', 2),
  zuurkool: ing('Zuurkool', '500 g', ['zuurkool'], ['vers', 'zuivel', 'kast'], 2),
  erwten: ing('Doperwten en wortelen', '600 g', ['doperwt', 'erwten', 'erwtjes'], 'groente', 2, ['soep', 'snack', 'wasabi']),
  spinazie: ing('Spinazie', '600 g', ['spinazie'], 'groente', 2, ['pasta']),
  sla: ing('Sla of rauwkost', '1 zak', ['ijsberg', 'slamix', 'slaschotel', 'rauwkost', 'veldsla'], 'vers', 1.5),
};

// Vlees bij de aardappeldagen; 'hoofd' voorkomt dat hetzelfde vlees te vaak terugkomt
const vl = (kort, naam, hoeveel, zoek, hoofd, niet = [], cat = 'vlees') => ({ ...ing(naam, hoeveel, zoek, cat, 3, niet), kort, hoofd });
const V = {
  gehaktballen: vl('gehaktballen', 'Gehaktballen (of 500 g gehakt)', '4 stuks', ['gehaktbal', 'gehakt'], 'gehakt', ['kip', 'schotel', 'schnitzel', 'vega', 'plantaardig']),
  slavinken: vl('slavinken', 'Slavinken', '4 stuks', ['slavink'], 'gehakt'),
  hamburgers: vl('hamburgers', 'Hamburgers', '4 stuks', ['hamburger', 'burger'], 'gehakt', ['kip', 'vega', 'plantaardig', 'kabeljauw', 'vis']),
  schnitzel: vl('schnitzels', 'Schnitzels', '4 stuks', ['schnitzel', 'cordon bleu'], 'schnitzel', ['kabeljauw', 'vis', 'plantaardig', 'vega', 'rollade']),
  speklappen: vl('speklappen', 'Speklappen', '4 stuks', ['speklap'], 'varken'),
  karbonade: vl('karbonades', 'Karbonades', '4 stuks', ['karbonade', 'kotelet'], 'varken'),
  varkenshaas: vl('varkenshaas', 'Varkenshaas', '500 g', ['varkenshaas'], 'varken', ['saus']),
  kipfilet: vl('kipfilet', 'Kipfilet', '500 g', ['kipfilet'], 'kip', ['rollade', 'schnitzel', 'burger']),
  kippenbouten: vl('kippenbouten', 'Kippenbouten', '4 stuks', ['kippenbout', 'kippenpo', 'drumstick'], 'kip'),
  rollade: vl('rollade', 'Rollade', '500 g', ['rollade'], 'rollade', ['vega']),
  stoofvlees: vl('stoofvlees', 'Sucadelappen (stoofvlees)', '500 g', ['sucadelap', 'sukadelap', 'runderlap', 'stoofvlees', 'riblap', 'klapstuk', 'hachee'], 'rund'),
  worst: vl('braadworst', 'Verse worst (braadworst)', '4 stuks', ['verse worst', 'braadworst', 'saucijs', 'saucijz'], 'worst'),
  rookworst: vl('rookworst', 'Rookworst', '2 stuks', ['rookworst'], 'worst'),
  vis: vl('vis', 'Vis (kabeljauw of zalm)', '500 g', ['zalmfilet', 'kabeljauw', 'koolvis', 'pangasius', 'visfilet'], 'vis', ['gerookt']),
  ham: vl('ham', 'Ham in plakjes', '8 plakjes', ['ham'], 'ham', ['boterham', 'burger'], 'vw'),
};

// Geschat gewicht (gram) van de benodigde hoeveelheid, om te rekenen met verpakkingen in gram
const GRAM = [[I.ui, 200], [I.paprika, 300], [G.witlof, 1000], [V.gehaktballen, 500], [V.slavinken, 400],
  [V.hamburgers, 450], [V.schnitzel, 500], [V.speklappen, 500], [V.karbonade, 600], [V.kippenbouten, 1000],
  [V.worst, 500], [V.rookworst, 550], [V.ham, 150]];
for (const [x, g] of GRAM) x.g = g;

const GERECHTEN = [
  // Pasta
  { id: 'p-bolognese', type: 'P', naam: 'Spaghetti bolognese', hoofd: 'gehakt', ingr: [I.spaghetti, I.gehakt, I.tomatensaus, I.ui, I.kaas] },
  { id: 'p-macaroni', type: 'P', naam: 'Macaroni met gehakt, ham en kaas', hoofd: 'gehakt', ingr: [I.macaroni, I.gehakt, I.hamblokjes, I.paprika, I.macaronimix, I.kaas] },
  { id: 'p-pesto', type: 'P', naam: 'Penne met kip, pesto en tomaatjes', hoofd: 'kip', ingr: [I.penne, I.kip500, I.pesto, I.tomaatjes] },
  { id: 'p-carbonara', type: 'P', naam: 'Spaghetti carbonara', hoofd: 'spek', ingr: [I.spaghetti, I.spekjes250, I.eieren, I.room, I.kaas] },
  { id: 'p-lasagne', type: 'P', naam: 'Lasagne', hoofd: 'gehakt', ingr: [I.lasagne, I.gehakt, I.tomatensaus, I.bechamel, I.kaas] },
  { id: 'p-ovenpasta', type: 'P', naam: 'Ovenpasta met kip en broccoli', hoofd: 'kip', ingr: [I.penne, I.kip500, I.broccoli, I.room, I.kaas] },
  { id: 'p-balletjes', type: 'P', naam: 'Pasta met gehaktballetjes in tomatensaus', hoofd: 'gehakt', ingr: [I.penne, I.gehakt, I.tomatensaus, I.courgette, I.kaas] },
  // Rijst, bami of wraps
  { id: 'r-nasi', type: 'R', sub: 'rijst', naam: 'Nasi goreng met kip en satésaus', hoofd: 'kip', ingr: [I.rijst, I.nasigroente, I.kip, I.satesaus] },
  { id: 'r-bami', type: 'R', sub: 'bami', naam: 'Bami goreng met kip en satésaus', hoofd: 'kip', ingr: [I.bami, I.bamigroente, I.kip, I.satesaus] },
  { id: 'r-wrapkip', type: 'R', sub: 'wraps', naam: 'Wraps met kipshoarma', hoofd: 'kip', ingr: [I.wraps, I.shoarma, I.sla, I.tomaatjes, I.komkommer, I.knoflooksaus] },
  { id: 'r-taco', type: 'R', sub: 'wraps', naam: 'Wraps met gehakt (taco)', hoofd: 'gehakt', ingr: [I.wraps, I.gehakt, I.tacomix, I.mais, I.paprika, I.kaas] },
  { id: 'r-kerrie', type: 'R', sub: 'rijst', naam: 'Kip kerrie met rijst', hoofd: 'kip', ingr: [I.rijst, I.kip, I.paprika, I.ui, I.kerrie] },
  { id: 'r-chili', type: 'R', sub: 'rijst', naam: 'Chili con carne met rijst', hoofd: 'gehakt', ingr: [I.rijst, I.gehakt, I.kidney, I.mais, I.paprika, I.tomatensaus] },
  { id: 'r-teriyaki', type: 'R', sub: 'bami', naam: 'Mie met kip teriyaki en broccoli', hoofd: 'kip', ingr: [I.bami, I.kip, I.broccoli, I.teriyaki] },
  // Aardappelen, groente en vlees ({v} = gekozen vlees)
  { id: 'a-stoofperen', type: 'A', naam: 'Aardappelen, stoofperen en {v}', basis: I.aardappelen, groente: G.stoofperen, vlees: ['gehaktballen', 'slavinken', 'speklappen', 'rollade', 'stoofvlees', 'karbonade'], extra: [I.jus] },
  { id: 'a-wortelen', type: 'A', naam: 'Aardappelen, worteltjes en {v}', basis: I.aardappelen, groente: G.wortelen, vlees: ['gehaktballen', 'slavinken', 'schnitzel', 'hamburgers', 'kipfilet', 'karbonade'], extra: [I.jus] },
  { id: 'a-witlof', type: 'A', naam: 'Witlof met ham en kaas uit de oven, met aardappelen', basis: I.aardappelen, groente: G.witlof, vlees: ['ham'], extra: [I.kaas] },
  { id: 'a-bloemkool', type: 'A', naam: 'Aardappelen, bloemkool met kaassaus en {v}', basis: I.aardappelen, groente: G.bloemkool, vlees: ['schnitzel', 'karbonade', 'gehaktballen', 'slavinken', 'speklappen', 'hamburgers'], extra: [I.kaassaus] },
  { id: 'a-broccoli', type: 'A', naam: 'Aardappelen, broccoli en {v}', basis: I.aardappelen, groente: G.broccoli, vlees: ['kipfilet', 'vis', 'schnitzel', 'varkenshaas', 'hamburgers'], extra: [] },
  { id: 'a-sperziebonen', type: 'A', naam: 'Aardappelen, sperziebonen en {v}', basis: I.aardappelen, groente: G.sperziebonen, vlees: ['speklappen', 'karbonade', 'gehaktballen', 'schnitzel', 'varkenshaas', 'kippenbouten'], extra: [I.jus] },
  { id: 'a-rodekool', type: 'A', naam: 'Aardappelen, rode kool en {v}', basis: I.aardappelen, groente: G.rodekool, vlees: ['rollade', 'slavinken', 'gehaktballen', 'worst', 'stoofvlees'], extra: [I.jus] },
  { id: 'a-spruiten', type: 'A', naam: 'Aardappelen, spruitjes en {v}', basis: I.aardappelen, groente: G.spruiten, vlees: ['stoofvlees', 'gehaktballen', 'speklappen', 'worst', 'rollade'], extra: [I.jus] },
  { id: 'a-boerenkool', type: 'A', naam: 'Boerenkoolstamppot met rookworst', basis: I.stamppot, groente: G.boerenkool, vlees: ['rookworst'], extra: [I.spekjes, I.jus] },
  { id: 'a-hutspot', type: 'A', naam: 'Hutspot met {v}', basis: I.stamppot, groente: G.hutspot, vlees: ['rookworst', 'stoofvlees', 'gehaktballen'], extra: [I.jus] },
  { id: 'a-andijvie', type: 'A', naam: 'Andijviestamppot met spekjes en {v}', basis: I.stamppot, groente: G.andijvie, vlees: ['gehaktballen', 'worst', 'slavinken', 'rookworst'], extra: [I.spekjes, I.jus] },
  { id: 'a-zuurkool', type: 'A', naam: 'Zuurkoolstamppot met {v}', basis: I.stamppot, groente: G.zuurkool, vlees: ['rookworst', 'worst', 'speklappen'], extra: [I.jus] },
  { id: 'a-schijfjes', type: 'A', naam: 'Aardappelschijfjes met appelmoes en {v}', basis: I.schijfjes, groente: G.sla, vlees: ['schnitzel', 'hamburgers', 'kipfilet', 'gehaktballen', 'worst', 'kippenbouten'], extra: [I.appelmoes] },
  { id: 'a-erwten', type: 'A', naam: 'Aardappelen, doperwten en wortelen en {v}', basis: I.aardappelen, groente: G.erwten, vlees: ['kipfilet', 'schnitzel', 'hamburgers', 'gehaktballen', 'kippenbouten'], extra: [I.jus] },
  { id: 'a-spinazie', type: 'A', naam: 'Aardappelen, spinazie à la crème en {v}', basis: I.aardappelen, groente: G.spinazie, vlees: ['vis', 'kipfilet', 'schnitzel'], extra: [I.room] },
];
const PER_ID = Object.fromEntries(GERECHTEN.map((g) => [g.id, g]));

/* ---------- Aanbiedingen zoeken ---------- */
const cache = new WeakMap();
export function zoekAanb(x, offers) {
  let c = cache.get(offers);
  if (!c) { c = new Map(); cache.set(offers, c); }
  if (c.has(x)) return c.get(x);
  const cats = x.cat.flatMap((k) => CAT[k] || []);
  // Eerst het beste zoekwoord (bv. echte gyros boven kipfilet), daarna de dichtstbijzijnde winkel
  const term = (a) => x.zoek.findIndex((z) => a.n.includes(z));
  const winkel = (a) => VOORKEUR.indexOf(a.winkel) + 1 || 99;
  const r = offers
    .filter((a) => (!cats.length || cats.includes(a.cat)) && term(a) >= 0 && !x.niet.some((z) => a.n.includes(z)))
    .sort((p, q) => term(p) - term(q) || winkel(p) - winkel(q));
  c.set(x, r);
  return r;
}
const heeft = (x, offers) => zoekAanb(x, offers).length > 0;

/* ---------- Voorstel maken ---------- */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ingrVan(g, vleesId) {
  if (g.type !== 'A') return g.ingr;
  return [g.basis, g.groente, V[vleesId], ...g.extra];
}

// Waardeer een gerecht: hoeveel (belangrijke) ingrediënten zijn in de aanbieding,
// minus een straf als het hoofdingrediënt deze week al vaker voorkomt.
function waardeer(g, offers, gebruikt, r) {
  let vlees = null;
  if (g.type === 'A') {
    let best = -Infinity;
    for (const v of g.vlees) {
      const s = (heeft(V[v], offers) ? 3 : 0) - 1.5 * (gebruikt[V[v].hoofd] || 0) + r() * 0.6;
      if (s > best) { best = s; vlees = v; }
    }
  }
  const ingr = ingrVan(g, vlees);
  const hoofd = g.type === 'A' ? V[vlees].hoofd : g.hoofd;
  const basis = ingr.reduce((s, x) => s + (heeft(x, offers) ? x.w : 0), 0);
  return { g, vlees, hoofd, basis, score: basis - 1.5 * (gebruikt[hoofd] || 0) + r() * 1.6 };
}

function kies(type, offers, gebruikt, uitgesloten, subs, r) {
  let best = null;
  for (const g of GERECHTEN) {
    if (g.type !== type || uitgesloten.has(g.id)) continue;
    const k = waardeer(g, offers, gebruikt, r);
    if (g.sub && subs.has(g.sub)) k.score -= 2;
    if (!best || k.score > best.score) best = k;
  }
  return best;
}

export function maakWeek(offers, seed) {
  const r = rng(seed);
  const gebruikt = {}, ids = new Set(), subs = new Set();
  const neem = (k) => {
    ids.add(k.g.id);
    if (k.g.sub) subs.add(k.g.sub);
    gebruikt[k.hoofd] = (gebruikt[k.hoofd] || 0) + 1;
    return { type: k.g.type, id: k.g.id, vlees: k.vlees, gehad: [k.g.id] };
  };
  const P = [neem(kies('P', offers, gebruikt, ids, subs, r))];
  const R = [neem(kies('R', offers, gebruikt, ids, subs, r))];
  // Tweede pasta / rijstdag alleen als het hoofdingrediënt in de aanbieding is
  const p2 = kies('P', offers, gebruikt, ids, subs, r);
  if (p2 && p2.basis >= 3) P.push(neem(p2));
  const r2 = kies('R', offers, gebruikt, ids, subs, r);
  if (r2 && r2.basis >= 3) R.push(neem(r2));
  const A = [];
  while (A.length < 7 - P.length - R.length) A.push(neem(kies('A', offers, gebruikt, ids, subs, r)));
  // Spreiden over de week: ma A, di P, wo A, do R, vr P, za R, zo A
  const bron = { A, P, R };
  return ['A', 'P', 'A', 'R', 'P', 'R', 'A'].map((t) => bron[t].shift() || bron.A.shift());
}

// Ander gerecht van hetzelfde soort voor dag i (nog niet eerder getoond op die dag)
export function wisselDag(dagen, i, offers, seed) {
  const dag = dagen[i];
  const gebruikt = {}, ids = new Set(), subs = new Set();
  dagen.forEach((d, j) => {
    if (j === i || !PER_ID[d.id]) return;
    ids.add(d.id);
    const g = PER_ID[d.id];
    if (g.sub) subs.add(g.sub);
    const h = g.type === 'A' ? V[d.vlees]?.hoofd : g.hoofd;
    if (h) gebruikt[h] = (gebruikt[h] || 0) + 1;
  });
  let gehad = dag.gehad?.length ? [...dag.gehad] : [dag.id];
  const r = rng((seed || 1) + (i + 1) * 7919 + gehad.length * 104729);
  let k = kies(dag.type, offers, gebruikt, new Set([...ids, ...gehad]), subs, r);
  if (!k) { // alles van dit soort al getoond: opnieuw beginnen
    gehad = [];
    k = kies(dag.type, offers, gebruikt, new Set([...ids, dag.id]), subs, r);
  }
  if (!k) return dag;
  return { type: dag.type, id: k.g.id, vlees: k.vlees, gehad: [...gehad, k.g.id] };
}

/* ---------- Prijzen (schatting) ---------- */
// Hoeveelheid uit een tekst halen: "1,25 kg" -> 1250 g, "(2 x 125 g)" -> 250 g, "per kilo" -> 1000 g, "(bakje 4 st.)" -> 4 st
function eenheid(n, u) {
  if (u === 'kg' || u === 'kilo') return { n: n * 1000, u: 'g' };
  if (u === 'g' || u === 'gram') return { n, u: 'g' };
  if (u === 'l' || u === 'liter') return { n: n * 1000, u: 'ml' };
  if (u === 'cl') return { n: n * 10, u: 'ml' };
  if (u === 'ml') return { n, u: 'ml' };
  return { n, u: 'st' };
}
export function hoeveelheid(s) {
  const t = norm(s).replace(/(\d),(\d)/g, '$1.$2');
  let m = t.match(/(\d+)\s*x\s*(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|l)\b/);
  if (m) return eenheid(+m[1] * +m[2], m[3]);
  if (/per\s*(kilo|kg)\b/.test(t)) return { n: 1000, u: 'g' };
  if ((m = t.match(/per\s*(\d+)\s*g\b/))) return { n: +m[1], u: 'g' };
  if (/per\s*(stuk|bos|krop)\b/.test(t)) return { n: 1, u: 'st' };
  m = t.match(/(\d+(?:\.\d+)?)\s*(?:[-–/]\s*\d+(?:\.\d+)?\s*)?(kg|kilo|gram|g|ml|cl|liter|l|stuks|stuk|st)\b/);
  return m && +m[1] > 0 ? eenheid(+m[1], m[2]) : null;
}
// Hoeveel verpakkingen (pak) je nodig hebt voor de benodigde hoeveelheid van ingrediënt x
function verhouding(x, pakTekst) {
  const pak = hoeveelheid(pakTekst);
  const nodig = hoeveelheid(x.hoeveel);
  // vlees per stuk zonder verpakkingsgrootte (bv. rookworst): prijs geldt per stuk
  if (!pak) return nodig?.u === 'st' && x.g ? nodig.n : null;
  if (nodig && nodig.u === pak.u) return nodig.n / pak.n;
  if (x.g && pak.u === 'g') return x.g / pak.n;
  return null;
}
// Kortingsfactor uit de actietekst
function factor(t) {
  let m;
  if ((m = t.match(/(\d+)\s*\+\s*(\d+)\s*gratis/))) return +m[1] / (+m[1] + +m[2]);
  if (/2e\s*(artikel\s*)?gratis/.test(t)) return 0.5;
  if (/2e\s*halve\s*prijs/.test(t)) return 0.75;
  if ((m = t.match(/(\d+)\s*%/))) return 1 - +m[1] / 100;
  return null;
}
// Gewone prijs (richtprijs) van de benodigde hoeveelheid
function richtPrijs(x, richt) {
  const r = richt?.[x.naam];
  if (!r) return null;
  if (r.nodig === x.hoeveel && typeof r.prijs === 'number') return r.prijs;
  const v = typeof r.pakprijs === 'number' ? verhouding(x, r.pak) : null;
  if (v) return r.pakprijs * v;
  return typeof r.prijs === 'number' ? r.prijs : null;
}
// Prijs van de benodigde hoeveelheid met deze aanbieding
function aanbPrijs(a, x, r) {
  const t = norm(a.actie).replace(/(\d),(\d)/g, '$1.$2');
  const f = factor(t);
  let pak = null;
  const m = t.match(/(\d+)\s*voor\s*(?:€\s*)?(\d+(?:\.\d+)?)/);
  if (m) pak = +m[2] / +m[1];
  else if (typeof a.prijs === 'number') pak = /korting/.test(t) ? a.prijs : a.prijs * (f ?? 1);
  else if (typeof a.normaal === 'number' && f != null) pak = a.normaal * f;
  if (pak != null) {
    const p = pak * (verhouding(x, a.product) ?? 1);
    return r != null ? Math.min(p, r) : p; // een aanbieding is nooit duurder dan de gewone prijs
  }
  return r != null && f != null ? r * f : null;
}

// Naam, ingrediënten (met aanbiedingen en geschatte prijs) en totaal van een gekozen dag
export function details(dag, offers, richt = {}) {
  const g = PER_ID[dag?.id];
  if (!g) return null;
  const vlees = g.type === 'A' ? (V[dag.vlees] ? dag.vlees : g.vlees[0]) : null;
  const ingr = ingrVan(g, vlees).map((x) => {
    const aanb = zoekAanb(x, offers);
    const r = richtPrijs(x, richt);
    let prijs = aanb[0] ? aanbPrijs(aanb[0], x, r) : null;
    let bron = prijs != null ? 'aanb' : null;
    if (prijs == null && r != null) { prijs = r; bron = 'richt'; }
    if (prijs != null) prijs = Math.round(prijs * 100) / 100;
    return { naam: x.naam, hoeveel: x.hoeveel, aanb, prijs, bron };
  });
  const totaal = ingr.reduce((s, x) => s + (x.prijs ?? 0), 0);
  const zonderPrijs = ingr.filter((x) => x.prijs == null).map((x) => x.naam);
  const naam = g.naam.replace('{v}', vlees ? V[vlees].kort : '');
  return { type: g.type, naam, ingr, totaal, zonderPrijs };
}

/* ---------- Weken ---------- */
export function maandagVan(week, jaar) {
  const j4 = new Date(Date.UTC(jaar, 0, 4));
  const dag = (j4.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(jaar, 0, 4 - dag + (week - 1) * 7));
}
export function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7) + 3); // donderdag van deze week
  const jaar = t.getUTCFullYear();
  const j4 = new Date(Date.UTC(jaar, 0, 4));
  const week = 1 + Math.round(((t - j4) / 864e5 - 3 + ((j4.getUTCDay() + 6) % 7)) / 7);
  return { week, jaar };
}
