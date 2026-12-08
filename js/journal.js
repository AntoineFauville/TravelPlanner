// Been there: the places and countries you have seen, with when and a note, and how much of the world that is.
import { allPlaces, placeById, HOME, countries } from './data.js';
import { state, extra, setExtra, save, ratingOf } from './store.js';
import { $, esc, km, n0, norm, toast, arc } from './util.js';
import { isoOf, landName, ZONES } from './costs.js';
import { setFilter, drawRoute, drawBases, showWorld, fit, look } from './map.js';
import { openDetail } from './detail.js';
import { thumb } from './photos.js';

let editing = null, world = null, areas = null;
const MONTH_LONG = Array.from({ length: 12 }, (_, i) => new Date(2000, i).toLocaleString('en', { month: 'long' }));
const whenText = w => (w ? `${MONTH_LONG[+w.slice(5, 7) - 1]} ${w.slice(0, 4)}` : '');

const visited = () => allPlaces().filter(p => extra(p.id).visited);
// countries of the places you marked, plus those you clicked on the globe
function lands(list) {
  const fromPlaces = new Map();
  for (const p of list) { const iso = isoOf(p.country); if (iso) fromPlaces.set(iso, (fromPlaces.get(iso) || 0) + 1); }
  return { all: new Set([...fromPlaces.keys(), ...state.been.countries]), fromPlaces };
}

// area of a country on the globe, for "you have seen X% of the world's land"
function ringArea(r) {
  let s = 0;
  for (let i = 0; i < r.length - 1; i++) {
    const [a, b] = r[i], [c, d] = r[i + 1], k = Math.PI / 180;
    s += (c - a) * k * (2 + Math.sin(b * k) + Math.sin(d * k));
  }
  return Math.abs(s) / 2;
}
function areaOf(g) {
  const poly = rings => rings.reduce((a, r, i) => a + (i ? -1 : 1) * ringArea(r), 0);
  return g.type === 'Polygon' ? poly(g.coordinates) : g.coordinates.reduce((a, p) => a + poly(p), 0);
}
function landShare(isos) {
  if (!world) return null;
  if (!areas) { areas = new Map(); for (const f of world.features) { const iso = isoOf(f.properties.name) || f.properties.name; areas.set(iso, (areas.get(iso) || 0) + areaOf(f.geometry)); } }
  let all = 0, mine = 0;
  for (const [iso, a] of areas) { all += a; if (isos.has(iso)) mine += a; }
  return all ? mine / all : 0;
}

const pct = (a, b) => (b ? `${Math.round(100 * a / b)}%` : '0%');
const bar = (a, b, cls = '') => `<span class="jbar ${cls}"><i style="width:${b ? Math.min(100, 100 * a / b) : 0}%"></i></span>`;

function stats(list, L) {
  const total = Object.keys(countries.list).length, share = landShare(L.all);
  const far = list.map(p => ({ p, d: km(HOME, p) })).sort((a, b) => b.d - a.d)[0];
  const musts = [0, 1].map(w => { const m = allPlaces().filter(p => ratingOf(p.id, w) === 5); return { n: m.length, done: m.filter(p => extra(p.id).visited).length }; });
  const zones = Object.entries(ZONES).map(([z, t]) => {
    const inZone = Object.entries(countries.list).filter(([, c]) => c.zone === z).map(([iso]) => iso);
    return { t, n: inZone.length, done: inZone.filter(iso => L.all.has(iso)).length };
  });
  const tile = (big, small, extraHtml = '') => `<div><b>${big}</b><span class="sm soft">${small}</span>${extraHtml}</div>`;
  return `<div class="card stack tight"><div class="totals jtot">
      ${tile(n0(list.length), `place${list.length === 1 ? '' : 's'} visited`)}
      ${tile(`${L.all.size}<small> / ${total}</small>`, 'countries and territories', bar(L.all.size, total))}
      ${share === null ? '' : tile(share < 0.001 && share > 0 ? '<0.1%' : `${(100 * share).toFixed(share < 0.1 ? 1 : 0)}%`, "of the world's land", bar(share, 1))}
      ${far ? tile(`${n0(far.d)} km`, `furthest from home: ${esc(far.p.name)}`, bar(far.d, 20015)) : ''}
    </div>
    ${musts.map((m, w) => (m.n ? `<p class="sm jline"><span><b>${esc(state.people[w])}'s Must list:</b> ${m.done} of ${m.n} (${pct(m.done, m.n)})</span>${bar(m.done, m.n, 'must')}</p>` : '')).join('')}
    ${far ? `<p class="sm soft">The far side of the world is 20,015 km from home: ${esc(far.p.name)} is ${pct(far.d, 20015)} of the way.</p>` : ''}
    <details class="jzones"><summary class="sm">By part of the world</summary>${zones.map(z => `<p class="sm jline"><span>${esc(z.t)}: ${z.done} of ${z.n}</span>${bar(z.done, z.n)}</p>`).join('')}</details></div>`;
}

function row(p) {
  const x = extra(p.id), open = editing === p.id, img = thumb(p);
  return `<div class="jrow ${open ? 'open' : ''}"><button class="jmain" data-jedit="${esc(p.id)}">
      ${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : '<span class="jnoimg"></span>'}
      <span><b>${esc(p.name)}</b><small>${esc(p.country || '')}${x.when ? ` · ${whenText(x.when)}` : ''}</small>${x.notes && !open ? `<small class="jnote">${esc(x.notes)}</small>` : ''}</span></button>
    ${open ? `<div class="jform stack tight">
      <label class="f">When were you there?<input type="month" data-jwhen="${esc(p.id)}" value="${esc(x.when || '')}" max="${new Date().toISOString().slice(0, 7)}"></label>
      <label class="f">What you remember<textarea rows="3" data-jnote="${esc(p.id)}" placeholder="The best meal, who you met, what to do differently...">${esc(x.notes || '')}</textarea></label>
      <div class="row"><button class="btn small" data-jopen="${esc(p.id)}">Open the place</button><button class="link quiet" data-jdrop="${esc(p.id)}">We have not been here</button></div></div>` : ''}</div>`;
}

export function drawJournal() {
  const el = $('#panel'), y = el.scrollTop, list = visited(), L = lands(list);
  const years = new Map();
  for (const p of [...list].sort((a, b) => (extra(b.id).when || '').localeCompare(extra(a.id).when || '') || a.name.localeCompare(b.name))) {
    const k = extra(p.id).when?.slice(0, 4) || 'When? Add a date';
    if (!years.has(k)) years.set(k, []);
    years.get(k).push(p);
  }
  const chips = [...L.all].map(iso => [iso, landName(iso)]).sort((a, b) => a[1].localeCompare(b[1]));
  el.innerHTML = `<div class="stack">
    <h2>Been there</h2>
    ${stats(list, L)}
    <div class="stack tight"><h3>Add a place you have been to</h3>
      <input list="jlist" id="jadd" placeholder="Type a place name" aria-label="Add a place you have been to">
      <datalist id="jlist">${allPlaces().filter(p => !extra(p.id).visited).map(p => `<option value="${esc(p.name)}">${esc(p.country || '')}</option>`).join('')}</datalist>
      <p class="sm soft">Or press "We have been there" in Discover, or tick it on a place.</p></div>
    <div class="stack tight"><h3>Countries</h3>
      <div class="jchips">${chips.map(([iso, n]) => `<span class="${L.fromPlaces.has(iso) ? '' : 'own'}">${esc(n)}</span>`).join('') || '<span class="soft">None yet</span>'}</div>
      <p class="sm soft">Click a country on the globe to add or remove it, also where no place of the list is.</p></div>
    ${list.length ? [...years].map(([k, ps]) => `<div class="stack tight"><h3 class="jyear">${esc(k)}<small>${ps.length}</small></h3>${ps.map(row).join('')}</div>`).join('') : '<p class="soft">Nothing here yet. Add the places you have already seen: the journal, the map and the numbers fill up as you go.</p>'}
  </div>`;
  el.scrollTop = y;
  paint(list, L);
}

async function paint(list, L) {
  setFilter(p => extra(p.id).visited);
  drawBases([{ name: 'Home', lat: HOME.lat, lon: HOME.lon }]);
  const far = list.map(p => ({ p, d: km(HOME, p) })).sort((a, b) => b.d - a.d)[0];
  drawRoute(far ? [{ line: arc(HOME, far.p), color: '#ffd166', dash: true }] : []);
  try {
    const first = !world;
    world = await showWorld(name => L.all.has(isoOf(name)));
    if (first && world && document.body.dataset.view === 'journal') { areas = null; const t = $('#panel .jtot'); if (t) drawJournal(); }
  } catch { /* the outlines need internet: the list still works */ }
}

// a country clicked on the globe
export function onLand({ name }) {
  const iso = isoOf(name);
  if (!iso) return toast(`${name} is not in the list of countries.`);
  const L = lands(visited()), n = L.fromPlaces.get(iso) || 0;
  if (n) return toast(`You have been to ${n} place${n > 1 ? 's' : ''} in ${landName(iso)}. Remove ${n > 1 ? 'them' : 'it'} from the list to take the country off.`);
  const on = state.been.countries.includes(iso);
  state.been.countries = on ? state.been.countries.filter(x => x !== iso) : [...state.been.countries, iso];
  save('been');
  toast(on ? `${landName(iso)} taken off.` : `${landName(iso)} added to the countries you have been to.`);
}

export function initJournal() {
  const el = $('#panel'), here = () => document.body.dataset.view === 'journal';
  el.addEventListener('click', e => {
    if (!here()) return;
    const d = e.target.closest('button')?.dataset;
    if (!d) return;
    if (d.jedit) { editing = editing === d.jedit ? null : d.jedit; drawJournal(); if (editing) fit([placeById(editing)]); }
    if (d.jopen) openDetail(d.jopen);
    if (d.jdrop) { const p = placeById(d.jdrop); editing = null; setExtra(d.jdrop, { visited: false }); toast(`${p.name} taken off the list.`); }
  });
  el.addEventListener('change', e => {
    if (!here()) return;
    const t = e.target;
    if (t.dataset.jwhen) setExtra(t.dataset.jwhen, { when: t.value });
    if (t.dataset.jnote !== undefined && t.dataset.jnote) setExtra(t.dataset.jnote, { notes: t.value });
    if (t.id === 'jadd') {
      const q = norm(t.value.trim()), p = allPlaces().find(x => norm(x.name) === q) || allPlaces().find(x => q.length > 3 && norm(x.name).includes(q));
      if (!p) return toast(`No place called ${t.value} in the list. Add it in Travel first.`);
      editing = p.id;
      setExtra(p.id, { visited: true });
      toast(`${p.name} added. When were you there?`);
    }
  });
}

export function enterJournal() {
  editing = null;
  drawJournal();
  look({ center: [HOME.lon + 15, 28], zoom: innerWidth > 760 ? 1.6 : 0.9, duration: 1200 });
}
