import * as db from './db.js';
import * as lock from './lock.js';
import * as per from './period.js';
import * as imp from './importer.js';
import * as rec from './records.js';
import * as gr from './grades.js';
import * as mc from './minecraft.js';
import * as kt from './kitchen.js';
import * as nt from './notes.js';
import * as hr from './hours.js';
import * as md from './medical.js';
import * as sh from './shop.js';
import * as el from './elec.js';
import * as cy from './cycle.js';
import { tabsBar, bindPanes } from './ui.js';
const BUILD = 96;  // matches VERSION in sw.js

let PAYDAY = 1, PERIODS = [];
let EXTRA = [];
const loadPeriods = async () => { EXTRA = await db.getSetting('extraStores', []); STORECATS = await db.getSetting('storeCats', {}); PAYDAY = await db.getSetting('payday', 1); PERIODS = await db.getSetting('periods', []); };
const curP = () => per.periodFor(today(), PAYDAY, PERIODS);
const prevP = p => per.previous(p, PAYDAY, PERIODS);
const short = s => { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };  // dd/MM/yyyy
const rangeLabel = p => `${short(p.start)} to ${short(p.end)}`;

/* ---------- dates are typed and shown as dd/MM/yyyy ---------- */
const toDMY = iso => /^\d{4}-\d\d-\d\d$/.test(iso || '') ? `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '';
function enhanceDates(root) {
  root.querySelectorAll('input[type=date]:not([data-dt])').forEach(n => {
    n.dataset.dt = '1';
    const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    const wrap = document.createElement('span'); wrap.className = 'dtw';
    const txt = document.createElement('input'); txt.type = 'text'; txt.className = 'dtt'; txt.inputMode = 'numeric'; txt.placeholder = 'dd/mm/yyyy'; txt.maxLength = 10; txt.autocomplete = 'off';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'dtb'; btn.setAttribute('aria-label', 'Pick from a calendar');
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/></svg>';
    n.before(wrap); wrap.append(txt, btn, n); n.classList.add('dtn'); n.tabIndex = -1;
    const show = () => { txt.value = toDMY(desc.get.call(n)); txt.classList.remove('bad'); };
    Object.defineProperty(n, 'value', { get() { return desc.get.call(n); }, set(v) { desc.set.call(n, v); show(); }, configurable: true });
    show();
    const fire = () => { n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); };
    txt.addEventListener('input', () => {
      const d = txt.value.replace(/\D/g, '').slice(0, 8);
      txt.value = d.length > 4 ? d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4) : d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
      if (!d) { txt.classList.remove('bad'); if (desc.get.call(n)) { desc.set.call(n, ''); fire(); } return; }
      if (d.length < 8) { txt.classList.remove('bad'); return; }
      const dd = +d.slice(0, 2), mm = +d.slice(2, 4), yy = +d.slice(4), t = new Date(yy, mm - 1, dd);
      if (t.getFullYear() === yy && t.getMonth() === mm - 1 && t.getDate() === dd) { txt.classList.remove('bad'); desc.set.call(n, `${d.slice(4)}-${d.slice(2, 4)}-${d.slice(0, 2)}`); fire(); }
      else txt.classList.add('bad');
    });
    txt.addEventListener('blur', () => { if (txt.value !== toDMY(desc.get.call(n)) && txt.value.length !== 0 && !txt.classList.contains('bad') && txt.value.length < 10) show(); });
    n.addEventListener('change', () => { txt.value = toDMY(desc.get.call(n)); txt.classList.remove('bad'); });
    btn.addEventListener('click', () => { try { n.showPicker ? n.showPicker() : n.click(); } catch (e) { n.focus(); n.click(); } });
  });
}
function watchDates() { enhanceDates(document.body); new MutationObserver(() => enhanceDates(document.body)).observe(document.body, { childList: true, subtree: true }); }

/* ---------- helpers ---------- */
let CATS = ['Groceries', 'Fuel', 'Kids', 'Home', 'Eating out', 'Medical'];
const saveCats = () => db.setSetting('cats', CATS);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const money = (n, dec) => {
  const [i, f] = (Number(n) || 0).toFixed(2).split('.');
  return 'R ' + i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (dec || f !== '00' ? '.' + f : '');
};
const dayLabel = s => {
  if (s === today()) return 'Today';
  if (s === addDays(today(), -1)) return 'Yesterday';
  const [y, m, d] = s.split('-');
  return `${d}/${m}/${y}`;
};
const svg = (p, s = 24, w = 1.8) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  spend: '<path d="M3 7.5h16a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 7.5L5.5 4H17"/><circle cx="16.5" cy="13.8" r="1.1"/>',
  food: '<path d="M7 3v7M4 3v5a3 3 0 0 0 6 0V3M7 10v11"/><path d="M17 21V3c-2.5 1.5-4 4.5-4 8h4"/>',
  cars: '<path d="M3 17v-4l2-5.5A2 2 0 0 1 6.9 6h10.2a2 2 0 0 1 1.9 1.5L21 13v4h-1.6M4.6 17H3M9 17h6"/><path d="M3 13h18"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  games: '<path d="M7 7h10a4 4 0 0 1 4 4v2a4 4 0 0 1-4 4h-1.5l-2-2h-3l-2 2H7a4 4 0 0 1-4-4v-2a4 4 0 0 1 4-4z"/><path d="M7.5 10v4M5.5 12h4"/><path d="M15.5 11h.01M17.5 13h.01"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  fp: '<path d="M12 11v4a4 4 0 0 1-1 2.600"/><path d="M8 11a4 4 0 0 1 8 0v2"/><path d="M5 11a7 7 0 0 1 14 0v3"/><path d="M8 15v1a8 8 0 0 0 1.500 4.500"/><path d="M16 15a12 12 0 0 1-1 4"/>',
};
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
const chip = (label, on, attrs = '') => `<button type="button" class="chip" aria-pressed="${on ? 'true' : 'false'}" ${attrs}>${esc(label)}</button>`;

/* ---------- data helpers ---------- */
async function expenses() { return (await db.getAll('expenses')).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id); }
function topStores(list, n = 5) {
  const cutoff = addDays(today(), -120), c = {};
  for (const e of list) if (e.date >= cutoff) c[e.store] = (c[e.store] || 0) + 1;
  if (!Object.keys(c).length) for (const e of list) c[e.store] = (c[e.store] || 0) + 1;
  return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
}
let STORECATS = {};
// A store's default category: the one you set by hand, otherwise the one used most for that store (newest wins a tie).
const rememberedCat = (list, store) => {
  const k = store.toLowerCase();
  if (STORECATS[k]) return STORECATS[k];
  const c = {}; let best = '';
  for (const e of list) if (e.store.toLowerCase() === k) { c[e.category] = (c[e.category] || 0) + 1; if (!best) best = e.category; }
  for (const [cat, n] of Object.entries(c)) if (n > c[best]) best = cat;
  return best;
};
function sumBy(list, key) {
  const m = {};
  for (const e of list) m[e[key]] = (m[e[key]] || 0) + e.amount;
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}
const total = list => list.reduce((s, e) => s + e.amount, 0);

/* ---------- Home ---------- */
async function Home() {
  const all = await expenses();
  const budget = await db.getSetting('budget', 24000);
  const now = new Date(), cp = curP();
  const month = all.filter(e => e.date >= cp.start && e.date <= cp.end);
  const spent = total(month), left = budget - spent;
  const daysLeft = Math.max(0, Math.round((new Date(cp.end + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 864e5));
  const pct = Math.min(100, budget ? spent / budget * 100 : 0);
  const top = sumBy(month, 'category')[0];
  const last = await db.getSetting('lastBackup', null);
  const stale = !last || Date.now() - last > 7 * 864e5;
  const att = await rec.attention(), cnt = await rec.counts(), gcount = await gr.counts(), hc = await hr.homeCard(), hs = await hr.homeStats(), ms = await md.homeStats(), shopN = await sh.count();
  const tile = (href, t, n) => `<a class="tile" href="${href}"><span class="t">${t}</span><span class="s">${n ? n + ' saved' : 'Nothing yet'}</span></a>`;
  return { html: `
    <div class="col"><span class="sub">${new Date().toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })}</span><h1>Overview</h1></div>
    <div class="card">
      <span class="sub">Spent, ${rangeLabel(cp)}</span>
      <div class="row between"><span class="big">${money(spent)}</span><span class="sub">of ${money(budget)}</span></div>
      <div class="prog"><i style="width:${pct}%${left < 0 ? ';background:#E0605A' : ''}"></i></div>
      <span class="${left < 0 ? 'pill red' : 'pill green'}" style="align-self:flex-start">${left < 0 ? money(-left) + ' over budget' : money(left) + ' left, ' + daysLeft + ' day' + (daysLeft === 1 ? '' : 's') + ' to go'}</span>
    </div>
    <a class="btn" href="#/spend">${svg(ICON.plus, 20, 2)} Add expense</a>
    ${hc.html}
    <div class="card"><div class="row between"><div class="col" style="min-width:0"><span class="sub">Last backed up</span><span class="t" style="font-size:18px;font-weight:700">${last ? fmtStamp(new Date(last)) : 'Never'}</span></div><button class="btn ghost" id="hbk" style="width:auto;flex:none;padding:0 16px">Back up now</button></div>${stale ? `<span class="pill amber" style="align-self:flex-start">${last ? 'Over a week ago' : 'Not backed up yet'}</span>` : ''}</div>
    ${att.length ? `<div class="col" style="gap:8px"><h2>Needs attention</h2><div class="list">${att.slice(0, 6).map(x => `<a class="item" href="${x.href}"><span class="col" style="flex:1;min-width:0"><span class="t">${esc(x.t)}</span><span class="s">${esc(x.s)}</span></span><span class="pill ${x.pill[1]}">${esc(x.pill[0])}</span></a>`).join('')}</div></div>` : ''}
    <div class="col" style="gap:8px"><h2>At a glance</h2><div class="tiles">
      <a class="tile" href="#/hours"><span class="t">${hs.balText}</span><span class="s">Work hours this month</span></a>
      <a class="tile" href="#/hours/lv"><span class="t">${hs.setup ? hs.annual + ' days' : 'Set up'}</span><span class="s">${hs.setup ? 'Annual leave, overtime ' + hs.ot : 'Leave balance'}</span></a>
      <a class="tile" href="#/shop"><span class="t">${shopN || 'Empty'}</span><span class="s">${shopN ? 'Items on shopping list' : 'Shopping list'}</span></a>
      <a class="tile" href="#/medical/savings"><span class="t">${ms.has ? money(ms.bal, true) : 'Set up'}</span><span class="s">Medical savings</span></a>
      <a class="tile" href="#/medical/claims"><span class="t">${money(ms.claims, true)}</span><span class="s">Claims approved this year</span></a>
      ${gcount ? tile('#/grades', 'Grades', gcount) : ''}${cnt.tanks ? tile('#/hub/aquariums', 'Aquariums', cnt.tanks) : ''}${cnt.water ? tile('#/m/water', 'Water readings', cnt.water) : ''}
    </div></div>
    <div class="col"><h2>Latest expenses</h2></div>
    ${rows(all.slice(0, 3)) }`,
  bind(root) { const b = root.querySelector('#hbk'); if (b) b.addEventListener('click', runBackup); hc.bind(root); } };
}
function rows(list) {
  if (!list.length) return '<div class="list"><div class="empty">No expenses yet. Tap Add expense to start.</div></div>';
  return '<div class="list">' + list.map(e => `
    <a class="item" href="#/spend/${e.id}"><span class="col"><span class="t">${esc(e.store)}</span><span class="s">${esc(e.note ? e.note + ', ' : '')}${esc(e.category)}, ${dayLabel(e.date)}${e.receiptId ? ', receipt' : ''}</span></span><span class="amt">${money(e.amount, true)}</span></a>`).join('') + '</div>';
}

/* ---------- Expenses ---------- */
const F = { period: 'month', store: 'All', cat: 'All', from: '', to: '' };
function periodRange() {
  const t = new Date(), y = t.getFullYear(), m = t.getMonth();
  switch (F.period) {
    case 'last': { const p = prevP(curP()); return [p.start, p.end]; }
    case '3m': return [prevP(prevP(curP())).start, today()];
    case 'year': return [`${y}-01-01`, `${y}-12-31`];
    case 'custom': return [F.from || '0000-01-01', F.to || '9999-12-31'];
    default: { const p = curP(); return [p.start, p.end]; }
  }
}
function periodTitle() {
  const t = new Date();
  return { month: rangeLabel(curP()), last: rangeLabel(prevP(curP())), '3m': 'Last 3 months', year: String(t.getFullYear()), custom: `${F.from ? dayLabel(F.from) : 'Start'} to ${F.to ? dayLabel(F.to) : 'now'}` }[F.period];
}
async function Expenses() {
  const all = await expenses();
  const [from, to] = periodRange();
  const inPeriod = all.filter(e => e.date >= from && e.date <= to);
  const byName = (a, b) => a.localeCompare(b);
  const stores = [...new Set(all.map(e => e.store))].sort(byName);
  const catList = [...new Set([...CATS, ...all.map(e => e.category)])].sort(byName);
  const sel = (f, label, opts, val) => `<label class="f" style="flex:1;min-width:0">${label}<select data-f="${f}">${opts.map(([v, l]) => `<option value="${esc(v)}"${v === val ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  const list = inPeriod.filter(e => (F.store === 'All' || e.store === F.store) && (F.cat === 'All' || e.category === F.cat));
  const byStore = sumBy(list, 'store'), sum = total(list), max = byStore[0] ? byStore[0][1] : 1;
  const shown = byStore.slice(0, 4), rest = byStore.slice(4).reduce((s, x) => s + x[1], 0);
  const P = [['month', 'This budget month'], ['last', 'Last budget month'], ['3m', 'Last 3 budget months'], ['year', 'This year'], ['custom', 'Pick dates']];
  return { html: `
    <div class="head"><div class="col"><span class="sub">${list.length} expense${list.length === 1 ? '' : 's'}</span><h1>Expenses</h1></div>
      <a class="fab" href="#/spend" aria-label="Add expense">${svg(ICON.plus, 22, 2)}</a></div>
    <div class="row">${sel('period', 'Period', P, F.period)}</div>
    ${F.period === 'custom' ? `<div class="row"><label class="f" style="flex:1">From<input type="date" id="from" value="${F.from}"></label><label class="f" style="flex:1">To<input type="date" id="to" value="${F.to}"></label></div>` : ''}
    <div class="row">${sel('store', 'Store', [['All', 'All stores'], ...stores.map(x => [x, x])], F.store)}${sel('cat', 'Category', [['All', 'All categories'], ...catList.map(x => [x, x])], F.cat)}</div>
    <div class="card">
      <span class="sub">${periodTitle()}${F.store !== 'All' ? ', ' + esc(F.store) : ', all stores'}${F.cat !== 'All' ? ', ' + esc(F.cat) : ''}</span>
      <span class="big">${money(sum)}</span>
      ${shown.length && F.store === 'All' ? `<div style="display:flex;flex-direction:column;gap:7px;margin-top:4px">${shown.map(([s, v]) => `<div class="bar"><span>${esc(s)}</span><div class="tr"><i style="width:${v / max * 100}%"></i></div><b>${money(v)}</b></div>`).join('')}${rest ? `<div class="bar" style="color:var(--grey)"><span>Other stores</span><div class="tr"><i style="width:${rest / max * 100}%;background:#8C938F"></i></div><b>${money(rest)}</b></div>` : ''}</div>` : ''}
    </div>
    <div class="col"><h2>Entries</h2></div>
    ${rows(list.slice(0, 200))}`,
  bind(root) {
    $$('select[data-f]', root).forEach(c => c.addEventListener('change', () => { F[c.dataset.f] = c.value; render(true); }));
    const f = $('#from', root), t = $('#to', root);
    if (f) f.addEventListener('change', () => { F.from = f.value; render(true); });
    if (t) t.addEventListener('change', () => { F.to = t.value; render(true); });
  } };
}

/* ---------- Add / edit expense ---------- */
async function shrink(file) {
  try {
    const bmp = await createImageBitmap(file), s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
  } catch { return file; }
}
async function Spend(arg) {
  const all = await expenses();
  const editing = arg ? all.find(e => e.id === +arg) : null;
  const stores = topStores(all, 5);
  const ld = editing ? null : await db.getSetting('lastDate', null);
  const keep = ld && Date.now() - ld.at < 2 * 36e5 && ld.date <= today() ? ld.date : today();
  const d = editing ? {
    id: editing.id, amount: String(editing.amount), store: editing.store, newStore: !stores.includes(editing.store), cat: editing.category, changeCat: false,
    date: editing.date, dateMode: editing.date === today() ? 'today' : editing.date === addDays(today(), -1) ? 'yesterday' : 'pick', note: editing.note || '', showNote: !!editing.note,
    receiptId: editing.receiptId || null, file: null,
  } : { amount: '', store: '', newStore: false, cat: '', changeCat: false, date: keep, dateMode: keep === today() ? 'today' : keep === addDays(today(), -1) ? 'yesterday' : 'pick', note: '', showNote: false, receiptId: null, file: null };
  const ccount = {}; all.forEach(e => { ccount[e.category] = (ccount[e.category] || 0) + 1; });
  const topC = () => [...CATS].sort((a, b) => (ccount[b] || 0) - (ccount[a] || 0)).slice(0, 5);
  d.newCat = false; d.newCatText = '';
  let thumb = null;
  if (d.receiptId) { const r = await db.get('receipts', d.receiptId); if (r) thumb = URL.createObjectURL(r.blob); }
  const html = `<div id="form" style="display:flex;flex-direction:column;gap:16px"></div>`;
  function draw(root) {
    const form = $('#form', root);
    const shown = !d.newStore && d.store && !stores.includes(d.store) ? [...stores, d.store] : stores;
    const remembered = d.store && !d.newStore ? rememberedCat(all, d.store) : '';
    if (d.store && !d.cat) d.cat = remembered || '';
    const showCats = d.changeCat || !d.cat;
    const mk = d.store && !d.newStore && d.cat && remembered && d.cat !== remembered ? `<button type="button" class="link" id="mkdef" style="text-align:left">Make ${esc(d.cat)} the default for ${esc(d.store)}</button>` : '';
    form.innerHTML = `
      <div class="row between"><div class="col"><a class="back" href="#/expenses">${svg(ICON.back, 18, 2)} Expenses</a><h1>${editing ? 'Edit expense' : 'Add expense'}</h1></div></div>
      <div class="amount"><label for="amount" class="sub">Amount</label><div class="line"><span class="r">R</span><input id="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(d.amount)}"></div></div>
      <div class="col" style="gap:8px"><span class="sub">Store, your most used</span>
        <div class="chips wrap" id="stores">${shown.map(s => chip(s, !d.newStore && d.store === s, `data-s="${esc(s)}"`)).join('')}${chip('+ New store', d.newStore, 'data-new="1"').replace('class="chip"', 'class="chip dash"')}</div>
        ${d.newStore ? `<input type="text" id="newstore" placeholder="Type to search or add a store" value="${esc(d.store)}" autocomplete="off"><div class="chips wrap" id="sugg"></div>` : ''}</div>
      ${showCats ? `<div class="col" style="gap:8px"><span class="sub">Category</span><div class="chips wrap" id="cats">${(topC().includes(d.cat) || !d.cat ? topC() : [...topC(), d.cat]).map(c => chip(c, !d.newCat && d.cat === c, `data-c="${esc(c)}"`)).join('')}${chip('+ More or new', d.newCat, 'data-newcat="1"').replace('class="chip"', 'class="chip dash"')}</div>${d.newCat ? `<input type="text" id="newcat" placeholder="Type to search or add a category" value="${esc(d.newCatText)}" autocomplete="off"><div class="chips wrap" id="csugg"></div>` : ''}<a class="link" href="#/categories">Edit categories</a></div>`
        : `<div class="card" style="flex-direction:row;align-items:center;justify-content:space-between;padding:6px 8px 6px 16px"><div class="col"><span class="sub">Category${remembered && remembered === d.cat ? ', default for ' + esc(d.store) : ''}</span><span style="font-size:16px;font-weight:600">${esc(d.cat)}</span></div><button type="button" class="link" id="chcat" style="padding:0 12px">Change</button></div>${mk}`}
      <div class="col" style="gap:8px"><span class="sub">Date</span>
        <div class="chips" id="dates">${chip('Today', d.dateMode === 'today', 'data-d="today"')}${chip('Yesterday', d.dateMode === 'yesterday', 'data-d="yesterday"')}${chip('Pick date', d.dateMode === 'pick', 'data-d="pick"')}</div>
        ${d.dateMode === 'pick' ? `<input type="date" id="date" value="${d.date}" max="${today()}">` : ''}</div>
      ${d.showNote ? `<label class="f">Note<input type="text" id="note" value="${esc(d.note)}" autocomplete="off"></label>` : ''}
      ${thumb || d.file ? `<div class="col" style="gap:8px"><span class="sub">Receipt</span><img class="thumb" id="thumb" alt="Receipt photo" src="${d.file ? URL.createObjectURL(d.file) : thumb}"><button type="button" class="btn ghost" id="rmrec">Remove receipt photo</button></div>` : ''}
      <div class="row" style="gap:8px">
        ${d.showNote ? '' : `<button type="button" class="btn ghost" id="addnote">Add note</button>`}
        <button type="button" class="btn ghost" id="addrec">${svg(ICON.cam, 20)} ${thumb || d.file ? 'Change photo' : 'Receipt photo'}</button>
        <input type="file" id="file" accept="image/*" hidden>
      </div>
      <button type="button" class="btn big" id="save">${editing ? 'Save changes' : 'Save expense'}</button>
      ${editing ? '<button type="button" class="btn danger" id="del">Delete this expense</button>' : ''}`;
    bind(form);
  }
  function grab() {
    const a = $('#amount'), n = $('#note'), s = $('#newstore'), dt = $('#date');
    const nc = $('#newcat'); if (nc) d.newCatText = nc.value; if (a) d.amount = a.value; if (n) d.note = n.value; if (s) d.store = s.value; if (dt) d.date = dt.value || d.date;
  }
  function bind(form) {
    const go = fn => e => { grab(); fn(e); draw(document); };
    $('#stores', form).addEventListener('click', go(e => {
      const b = e.target.closest('.chip'); if (!b) return;
      if (b.dataset.new) { d.newStore = true; d.store = ''; d.cat = ''; }
      else { d.newStore = false; d.store = b.dataset.s; d.cat = ''; d.changeCat = false; }
    }));
    const ns = $('#newstore', form);
    if (ns) {
      const cnt = {}; for (const e of all) cnt[e.store] = (cnt[e.store] || 0) + 1;
      const names = [...Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]), ...EXTRA.filter(n => !(n in cnt))];
      const sugg = $('#sugg', form);
      const show = () => {
        const q = ns.value.trim().toLowerCase();
        const hits = (q ? names.filter(n => n.toLowerCase().includes(q) && n.toLowerCase() !== q) : names.filter(n => !stores.includes(n))).slice(0, 6);
        sugg.innerHTML = hits.map(n => chip(n, false, `data-pick="${esc(n)}"`)).join('');
      };
      show(); ns.addEventListener('input', show);
      sugg.addEventListener('click', go(e => {
        const b = e.target.closest('.chip'); if (!b) return;
        d.store = b.dataset.pick; d.newStore = false; d.cat = ''; d.changeCat = false;
      }));
    }
    const cats = $('#cats', form); if (cats) cats.addEventListener('click', go(e => {
      const b = e.target.closest('.chip'); if (!b) return;
      if (b.dataset.newcat) d.newCat = true;
      else { d.cat = b.dataset.c; d.newCat = false; d.newCatText = ''; d.changeCat = false; }
    }));
    const nc = $('#newcat', form);
    if (nc) {
      const cs = $('#csugg', form);
      const showC = () => {
        const q = nc.value.trim().toLowerCase(), top = topC();
        const pool = CATS.filter(c => !top.includes(c) || q);
        cs.innerHTML = pool.filter(c => (!q || c.toLowerCase().includes(q)) && c.toLowerCase() !== q).sort((a, b) => a.localeCompare(b)).slice(0, 40).map(c => chip(c, false, `data-pick="${esc(c)}"`)).join('');
      };
      showC(); nc.addEventListener('input', showC);
      cs.addEventListener('click', go(e => {
        const b = e.target.closest('.chip'); if (!b) return;
        d.cat = b.dataset.pick; d.newCat = false; d.newCatText = ''; d.changeCat = false;
      }));
    }
    const mkd = $('#mkdef', form);
    if (mkd) mkd.addEventListener('click', async () => {
      grab(); STORECATS[d.store.toLowerCase()] = d.cat; await db.setSetting('storeCats', STORECATS);
      toast(`${d.cat} is now the default for ${d.store}`); draw(document);
    });
    const ch = $('#chcat', form); if (ch) ch.addEventListener('click', go(() => { d.changeCat = true; }));
    $('#dates', form).addEventListener('click', go(e => {
      const b = e.target.closest('.chip'); if (!b) return;
      d.dateMode = b.dataset.d;
      d.date = d.dateMode === 'today' ? today() : d.dateMode === 'yesterday' ? addDays(today(), -1) : d.date;
    }));
    const an = $('#addnote', form); if (an) an.addEventListener('click', go(() => { d.showNote = true; }));
    $('#addrec', form).addEventListener('click', () => $('#file', form).click());
    $('#file', form).addEventListener('change', e => { grab(); if (e.target.files[0]) { d.file = e.target.files[0]; draw(document); } });
    const rm = $('#rmrec', form); if (rm) rm.addEventListener('click', go(() => { d.file = null; d.receiptId = null; thumb = null; }));
    const dl = $('#del', form);
    if (dl) dl.addEventListener('click', async () => {
      if (!confirm('Delete this expense?')) return;
      if (editing.receiptId) await db.del('receipts', editing.receiptId);
      await db.del('expenses', editing.id); toast('Deleted'); location.hash = '#/expenses';
    });
    $('#save', form).addEventListener('click', async () => {
      grab();
      const amount = parseFloat(String(d.amount).replace(/\s/g, '').replace(',', '.'));
      if (!(amount > 0)) { toast('Enter the amount first'); $('#amount').focus(); return; }
      let store = (d.store || '').trim();
      store = (all.find(e => e.store.toLowerCase() === store.toLowerCase()) || { store }).store;
      if (!store) { toast('Choose or type a store'); return; }
      let cat = d.cat || rememberedCat(all, store);
      const nt = d.newCat ? (d.newCatText || '').trim() : '';
      if (nt) {
        const hit = CATS.find(c => c.toLowerCase() === nt.toLowerCase());
        if (hit) cat = hit; else { CATS.push(nt); await saveCats(); cat = nt; }
      }
      if (!cat) { toast('Choose a category'); return; }
      let receiptId = d.receiptId;
      if (d.file) { if (editing && editing.receiptId) await db.del('receipts', editing.receiptId); receiptId = await db.add('receipts', { blob: await shrink(d.file) }); }
      else if (editing && editing.receiptId && !d.receiptId) await db.del('receipts', editing.receiptId);
      const rec = { amount: Math.round(amount * 100) / 100, store, category: cat, date: d.date, note: (d.note || '').trim(), receiptId: receiptId || null, created: editing ? editing.created : Date.now() };
      if (editing) { rec.id = editing.id; await db.put('expenses', rec); } else { await db.add('expenses', rec); await db.setSetting('lastDate', { date: rec.date, at: Date.now() }); }
      toast(editing ? 'Saved' : `Saved ${money(rec.amount, true)} at ${store}`);
      location.hash = '#/expenses';
    });
  }
  return { html, bind(root) { draw(root); if (!editing) setTimeout(() => $('#amount') && $('#amount').focus(), 50); } };
}

/* ---------- More ---------- */
async function More() {
  const budget = await db.getSetting('budget', 24000);
  const on = await lock.isEnabled();
  const cnt = await rec.counts(), gcount = await gr.counts();
  const sum = ks => ks.reduce((n, k) => n + (cnt[k] || 0), 0);
  const hubs = { aquariums: ['Aquariums', 'Tanks, maintenance and fish'], };
  const secs = [
    { t: 'Grades', s: 'Terms, subjects and marks', href: '#/grades', n: gcount, u: gcount === 1 ? 'child' : 'children' },
    { t: 'Cars', s: 'Your cars, services and parts', href: '#/cars', n: sum(['cars']) },
    { t: 'Food', s: 'Recipes and a kitchen guide', href: '#/food', n: sum(['recipes']) },
    { t: 'Leave', s: 'Leave balance, leave taken and credit', href: '#/hours/lv', n: await hr.leaveCount() },
    { t: 'Electricity units', s: 'Rand to units and back, block tariff', href: '#/elec' },
    { t: 'Shopping list', s: 'Items to buy, by store', href: '#/shop', n: await sh.count(), u: 'to buy' },
    { t: 'Medical', s: 'Claims, medical savings and wellness day', href: '#/medical', n: await md.counts() },
    { t: 'House', s: 'Paint, windows, blinds and curtains by room', href: '#/rooms', n: new Set((await db.getAll('records')).filter(r => r.mod === 'paint' || r.mod === 'windows').map(r => r.area || r.room).filter(Boolean)).size, u: 'rooms' },
    ...Object.entries(hubs).map(([h, [t, s]]) => ({ t, s, href: '#/hub/' + h, n: sum(Object.entries(rec.MODS).filter(([, m]) => m.hub === h).map(([k]) => k)) })),
    ...Object.entries(rec.MODS).filter(([, m]) => !m.hub && !m.hidden).map(([k, m]) => ({ t: m.title, s: m.blurb, href: '#/m/' + k, n: cnt[k] || 0 })),
  ].sort((p, q) => p.t.localeCompare(q.t));
  const link = (href, t, s, right) => `<a class="item" href="${href}"><span class="col"><span class="t">${t}</span><span class="s">${s}</span></span>${right || svg(ICON.chev, 20, 2)}</a>`;
  const GROUPS = [['Work and health', ['Leave', 'Medical']], ['Family and home', ['Shopping list', 'Electricity units', 'Grades', 'Food', 'Warranties', 'DB board', 'Emergency numbers', 'Water readings', 'House']], ['Vehicles and tech', ['Cars', 'Computers', 'Software']], ['Hobbies', ['Aquariums', 'Notes']]];
  const seen = new Set(), grouped = GROUPS.map(([g, names]) => [g, names.map(n => secs.find(x => x.t === n)).filter(Boolean)]);
  grouped.forEach(([, l]) => l.forEach(x => seen.add(x.t)));
  const rest = secs.filter(x => !seen.has(x.t)); if (rest.length) grouped.push(['Other', rest]);
  const secLink = x => link(x.href, esc(x.t), esc(x.s) + (x.n ? ', ' + x.n + (x.u ? ' ' + x.u : ' saved') : ''));
  return { html: `
    <h1>More</h1>
    <input type="search" id="msq" class="msearch" placeholder="Search sections" autocomplete="off" aria-label="Search sections">
    <div id="mlist" class="col" style="gap:18px">
    ${grouped.map(([g, l]) => `<div class="mgroup" data-g><h2>${g}</h2><div class="list">${l.sort((p, q) => p.t.localeCompare(q.t)).map(x => `<div data-s="${esc((x.t + ' ' + x.s).toLowerCase())}">${secLink(x)}</div>`).join('')}</div></div>`).join('')}
    </div>
    <p class="note" id="mnone" hidden>No section matches that.</p>
    <div class="col" style="gap:8px"><h2>Spending</h2>
      <details class="nsec"><summary>Spending settings</summary><div class="nin col" style="gap:10px">
        <div class="card"><span class="sub">Monthly budget</span>
          <div class="row"><input type="text" id="budget" inputmode="decimal" value="${budget}" aria-label="Monthly budget"><button class="btn" id="sb" style="width:auto;padding:0 20px;min-height:48px;font-size:15px">Save</button></div></div>
        <div class="list">
          ${link('#/period', 'Budget month', rangeLabel(curP()))}
          ${link('#/categories', 'Categories', 'Add, rename or remove spending categories')}
          ${link('#/stores', 'Stores', 'Add, rename or merge stores and set their default category')}
        </div></div></details></div>
    <div class="col" style="gap:8px"><h2>Data and privacy</h2>
      <div class="list">
        ${link('#/import', 'Import from Excel or CSV', 'Fill in a template to bring in expenses or any section')}
        ${link('#/backup', 'Backup and restore', 'Save a copy to Google Drive or your phone')}
        ${link('#/lock', 'Fingerprint and PIN lock', 'Keep the app private', `<span class="pill ${on ? 'green' : ''}">${on ? 'On' : 'Off'}</span>`)}
      </div></div>
    <p class="note" id="ver">Your data is stored only on this phone.</p>`,
  bind(root) {
    const q = $('#msq', root);
    q.addEventListener('input', () => {
      const v = q.value.trim().toLowerCase(); let any = false;
      root.querySelectorAll('[data-g]').forEach(g => { let n = 0; g.querySelectorAll('[data-s]').forEach(r => { const hit = !v || r.dataset.s.includes(v); r.hidden = !hit; if (hit) n++; }); g.hidden = !n; if (n) any = true; });
      $('#mnone', root).hidden = any;
    });
    $('#ver', root).textContent = 'App version ' + BUILD + '. Your data is stored only on this phone.';
    fetch('sw.js', { cache: 'no-store' }).then(r => r.text()).then(t => { const m = t.match(/lt-v(\d+)/); if (m && +m[1] > BUILD && $('#ver', root)) $('#ver', root).innerHTML += ' <b style="color:#E8B04A">Version ' + m[1] + ' is on the server. Close the app completely and open it again. If this stays, upload every file from the latest zip again.</b>'; }).catch(() => {});
    $('#sb', root).addEventListener('click', async () => {
      const v = parseFloat(String($('#budget', root).value).replace(/\s/g, '').replace(',', '.'));
      if (!(v > 0)) return toast('Enter a number');
      await db.setSetting('budget', v); toast('Budget saved');
    });
  } };
}
async function Food() {
  const cnt = await rec.counts();
  const item = (k, t, s) => `<a class="item" href="#/m/${k}"><span class="col"><span class="t">${t}</span><span class="s">${s}${cnt[k] ? ', ' + cnt[k] + ' saved' : ''}</span></span>${svg(ICON.chev, 20, 2)}</a>`;
  return { html: `<a class="back" href="#/more">${svg(ICON.back, 18, 2)} More</a><h1>Food</h1><div class="list">${item('recipes', 'Recipes', 'Ingredients and method')}</div>
    <div class="col" style="gap:8px"><h2>Kitchen guide</h2><div class="list">${[['conv', 'Measures', 'Cups, spoons, ml and weights, with a converter'], ['oven', 'Oven temperatures', 'Celsius, gas mark and Fahrenheit'], ['cups', 'Cups to grams', 'Flour, sugar, butter and more'], ['subs', 'Substitutions', 'Buttermilk, self-raising flour, eggs'], ['temps', 'Safe cooking temperatures', 'Meat, fish and leftovers']].map(k => `<a class="item" href="#/kitchen/${k[0]}"><span class="col" style="flex:1;min-width:0"><span class="t">${k[1]}</span><span class="s">${k[2]}</span></span>${svg(ICON.chev, 20, 2)}</a>`).join('')}</div></div>` };
}

/* ---------- Rooms overview: paint and windows grouped per room ---------- */
const ROOMS_OPEN = new Set(); // rooms left expanded, kept while the app is open
const ROOMSUG = ['Outside', 'Lounge', 'Dining room', 'Kitchen', 'Scullery', 'Main bedroom', 'Bedroom 2', 'Bedroom 3', 'Bathroom', 'Toilet', 'Passage', 'Study', 'Garage', 'Laundry'];
async function Rooms() {
  const recs = await db.getAll('records');
  const P = recs.filter(r => r.mod === 'paint'), W = recs.filter(r => r.mod === 'windows');
  const names = [...new Set([...P.map(r => r.area), ...W.map(r => r.room)].filter(Boolean))].sort((p, q) => (p === 'Outside' ? -1 : q === 'Outside' ? 1 : p.localeCompare(q)));
  const cmp = (p, q) => String(p).localeCompare(String(q));
  const card = n => {
    const ps = P.filter(r => r.area === n).sort((p, q) => cmp(p.surface, q.surface) || cmp(p.where, q.where));
    const ws = W.filter(r => r.room === n).sort((p, q) => cmp(p.window, q.window));
    const WIN = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#9fb3c8" stroke-width="1.5" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="1.5" fill="#9fb3c8" fill-opacity=".22"/><path d="M12 3v18M4 12h16"/><path d="M6.5 8.5c.8-1 2-1 2.7-.2.9-.9 2.3-.5 2.6.6" stroke="#fff" stroke-opacity=".7" stroke-linecap="round"/></svg>';
    const PAINT = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#c9b38c" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="13" height="6" rx="1.5" fill="#c9b38c" fill-opacity=".25"/><path d="M17 6h2v5h-8v3"/><rect x="9.5" y="14" width="3" height="7" rx="1"/></svg>';
    const line = (href, t, s, th) => `<a class="item" href="${href}">${th || ''}<span class="col" style="flex:1;min-width:0"><span class="t">${esc(t)}</span>${s ? `<span class="s">${esc(s)}</span>` : ''}</span>${svg(ICON.chev, 20, 2)}</a>`;
    const dim = r => (r.ww !== '' && r.ww != null && r.wh !== '' && r.wh != null) ? `${r.ww} x ${r.wh} mm` : '';
    return `<details class="nsec" data-room="${esc(n)}"${ROOMS_OPEN.has(n) ? ' open' : ''}><summary>${esc(n)} <span class="s">(${ps.length} paint, ${ws.length} window${ws.length === 1 ? '' : 's'})</span></summary><div class="nin col" style="gap:10px">
      ${ps.length ? `<span class="sub">Paint</span><div class="list">${ps.map(r => line('#/m/paint/' + r.id, r.surface + (r.where ? ' (' + r.where + ')' : ''), [r.colour, [r.brand, r.code].filter(Boolean).join(' '), r.finish].filter(Boolean).join(', '), +r.photo ? `<span class="lth" data-rid="${+r.photo}"></span>` : `<span class="lth wico">${PAINT}</span>`)).join('')}</div>` : ''}
      ${ws.length ? `<span class="sub">Windows</span><div class="list">${ws.map(r => line('#/m/windows/' + r.id, r.window || 'Window', [dim(r), r.blind && 'Blind: ' + r.blind + (r.bnote ? ' (' + r.bnote + ')' : ''), r.ctype && 'Curtains: ' + r.ctype].filter(Boolean).join(', '), `<span class="lth wico">${WIN}</span>`)).join('')}</div>` : ''}
      <div class="row" style="gap:8px"><a class="btn ghost sm" href="#/m/paint/new/${encodeURIComponent(n)}" style="flex:1;text-align:center">+ Paint</a><a class="btn ghost sm" href="#/m/windows/new/${encodeURIComponent(n)}" style="flex:1;text-align:center">+ Window</a></div>
    </div></details>`;
  };
  return { html: `<a class="back" href="#/more">${svg(ICON.back, 18, 2)} More</a><h1>House</h1><span class="s" style="margin-top:-6px">Paint, windows, blinds and curtains for each room</span>
    <div class="col" style="gap:8px"><div class="row" style="gap:8px"><input type="text" id="nrn" list="nrl" placeholder="Room or area, e.g. Lounge, Outside" autocomplete="off" style="flex:1" aria-label="Room or area"><datalist id="nrl">${ROOMSUG.map(x => `<option value="${esc(x)}">`).join('')}</datalist></div><div class="row" style="gap:8px"><button type="button" class="btn ghost" id="nrp" style="flex:1">+ Paint</button><button type="button" class="btn ghost" id="nrw" style="flex:1">+ Window</button></div></div>
    <div class="col" style="gap:10px">${names.length ? names.map(card).join('') : '<div class="empty">Nothing yet. Type a room above, then tap + Paint or + Window.</div>'}</div>`,
    bind(root) {
      const go = k => { const n = $('#nrn', root).value.trim(); if (!n) { toast('Type a room or area first'); $('#nrn', root).focus(); return; } location.hash = `#/m/${k}/new/${encodeURIComponent(n)}`; };
      root.querySelectorAll('.lth[data-rid]').forEach(async el => { try { const b = await db.get('receipts', +el.dataset.rid); const bl = b && (b.blob || b.data || b); if (bl instanceof Blob && bl.type.startsWith('image/')) { el.style.backgroundImage = `url(${URL.createObjectURL(bl)})`; el.classList.add('on'); el.innerHTML = ''; } } catch (e) {} });
      root.querySelectorAll('details[data-room]').forEach(d => {
        d.addEventListener('toggle', () => { d.open ? ROOMS_OPEN.add(d.dataset.room) : ROOMS_OPEN.delete(d.dataset.room); });
        d.querySelectorAll('a').forEach(l => l.addEventListener('click', () => ROOMS_OPEN.add(d.dataset.room)));
      });
      $('#nrp', root).addEventListener('click', () => { const n = $('#nrn', root).value.trim(); if (n) ROOMS_OPEN.add(n); go('paint'); }); $('#nrw', root).addEventListener('click', () => { const n = $('#nrn', root).value.trim(); if (n) ROOMS_OPEN.add(n); go('windows'); });
    } };
}
async function Hub(name) {
  const cnt = await rec.counts();
  const ms = Object.entries(rec.MODS).filter(([, m]) => m.hub === name && !m.hidden), title = { aquariums: 'Aquariums', cars: 'Cars', house: 'House' }[name] || name;
  return { html: `<a class="back" href="#/more">${svg(ICON.back, 18, 2)} More</a><h1>${title}</h1><div class="list">${name === 'house' ? `<a class="item" href="#/rooms"><span class="col"><span class="t">Rooms overview</span><span class="s">Paint, windows, blinds and curtains for each room</span></span>${svg(ICON.chev, 20, 2)}</a>` : ''}${ms.map(([k, m]) => `<a class="item" href="#/m/${k}"><span class="col"><span class="t">${esc(m.title)}</span><span class="s">${esc(m.blurb)}${cnt[k] ? ', ' + cnt[k] + ' saved' : ''}</span></span>${svg(ICON.chev, 20, 2)}</a>`).join('')}</div>` };
}
let GT = 'coll';
async function Games() {
  const cnt = await rec.counts();
  const it = (href, t, s, n) => `<a class="item" href="${href}"><span class="col" style="flex:1;min-width:0;text-align:left"><span class="t">${t}</span><span class="s">${s}${n ? ', ' + n + ' saved' : ''}</span></span>${svg(ICON.chev, 20, 2)}</a>`;
  return { html: `<h1>Games</h1>
    ${tabsBar([['coll', 'Collection'], ['mine', 'Minecraft']], GT)}
    <div class="list" data-p="coll">${it('#/m/collectables', 'Collectables', 'Cards, figures and sets', cnt.collectables)}${it('#/m/games', 'My games', 'What you own and what you are playing', cnt.games)}</div>
    <div class="list" data-p="mine">${it('#/m/mcbuilds', 'Builds and places', 'Your bases, farms and coordinates', cnt.mcbuilds)}${it('#/m/mctrades', 'Villager trades', 'What each villager wants and gives', cnt.mctrades)}${it('#/m/mcworlds', 'World pictures', 'The picture and seed for each world', cnt.mcworlds)}</div><h2 data-p="mine" style="margin-top:6px">Guides</h2><div class="list" data-p="mine">${it('#/mc/spawn', 'Disabling spawners', 'Tips and your own pictures', cnt.mcspawner)}${it('#/mc/dyes', 'Dyes', 'How to make every colour')}${it('#/mc/ench', 'Enchanting guide', 'Anvil order and cost for each item')}${it('#/mc/food', 'Food and hunger', 'What it restores and how to make it')}${it('#/mc/discs', 'Music discs', 'Checklist of discs to collect')}${it('#/mc/ores', 'Ores and levels', 'Where to dig for each ore')}${it('#/mc/trade', 'Trading tips', 'Villagers, books and emeralds')}${it('#/mc/tips', 'World tips', 'Co-ordinates, chunks and the world picture')}</div>
    `,
  bind(root) { bindPanes(root, GT, k => { GT = k; }); } };
}

/* ---------- Import ---------- */
async function commitGrades(items, tdetails, tdates) {
  const rec = await db.getAll('records'), now = Date.now();
  const kids = new Map(rec.filter(x => x.mod === 'kid').map(k => [k.name.toLowerCase(), k.id]));
  const terms = new Map(rec.filter(x => x.mod === 'term').map(t => [`${t.kid}|${t.year}|${t.term}|${t.grade}`, t]));
  const subjs = new Map(rec.filter(x => x.mod === 'subj').map(x => [`${x.term}|${x.name.toLowerCase()}`, x]));
  const comps = new Set(rec.filter(x => x.mod === 'assess').map(a => `${a.subject}|${a.name.toLowerCase()}`));
  const dset = new Set(rec.filter(x => x.mod === 'tdate').map(x => `${x.term}|${x.date}|${String(x.text).toLowerCase()}`));
  const add = o => db.add('records', { ...o, created: now, updated: now });
  const getTerm = async it => {
    let kid = kids.get(it.child.toLowerCase());
    if (!kid) { kid = await add({ mod: 'kid', name: it.child, school: it.school || '', grade: it.grade }); kids.set(it.child.toLowerCase(), kid); }
    const tk = `${kid}|${it.year}|${it.term}|${it.grade}`; let term = terms.get(tk);
    if (!term) { const o = { mod: 'term', kid, year: it.year, term: it.term, grade: it.grade, scale: it.scale, start: '', end: '', teachers: '', notes: '', absent: '', report: null }; o.id = await add(o); term = { ...o, created: now }; terms.set(tk, term); }
    return term;
  };
  for (const it of items) {
    const term = await getTerm(it);
    const sk = `${term.id}|${it.subject.toLowerCase()}`; let subj = subjs.get(sk);
    if (!subj) { const o = { mod: 'subj', term: term.id, name: it.subject, reported: '' }; o.id = await add(o); subj = { ...o, created: now }; subjs.set(sk, subj); }
    if (it.isTotal) {
      if (subj.reported === '' || subj.reported == null) { subj.reported = it.mark; await db.put('records', { ...subj, updated: now }); }
    } else {
      const ck = `${subj.id}|${it.component.toLowerCase()}`;
      if (!comps.has(ck)) { comps.add(ck); await add({ mod: 'assess', subject: subj.id, name: it.component, category: '', date: '', mark: it.mark, outOf: it.scale, note: '' }); }
    }
  }
  for (const x of tdetails) {
    const term = await getTerm(x), patch = {};
    for (const k of ['start', 'end', 'teachers', 'notes']) if (x[k] && !term[k]) patch[k] = x[k];
    if (x.absent !== '' && x.absent != null && (term.absent === '' || term.absent == null)) patch.absent = x.absent;
    if (Object.keys(patch).length) { Object.assign(term, patch); await db.put('records', { ...term, updated: now }); }
  }
  for (const x of tdates) {
    const term = await getTerm(x), k = `${term.id}|${x.date}|${x.text.toLowerCase()}`;
    if (!dset.has(k)) { dset.add(k); await add({ mod: 'tdate', term: term.id, date: x.date, text: x.text }); }
  }
}

async function ImportScreen() {
  const all = await expenses();
  const allRecs = await db.getAll('records');
  const kidsR = allRecs.filter(x => x.mod === 'kid'), GRADE_LIST = ['RR', 'R', ...Array.from({ length: 12 }, (_, i) => String(i + 1))];
  const waterRecs = allRecs.filter(x => x.mod === 'water'), applRecs = allRecs.filter(x => x.mod === 'appliances');
  const APP_FIELDS = [['name', 'Item', 'Choose a column'], ['brand', 'Brand', 'Not used'], ['model', 'Model', 'Not used'], ['serial', 'Serial number', 'Not used'], ['store', 'Bought at', 'Not used'], ['bought', 'Date bought', 'Not used'], ['price', 'Price', 'Not used'], ['months', 'Warranty (months)', 'Not used'], ['notes', 'Notes', 'Not used']];
  const GEN_SKIP = ['appliances', 'water', 'notes'];
  const KINDS = [['hours', 'Work hours (clock ins, outs, leave and stand by)'], ['medclaims', 'Medical aid claims'], ['medsavings', 'Medical savings'], ['wellness', 'Wellness day results'], ['expenses', 'Expenses'], ['water', 'Water readings'], ['appliances', 'Warranties'], ['grades', 'Grades (terms, subjects, marks)'], ...Object.entries(rec.MODS).filter(([k]) => !GEN_SKIP.includes(k)).map(([k, m]) => [k, m.title])].sort((p, q) => p[1].localeCompare(q[1], undefined, { sensitivity: 'base' }));
  const isGen = () => !!rec.MODS[st.kind] && !GEN_SKIP.includes(st.kind);
  const genFields = () => (isGen() ? rec.MODS[st.kind].fields.filter(f => f.t !== 'file' && f.t !== 'hint' && f.t !== 'sect') : []);
  const genericMap = (headers, M) => {
    const h = headers.map(x => String(x ?? '').replace(/\*/g, '').trim().toLowerCase()), map = {}, used = new Set();
    for (const f of M.fields.filter(f => f.t !== 'file' && f.t !== 'hint' && f.t !== 'sect')) {
      let hit = -1;
      for (const n of [f.l.toLowerCase(), f.k.toLowerCase(), ...(f.syn || [])]) { const i = h.findIndex((x, j) => x === n && !used.has(j)); if (i >= 0) { hit = i; break; } }
      map[f.k] = hit; if (hit >= 0) used.add(hit);
    }
    return map;
  };
  const st = { sheets: null, si: 0, map: {}, noCat: '', file: '', kind: 'expenses', gd: { child: '', newChild: '', school: '', year: String(new Date().getFullYear()), grade: '', scale: '7' } };
  st.gd.child = kidsR.length ? String(kidsR[0].id) : 'new';
  const GFIELDS = [['subject', 'Subject (learning area)', 'Choose a column'], ['component', 'Component ("Total" or empty = the whole subject)', 'Choose a column'], ['t1', 'Term 1 marks', 'Not used'], ['t2', 'Term 2 marks', 'Not used'], ['t3', 'Term 3 marks', 'Not used'], ['t4', 'Term 4 marks', 'Not used'], ['child', 'Child', 'Not in the file'], ['school', 'School', 'Not in the file'], ['year', 'Year', 'Not in the file'], ['grade', 'Grade', 'Not in the file'], ['scale', 'Marks out of', 'Not in the file']];
  const html = '<div id="imp" style="display:flex;flex-direction:column;gap:14px"></div>';
  const rowsOf = () => st.sheets[st.si].rows;
  const named = re => st.sheets.find((s, i) => i !== st.si && re.test(s.name));
  const firstUse = () => { const i = st.sheets.findIndex(s => ({ water: /water|reading/i, appliances: /appliance/i, grades: /grade|mark|term/i }[st.kind] || /expense/i).test(s.name)); if (i >= 0) return i; const j = st.sheets.findIndex(s => !/^(read ?me|categor|stores?)/i.test(s.name)); return j >= 0 ? j : 0; };
  function setup() { const rows = rowsOf(), hi = imp.headerIndex(rows); st.hi = hi; st.map = isGen() ? genericMap(rows[hi] || [], rec.MODS[st.kind]) : imp.autoMap(rows[hi] || [], st.kind); }
  function compute() {
    const rows = rowsOf(), m = st.map, data = rows.slice((st.hi || 0) + 1);
    const out = { recs: [], errs: [], dups: 0, newCats: [], newStores: [], defaults: [], min: '', max: '' };
    if (isGen()) {
      const fs = genFields();
      if (fs.some(f => f.req && m[f.k] < 0)) return out;
      const key = o => fs.map(f => JSON.stringify(o[f.k] ?? '').toLowerCase()).join('|');
      const have = {}; for (const e of allRecs.filter(x => x.mod === st.kind)) { const k = key(e); have[k] = (have[k] || 0) + 1; }
      const seen = new Set(), CS = st.kind === 'carservices', grp = new Map();
      let prev = null;
      const accept = o => {
        const k = key(o);
        if (have[k] > 0 || seen.has(k)) { if (have[k] > 0) have[k]--; out.dups++; return; }
        seen.add(k); out.recs.push(o);
      };
      for (let r of data) {
        if (r.every(x => x === '' || x == null)) continue;
        if (CS) {
          // an item row with no car and date belongs to the invoice above it: fill down
          const cols = ['car', 'date', 'odo', 'type', 'workshop', 'inv'].map(k => m[k]).filter(i => i >= 0);
          if (prev && m.car >= 0 && (r[m.car] ?? '') === '' && (m.date < 0 || (r[m.date] ?? '') === '')) { r = r.slice(); r.n = prev.n; cols.forEach(i => { r[i] = prev[i]; }); }
          prev = r;
        }
        const o = {}; let err = '';
        for (const f of fs) {
          const raw = m[f.k] >= 0 ? r[m[f.k]] ?? '' : ''; let v;
          if (f.t === 'date') { v = raw === '' ? '' : imp.parseDate(raw); if (raw !== '' && !v) err = `${f.l} not understood (${String(raw).slice(0, 16)})`; }
          else if (f.t === 'number' || f.t === 'money') { v = raw === '' ? '' : imp.parseAmount(raw); if (raw !== '' && Number.isNaN(v)) err = `${f.l} is not a number (${String(raw).slice(0, 16)})`; }
          else if (f.t === 'items') v = String(raw).split(/[;\n]/).map(x => x.trim()).filter(Boolean).map(x => { const mm = x.match(/^(.*?)[\s:=-]*R?\s*([\d][\d\s.,]*)$/); const d = (mm ? mm[1] : x).trim(), amt = mm ? imp.parseAmount(mm[2]) : ''; return { d, k: /labou?r/i.test(d) ? 'Labour' : /sundr|consum|disposal|shop/i.test(d) ? 'Other' : 'Part', a: Number.isNaN(amt) ? '' : amt }; });
          else if (f.t === 'list') v = String(raw).split(/[;\n]/).map(x => x.replace(/^\s*(\d+[.)]|[-*\u2022])\s*/, '').trim()).filter(Boolean);
          else if (f.t === 'tel' && typeof raw === 'number') v = String(raw).length === 9 ? '0' + raw : String(raw);
          else v = String(raw).trim();
          if (f.req && v === '' && !err) err = `no ${f.l}`;
          o[f.k] = v;
        }
        if (err) { out.errs.push(`Row ${r.n}: ${err}`); continue; }
        if (CS) {
          const it = o.itemd !== '' || o.itema !== '' ? { d: o.itemd, k: /^(part|labour|other)$/i.test(o.itemk) ? o.itemk[0].toUpperCase() + o.itemk.slice(1).toLowerCase() : /labou?r/i.test(o.itemd) ? 'Labour' : /sundr|consum|disposal|shop/i.test(o.itemd) ? 'Other' : 'Part', a: o.itema } : null;
          delete o.itemd; delete o.itemk; delete o.itema;
          const gk = [o.car, o.date, o.inv, o.workshop].join('|').toLowerCase(), g = grp.get(gk);
          if (g) { if (it) g.items.push(it); if (Array.isArray(o.items)) g.items.push(...o.items); for (const kk of Object.keys(o)) if (kk !== 'items' && (g[kk] === '' || g[kk] == null) && o[kk] !== '') g[kk] = o[kk]; continue; }
          o.items = [...(Array.isArray(o.items) ? o.items : []), ...(it ? [it] : [])]; grp.set(gk, o); continue;
        }
        if (Array.isArray(o.items) && o.price === '') { const sum = o.items.reduce((x, i) => x + (+i.a || 0), 0); if (sum) o.price = Math.round(sum * 100) / 100; }
        accept(o);
      }
      for (const o of grp.values()) {
        if (o.price === '') { const sum = o.items.reduce((s, i) => s + (+i.a || 0), 0); if (sum) o.price = Math.round(sum * 100) / 100; }
        accept(o);
      }
      return out;
    }
    if (st.kind === 'grades') {
      const gd = st.gd, tcols = [1, 2, 3, 4].filter(n => m['t' + n] >= 0);
      out.items = []; out.note = '';
      out.tdetails = []; out.tdates = [];
      if (m.subject < 0 || m.component < 0 || !tcols.length) return out;
      const t = (r, i) => String(i >= 0 ? r[i] ?? '' : '').trim();
      const kidName = gd.child === 'new' ? gd.newChild.trim() : (kidsR.find(k => String(k.id) === gd.child) || {}).name || '';
      for (const r of data) {
        if (r.every(x => x === '' || x == null)) continue;
        const subject = t(r, m.subject), component = t(r, m.component), isTotal = !component || /^total$/i.test(component);
        const child = m.child >= 0 ? t(r, m.child) : kidName, year = m.year >= 0 ? parseInt(t(r, m.year), 10) : parseInt(gd.year, 10);
        const gm = (m.grade >= 0 ? t(r, m.grade) : gd.grade).match(/(\d{1,2}|RR|R)\s*$/i), grade = gm ? gm[1].toUpperCase() : '';
        const scale = m.scale >= 0 ? parseFloat(t(r, m.scale)) : parseFloat(gd.scale);
        const bad = !subject ? 'no subject' : !child ? 'no child' : !(year > 1990 && year < 2100) ? 'year not understood' : !GRADE_LIST.includes(grade) ? 'grade not understood' : !(scale > 0) ? 'marks-out-of not understood' : '';
        if (bad) { out.errs.push(`Row ${r.n}: ${bad}`); continue; }
        for (const n of tcols) {
          const raw = r[m['t' + n]]; if (raw === '' || raw == null) continue;
          const mark = imp.parseAmount(raw);
          if (!(mark >= 0) || mark > scale) { out.errs.push(`Row ${r.n}, Term ${n}: mark not valid (${String(raw).slice(0, 12)} of ${scale})`); continue; }
          out.items.push({ child, school: m.school >= 0 ? t(r, m.school) : gd.school.trim(), year, grade, term: n, subject, component, isTotal, mark, scale });
        }
      }
      // extra sheets: Terms (dates, teachers, comments) and Important dates
      const termRef = (r, mp, sheet) => {
        const t = i => String(i >= 0 ? r[i] ?? '' : '').trim();
        const child = mp.child >= 0 ? t(mp.child) : kidName, year = mp.year >= 0 ? parseInt(t(mp.year), 10) : parseInt(gd.year, 10);
        const gm = (mp.grade >= 0 ? t(mp.grade) : gd.grade).match(/(\d{1,2}|RR|R)\s*$/i), grade = gm ? gm[1].toUpperCase() : '';
        const tn = parseInt(t(mp.term).replace(/\D/g, ''), 10);
        const bad = !child ? 'no child' : !(year > 1990 && year < 2100) ? 'year not understood' : !GRADE_LIST.includes(grade) ? 'grade not understood' : !(tn >= 1 && tn <= 4) ? 'term must be 1 to 4' : '';
        if (bad) { out.errs.push(`${sheet}, row ${r.n}: ${bad}`); return null; }
        return { child, school: gd.school.trim(), year, grade, term: tn, scale: parseFloat(gd.scale) || 7, t };
      };
      out.tdetails = []; out.tdates = [];
      const ts = named(/^terms?$/i), ds = named(/important dates|^dates$/i);
      for (const [sh, kind] of [[ts, 'gterms'], [ds, 'gdates']]) {
        if (!sh) continue;
        const hi = imp.headerIndex(sh.rows), mp = imp.autoMap(sh.rows[hi] || [], kind), label = sh.name;
        if (mp.term < 0) { out.errs.push(`${label}: no Term column found`); continue; }
        for (const r of sh.rows.slice(hi + 1)) {
          if (r.every(x => x === '' || x == null)) continue;
          const ref = termRef(r, mp, label); if (!ref) continue;
          if (kind === 'gterms') {
            const start = ref.t(mp.start) ? imp.parseDate(r[mp.start]) : '', end = ref.t(mp.end) ? imp.parseDate(r[mp.end]) : '';
            if ((ref.t(mp.start) && !start) || (ref.t(mp.end) && !end)) { out.errs.push(`${label}, row ${r.n}: date not understood`); continue; }
            const absRaw = ref.t(mp.absent), absent = absRaw === '' ? '' : parseFloat(absRaw.replace(',', '.'));
            if (absRaw !== '' && !(absent >= 0)) { out.errs.push(`${label}, row ${r.n}: days absent is not a number`); continue; }
            const sc2 = mp.scale >= 0 ? parseFloat(ref.t(mp.scale)) : NaN;
            out.tdetails.push({ ...ref, scale: sc2 > 0 ? sc2 : ref.scale, start, end, absent, teachers: ref.t(mp.teachers).split(/[;\n]+/).map(x => x.trim()).filter(Boolean).join('\n'), notes: ref.t(mp.notes) });
          } else {
            const date = imp.parseDate(r[mp.date]), text = ref.t(mp.text);
            if (!date) { out.errs.push(`${label}, row ${r.n}: date not understood`); continue; }
            if (!text) { out.errs.push(`${label}, row ${r.n}: nothing written for the date`); continue; }
            out.tdates.push({ ...ref, date, text });
          }
        }
      }
      // count what is new, using the same matching rules as the import itself
      const terms = new Map(allRecs.filter(x => x.mod === 'term').map(x => [`${x.kid}|${x.year}|${x.term}|${x.grade}`, x]));
      const kidId = new Map(kidsR.map(k => [k.name.toLowerCase(), k.id]));
      const subjs = new Map(allRecs.filter(x => x.mod === 'subj').map(x => [`${x.term}|${x.name.toLowerCase()}`, x]));
      const comps = new Set(allRecs.filter(x => x.mod === 'assess').map(x => `${x.subject}|${x.name.toLowerCase()}`));
      const dset = new Set(allRecs.filter(x => x.mod === 'tdate').map(x => `${x.term}|${x.date}|${String(x.text).toLowerCase()}`));
      const nk = new Set(), nt = new Set(), ns = new Set(), seen = new Set(); let nc = 0, nr = 0, dup = 0, nd = 0, tu = 0;
      const termKey = it => { const kl = it.child.toLowerCase(), kid = kidId.get(kl); if (!kid) nk.add(kl); const tk = kid ? `${kid}|${it.year}|${it.term}|${it.grade}` : `new:${kl}|${it.year}|${it.term}|${it.grade}`; const ex = terms.get(tk); if (!ex) nt.add(tk); return { tk, ex }; };
      for (const it of out.items) {
        const { tk, ex } = termKey(it), tid = ex && ex.id;
        const sk = `${tid || tk}|${it.subject.toLowerCase()}`, sx = tid ? subjs.get(sk) : null;
        if (!sx) ns.add(sk);
        if (it.isTotal) { if ((sx && sx.reported !== '' && sx.reported != null) || seen.has('r' + sk)) dup++; else { nr++; seen.add('r' + sk); } }
        else { const ck = `${sx ? sx.id : sk}|${it.component.toLowerCase()}`; if (comps.has(ck) || seen.has(ck)) dup++; else { nc++; seen.add(ck); } }
      }
      for (const x of out.tdetails) {
        const { tk, ex } = termKey(x), k = 'td' + tk;
        const adds = !ex || (x.start && !ex.start) || (x.end && !ex.end) || (x.teachers && !ex.teachers) || (x.notes && !ex.notes) || (x.absent !== '' && (ex.absent === '' || ex.absent == null));
        if (adds && !seen.has(k)) { tu++; seen.add(k); } else dup++;
      }
      for (const x of out.tdates) {
        const { tk, ex } = termKey(x), k = `${ex ? ex.id : tk}|${x.date}|${x.text.toLowerCase()}`;
        if (dset.has(k) || seen.has('d' + k)) dup++; else { nd++; seen.add('d' + k); }
      }
      out.dups = dup; out.recs = Array(nc + nr + tu + nd).fill(0);
      out.note = `${nc} component mark${nc === 1 ? '' : 's'}, ${nr} subject mark${nr === 1 ? '' : 's'}${ts ? `, ${tu} term detail${tu === 1 ? '' : 's'}` : ''}${ds ? `, ${nd} important date${nd === 1 ? '' : 's'}` : ''} to add. New: ${nk.size} child${nk.size === 1 ? '' : 'ren'}, ${nt.size} term${nt.size === 1 ? '' : 's'}, ${ns.size} subject${ns.size === 1 ? '' : 's'}. `;
      return out;
    }
    if (st.kind === 'appliances') {
      if (m.name < 0) return out;
      const g = (r, i) => (i >= 0 ? r[i] ?? '' : '');
      const key = (x) => [x.name, x.brand, x.model, x.serial, x.bought].map(v => String(v ?? '').toLowerCase()).join('|');
      const have = {}; for (const e of applRecs) { const k = key(e); have[k] = (have[k] || 0) + 1; }
      const seen = new Set();
      for (const r of data) {
        if (r.every(x => x === '' || x == null)) continue;
        const t = i => String(g(r, i)).trim();
        const name = t(m.name); if (!name) { out.errs.push(`Row ${r.n}: no item name`); continue; }
        const braw = g(r, m.bought), bought = braw === '' ? '' : imp.parseDate(braw);
        if (braw !== '' && !bought) { out.errs.push(`Row ${r.n}: date not understood (${String(braw).slice(0, 20)})`); continue; }
        const praw = g(r, m.price), price = praw === '' ? '' : imp.parseAmount(praw);
        if (praw !== '' && Number.isNaN(price)) { out.errs.push(`Row ${r.n}: price is not a number (${String(praw).slice(0, 20)})`); continue; }
        const mraw = String(g(r, m.months)).toLowerCase().trim(); let months = '';
        if (mraw !== '') { months = parseFloat(mraw.replace(',', '.')); if (/year|yr/.test(mraw)) months *= 12; if (!Number.isFinite(months)) { out.errs.push(`Row ${r.n}: warranty is not a number (${mraw.slice(0, 20)})`); continue; } }
        const rec = { name, brand: t(m.brand), model: t(m.model), serial: t(m.serial), store: t(m.store), bought, price, months, notes: t(m.notes) };
        const k = key(rec);
        if (have[k] > 0 || seen.has(k)) { if (have[k] > 0) have[k]--; out.dups++; continue; }
        seen.add(k); out.recs.push(rec);
        if (bought) { if (!out.min || bought < out.min) out.min = bought; if (bought > out.max) out.max = bought; }
      }
      return out;
    }
    if (st.kind === 'water') {
      if (m.date < 0 || m.reading < 0) return out;
      const have = {}; for (const e of waterRecs) { const k = e.date + '|' + e.reading; have[k] = (have[k] || 0) + 1; }
      const seen = new Set();
      for (const r of data) {
        if (r.every(x => x === '' || x == null)) continue;
        const date = imp.parseDate(r[m.date]), reading = imp.parseAmount(r[m.reading]), note = m.note >= 0 ? String(r[m.note] ?? '').trim() : '';
        if (!date) { out.errs.push(`Row ${r.n}: date not understood (${String(r[m.date] ?? '').slice(0, 20) || 'empty'})`); continue; }
        if (!(reading >= 0)) { out.errs.push(`Row ${r.n}: reading is not a number (${String(r[m.reading] ?? '').slice(0, 20) || 'empty'})`); continue; }
        const k = date + '|' + reading;
        if (have[k] > 0 || seen.has(k)) { if (have[k] > 0) have[k]--; out.dups++; continue; }
        seen.add(k);
        out.recs.push({ date, reading, note });
        if (!out.min || date < out.min) out.min = date; if (date > out.max) out.max = date;
      }
      return out;
    }
    if (m.date < 0 || m.store < 0 || m.amount < 0) return out;
    const key = (d, s, a, c, n) => [d, s.toLowerCase(), a, c.toLowerCase(), n].join('|');
    const have = {}; for (const e of all) { const k = key(e.date, e.store, e.amount, e.category, e.note || ''); have[k] = (have[k] || 0) + 1; }
    const stores = new Map(all.map(e => [e.store.toLowerCase(), e.store])), cats = new Map(CATS.map(c => [c.toLowerCase(), c]));
    const addCat = c => { if (!cats.has(c.toLowerCase())) { cats.set(c.toLowerCase(), c); out.newCats.push(c); } return cats.get(c.toLowerCase()); };
    const cs = named(/^categor/i);
    if (cs) for (const r of cs.rows.slice(1)) { const c = String(r[0] ?? '').trim(); if (c) addCat(c); }
    const ss = named(/^stores?$/i);
    if (ss) for (const r of ss.rows.slice(1)) {
      const sn = String(r[0] ?? '').trim(), c = String(r[1] ?? '').trim();
      if (sn && c) out.defaults.push([sn, addCat(c)]);
    }
    for (const r of data) {
      if (r.every(x => x === '' || x == null)) continue;
      const g = i => (i >= 0 ? r[i] ?? '' : '');
      const date = imp.parseDate(g(m.date)), amount = imp.parseAmount(g(m.amount));
      let store = String(g(m.store)).trim(), cat = String(g(m.category)).trim(); const note = String(g(m.note)).trim();
      if (!date) { out.errs.push(`Row ${r.n}: date not understood (${String(g(m.date)).slice(0, 20) || 'empty'})`); continue; }
      if (!store) { out.errs.push(`Row ${r.n}: no store`); continue; }
      if (!(amount > 0)) { out.errs.push(`Row ${r.n}: amount is not above zero (${String(g(m.amount)).slice(0, 20) || 'empty'})`); continue; }
      if (!cat) { if (!st.noCat) { out.errs.push(`Row ${r.n}: no category`); continue; } cat = st.noCat; }
      cat = addCat(cat);
      const known = stores.get(store.toLowerCase());
      if (known) store = known; else { stores.set(store.toLowerCase(), store); out.newStores.push(store); }
      const k = key(date, store, amount, cat, note);
      if (have[k] > 0) { have[k]--; out.dups++; continue; }
      out.recs.push({ amount, store, category: cat, date, note });
      if (!out.min || date < out.min) out.min = date; if (date > out.max) out.max = date;
    }
    return out;
  }
  function draw(root) {
    const box = $('#imp', root);
    const W = st.kind === 'water';
    const head = `<div class="col"><a class="back" href="#/more">${svg(ICON.back, 18, 2)} More</a><h1>Import</h1></div>
      <div class="card"><label class="f">What are you importing?<select id="kind">${KINDS.map(([k, l]) => `<option value="${k}"${st.kind === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label></div>
      <div class="card"><h2>1. Get the template</h2><span class="note">${W ? 'Fill in one row per reading: the date and the meter reading. ' : st.kind === 'appliances' ? 'Fill in one row per appliance. Receipts and manuals are added in the app afterwards. ' : isGen() ? `Fill in one row per ${rec.MODS[st.kind].one}. ` : st.kind === 'grades' ? 'One row per subject component, with a column for each term. A row whose component is "Total" (or empty) is the mark for the whole subject. Term dates and report photos are added in the app afterwards. ' : 'Fill in one row per expense, then bring it back here. '}You can also choose a CSV exported from Notion directly. The app lets you match its columns.</span>
        <a class="btn ghost" href="${{ water: 'Life-Tracker-water-template.xlsx', appliances: 'Life-Tracker-appliances-template.xlsx', grades: 'Life-Tracker-grades-template.xlsx' }[st.kind] || (isGen() ? `Life-Tracker-${st.kind}-template.xlsx` : '') || 'Life-Tracker-expenses-template.xlsx'}" download>Download the Excel template</a></div>
      <div class="card"><h2>2. Choose your file</h2><button class="btn" id="pick">${st.sheets ? 'Choose a different file' : 'Choose an Excel or CSV file'}</button><input type="file" id="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
        ${st.file ? `<span class="note">${esc(st.file)}</span>` : ''}</div>`;
    if (!st.sheets) { box.innerHTML = head; bindPick(box); bindKind(box, root); return; }
    const rows = rowsOf(), headers = rows[st.hi || 0] || [], m = st.map, o = compute();
    const opts = (cur, none) => `<option value="-1"${cur < 0 ? ' selected' : ''}>${none}</option>` + headers.map((h, i) => `<option value="${i}"${cur === i ? ' selected' : ''}>${esc(String(h).trim() || 'Column ' + (i + 1))}</option>`).join('');
    const field = (k, label, none) => `<label class="f">${label}<select data-m="${k}">${opts(m[k], none)}</select></label>`;
    const gd = st.gd;
    const gradeFields = () => GFIELDS.map(([k, l, n]) => field(k, l, n)).join('') + `
      ${m.child < 0 ? `<label class="f">Child<select data-gd="child">${kidsR.map(k => `<option value="${k.id}"${gd.child === String(k.id) ? ' selected' : ''}>${esc(k.name)}</option>`).join('')}<option value="new"${gd.child === 'new' ? ' selected' : ''}>A new child</option></select></label>${gd.child === 'new' ? `<label class="f">Child's name<input type="text" data-gd="newChild" value="${esc(gd.newChild)}"></label><label class="f">School (optional)<input type="text" data-gd="school" value="${esc(gd.school)}"></label>` : ''}` : ''}
      ${m.year < 0 ? `<label class="f">Year<input type="text" inputmode="numeric" data-gd="year" value="${esc(gd.year)}"></label>` : ''}
      ${m.grade < 0 ? `<label class="f">Grade<select data-gd="grade"><option value="">Choose a grade</option>${GRADE_LIST.map(g => `<option value="${g}"${gd.grade === g ? ' selected' : ''}>${g === 'R' ? 'Grade R' : 'Grade ' + g}</option>`).join('')}</select></label>` : ''}
      ${m.scale < 0 ? `<label class="f">Marks are out of<select data-gd="scale"><option value="7"${gd.scale === '7' ? ' selected' : ''}>7 (levels)</option><option value="5"${gd.scale === '5' ? ' selected' : ''}>5 (levels)</option><option value="100"${gd.scale === '100' ? ' selected' : ''}>100 (percentages)</option></select></label>` : ''}`;
    const need = isGen() ? genFields().some(f => f.req && m[f.k] < 0) : st.kind === 'grades' ? (m.subject < 0 || m.component < 0 || ![1, 2, 3, 4].some(n => m['t' + n] >= 0) || (m.child < 0 && gd.child === 'new' && !gd.newChild.trim()) || (m.grade < 0 && !gd.grade)) : st.kind === 'appliances' ? m.name < 0 :  W ? m.date < 0 || m.reading < 0 : m.date < 0 || m.store < 0 || m.amount < 0;
    const unit = { water: 'reading', appliances: 'appliance', grades: 'item' }[st.kind] || (isGen() ? rec.MODS[st.kind].one : 'expense');
    box.innerHTML = head + `
      <div class="card"><h2>3. Check the columns</h2>
        ${st.sheets.length > 1 ? `<label class="f">Sheet with the expenses<select id="sheet">${st.sheets.map((s, i) => `<option value="${i}"${i === st.si ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}
        ${isGen() ? genFields().map(f => field(f.k, f.l, f.req ? 'Choose a column' : 'Not used')).join('') : st.kind === 'grades' ? gradeFields() : st.kind === 'appliances' ? APP_FIELDS.map(([k, l, n]) => field(k, l, n)).join('') : W ? field('date', 'Date', 'Choose a column') + field('reading', 'Meter reading', 'Choose a column') + field('note', 'Note', 'Not used') : `${field('date', 'Date', 'Choose a column')}${field('store', 'Store', 'Choose a column')}${field('amount', 'Amount', 'Choose a column')}${field('category', 'Category', 'No category column')}${field('note', 'Note', 'Not used')}
        <label class="f">Rows with no category<select id="nocat"><option value=""${st.noCat ? '' : ' selected'}>Skip those rows</option>${[...CATS].sort((a, b) => a.localeCompare(b)).map(c => `<option value="${esc(c)}"${st.noCat === c ? ' selected' : ''}>Put them in ${esc(c)}</option>`).join('')}</select></label>`}</div>
      <div class="card"><h2>4. Check the summary</h2>
        ${need ? `<span class="note">${isGen() ? 'Choose a column for each field marked "Choose a column".' : st.kind === 'grades' ? 'Choose the Subject and Component columns and at least one Term column, then fill in the child and grade.' : `Choose the ${W ? 'Date and Meter reading' : st.kind === 'appliances' ? 'Item' : 'Date, Store and Amount'} column${st.kind === 'appliances' || W ? '' : 's'} above.`}</span>` : `
        <span class="big" style="font-size:24px">${o.recs.length} ${unit}${o.recs.length === 1 ? '' : 's'} ready</span>
        <span class="note">${esc(o.note || '')}${o.newCats.length ? `New categories (${o.newCats.length}): ${esc(o.newCats.slice(0, 8).join(', '))}${o.newCats.length > 8 ? '…' : ''}.<br>` : ''}${o.newStores.length ? `New stores: ${o.newStores.length}.<br>` : ''}${o.dups ? `Already in the app, skipped: ${o.dups}.<br>` : ''}${o.recs.length && o.min ? `Dates from ${dayLabel(o.min)} to ${dayLabel(o.max)}.` : ''}</span>
        ${o.errs.length ? `<div class="warn">${o.errs.length} row${o.errs.length === 1 ? '' : 's'} will be skipped:<br>${o.errs.slice(0, 6).map(esc).join('<br>')}${o.errs.length > 6 ? '<br>…' : ''}</div>` : ''}`}
        <button class="btn big" id="go" ${o.recs.length ? '' : 'disabled style="opacity:.4"'}>Import ${o.recs.length} ${unit}${o.recs.length === 1 ? '' : 's'}</button></div>`;
    bindPick(box); bindKind(box, root);
    $$('[data-gd]', box).forEach(x => x.addEventListener('change', () => { st.gd[x.dataset.gd] = x.value; draw(root); }));
    $$('select[data-m]', box).forEach(x => x.addEventListener('change', () => { st.map[x.dataset.m] = +x.value; draw(root); }));
    const sh = $('#sheet', box); if (sh) sh.addEventListener('change', () => { st.si = +sh.value; setup(); draw(root); });
    const nc = $('#nocat', box); if (nc) nc.addEventListener('change', e => { st.noCat = e.target.value; draw(root); });
    $('#go', box).addEventListener('click', async () => {
      if (!o.recs.length) return;
      if (st.kind === 'grades') {
        await commitGrades(o.items, o.tdetails || [], o.tdates || []);
        toast(`Imported ${o.recs.length} items`); location.hash = '#/grades'; return;
      }
      if (st.kind !== 'expenses') {
        await db.addMany('records', o.recs.map(x => ({ mod: st.kind, ...x, ...(st.kind === 'appliances' ? { receipt: null, manual: null } : {}), created: Date.now(), updated: Date.now() })));
        toast(`Imported ${o.recs.length} ${unit}${o.recs.length === 1 ? '' : 's'}`); location.hash = '#/m/' + st.kind; return;
      }
      for (const c of o.newCats) if (!CATS.includes(c)) CATS.push(c);
      await saveCats();
      let changed = false;
      for (const [sn, c] of o.defaults) { const k = sn.toLowerCase(); if (!STORECATS[k]) { STORECATS[k] = c; changed = true; } }
      if (changed) await db.setSetting('storeCats', STORECATS);
      await db.addMany('expenses', o.recs.map(x => ({ ...x, receiptId: null, created: Date.now() })));
      Object.assign(F, { period: 'custom', from: o.min, to: o.max, store: 'All', cat: 'All' });
      toast(`Imported ${o.recs.length} expenses`); location.hash = '#/expenses';
    });
  }
  function bindKind(box, root) {
    $('#kind', box).addEventListener('change', e => { if (e.target.value === 'hours') { location.hash = '#/hours/import'; return; } if (e.target.value === 'medclaims' || e.target.value === 'medsavings' || e.target.value === 'wellness') { location.hash = '#/medical/import/' + ({ medclaims: 'claims', medsavings: 'savings', wellness: 'wellness' })[e.target.value]; return; } st.kind = e.target.value; if (st.sheets) { st.si = firstUse(); setup(); } draw(root); });
  }
  function bindPick(box) {
    $('#pick', box).addEventListener('click', () => $('#file', box).click());
    $('#file', box).addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        st.sheets = await imp.readFile(f); st.file = f.name; st.si = firstUse(); st.noCat = ''; setup();
        if (!st.sheets.length) throw new Error('No sheets found in that file.');
      } catch (err) { st.sheets = null; st.file = ''; toast(err.message || 'Could not read that file'); }
      draw(document);
    });
  }
  return { html, bind(root) { draw(root); } };
}

/* ---------- Budget month ---------- */
async function Period() {
  const cp = curP(), nx = per.periodFor(per.addDays(cp.end, 1), PAYDAY, PERIODS);
  const custom = PERIODS.some(p => p.start === cp.start && p.end === cp.end);
  return { html: `
    <div class="col"><a class="back" href="#/more">${svg(ICON.back, 18, 2)} More</a><h1>Budget month</h1></div>
    <div class="card"><h2>Usual pay day</h2><span class="note">Each budget month starts on this day of the month. Use 1 for the normal calendar month.</span>
      <div class="row"><input type="text" id="pd" inputmode="numeric" maxlength="2" value="${PAYDAY}" aria-label="Pay day"><button class="btn" id="spd" style="width:auto;padding:0 20px;min-height:48px;font-size:15px">Save</button></div></div>
    <div class="card"><div class="row between"><h2>This budget month</h2>${custom ? '<span class="pill amber">Changed by hand</span>' : ''}</div>
      <span class="note">Pay came early or late? Change this month's dates. The next month then carries on from the day after.</span>
      <div class="row"><label class="f" style="flex:1">Starts<input type="date" id="ps" value="${cp.start}"></label><label class="f" style="flex:1">Ends<input type="date" id="pe" value="${cp.end}"></label></div>
      <button class="btn" id="sp">Save these dates</button>
      ${custom ? '<button class="btn danger" id="rp">Go back to the pay day rule</button>' : ''}</div>
    <p class="note">Next budget month: ${rangeLabel(nx)}.</p>`,
  bind(root) {
    $('#spd', root).addEventListener('click', async () => {
      const v = parseInt($('#pd', root).value, 10);
      if (!(v >= 1 && v <= 31)) return toast('Use a day from 1 to 31');
      PAYDAY = v; await db.setSetting('payday', v); toast('Saved'); render(true);
    });
    $('#sp', root).addEventListener('click', async () => {
      const a = $('#ps', root).value, b = $('#pe', root).value;
      if (!a || !b || a > b) return toast('Check the two dates');
      PERIODS = PERIODS.filter(p => p.end < a || p.start > b).concat({ start: a, end: b }).sort((x, y) => x.start.localeCompare(y.start));
      await db.setSetting('periods', PERIODS); toast('Saved'); render(true);
    });
    const rp = $('#rp', root);
    if (rp) rp.addEventListener('click', async () => {
      PERIODS = PERIODS.filter(p => !(p.start === cp.start && p.end === cp.end));
      await db.setSetting('periods', PERIODS); toast('Reset'); render(true);
    });
  } };
}

/* ---------- Stores ---------- */
async function Stores() {
  const all = await expenses(), by = {};
  all.forEach(e => { const k = e.store.toLowerCase(); (by[k] = by[k] || { name: e.store, n: 0, sum: 0 }); by[k].n++; by[k].sum += e.amount; });
  EXTRA.forEach(n => { const k = n.toLowerCase(); if (!by[k]) by[k] = { name: n, n: 0, sum: 0 }; });
  const list = Object.values(by).sort((p, q) => p.name.localeCompare(q.name));
  const cats = [...CATS].sort((p, q) => p.localeCompare(q));
  const row = s => { const dc = STORECATS[s.name.toLowerCase()] || '', auto = rememberedCat(all, s.name);
    return `<div class="item" data-store="${esc(s.name)}" style="flex-direction:column;align-items:stretch;gap:8px">
      <div class="row between"><span class="col"><span class="t">${esc(s.name)}</span><span class="s">${s.n} expense${s.n === 1 ? '' : 's'}${s.n ? ', ' + money(s.sum) : ', no expenses yet'}</span></span>
        <span class="row" style="gap:0"><button class="link" data-ren="${esc(s.name)}" style="padding:0 10px">Rename</button><button class="link" data-del="${esc(s.name)}" style="padding:0 10px;color:#E0605A">Remove</button></span></div>
      <label class="f" style="margin:0"><span>Default category</span><select data-cat="${esc(s.name)}"><option value="">Automatic${auto ? ' (' + esc(auto) + ')' : ''}</option>${cats.map(c => `<option${c === dc ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label></div>`; };
  return { html: `
    <div class="col"><a class="back" href="#/more">${svg(ICON.back, 18, 2)} More</a><h1>Stores</h1></div>
    <div class="row"><input type="text" id="ns" placeholder="New store" autocomplete="off"><button class="btn" id="add" style="width:auto;padding:0 20px;min-height:48px;font-size:15px">Add</button></div>
    ${list.length > 8 ? '<input type="text" id="sq" placeholder="Search stores" autocomplete="off">' : ''}
    <div class="list" id="sl">${list.map(row).join('') || '<div class="empty">No stores yet. They appear here as you add expenses.</div>'}</div>
    <p class="note">Rename a store to the name of another one to merge them: all expenses move across. Removing a store only takes it off this list when it has no expenses.</p>`,
  bind(root) {
    const add = async () => {
      const n = $('#ns', root).value.trim(); if (!n) return;
      if (list.some(s => s.name.toLowerCase() === n.toLowerCase())) return toast('Already in the list');
      EXTRA.push(n); await db.setSetting('extraStores', EXTRA); render(true);
    };
    $('#add', root).addEventListener('click', add);
    $('#ns', root).addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
    const sq = $('#sq', root); if (sq) sq.addEventListener('input', () => { const q = sq.value.trim().toLowerCase(); root.querySelectorAll('[data-store]').forEach(r => { r.style.display = r.dataset.store.toLowerCase().includes(q) ? '' : 'none'; }); });
    root.addEventListener('change', async e => {
      const s = e.target.closest('[data-cat]'); if (!s) return;
      const k = s.dataset.cat.toLowerCase(); if (s.value) STORECATS[k] = s.value; else delete STORECATS[k];
      await db.setSetting('storeCats', STORECATS); toast(s.value ? s.value + ' is now the default' : 'Default is automatic again');
    });
    root.addEventListener('click', async e => {
      const rn = e.target.closest('[data-ren]'), dl = e.target.closest('[data-del]');
      if (rn) {
        const old = rn.dataset.ren, n = (prompt('Rename store', old) || '').trim();
        if (!n || n === old) return;
        const ok = old.toLowerCase(), nk = n.toLowerCase(), target = list.find(s => s.name.toLowerCase() === nk && nk !== ok);
        if (target && !confirm(`"${target.name}" already exists. Move all of ${old}'s expenses into it?`)) return;
        const final = target ? target.name : n;
        for (const x of all) if (x.store.toLowerCase() === ok) await db.put('expenses', { ...x, store: final });
        const fk = final.toLowerCase();
        if (STORECATS[ok] && fk !== ok) { if (!STORECATS[fk]) STORECATS[fk] = STORECATS[ok]; delete STORECATS[ok]; await db.setSetting('storeCats', STORECATS); }
        EXTRA = EXTRA.filter(x => x.toLowerCase() !== ok); if (EXTRA.some(x => x.toLowerCase() === fk) === false && !all.some(x => x.store.toLowerCase() === ok)) EXTRA.push(final);
        await db.setSetting('extraStores', EXTRA); toast('Renamed'); render(true);
      }
      if (dl) {
        const nm = dl.dataset.del, s = by[nm.toLowerCase()];
        if (s && s.n) return toast('It has expenses. Rename it to merge them into another store');
        if (!confirm(`Remove "${nm}" from your list?`)) return;
        EXTRA = EXTRA.filter(x => x.toLowerCase() !== nm.toLowerCase()); await db.setSetting('extraStores', EXTRA); delete STORECATS[nm.toLowerCase()]; await db.setSetting('storeCats', STORECATS); render(true);
      }
    });
  } };
}

/* ---------- Categories ---------- */
async function Categories() {
  const all = await expenses(), use = {};
  all.forEach(e => { use[e.category] = (use[e.category] || 0) + 1; });
  const extra = Object.keys(use).filter(c => !CATS.includes(c));
  const row = (c, listed) => `<div class="item"><span class="col"><span class="t">${esc(c)}</span><span class="s">${use[c] || 0} expense${use[c] === 1 ? '' : 's'}${listed ? '' : ', not in your list'}</span></span><span class="row" style="gap:0"><button class="link" data-ren="${esc(c)}" style="padding:0 10px">Rename</button><button class="link" data-del="${esc(c)}" style="padding:0 10px;color:var(--red)">${listed ? 'Remove' : 'Ignore'}</button></span></div>`;
  return { html: `
    <div class="col"><a class="back" href="#/more">${svg(ICON.back, 18, 2)} More</a><h1>Categories</h1></div>
    <div class="row"><input type="text" id="nc" placeholder="New category" autocomplete="off"><button class="btn" id="add" style="width:auto;padding:0 20px;min-height:48px;font-size:15px">Add</button></div>
    <div class="list">${[...CATS].sort((a, b) => a.localeCompare(b)).map(c => row(c, true)).join('') || '<div class="empty">No categories yet.</div>'}</div>
    ${extra.length ? `<div class="col"><h2>On older entries only</h2><span class="note">These names are on saved expenses but not in your list. Rename one to move those expenses to a category you keep, for example rename "Other" to "Home".</span></div><div class="list">${extra.map(c => row(c, false)).join('')}</div>` : ''}
    <p class="note">Removing a category does not delete expenses. They keep the name until you rename it.</p>`,
  bind(root) {
    const add = async () => {
      const n = $('#nc', root).value.trim(); if (!n) return;
      if (CATS.some(c => c.toLowerCase() === n.toLowerCase())) return toast('Already in the list');
      CATS.push(n); await saveCats(); render(true);
    };
    $('#add', root).addEventListener('click', add);
    $('#nc', root).addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
    root.addEventListener('click', async e => {
      const rn = e.target.closest('[data-ren]'), dl = e.target.closest('[data-del]');
      if (rn) {
        const old = rn.dataset.ren, n = (prompt('Rename category', old) || '').trim();
        if (!n || n === old) return;
        for (const x of all) if (x.category === old) await db.put('expenses', { ...x, category: n });
        const i = CATS.indexOf(old);
        if (CATS.some(c => c.toLowerCase() === n.toLowerCase() && c !== old)) { if (i >= 0) CATS.splice(i, 1); }
        else if (i >= 0) CATS[i] = n; else CATS.push(n);
        await saveCats(); toast('Renamed'); render(true);
      }
      if (dl) {
        const c = dl.dataset.del, i = CATS.indexOf(c);
        if (i < 0) return toast('Rename it to move those expenses to another category');
        if (!confirm(`Remove "${c}" from your list?` + (use[c] ? ` ${use[c]} expense(s) keep this name.` : ''))) return;
        CATS.splice(i, 1); await saveCats(); render(true);
      }
    });
  } };
}

/* ---------- Backup ---------- */
const fmtStamp = t => `${String(t.getDate()).padStart(2, '0')}/${String(t.getMonth() + 1).padStart(2, '0')}/${t.getFullYear()} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
async function runBackup() {
  const data = await db.exportAll();
  const file = new File([JSON.stringify(data)], `life-tracker-backup-${today()}.json`, { type: 'application/json' });
  const done = async () => { await db.setSetting('lastBackup', Date.now()); toast('Backup saved'); render(true); };
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Life Tracker backup' }); await done(); }
    catch (e) { if (e.name !== 'AbortError') { download(file); await done(); } }
  } else { download(file); await done(); }
}
async function Backup() {
  const n = (await db.getAll('expenses')).length;
  const last = await db.getSetting('lastBackup', null);
  return { html: `
    <div class="col"><a class="back" href="#/more">${svg(ICON.back, 18, 2)} More</a><h1>Backup</h1></div>
    <div class="card"><span class="sub">Last backup</span><span class="big" style="font-size:22px">${last ? (t => `${String(t.getDate()).padStart(2, '0')}/${String(t.getMonth() + 1).padStart(2, '0')}/${t.getFullYear()} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`)(new Date(last)) : 'Never'}</span><span class="sub">${n} expense${n === 1 ? '' : 's'} saved on this phone</span></div>
    <button class="btn big" id="bk">Back up now</button>
    <p class="note">This makes one file with everything, receipts included. On the share screen that opens, choose <b>Drive</b> to save it to your Google Drive. If no share screen opens, the file downloads to your phone instead.</p>
    <div class="card"><h2>Restore</h2><span class="note">Choose a backup file. This replaces everything currently in the app.</span>
      <button class="btn ghost" id="rs">Restore from a file</button><input type="file" id="rf" accept=".json,application/json" hidden></div>
    <p class="note">Tip: back up after a busy week, and before clearing your browser data or changing phones.</p>`,
  bind(root) {
    $('#bk', root).addEventListener('click', runBackup);
    $('#rs', root).addEventListener('click', () => $('#rf', root).click());
    $('#rf', root).addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      if (!confirm('Replace everything in the app with this backup?')) return;
      try { await db.importAll(JSON.parse(await f.text())); CATS = await db.getSetting('cats', CATS); await loadPeriods(); toast('Restored'); location.hash = '#/home'; render(true); }
      catch (err) { toast(err.message || 'Could not read that file'); }
    });
  } };
}
function download(file) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove();
}

/* ---------- Lock settings ---------- */
async function LockSettings() {
  const on = await lock.isEnabled(), fp = await lock.hasFingerprint(), can = lock.fingerprintSupported();
  const pinField = (id, label) => `<label class="f">${label}<input type="password" id="${id}" inputmode="numeric" maxlength="6" autocomplete="off"></label>`;
  return { html: `
    <div class="col"><a class="back" href="#/more">${svg(ICON.back, 18, 2)} More</a><h1>App lock</h1></div>
    ${on ? `
      <div class="card"><div class="row between"><h2>Lock is on</h2><span class="pill green">On</span></div><span class="note">The app asks for your PIN or fingerprint when you open it, and after a minute away.</span></div>
      <div class="card"><div class="row between"><div class="col"><h2>Fingerprint</h2><span class="note">${can ? (fp ? 'Added. Your PIN still works as a backup.' : 'Not added yet.') : 'Needs the secure web address. See the README.'}</span></div>${fp ? '<span class="pill green">On</span>' : ''}</div>
        ${can ? `<button class="btn ghost" id="fp">${fp ? 'Remove fingerprint' : 'Add fingerprint'}</button>` : ''}</div>
      <div class="card"><h2>Turn the lock off</h2>${pinField('offpin', 'Enter your PIN')}<button class="btn danger" id="off">Turn off lock</button></div>`
    : `
      <div class="card"><h2>Choose a PIN</h2><span class="note">4 to 6 digits. You can add your fingerprint afterwards.</span>${pinField('p1', 'PIN')}${pinField('p2', 'Repeat PIN')}<button class="btn" id="on">Turn on lock</button></div>`}
    <p class="note">The lock keeps people out of the app screen. It does not encrypt the data stored on the phone.</p>`,
  bind(root) {
    const again = () => { render(true); };
    const on_ = $('#on', root);
    if (on_) on_.addEventListener('click', async () => {
      const a = $('#p1', root).value, b = $('#p2', root).value;
      if (!/^\d{4,6}$/.test(a)) return toast('Use 4 to 6 digits');
      if (a !== b) return toast('The two PINs differ');
      await lock.setPin(a); toast('Lock is on'); again();
    });
    const fp_ = $('#fp', root);
    if (fp_) fp_.addEventListener('click', async () => {
      try {
        if (await lock.hasFingerprint()) await lock.removeFingerprint(); else await lock.enrollFingerprint();
        again();
      } catch (e) { toast('Could not set up the fingerprint'); }
    });
    const off = $('#off', root);
    if (off) off.addEventListener('click', async () => {
      if (!(await lock.checkPin($('#offpin', root).value))) return toast('Wrong PIN');
      await lock.turnOff(); toast('Lock is off'); again();
    });
  } };
}

/* ---------- Lock screen ---------- */
let locked = false;
function showLock() {
  if (locked) return new Promise(() => {});
  locked = true;
  return new Promise(async resolve => {
    const box = $('#lock'), cfg = await lock.config(), len = cfg.len || 4, hasFp = await lock.hasFingerprint();
    let pin = '', fails = 0, wait = false, msg = '';
    const unlock = () => { box.hidden = true; box.innerHTML = ''; locked = false; resolve(); };
    const tryFp = async () => { try { if (await lock.unlockWithFingerprint()) unlock(); } catch { /* cancelled */ } };
    const draw = () => {
      box.hidden = false;
      box.innerHTML = `
        <h1>Life Tracker</h1>
        ${hasFp ? `<button class="fp" id="fpb" aria-label="Use fingerprint">${svg(ICON.fp, 44, 1.6)}</button>` : ''}
        <div class="sub" id="msg" style="min-height:18px;color:${msg ? 'var(--red)' : 'var(--grey)'}">${msg || 'Enter your PIN'}</div>
        <div class="dots">${Array.from({ length: len }, (_, i) => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('')}</div>
        <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button type="button" data-k="${k}" aria-label="${k === '⌫' ? 'Delete' : k}">${k}</button>`).join('')}</div>`;
      const fpb = $('#fpb', box); if (fpb) fpb.addEventListener('click', tryFp);
      $$('.pad button', box).forEach(b => b.addEventListener('click', async () => {
        if (wait) return;
        const k = b.dataset.k;
        if (k === '⌫') pin = pin.slice(0, -1); else if (pin.length < len) pin += k;
        msg = ''; draw();
        if (pin.length === len) {
          if (await lock.checkPin(pin)) return unlock();
          pin = ''; fails++; msg = 'Wrong PIN';
          if (fails >= 5) { wait = true; msg = 'Too many tries. Wait 30 seconds.'; setTimeout(() => { wait = false; fails = 0; msg = ''; draw(); }, 30000); }
          draw();
        }
      }));
    };
    draw();
    if (hasFp) tryFp();
  });
}

/* ---------- router ---------- */
const ROUTES = { home: Home, food: Food, hub: Hub, cycle: (x, y) => cy.screen(x, y), elec: a => el.screen(a), rooms: Rooms, cars: () => Hub('cars'), expenses: Expenses, spend: Spend, more: More, m: (k, id, x) => k === 'notes' ? nt.screen(id, x) : rec.screen(k, id, x), grades: (a, b) => gr.screen(a, b), hours: (a, b, c) => hr.screen(a, b, c), medical: (a, b, c) => md.screen(a, b, c), shop: (a, b) => sh.screen(a, b), import: ImportScreen, period: Period, categories: Categories, stores: Stores, backup: Backup, lock: LockSettings, games: Games, mc: (a, b) => mc.screen(a, b), kitchen: a => kt.screen(a) };
const TABS = [['home', 'Home', 'home'], ['expenses', 'Spend', 'spend'], ['hours', 'Work', 'clock'], ['games', 'Games', 'games'], ['more', 'More', 'more']];
const TAB_OF = { home: 'home', expenses: 'expenses', spend: 'expenses', hours: 'hours', games: 'games', mc: 'games' };
async function render(keepScroll) {
  const [name, arg, arg2, arg3] = (location.hash.slice(2) || 'home').split('/');
  const fn = ROUTES[name] || Home;
  let view = $('#view'); const top = view.scrollTop;
  const s = await fn(arg, arg2, arg3);
  const fresh = view.cloneNode(false); view.replaceWith(fresh); view = fresh;  // a clean element, so old click handlers are dropped
  view.innerHTML = s.html;
  if (s.bind) s.bind(view);
  view.scrollTop = keepScroll === true ? top : 0;
  const cur = name === 'hub' ? 'more' : name === 'm' ? ({ games: 'games' }[(rec.MODS[arg] || {}).hub] || 'more') : (TAB_OF[name] || 'more');
  $('#nav').innerHTML = TABS.map(([h, l, i]) => `<a href="#/${h}" ${h === cur ? 'aria-current="page"' : ''}>${svg(ICON[i])}${l}</a>`).join('');
}

/* ---------- back to top arrow ---------- */
(function () {
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'totop'; b.hidden = true; b.setAttribute('aria-label', 'Back to top');
  b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  b.addEventListener('click', () => { const v = document.getElementById('view'); if (v) v.scrollTo({ top: 0, behavior: 'smooth' }); });
  document.body.appendChild(b);
  document.addEventListener('scroll', e => { if (e.target && e.target.id === 'view') b.hidden = e.target.scrollTop < 500; }, true);
  window.addEventListener('hashchange', () => { b.hidden = true; });
})();

/* ---------- start ---------- */
(async function start() {
  const RC = { esc, svg, ICON, toast, MON, today, shrink,
    stores: async () => { const c = {}; (await expenses()).forEach(e => { c[e.store] = (c[e.store] || 0) + 1; }); const seen = new Set(Object.keys(c).map(x => x.toLowerCase())); return [...Object.keys(c).sort((p, q) => p.localeCompare(q)), ...EXTRA.filter(x => !seen.has(x.toLowerCase()))].sort((p, q) => p.localeCompare(q)); },
    addStore: async name => { const n = String(name).trim(), l = n.toLowerCase(); if (!n || EXTRA.some(x => x.toLowerCase() === l) || (await expenses()).some(e => e.store.toLowerCase() === l)) return; EXTRA.push(n); await db.setSetting('extraStores', EXTRA); } };
  RC.addSpend = async o => {
    const all = await db.getAll('expenses'), car = String(o.car || '').trim(), words = car.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    const hit = c => /maint/i.test(c) && (c.toLowerCase().includes(car.toLowerCase()) || words.some(w => c.toLowerCase().includes(w)));
    let cat = CATS.find(hit) || all.map(e => e.category).find(hit);
    if (!cat) { cat = car ? car + ' maintenance' : 'Car maintenance'; }
    if (!CATS.includes(cat)) { CATS.push(cat); await saveCats(); }
    await db.add('expenses', { amount: Math.round(o.amount * 100) / 100, store: o.store, category: cat, date: o.date, note: '', receiptId: null, created: Date.now() });
    return cat;
  };
  rec.init(RC);
  el.init({ esc, svg, ICON, db, toast, render, stores: RC.stores, addExpense: async (amount, note) => {
    const store = (await db.getSetting('elecStore', 'Electricity (prepaid)')) || 'Electricity (prepaid)', all = await db.getAll('expenses');
    let cat = rememberedCat(all, store) || (CATS.find(c => /utilit|electric|home/i.test(c)) || 'Home');
    if (!CATS.includes(cat) && !all.some(e => e.category === cat)) { CATS.push(cat); await saveCats(); }
    const d = new Date(), date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    await db.add('expenses', { amount: Math.round(amount * 100) / 100, store, category: cat, date, note, receiptId: null, created: Date.now() });
    await db.setSetting('lastDate', { date, at: Date.now() });
  } });
  sh.init({ esc, svg, ICON, db, toast, render, stores: RC.stores, addStore: RC.addStore });
  mc.init({ esc, svg, ICON, db });
  kt.init({ esc, svg, ICON });
  nt.init({ esc, svg, ICON, db, toast, today, shrink });
  hr.init({ esc, svg, ICON, db, toast, today, render });
  cy.init({ esc, svg, ICON, db, toast, today, render });
  md.init({ esc, svg, ICON, db, toast, today, render, money });
  gr.init({ esc, svg, ICON, toast, MON, today, shrink, render: k => render(k) });
  if ('serviceWorker' in navigator) {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); });  // a new version just took over
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  CATS = await db.getSetting('cats', CATS);
  await loadPeriods();
  watchDates();
  if (await lock.isEnabled()) await showLock();
  window.addEventListener('hashchange', () => render());
  render();
  let away = 0;
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) away = Date.now();
    else if (away && Date.now() - away > 60000 && await lock.isEnabled()) { await showLock(); }
  });
})();

/* Number boxes: stop the keyboard from adding a space after "." and tidy commas */
(function numFix() {
  const sel = 'input[inputmode="decimal"],input[inputmode="numeric"]';
  const prep = r => r.querySelectorAll && r.querySelectorAll(sel).forEach(i => { i.setAttribute('autocomplete', 'off'); i.setAttribute('autocorrect', 'off'); i.setAttribute('autocapitalize', 'off'); i.setAttribute('spellcheck', 'false'); });
  document.addEventListener('input', e => {
    const i = e.target; if (!i.matches || !i.matches(sel) || e.isComposing) return;
    const v = i.value, c = v.replace(/[\s ]+/g, '').replace(/,/g, '.');
    if (c !== v) { const p = i.selectionStart - (v.length - c.length); i.value = c; try { i.setSelectionRange(Math.max(0, p), Math.max(0, p)); } catch (x) {} }
  }, true);
  document.addEventListener('focusin', e => { if (e.target.matches && e.target.matches(sel)) prep(e.target.parentNode || document); }, true);
  new MutationObserver(() => prep(document)).observe(document.body, { childList: true, subtree: true });
  prep(document);
})();

/* After a pull-to-refresh the page can be left scrolled, which pushes the bottom bar out of view */
window.addEventListener('pageshow', () => window.scrollTo(0, 0));
window.addEventListener('load', () => window.scrollTo(0, 0));
window.addEventListener('resize', () => { if (window.scrollY) window.scrollTo(0, 0); });

/* Pull down at the top of a screen to refresh, with a visible spinner */
(function pullRefresh() {
  const ind = document.createElement('div'); ind.id = 'ptr'; ind.innerHTML = '<i></i>'; document.body.appendChild(ind);
  let y0 = null;
  const view = () => document.querySelector('#view');
  const idle = () => { ind.classList.remove('on', 'ready', 'spin'); ind.style.transform = ''; };
  document.addEventListener('touchstart', e => {
    const v = view();
    y0 = (v && v.scrollTop <= 0 && e.touches.length === 1 && !v.querySelector('#form, #ne, #imp') && !document.querySelector('#lockscreen, .lock')) ? e.touches[0].clientY : null;
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (y0 == null) return;
    const dy = e.touches[0].clientY - y0;
    if (dy <= 8) { idle(); return; }
    const p = Math.min(dy * 0.5, 90);
    ind.classList.add('on'); ind.classList.toggle('ready', p >= 60);
    ind.style.transform = `translate(-50%, ${p - 30}px) rotate(${dy * 3}deg)`;
  }, { passive: true });
  document.addEventListener('touchend', () => {
    if (y0 == null) return;
    const go = ind.classList.contains('ready'); y0 = null;
    if (!go) { idle(); return; }
    ind.classList.add('spin'); ind.style.transform = 'translate(-50%, 30px)';
    try { navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {}); } catch (x) {}
    setTimeout(() => location.reload(), 700);
  });
})();
