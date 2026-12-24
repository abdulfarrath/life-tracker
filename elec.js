// NMBM prepaid electricity calculator: rand to units and units to rand, using the inclining block tariff.
import { tabsBar, bindPanes } from './ui.js';
let H, TAB = 'r2u';
export const init = h => { H = h; };
const back = (href, label) => `<a class="back" href="${href}">${H.svg(H.ICON.back, 18, 2)} ${label}</a>`;
const VATP = 15;
export const DEFAULT = {
  name: 'Nelson Mandela Bay domestic prepaid', year: '2026/27', asAt: '2026-09-14', vat: 'incl', basic: 0,
  blocks: [{ upto: 300, rate: 3.36 }, { upto: 500, rate: 3.98 }, { upto: null, rate: 4.41 }],
  source: 'NERSA approved the reinstated inclining block tariff in September 2026, effective 1 July 2026.',
};
const load = async () => { const t = await H.db.getSetting('elecTariff', null); return t && t.blocks && t.blocks.length ? t : DEFAULT; };
const r2 = n => Math.round(n * 100) / 100;
const money = n => 'R ' + (Number(n) || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const kwh = n => (Math.round(n * 10) / 10).toFixed(1).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const eff = (t, b) => b.rate * (t.vat === 'excl' ? 1 + VATP / 100 : 1);   // rand per unit as you pay it
const prevCap = (t, i) => (i === 0 ? 0 : t.blocks[i - 1].upto);

/* Spend `rand` (after any fixed charge) starting from `used` units already bought this month. */
export function randToUnits(t, rand, used = 0) {
  let left = rand, pos = used; const rows = [];
  t.blocks.forEach((b, i) => {
    const lo = Math.max(pos, prevCap(t, i)), cap = b.upto == null ? Infinity : b.upto, room = cap - lo, rate = eff(t, b);
    if (left <= 0 || room <= 0) return;
    const cost = room * rate, take = cost <= left ? room : left / rate, paid = cost <= left ? cost : left;
    rows.push({ i, rate, from: lo, units: take, rand: paid }); left -= paid; pos = lo + take;
  });
  return { rows, units: rows.reduce((s, r) => s + r.units, 0), rand: rows.reduce((s, r) => s + r.rand, 0) };
}
export function unitsToRand(t, units, used = 0) {
  let left = units, pos = used; const rows = [];
  t.blocks.forEach((b, i) => {
    const lo = Math.max(pos, prevCap(t, i)), cap = b.upto == null ? Infinity : b.upto, room = cap - lo, rate = eff(t, b);
    if (left <= 0 || room <= 0) return;
    const take = Math.min(room, left); rows.push({ i, rate, from: lo, units: take, rand: take * rate }); left -= take; pos = lo + take;
  });
  return { rows, units: rows.reduce((s, r) => s + r.units, 0), rand: rows.reduce((s, r) => s + r.rand, 0) };
}
const lbl = (t, i) => { const b = t.blocks[i], lo = prevCap(t, i); return b.upto == null ? `Above ${lo} kWh` : `${i === 0 ? 'First ' + b.upto : lo + 1 + ' to ' + b.upto} kWh`; };
const noteOf = (t, res, fixed, total) => ['Prepaid electricity: ' + kwh(res.units) + ' kWh for ' + money(total), ...res.rows.map(r => `${lbl(t, r.i)}: ${kwh(r.units)} kWh at ${money(r.rate)} = ${money(r.rand)}`), ...(fixed ? ['Fixed charge: ' + money(fixed)] : [])].join('\n');
const addBtn = total => `<button type="button" class="btn" id="addsp" data-amt="${r2(total)}">Add ${money(total)} to spend</button>`;
const table = (t, res, fixed) => `<div class="list">${res.rows.map(r => `<div class="item"><span class="col" style="flex:1"><span class="t">${H.esc(lbl(t, r.i))}</span><span class="s">at ${money(r.rate)} per unit</span></span><span class="col" style="align-items:flex-end"><span class="t">${kwh(r.units)} kWh</span><span class="s">${money(r.rand)}</span></span></div>`).join('')}${fixed ? `<div class="item"><span class="col" style="flex:1"><span class="t">Fixed charge</span></span><span class="t">${money(fixed)}</span></div>` : ''}</div>`;

async function calc() {
  const t = await load(), store = await H.db.getSetting('elecStore', 'Electricity (prepaid)'), stores = await H.stores();
  return { html: `${back('#/more', 'More')}<div class="head"><div class="col"><span class="sub">${H.esc(t.name)}</span><h1>Electricity units</h1></div></div>
    ${tabsBar([['r2u', 'Rand to units'], ['u2r', 'Units to rand']], TAB)}
    <div class="card" style="gap:10px"><label class="f">Units already bought this month (kWh)<input type="text" inputmode="decimal" id="used" placeholder="0" autocomplete="off"></label>
      <span class="note">The blocks start again every month, so units you bought earlier this month use up the cheaper blocks first. Leave it empty if this is your first purchase of the month.</span></div>
    <div data-p="r2u" class="col" style="gap:12px"><label class="f">Amount to spend (Rand)<input type="text" inputmode="decimal" id="rand" placeholder="e.g. 500" autocomplete="off"></label><div id="o1" class="col" style="gap:10px"></div></div>
    <div data-p="u2r" class="col" style="gap:12px"><label class="f">Units wanted (kWh)<input type="text" inputmode="decimal" id="units" placeholder="e.g. 200" autocomplete="off"></label><div id="o2" class="col" style="gap:10px"></div></div>
    <div class="card"><span class="sub">Tariff used</span><span class="s">${t.blocks.map((b, i) => `${esc2(lbl(t, i))}: ${money(eff(t, b))}`).join('<br>')}</span>
      <span class="note">${t.vat === 'excl' ? 'Rates include 15% VAT, added to the tariff.' : 'Rates are as you pay them (VAT included).'}${t.basic ? ' Fixed charge ' + money(t.basic) + ' per month.' : ''} ${H.esc(t.year)}, checked ${H.esc(t.asAt)}.</span>
      <a class="btn ghost" href="#/elec/tariff">Check or update tariffs</a></div>
    <div class="card" style="gap:8px"><label class="f">Store used when you add a purchase to Spend<input type="text" id="est" list="estl" value="${H.esc(store)}" placeholder="e.g. NMBM, or the shop you buy from" autocomplete="off"></label><datalist id="estl">${stores.map(x => `<option value="${H.esc(x)}">`).join('')}</datalist><span class="note">Pick one of your stores from the list, or type the name you want.</span></div>
    <span class="note">An estimate for planning. Your vending machine's final units can differ slightly because of rounding and any arrears or fixed charges.</span>`,
  bind(root) {
    const $ = s => root.querySelector(s), n = s => { const v = parseFloat(String($(s).value).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(v) && v > 0 ? v : 0; };
    const used = () => n('#used');
    const one = () => {
      const r = n('#rand'), o = $('#o1'); if (!r) { o.innerHTML = ''; return; }
      const fix = Math.min(t.basic || 0, r), res = randToUnits(t, r - fix, used());
      o.innerHTML = `<div class="card"><span class="sub">You get</span><span class="big">${kwh(res.units)} kWh</span><span class="s">for ${money(r)}${fix ? ' (after the ' + money(fix) + ' fixed charge)' : ''}, average ${res.units ? money(res.rand / res.units) : 'R 0.00'} per unit</span></div>${table(t, res, fix)}${addBtn(r)}`;
      LASTADD = { amount: r, note: noteOf(t, res, fix, r) };
    };
    const two = () => {
      const u = n('#units'), o = $('#o2'); if (!u) { o.innerHTML = ''; return; }
      const res = unitsToRand(t, u, used()), fix = t.basic || 0;
      o.innerHTML = `<div class="card"><span class="sub">You pay</span><span class="big">${money(res.rand + fix)}</span><span class="s">for ${kwh(u)} kWh${fix ? ', including the ' + money(fix) + ' fixed charge' : ''}, average ${money(res.rand / u)} per unit</span></div>${table(t, res, fix)}${addBtn(res.rand + fix)}`;
      LASTADD = { amount: res.rand + fix, note: noteOf(t, res, fix, res.rand + fix) };
    };
    $('#est').addEventListener('change', async () => { const v = $('#est').value.trim() || 'Electricity (prepaid)'; $('#est').value = v; await H.db.setSetting('elecStore', v); H.toast('Store saved'); });
    const t = TARIFF;
    root.addEventListener('click', async e => {
      const b = e.target.closest('#addsp'); if (!b || b.disabled || !LASTADD) return;
      b.disabled = true; await H.addExpense(LASTADD.amount, LASTADD.note); b.textContent = 'Added to spend'; H.toast('Added to spend. You can edit it in Spend.');
    }); root.querySelectorAll('#rand,#units,#used').forEach(el => el.addEventListener('input', () => { one(); two(); }));
    bindPanes(root, TAB, k => { TAB = k; });
  } };
}
let TARIFF = DEFAULT, LASTADD = null;
const esc2 = s => H.esc(s);

async function tariff() {
  const t = await load();
  const rowsHtml = t.blocks.map((b, i) => `<div class="row" style="gap:8px;align-items:center"><span style="width:84px;flex:none" class="s">${i === 0 ? 'First' : 'Up to'}</span><input type="text" inputmode="decimal" data-up="${i}" value="${b.upto == null ? '' : b.upto}" placeholder="${b.upto == null ? 'rest' : ''}" ${b.upto == null ? 'disabled' : ''} style="flex:1;min-width:0" aria-label="Block ${i + 1} limit in kWh"><span class="s">kWh at R</span><input type="text" inputmode="decimal" data-rt="${i}" value="${b.rate}" style="flex:1;min-width:0" aria-label="Block ${i + 1} rate per kWh"></div>`).join('');
  return { html: `${back('#/elec', 'Electricity units')}<h1>Tariffs</h1>
    <div class="card"><span class="sub">Current tariff</span><span class="s">${H.esc(t.name)}, ${H.esc(t.year)}, checked ${H.esc(t.asAt)}</span><span class="note">${H.esc(t.source || '')}</span></div>
    <div class="card" style="gap:10px"><h2>Get the latest tariffs</h2><span class="note">The phone cannot read the municipality's website by itself, so tariffs are updated here. Open the official tariff pages, find the domestic prepaid block rates for the new financial year (they change every 1 July) and type them in below.</span>
      <a class="btn ghost" target="_blank" rel="noopener" href="https://www.google.com/search?q=Nelson+Mandela+Bay+Municipality+tariffs+2026%2F27+electricity">Municipality tariff page (search)</a>
      <a class="btn ghost" target="_blank" rel="noopener" href="https://www.google.com/search?q=Nelson+Mandela+Bay+electricity+tariffs+domestic+prepaid+inclining+block">Search for the latest tariffs</a></div>
    <div class="card" style="gap:10px"><h2>Block rates (Rand per kWh)</h2>${rowsHtml}
      <div class="row" style="gap:8px"><button class="btn ghost sm" id="ab" style="flex:1">+ Block</button><button class="btn ghost sm" id="rb" style="flex:1" ${t.blocks.length < 2 ? 'disabled' : ''}>- Block</button></div>
      <label class="f">The rates above<select id="vat"><option value="incl"${t.vat !== 'excl' ? ' selected' : ''}>already include VAT (what you pay)</option><option value="excl"${t.vat === 'excl' ? ' selected' : ''}>exclude VAT (add 15%)</option></select></label>
      <label class="f">Fixed charge per month (Rand, 0 if none)<input type="text" inputmode="decimal" id="bc" value="${t.basic || 0}"></label>
      <label class="f">Financial year<input type="text" id="ty" value="${H.esc(t.year)}"></label>
      <button class="btn" id="sv">Save tariffs</button><button class="btn ghost" id="rs">Reset to built-in tariff</button></div>`,
  bind(root) {
    const $ = s => root.querySelector(s), num = s => parseFloat(String($(s).value).replace(/\s/g, '').replace(',', '.'));
    const grab = () => { const b = t.blocks.map((x, i) => ({ upto: i === t.blocks.length - 1 ? null : num(`[data-up="${i}"]`), rate: num(`[data-rt="${i}"]`) })); return b; };
    const reshow = async () => { await H.render(); };
    $('#ab').addEventListener('click', async () => { const b = grab(); const last = b.pop(); b.push({ upto: (b.length ? b[b.length - 1].upto : 0) + 100, rate: last.rate }); b.push({ upto: null, rate: last.rate }); await H.db.setSetting('elecTariff', { ...t, blocks: b }); reshow(); });
    $('#rb').addEventListener('click', async () => { const b = grab(); if (b.length < 2) return; const last = b.pop(); b.pop(); b.push({ upto: null, rate: last.rate }); await H.db.setSetting('elecTariff', { ...t, blocks: b }); reshow(); });
    $('#sv').addEventListener('click', async () => {
      const b = grab(); let prev = 0;
      for (let i = 0; i < b.length; i++) { if (!(b[i].rate > 0)) { H.toast('Enter a rate for every block'); return; } if (i < b.length - 1) { if (!(b[i].upto > prev)) { H.toast('Each block limit must be bigger than the one before'); return; } prev = b[i].upto; } }
      const bc = num('#bc') || 0, today = new Date().toISOString().slice(0, 10);
      await H.db.setSetting('elecTariff', { ...t, blocks: b, vat: $('#vat').value, basic: bc >= 0 ? bc : 0, year: $('#ty').value.trim() || t.year, asAt: today, source: 'Entered by you on ' + today + '.' });
      H.toast('Tariffs saved'); location.hash = '#/elec';
    });
    $('#rs').addEventListener('click', async () => { if (!confirm('Go back to the tariff built into the app?')) return; await H.db.setSetting('elecTariff', null); H.toast('Reset'); reshow(); });
  } };
}
export async function screen(a) { TARIFF = await load(); return a === 'tariff' ? tariff() : calc(); }
