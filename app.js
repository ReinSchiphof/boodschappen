import { firebaseConfig } from './firebase-config.js';

const VERSIE = '1.1';
const WINKELS = ['Albert Heijn', 'Poiesz', 'Lidl', 'ALDI', 'Jumbo', 'Spar', 'Makro'];
const STD_SIGNAAL = 'calvé pindakaas, leverpastei, de ruijter';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const euro = (n) => (typeof n === 'number' ? '€' + n.toFixed(2).replace('.', ',') : '');
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const state = {
  items: {},          // id -> item
  aanb: null,         // { bijgewerkt, week, winkels: [...] }
  winkelFilter: 'alle',
  zoek: '',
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
let opslag;

function lokaleOpslag() {
  state.items = JSON.parse(localStorage.getItem(lokaalKey) || '{}');
  const bewaar = () => { localStorage.setItem(lokaalKey, JSON.stringify(state.items)); render(); };
  return {
    gedeeld: false,
    add(item) { state.items[item.id] = item; bewaar(); },
    update(id, patch) { if (state.items[id]) Object.assign(state.items[id], patch); bewaar(); },
    remove(id) { delete state.items[id]; bewaar(); },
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
  return {
    gedeeld: true,
    add(item) { db.set(db.child(basis, item.id), item); },
    update(id, patch) { db.update(db.child(basis, id), patch); },
    remove(id) { db.remove(db.child(basis, id)); },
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
  renderAanbiedingen();
  render();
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

/* ---------- Lijst ---------- */
function voegToe({ naam, aantal = '', winkel = '', actie = null }) {
  naam = naam.trim();
  if (!naam) return;
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  opslag.add({
    id, naam, aantal: aantal.trim(), winkel, gedaan: false,
    door: localStorage.getItem('naam') || '', ts: Date.now(),
    ...(actie ? { actie } : {}),
  });
  melding(`"${naam}" staat op de lijst`);
}

function itemHtml(it) {
  const extra = [];
  if (it.aantal) extra.push(esc(it.aantal));
  if (it.door) extra.push('door ' + esc(it.door));
  let actie = '';
  if (it.actie) actie = `<div class="actie">🏷️ ${esc(it.actie)}</div>`;
  else if (!it.gedaan) {
    const t = zoekAanb(it.naam, 1)[0];
    if (t) actie = `<div class="actie">🏷️ in actie bij ${esc(t.winkel)}: ${esc(actieTekst(t))}</div>`;
  }
  return `<div class="item ${it.gedaan ? 'gedaan' : ''}" data-id="${esc(it.id)}">
    <input type="checkbox" ${it.gedaan ? 'checked' : ''} aria-label="Afvinken">
    <div class="wat"><div class="naam">${esc(it.naam)}</div>${actie}${extra.length ? `<div class="meta">${extra.join(' · ')}</div>` : ''}</div>
    <button class="weg" aria-label="Verwijderen">×</button>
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
    ? volgorde.filter((w) => groepen[w]).map((w) => `<h3 class="groep">${esc(w)} (${groepen[w].length})</h3>${groepen[w].map(itemHtml).join('')}`).join('')
    : '<div class="leeg">De lijst is leeg. Voeg hierboven iets toe, of kies iets uit de aanbiedingen.</div>';

  $('#mandje').innerHTML = klaar.length
    ? `<div class="mandje-kop"><h3 class="groep">In het mandje (${klaar.length})</h3><button id="wis-klaar" class="knop licht">Wis afgevinkt</button></div>${klaar.map(itemHtml).join('')}`
    : '';

  $('#titel').textContent = open.length ? `Boodschappen (${open.length})` : 'Boodschappen';
  renderSignaal();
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
  let html = '';
  for (const w of winkels) {
    if (state.winkelFilter !== 'alle' && state.winkelFilter !== w.winkel) continue;
    const lijst = (w.items || []).filter((i) => zoekWs.every((z) => norm(i.product + ' ' + i.cat).includes(z)));
    if (!lijst.length) continue;
    const perCat = {};
    for (const i of lijst) (perCat[i.cat || 'Overig'] ||= []).push(i);
    html += `<h3 class="groep">${esc(w.winkel)} · ${esc(w.looptijd || '')}</h3>`;
    if (w.noot && state.winkelFilter === w.winkel) html += `<p class="klein">${esc(w.noot)}</p>`;
    for (const [cat, rij] of Object.entries(perCat)) {
      if (state.winkelFilter !== 'alle') html += `<div class="klein" style="margin:10px 4px 4px">${esc(cat)}</div>`;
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
    voegToe({ naam: a.product, aantal: $('#nieuw-aantal').value, winkel: a.winkel, actie: actieTekst(a) });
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
  };
  $('#lijst').addEventListener('click', lijstKlik);
  $('#mandje').addEventListener('click', lijstKlik);

  $('#aanb-zoek').addEventListener('input', (e) => { state.zoek = e.target.value; renderAanbiedingen(); });
  $('#aanb-winkels').addEventListener('click', (e) => {
    const c = e.target.closest('.chip'); if (!c) return;
    state.winkelFilter = c.dataset.w; renderAanbiedingen();
  });
  $('#aanb-lijst').addEventListener('click', (e) => {
    const b = e.target.closest('.plus'); if (!b || b.classList.contains('op')) return;
    const a = alleAanb().find((x) => x.id === b.dataset.id && x.winkel === b.dataset.w); if (!a) return;
    voegToe({ naam: a.product, winkel: a.winkel, actie: actieTekst(a) });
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
