import { firebaseConfig } from './firebase-config.js';
import { TYPES, maakWeek, wisselDag, details, maandagVan, isoWeek } from './menu.js';

const VERSIE = '1.5';
const WINKELS = ['Albert Heijn', 'Poiesz', 'Lidl', 'ALDI', 'Jumbo', 'Spar', 'Makro'];
const STD_SIGNAAL = 'calvé pindakaas, leverpastei, de ruijter';
// Afdelingen: categorie in aanbiedingen.json -> icoon en korte naam
const CATS = [
  ['Groente & fruit', '🥦', 'Groente & fruit'],
  ['Vlees, vis & vega', '🥩', 'Vlees & vis'],
  ['Vleeswaren & kaas', '🧀', 'Vleeswaren & kaas'],
  ['Zuivel, eieren & gekoeld', '🥛', 'Zuivel & eieren'],
  ['Brood & bakkerij', '🍞', 'Brood'],
  ['Diepvries & maaltijden', '🧊', 'Diepvries'],
  ['Voorraadkast & sauzen', '🥫', 'Voorraadkast'],
  ['Snoep, koek & snacks', '🍪', 'Snoep & snacks'],
  ['Frisdrank, koffie & thee', '🥤', 'Drinken'],
  ['Bier, wijn & sterk', '🍷', 'Bier & wijn'],
  ['Drogisterij & huishouden', '🧴', 'Huishouden'],
  ['Non-food, bloemen & overig', '🌷', 'Overig'],
];
const DAGEN = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag'];
const MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const euro = (n) => (typeof n === 'number' ? '€' + n.toFixed(2).replace('.', ',') : '');
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const state = {
  items: {},          // id -> item
  aanb: null,         // { bijgewerkt, week, winkels: [...] }
  offers: [],         // alle aanbiedingen plat, met genormaliseerde naam (n)
  winkelFilter: 'alle',
  catFilter: 'alle',
  zoek: '',
  menu: null,         // { week, jaar, seed, dagen: [{ type, id, vlees, gehad }] }
  menuGeladen: false, // bij delen: pas een menu maken als het gedeelde menu binnen is
  menuOpen: new Set(),
};

/* ---------- Gezinscode ---------- */
function nieuweCode() {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(r, (x) => a[x % a.length]).join('');
}
function gezinscode() {
  const m = location.hash.match(/g=([a-z0-9-]{6,40})/i);
  if (m) {
    localStorage.setItem('gezin', m[1].toLowerCase());
    history.replaceState(null, '', location.pathname + location.search);
  }
  let c = localStorage.getItem('gezin');
  if (!c) { c = nieuweCode(); localStorage.setItem('gezin', c); }
  return c;
}
const CODE = gezinscode();
const deelLink = () => location.origin + location.pathname + '#g=' + CODE;

/* ---------- Opslag: Firebase (gedeeld) of alleen dit apparaat ---------- */
const lokaalKey = 'items-' + CODE;
const menuKey = 'menu-' + CODE;
let opslag;

function lokaleOpslag() {
  state.items = JSON.parse(localStorage.getItem(lokaalKey) || '{}');
  state.menu = JSON.parse(localStorage.getItem(menuKey) || 'null');
  state.menuGeladen = true;
  const bewaar = () => { localStorage.setItem(lokaalKey, JSON.stringify(state.items)); render(); };
  return {
    gedeeld: false,
    add(item) { state.items[item.id] = item; bewaar(); },
    update(id, patch) { if (state.items[id]) Object.assign(state.items[id], patch); bewaar(); },
    remove(id) { delete state.items[id]; bewaar(); },
    zetMenu(m) { state.menu = m; localStorage.setItem(menuKey, JSON.stringify(m)); renderMenu(); },
  };
}

async function firebaseOpslag() {
  const v = '10.12.2';
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${v}/firebase-app.js`);
  const db = await import(`https://www.gstatic.com/firebasejs/${v}/firebase-database.js`);
  const app = initializeApp(firebaseConfig);
  const database = db.getDatabase(app);
  const basis = db.ref(database, 'gezinnen/' + CODE + '/items');

  // Laatste bekende stand direct tonen (ook offline)
  state.items = JSON.parse(localStorage.getItem(lokaalKey) || '{}');
  db.onValue(basis, (snap) => {
    state.items = snap.val() || {};
    localStorage.setItem(lokaalKey, JSON.stringify(state.items));
    render();
  });
  db.onValue(db.ref(database, '.info/connected'), (s) => zetSync(s.val() === true));
  const menuRef = db.ref(database, 'gezinnen/' + CODE + '/menu');
  state.menu = JSON.parse(localStorage.getItem(menuKey) || 'null');
  db.onValue(menuRef, (snap) => {
    state.menu = snap.val();
    state.menuGeladen = true;
    localStorage.setItem(menuKey, JSON.stringify(state.menu));
    renderMenu();
  });
  return {
    gedeeld: true,
    add(item) { db.set(db.child(basis, item.id), item); },
    update(id, patch) { db.update(db.child(basis, id), patch); },
    remove(id) { db.remove(db.child(basis, id)); },
    zetMenu(m) { state.menu = m; db.set(menuRef, m); renderMenu(); },
  };
}

function zetSync(online) {
  const el = $('#sync');
  if (!opslag || !opslag.gedeeld) { el.textContent = '● alleen dit apparaat'; el.className = 'sync uit'; return; }
  el.textContent = online ? '● gedeeld' : '● offline';
  el.className = 'sync' + (online ? '' : ' uit');
}

/* ---------- Aanbiedingen ---------- */
async function laadAanbiedingen() {
  try {
    const r = await fetch('data/aanbiedingen.json', { cache: 'no-cache' });
    state.aanb = await r.json();
  } catch {
    state.aanb = { winkels: [] };
  }
  state.offers = alleAanb().map((a) => ({ ...a, n: norm(a.product) }));
  try {
    const r = await fetch('data/richtprijzen.json', { cache: 'no-cache' });
    const j = await r.json();
    state.richt = j.items || {};
    state.richtInfo = j;
  } catch {
    state.richt = {};
  }
  renderAanbiedingen();
  render();
  renderMenu();
}
function alleAanb() {
  return (state.aanb?.winkels || []).flatMap((w) => (w.items || []).map((i) => ({ ...i, winkel: w.winkel })));
}
function woorden(s) { return norm(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 3); }
function zoekAanb(tekst, max = 5) {
  const ws = woorden(tekst);
  if (!ws.length) return [];
  return alleAanb().filter((a) => { const p = norm(a.product); return ws.every((w) => p.includes(w)); }).slice(0, max);
}
function signaalTreffers() {
  const termen = (localStorage.getItem('signaal') ?? STD_SIGNAAL).split(',').map((t) => norm(t.trim())).filter(Boolean);
  return alleAanb().filter((a) => termen.some((t) => norm(a.product).includes(t)));
}
function actieTekst(a) {
  const label = a.actie && !/^actie(prijs)?$/i.test(a.actie) ? a.actie : '';
  const p = typeof a.prijs === 'number' && !label.includes('€') ? euro(a.prijs) : '';
  return [label, p].filter(Boolean).join(' · ');
}
// Wat je aan de kassa betaalt als je de actie neemt (bv. "2 voor €5" = €5, "1+1 gratis" = prijs van 1)
function dealPrijs(a) {
  const t = norm(a.actie).replace(/(\d),(\d)/g, '$1.$2');
  let m = t.match(/(\d+)\s*voor\s*(?:€\s*)?(\d+(?:\.\d+)?)/);
  if (m) return +m[2];
  if (typeof a.prijs !== 'number') return null;
  if ((m = t.match(/(\d+)\s*\+\s*\d+\s*gratis/))) return a.prijs * +m[1];
  if (/2e\s*halve\s*prijs/.test(t)) return a.prijs * 1.5;
  return a.prijs;
}

/* ---------- Lijst ---------- */
function voegToe({ naam, aantal = '', winkel = '', actie = null, voor = null, prijs = null, prijsBron = null }, stil = false) {
  naam = naam.trim();
  if (!naam) return;
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  if (prijs == null) { const r = richtVoor(naam); if (r) { prijs = r; prijsBron = 'richt'; } }
  opslag.add({
    id, naam, aantal: aantal.trim(), winkel, gedaan: false,
    door: localStorage.getItem('naam') || '', ts: Date.now(),
    ...(actie ? { actie } : {}),
    ...(voor ? { voor } : {}),
    ...(typeof prijs === 'number' ? { prijs: Math.round(prijs * 100) / 100, prijsBron: prijsBron || 'aanb' } : {}),
  });
  if (!stil) melding(`"${naam}" staat op de lijst`);
}

// Gewone prijs bij een zelf getypte naam (bv. "kipfilet" -> richtprijs Kipfilet)
function richtVoor(naam) {
  const n = norm(naam);
  const k = Object.keys(state.richt || {}).find((x) => norm(x) === n || norm(x).split(' (')[0] === n);
  const p = k && state.richt[k].prijs;
  return typeof p === 'number' ? p : null;
}
// Prijs van een item op de lijst: opgeslagen prijs, anders uit de actietekst, anders de gewone prijs
function itemPrijs(it) {
  if (typeof it.prijs === 'number') return { p: it.prijs, bron: it.prijsBron || 'aanb' };
  if (it.prijsBron === 'geen') return null; // bewust leeg gemaakt
  const m = String(it.actie || '').match(/€\s*(\d+(?:[.,]\d{1,2})?)(?![\d.,]|\s*korting)/);
  if (m) return { p: parseFloat(m[1].replace(',', '.')), bron: 'aanb' };
  const r = richtVoor(it.naam);
  return r != null ? { p: r, bron: 'richt' } : null;
}
const somPrijs = (lijst) => lijst.reduce((s, it) => s + (itemPrijs(it)?.p || 0), 0);

function itemHtml(it) {
  const extra = [];
  if (it.aantal) extra.push(esc(it.aantal));
  if (it.voor) extra.push('🍽️ ' + esc(it.voor));
  if (it.door) extra.push('door ' + esc(it.door));
  let actie = '';
  if (it.actie) actie = `<div class="actie">🏷️ ${esc(it.actie)}</div>`;
  else if (!it.gedaan) {
    const t = zoekAanb(it.naam, 1)[0];
    if (t) actie = `<div class="actie">🏷️ in actie bij ${esc(t.winkel)}: ${esc(actieTekst(t))}</div>`;
  }
  const ip = itemPrijs(it);
  const prijs = ip
    ? `<button class="item-prijs p-${ip.bron}" title="Prijs aanpassen">${euro(ip.p)}</button>`
    : '<button class="item-prijs p-geen" title="Prijs invullen">€ ?</button>';
  return `<div class="item ${it.gedaan ? 'gedaan' : ''}" data-id="${esc(it.id)}">
    <input type="checkbox" ${it.gedaan ? 'checked' : ''} aria-label="Afvinken">
    <div class="wat"><div class="naam">${esc(it.naam)}</div>${actie}${extra.length ? `<div class="meta">${extra.join(' · ')}</div>` : ''}</div>
    ${prijs}
    <button class="weg" aria-label="Verwijderen">×</button>
  </div>`;
}

function renderKosten(open, klaar) {
  const el = $('#kosten');
  if (!open.length && !klaar.length) { el.innerHTML = ''; return; }
  const perWinkel = {};
  for (const it of open) (perWinkel[it.winkel || 'Maakt niet uit'] ||= []).push(it);
  const zonder = open.filter((it) => !itemPrijs(it)).length;
  const rijen = [...WINKELS, 'Maakt niet uit'].filter((w) => perWinkel[w]).map((w) =>
    `<div class="kosten-rij"><span>${esc(w)} <span class="klein">(${perWinkel[w].length})</span></span><b>${euro(somPrijs(perWinkel[w]))}</b></div>`).join('');
  el.innerHTML = `<div class="kaart kosten">
    <div class="kosten-kop"><span>💶 Nog te halen <span class="klein">(${open.length})</span></span><span class="kosten-totaal">± ${euro(somPrijs(open))}</span></div>
    ${open.length ? `<div class="kosten-winkels">${rijen}</div>` : ''}
    <div class="klein">${[
      zonder ? `${zonder} zonder prijs (tik op € ? om in te vullen)` : '',
      klaar.length ? `in het mandje: ${euro(somPrijs(klaar))}` : '',
      'schatting: aanbiedingsprijs of gewone prijs',
    ].filter(Boolean).join(' · ')}</div>
  </div>`;
}

function render() {
  const items = Object.values(state.items || {}).sort((a, b) => a.ts - b.ts);
  const open = items.filter((i) => !i.gedaan);
  const klaar = items.filter((i) => i.gedaan);

  const groepen = {};
  for (const it of open) (groepen[it.winkel || 'Maakt niet uit'] ||= []).push(it);
  const volgorde = [...WINKELS, 'Maakt niet uit'];
  $('#lijst').innerHTML = open.length
    ? volgorde.filter((w) => groepen[w]).map((w) => `<h3 class="groep"><span>${esc(w)} (${groepen[w].length})</span><span>± ${euro(somPrijs(groepen[w]))}</span></h3>${groepen[w].map(itemHtml).join('')}`).join('')
    : '<div class="leeg">De lijst is leeg. Voeg hierboven iets toe, of kies iets uit de aanbiedingen of het weekmenu.</div>';

  $('#mandje').innerHTML = klaar.length
    ? `<div class="mandje-kop"><h3 class="groep">In het mandje (${klaar.length}) · ${euro(somPrijs(klaar))}</h3><button id="wis-klaar" class="knop licht">Wis afgevinkt</button></div>${klaar.map(itemHtml).join('')}`
    : '';
  renderKosten(open, klaar);

  $('#titel').textContent = open.length ? `Boodschappen (${open.length})` : 'Boodschappen';
  renderSignaal();
  if ($('#tab-menu')?.classList.contains('actief')) renderMenu();
}

function renderSignaal() {
  const t = signaalTreffers();
  const html = t.length
    ? `<div class="signaal">⭐ In de aanbieding: ${t.map((a) => `<b>${esc(a.product)}</b> bij ${esc(a.winkel)} (${esc(actieTekst(a))})`).join('; ')}</div>`
    : '';
  $('#signaal-lijst').innerHTML = html;
  $('#signaal-aanb').innerHTML = html;
}

/* ---------- Aanbiedingen-tab ---------- */
function renderAanbiedingen() {
  const a = state.aanb || { winkels: [] };
  const winkels = a.winkels || [];
  const titel = a.label || (a.week ? 'Week ' + a.week : '');
  $('#aanb-kop').innerHTML = winkels.length
    ? `<b>${esc(titel)}</b>${a.bijgewerkt ? ' · bijgewerkt ' + esc(a.bijgewerkt) : ''}${a.noot ? `<br>${esc(a.noot)}` : ''}`
    : 'Er staan nog geen aanbiedingen klaar. Ze worden elke zondagochtend automatisch bijgewerkt.';

  $('#aanb-winkels').innerHTML = ['alle', ...winkels.map((w) => w.winkel)]
    .map((w) => `<button class="chip ${state.winkelFilter === w ? 'aan' : ''}" data-w="${esc(w)}">${w === 'alle' ? 'Alle winkels' : esc(w)}</button>`).join('');

  const zoekWs = woorden(state.zoek);
  const opLijst = new Set(Object.values(state.items || {}).filter((i) => !i.gedaan).map((i) => norm(i.naam)));
  const pastZoek = (i) => zoekWs.every((z) => norm(i.product + ' ' + i.cat).includes(z));
  const inWinkel = (w) => state.winkelFilter === 'alle' || state.winkelFilter === w.winkel;

  // Afdelingen (tabbladen) met aantallen binnen de gekozen winkel en zoekterm
  const telling = {};
  for (const w of winkels) if (inWinkel(w)) for (const i of w.items || []) if (pastZoek(i)) telling[i.cat] = (telling[i.cat] || 0) + 1;
  const totaal = Object.values(telling).reduce((s, n) => s + n, 0);
  const cats = CATS.filter(([c]) => telling[c] || state.catFilter === c);
  for (const c of Object.keys(telling)) if (!CATS.some(([k]) => k === c)) cats.push([c, '📦', c]);
  const catBalk = $('#aanb-cats');
  const scrollPos = catBalk.scrollLeft;
  catBalk.innerHTML = winkels.length
    ? [['alle', '🛍️', 'Alles'], ...cats].map(([c, ic, kort]) => {
      const n = c === 'alle' ? totaal : telling[c] || 0;
      return `<button class="cat ${state.catFilter === c ? 'aan' : ''}" data-c="${esc(c)}" role="tab" aria-selected="${state.catFilter === c}"><span class="ic">${ic}</span>${esc(kort)}<span class="n">${n}</span></button>`;
    }).join('')
    : '';
  catBalk.scrollLeft = scrollPos;

  let html = '';
  for (const w of winkels) {
    if (!inWinkel(w)) continue;
    const lijst = (w.items || []).filter((i) => pastZoek(i) && (state.catFilter === 'alle' || i.cat === state.catFilter));
    if (!lijst.length) continue;
    const perCat = {};
    for (const i of lijst) (perCat[i.cat || 'Overig'] ||= []).push(i);
    html += `<h3 class="groep">${esc(w.winkel)} · ${esc(w.looptijd || '')}</h3>`;
    if (w.noot && state.winkelFilter === w.winkel) html += `<p class="klein">${esc(w.noot)}</p>`;
    for (const [cat, rij] of Object.entries(perCat)) {
      if (state.winkelFilter !== 'alle' && state.catFilter === 'alle') html += `<div class="klein" style="margin:10px 4px 4px">${esc(cat)}</div>`;
      html += rij.map((i) => {
        const al = opLijst.has(norm(i.product));
        const label = i.actie && !/^actie(prijs)?$/i.test(i.actie) ? `<span class="label">${esc(i.actie)}</span>` : '';
        const prijs = typeof i.prijs === 'number' && !String(i.actie).includes('€') ? `<span class="prijs">${euro(i.prijs)}</span>` : '';
        const oud = typeof i.normaal === 'number' ? `<span class="oud">${euro(i.normaal)}</span>` : '';
        const det = [i.geldig, i.opm].filter(Boolean).map(esc).join(' · ');
        return `<div class="aanb">
          <div class="wat"><div class="prod">${esc(i.product)}</div><div>${label}${prijs}${oud}</div>${det ? `<div class="det">${det}</div>` : ''}</div>
          <button class="plus ${al ? 'op' : ''}" data-w="${esc(w.winkel)}" data-id="${esc(i.id)}" aria-label="Op de lijst">${al ? '✓' : '+'}</button>
        </div>`;
      }).join('');
    }
  }
  $('#aanb-lijst').innerHTML = html || (winkels.length ? '<div class="leeg">Niets gevonden.</div>' : '');
}

/* ---------- Weekmenu-tab ---------- */
function menuWeek() {
  const a = state.aanb;
  return a?.week && a?.jaar ? { week: a.week, jaar: a.jaar } : isoWeek();
}
const datumKort = (d) => `${d.getUTCDate()} ${MAANDEN[d.getUTCMonth()]}`;
function dagDatum(menu, i) {
  const d = maandagVan(menu.week, menu.jaar);
  d.setUTCDate(d.getUTCDate() + i);
  return d;
}

// Zorg dat er een menu is voor de week van de aanbiedingen (zelfde voorstel op elk apparaat)
function zorgMenu() {
  if (!state.aanb || !state.menuGeladen || !opslag) return;
  const { week, jaar } = menuWeek();
  const m = state.menu;
  if (m && m.week === week && m.jaar === jaar && Array.isArray(m.dagen) && m.dagen.length === 7) return;
  const seed = jaar * 100 + week;
  opslag.zetMenu({ week, jaar, seed, dagen: maakWeek(state.offers, seed) });
}

function wisselMenuDag(i) {
  const m = state.menu; if (!m) return;
  const dagen = m.dagen.map((d) => ({ ...d, gehad: [...(d.gehad || [])] }));
  dagen[i] = wisselDag(dagen, i, state.offers, m.seed);
  state.menuOpen.delete(i);
  opslag.zetMenu({ ...m, dagen });
}

function offerTekst(a) {
  return [actieTekst(a), a.product].filter(Boolean).join(' – ');
}

function menuOpLijst(idxs) {
  const m = state.menu; if (!m) return;
  const nodig = new Map();
  for (const i of idxs) {
    const d = details(m.dagen[i], state.offers, state.richt); if (!d) continue;
    const dag = DAGEN[i].slice(0, 2).toLowerCase();
    for (const x of d.ingr) {
      const e = nodig.get(x.naam) || { x, delen: [], voor: [], prijzen: [] };
      e.delen.push(idxs.length > 1 ? `${x.hoeveel} (${dag})` : x.hoeveel);
      e.voor.push(`${dag}: ${d.naam}`);
      e.prijzen.push(x.prijs);
      nodig.set(x.naam, e);
    }
  }
  const som = (ps) => (ps.some((p) => p != null) ? ps.reduce((s, p) => s + (p || 0), 0) : null);
  let nieuw = 0, aangevuld = 0, al = 0;
  for (const [naam, { x, delen, voor, prijzen }] of nodig) {
    const bestaand = Object.values(state.items || {}).find((i) => !i.gedaan && norm(i.naam) === norm(naam));
    if (bestaand) {
      // Staat er al op (bv. voor een andere dag): koppel deze dag eraan, zodat je ziet waarvoor het is
      const nieuw_ = voor.map((v, k) => k).filter((k) => !(bestaand.voor || '').includes(voor[k]));
      if (!nieuw_.length) { al++; continue; }
      const extraPrijs = som(nieuw_.map((k) => prijzen[k]));
      opslag.update(bestaand.id, {
        voor: [bestaand.voor, ...nieuw_.map((k) => voor[k])].filter(Boolean).join(' · '),
        ...(bestaand.voor ? { aantal: [bestaand.aantal, ...nieuw_.map((k) => delen[k])].filter(Boolean).join(' + ') } : {}),
        ...(bestaand.voor && typeof bestaand.prijs === 'number' && extraPrijs != null
          ? { prijs: Math.round((bestaand.prijs + extraPrijs) * 100) / 100 } : {}),
      });
      aangevuld++;
      continue;
    }
    // Met aanbieding: die winkel en actie erbij; gewone prijs goedkoper: winkel maakt niet uit
    const a = x.bron === 'aanb' ? x.aanb[0] : null;
    voegToe({
      naam, aantal: delen.join(' + '), winkel: a?.winkel || '', actie: a ? offerTekst(a) : null,
      voor: voor.join(' · '), prijs: som(prijzen), prijsBron: x.bron || 'richt',
    }, true);
    nieuw++;
  }
  const delenTekst = [
    nieuw && `${nieuw} boodschap${nieuw === 1 ? '' : 'pen'} op de lijst gezet`,
    aangevuld && `${aangevuld} aangevuld`,
    al && `${al} stond${al === 1 ? '' : 'en'} er al op`,
  ].filter(Boolean);
  melding(nieuw || aangevuld ? delenTekst.join(', ') : 'Alles staat al op de lijst');
  renderMenu();
}

function renderMenu() {
  const lijstEl = $('#menu-lijst');
  if (!lijstEl) return;
  if (!state.aanb || !state.menuGeladen) { lijstEl.innerHTML = '<div class="leeg">Weekmenu laden…</div>'; return; }
  zorgMenu();
  const m = state.menu;
  if (!m) return;
  const ma = dagDatum(m, 0), zo = dagDatum(m, 6);
  const heeftAanb = state.offers.length > 0;
  const alleDagen = m.dagen.map((dag) => details(dag, state.offers, state.richt));
  const weekTotaal = alleDagen.reduce((s, d) => s + (d?.totaal || 0), 0);
  const peil = state.richtInfo?.peildatum ? ` (${esc(state.richtInfo.peildatum)})` : '';
  $('#menu-kop').innerHTML = `<b>Week ${esc(m.week)}</b> · ${datumKort(ma)} – ${datumKort(zo)}`
    + (weekTotaal ? ` · hele week <b>± ${euro(weekTotaal)}</b>` : '') + '<br>'
    + (heeftAanb
      ? 'Voorstel op basis van de aanbiedingen: 1 à 2× pasta, 1 à 2× rijst, bami of wraps, de andere dagen aardappelen met groente en vlees. Tik op ↻ voor een ander gerecht.'
      : 'Er zijn deze week nog geen aanbiedingen, dus dit voorstel houdt daar nog geen rekening mee.')
    + `<br><span class="prijs-uitleg">Prijzen zijn een schatting voor de benodigde hoeveelheid: <span class="p-aanb">oranje</span> = met aanbieding, <span class="p-richt">grijs</span> = gewone prijs${peil}.</span>`;

  const items = Object.values(state.items || {});
  let dagenOpLijst = 0;
  lijstEl.innerHTML = m.dagen.map((dag, i) => {
    const d = alleDagen[i];
    if (!d) return '';
    const t = TYPES[d.type];
    const inAanb = d.ingr.filter((x) => x.aanb.length).length;
    // Per ingrediënt: staat het voor deze dag op de lijst (open) of al in het mandje (gekocht)?
    const sleutel = `${DAGEN[i].slice(0, 2).toLowerCase()}: ${d.naam}`;
    const status = (x) => {
      const its = items.filter((it) => norm(it.naam) === norm(x.naam) && (it.voor || '').includes(sleutel));
      return its.some((it) => !it.gedaan) ? 'op' : its.length ? 'gekocht' : '';
    };
    const st = d.ingr.map(status);
    const nOp = st.filter(Boolean).length;
    const dagStatus = nOp === d.ingr.length ? (st.every((s) => s === 'gekocht') ? 'gekocht' : 'op') : nOp ? 'deels' : '';
    if (dagStatus === 'op' || dagStatus === 'gekocht') dagenOpLijst++;
    const statusRegel = {
      op: '<div class="dag-status">🛒 Staat op de boodschappenlijst</div>',
      gekocht: '<div class="dag-status">✓ Alles gekocht</div>',
      deels: `<div class="dag-status deels">🛒 ${nOp} van ${d.ingr.length} op de boodschappenlijst</div>`,
    }[dagStatus] || '';
    const knop = {
      op: `<button class="knop licht dag-op-lijst klaar">✓ Staat op de boodschappenlijst</button>`,
      gekocht: `<button class="knop licht dag-op-lijst klaar">✓ Alles gekocht</button>`,
      deels: `<button class="knop dag-op-lijst">🛒 Ontbrekende ${d.ingr.length - nOp} op de lijst</button>`,
    }[dagStatus] || `<button class="knop dag-op-lijst">🛒 Boodschappen voor ${DAGEN[i].toLowerCase()} op de lijst</button>`;
    const rijen = d.ingr.map((x, k) => {
      const a = x.aanb[0];
      const ook = [...new Set(x.aanb.slice(1).map((o) => o.winkel))].filter((w) => w !== a?.winkel);
      const aanb = a
        ? `<div class="ingr-aanb">🏷️ <b>${esc(a.winkel)}</b>: ${esc(actieTekst(a) || 'in de aanbieding')} <span class="klein">· ${esc(a.product)}</span>${ook.length ? `<span class="klein"> · ook bij ${esc(ook.join(', '))}</span>` : ''}</div>`
        : '';
      const vink = st[k] === 'op' ? ' <span class="op-lijst-vink">✓ op lijst</span>'
        : st[k] === 'gekocht' ? ' <span class="op-lijst-vink">✓ gekocht</span>' : '';
      const prijs = x.prijs != null
        ? `<span class="ingr-prijs p-${x.bron}" title="${x.bron === 'aanb' ? 'Met aanbieding' : 'Gewone prijs'}">${euro(x.prijs)}</span>`
        : '<span class="ingr-prijs p-geen" title="Geen prijs bekend">–</span>';
      return `<div class="ingr-rij"><div class="ingr-wat"><div><b>${esc(x.naam)}</b> <span class="klein">${esc(x.hoeveel)}</span>${vink}</div>${aanb}</div>${prijs}</div>`;
    }).join('');
    const totaal = d.totaal
      ? `<div class="dag-totaal" title="Geschatte kosten">± ${euro(d.totaal)}${d.zonderPrijs.length ? '<small>+?</small>' : ''}</div>`
      : '';
    return `<details class="dag ${dagStatus ? 'st-' + dagStatus : ''}" data-i="${i}" ${state.menuOpen.has(i) ? 'open' : ''}>
      <summary>
        <div class="dag-wat">
          <div class="dagnaam">${DAGEN[i]} ${datumKort(dagDatum(m, i))} · <span title="${esc(t.naam)}">${t.icoon} ${esc(t.kort)}</span></div>
          <div class="gerecht">${esc(d.naam)}</div>
          <div class="dag-aanb">${inAanb ? `🏷️ ${inAanb} van ${d.ingr.length} ingrediënten in de aanbieding` : 'Geen ingrediënten in de aanbieding'}</div>
          ${statusRegel}
        </div>
        ${totaal}
        <button class="wissel" aria-label="Ander gerecht voor ${DAGEN[i]}" title="Ander gerecht">↻</button>
      </summary>
      <div class="ingr">${rijen}
        <div class="ingr-rij ingr-som"><div class="ingr-wat"><b>Totaal</b>${d.zonderPrijs.length ? ` <span class="klein">(zonder prijs: ${esc(d.zonderPrijs.join(', '))})</span>` : ''}</div><span class="ingr-prijs">± ${euro(d.totaal)}</span></div>
      </div>
      ${knop}
    </details>`;
  }).join('');
  $('#menu-alles').textContent = dagenOpLijst === 7 ? '✓ Hele week op de lijst' : '🛒 Hele week op de lijst';
  $('#menu-alles').classList.toggle('licht', dagenOpLijst === 7);
}

/* ---------- Meldingen ---------- */
let mTimer;
function melding(t) {
  const el = $('#melding');
  el.textContent = t; el.hidden = false;
  clearTimeout(mTimer); mTimer = setTimeout(() => (el.hidden = true), 2200);
}

/* ---------- Events ---------- */
function koppelEvents() {
  document.querySelectorAll('nav.tabs button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('nav.tabs button').forEach((x) => x.classList.toggle('actief', x === b));
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('actief', t.id === 'tab-' + b.dataset.tab));
    if (b.dataset.tab === 'aanbiedingen') renderAanbiedingen();
    if (b.dataset.tab === 'menu') renderMenu();
    window.scrollTo(0, 0);
  }));

  $('#nieuw-winkel').innerHTML = `<option value="">Winkel: maakt niet uit</option>` + WINKELS.map((w) => `<option>${esc(w)}</option>`).join('');
  $('#toevoegen').addEventListener('submit', (e) => {
    e.preventDefault();
    voegToe({ naam: $('#nieuw-naam').value, aantal: $('#nieuw-aantal').value, winkel: $('#nieuw-winkel').value });
    $('#nieuw-naam').value = ''; $('#nieuw-aantal').value = ''; $('#suggesties').innerHTML = '';
    $('#nieuw-naam').focus();
  });
  $('#nieuw-naam').addEventListener('input', (e) => {
    const t = zoekAanb(e.target.value, 4);
    $('#suggesties').innerHTML = t.map((a) => `<div class="sugg" data-w="${esc(a.winkel)}" data-id="${esc(a.id)}"><span>${esc(a.product)} <span class="klein">· ${esc(a.winkel)}</span></span><b>${esc(actieTekst(a))}</b></div>`).join('');
  });
  $('#suggesties').addEventListener('click', (e) => {
    const s = e.target.closest('.sugg'); if (!s) return;
    const a = alleAanb().find((x) => x.id === s.dataset.id && x.winkel === s.dataset.w); if (!a) return;
    voegToe({ naam: a.product, aantal: $('#nieuw-aantal').value, winkel: a.winkel, actie: actieTekst(a), prijs: dealPrijs(a) });
    $('#nieuw-naam').value = ''; $('#nieuw-aantal').value = ''; $('#suggesties').innerHTML = '';
  });

  const lijstKlik = (e) => {
    const rij = e.target.closest('.item');
    if (e.target.id === 'wis-klaar') {
      Object.values(state.items).filter((i) => i.gedaan).forEach((i) => opslag.remove(i.id));
      melding('Afgevinkte boodschappen gewist');
      return;
    }
    if (!rij) return;
    const id = rij.dataset.id;
    if (e.target.matches('input[type=checkbox]')) opslag.update(id, { gedaan: e.target.checked });
    else if (e.target.closest('.weg')) opslag.remove(id);
    else if (e.target.closest('.item-prijs')) {
      const it = state.items[id]; if (!it) return;
      const nu = itemPrijs(it);
      const inv = prompt(`Prijs voor "${it.naam}" in euro (leeg laten = geen prijs):`, nu ? nu.p.toFixed(2).replace('.', ',') : '');
      if (inv === null) return;
      const p = parseFloat(inv.replace(',', '.').replace(/[^\d.]/g, ''));
      opslag.update(id, Number.isFinite(p) ? { prijs: Math.round(p * 100) / 100, prijsBron: 'eigen' } : { prijs: null, prijsBron: 'geen' });
    }
  };
  $('#lijst').addEventListener('click', lijstKlik);
  $('#mandje').addEventListener('click', lijstKlik);

  $('#aanb-zoek').addEventListener('input', (e) => { state.zoek = e.target.value; renderAanbiedingen(); });
  $('#aanb-winkels').addEventListener('click', (e) => {
    const c = e.target.closest('.chip'); if (!c) return;
    state.winkelFilter = c.dataset.w; renderAanbiedingen();
  });
  $('#aanb-cats').addEventListener('click', (e) => {
    const c = e.target.closest('.cat'); if (!c) return;
    state.catFilter = c.dataset.c; renderAanbiedingen();
    // gekozen tabblad in beeld houden (midden van de balk)
    const balk = $('#aanb-cats'), aan = balk.querySelector('.cat.aan');
    if (aan) balk.scrollTo({ left: aan.offsetLeft - balk.offsetLeft - (balk.clientWidth - aan.offsetWidth) / 2, behavior: 'smooth' });
  });

  // Weekmenu
  $('#menu-lijst').addEventListener('click', (e) => {
    const dag = e.target.closest('.dag'); if (!dag) return;
    const i = Number(dag.dataset.i);
    if (e.target.closest('.wissel')) { e.preventDefault(); wisselMenuDag(i); }
    else if (e.target.closest('.dag-op-lijst')) menuOpLijst([i]);
  });
  $('#menu-lijst').addEventListener('toggle', (e) => {
    const i = Number(e.target.dataset?.i);
    if (Number.isNaN(i)) return;
    if (e.target.open) state.menuOpen.add(i); else state.menuOpen.delete(i);
  }, true);
  $('#menu-nieuw').addEventListener('click', () => {
    const { week, jaar } = menuWeek();
    const seed = Math.floor(Math.random() * 1e9);
    state.menuOpen.clear();
    opslag.zetMenu({ week, jaar, seed, dagen: maakWeek(state.offers, seed) });
    melding('Nieuw weekmenu voorgesteld');
  });
  $('#menu-alles').addEventListener('click', () => menuOpLijst([0, 1, 2, 3, 4, 5, 6]));
  $('#aanb-lijst').addEventListener('click', (e) => {
    const b = e.target.closest('.plus'); if (!b || b.classList.contains('op')) return;
    const a = alleAanb().find((x) => x.id === b.dataset.id && x.winkel === b.dataset.w); if (!a) return;
    voegToe({ naam: a.product, winkel: a.winkel, actie: actieTekst(a), prijs: dealPrijs(a) });
    b.classList.add('op'); b.textContent = '✓';
  });

  // Instellingen
  $('#code').textContent = CODE;
  $('#naam').value = localStorage.getItem('naam') || '';
  $('#naam').addEventListener('change', (e) => localStorage.setItem('naam', e.target.value.trim()));
  $('#signaalwoorden').value = localStorage.getItem('signaal') ?? STD_SIGNAAL;
  $('#signaalwoorden').addEventListener('change', (e) => { localStorage.setItem('signaal', e.target.value); renderSignaal(); });
  $('#deel').addEventListener('click', async () => {
    const url = deelLink();
    if (navigator.share) {
      try { await navigator.share({ title: 'Onze boodschappenlijst', text: 'Open onze gezamenlijke boodschappenlijst:', url }); } catch {}
    } else {
      try { await navigator.clipboard.writeText(url); melding('Link gekopieerd'); } catch { prompt('Kopieer deze link:', url); }
    }
  });
  $('#wissel').addEventListener('click', () => {
    const c = $('#andere-code').value.trim().toLowerCase();
    if (!/^[a-z0-9-]{6,40}$/.test(c)) { melding('Dat is geen geldige gezinscode'); return; }
    localStorage.setItem('gezin', c); location.reload();
  });
  $('#versie').textContent = 'Versie ' + VERSIE;
}

/* ---------- Start ---------- */
async function start() {
  koppelEvents();
  if (firebaseConfig) {
    try { opslag = await firebaseOpslag(); }
    catch (err) { console.error(err); opslag = lokaleOpslag(); melding('Delen lukt niet, lijst staat alleen op dit apparaat'); }
  } else {
    opslag = lokaleOpslag();
  }
  $('#sync-uitleg').textContent = opslag.gedeeld
    ? 'Delen staat aan: wijzigingen zijn meteen bij iedereen zichtbaar.'
    : 'Delen staat nog uit (Firebase is nog niet ingesteld). De lijst staat nu alleen op dit apparaat.';
  zetSync(true);
  render();
  laadAanbiedingen();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
start();
