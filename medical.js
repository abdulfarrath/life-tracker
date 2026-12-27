// Medical: medical aid claims, medical savings and the yearly wellness day.
import { readFile, parseDate, parseAmount, headerIndex } from './importer.js';
import { tabsBar, bindPanes } from './ui.js';
let H;
export const init = h => { H = h; };
const pad = n => String(n).padStart(2, '0');
const dmy = s => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '');
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
const R = n => H.money(n, true);
const back = (href, label) => `<a class="back" href="${href}">${H.svg(H.ICON.back, 18, 2)} ${label}</a>`;
const num = v => { const s = String(v ?? '').trim(); if (!s || s === '-') return 0; const n = parseAmount(s); return Number.isFinite(n) ? n : 0; };
const txt = v => (v == null ? '' : String(v));
const load = async mod => (await H.db.getAll('records')).filter(r => r.mod === mod);
const SAVE_MONTHLY = 600;

/* ---------- wellness questions (as in your Excel) ---------- */
export const SCREEN = {
  Hypertension: ['Dizziness', 'Blurred vision', 'Family history', 'Diabetes', 'Kidney disease', 'Stroke', 'Substance abuse', 'Heart problem'],
  Diabetes: ['Weight loss', 'Excessive thirst', 'Dizziness', 'Tiredness', 'Frequent urination', 'Blurred vision', 'Family history', 'Hypertension', 'Referred'],
  Mental: ['Depressed mood most of the time', 'Loss of interest or pleasure in activities', 'Decreased energy or increased fatigue', 'Reduced self-esteem and self-confidence', 'Ideas of guilt and unworthiness', 'Disturbed sleep', 'Decreased appetite', 'Feeling tense', 'Nervous', 'Worrying a lot', 'Sudden fear, no obvious cause', 'Referred'],
  Prostate: ['Over 40', 'Family history', 'High fat intake', 'Obesity', 'Lack of physical activity', 'Difficulty passing urine', 'Slow stream, often with dribbling at the end', 'Inability to start or stop the flow of urine', 'Frequent need to pass urine, especially at night', 'Inability to pass urine', 'Lower back pain', 'Blood in the urine or semen', 'Painful ejaculation', 'Erectile dysfunction', 'Weight loss', 'Referred'],
  STI: ['Genital discharge', 'Genital ulcers', 'STI in last 8 weeks'],
  TB: ['Cough of 24 hours or more', 'Weight loss', 'Night sweats', 'Fever'],
  HIV: ['Tested in last 3 months', 'More than 1 sexual partner', 'Partner has more than 1 sexual partner', 'Any sex without a condom in last 3 months', 'Share needles or blades'],
};
const SLABEL = { Hypertension: 'Hypertension', Diabetes: 'Diabetes', Mental: 'Mental health', Prostate: 'Prostate', STI: 'STI', TB: 'TB', HIV: 'HIV risk' };
const squash = s => String(s ?? '').toLowerCase().replace(/ejculation/g, 'ejaculation').replace(/disfunction/g, 'dysfunction').replace(/[^a-z]/g, '');
const canon = (g, q) => (SCREEN[g] || []).find(x => squash(x) === squash(q)) || (SCREEN[g] || []).find(x => squash(x).startsWith(squash(q).slice(0, 10)) && squash(q).length >= 10) || String(q).trim();
const isYes = v => /^(yes|y|true|x|1|✓|✔|ja)$/i.test(String(v ?? '').trim());
const bmiOf = (w, h) => (w > 0 && h > 0 ? Math.round(w / ((h / 100) ** 2) * 10) / 10 : 0);
const bmiText = b => (!b ? '' : b < 18.5 ? 'underweight' : b < 25 ? 'healthy' : b < 30 ? 'overweight' : 'obese');

/* ---------- hub ---------- */
async function hub() {
  const claims = await load('medclaim'), sv = await load('medsave'), wl = await load('wellness'), yr = H.today().slice(0, 4);
  const appr = claims.filter(c => c.date.startsWith(yr)).reduce((n, c) => n + (+c.approved || 0), 0);
  const bal = balance(sv), last = wl.sort((a, b) => b.age - a.age)[0];
  const it = (href, t, s) => `<a class="item" href="${href}"><span class="col" style="flex:1;min-width:0"><span class="t">${t}</span><span class="s">${s}</span></span>${H.svg(H.ICON.chev, 20, 2)}</a>`;
  return { html: `${back('#/more', 'More')}<h1>Medical</h1>
    <div class="tiles"><a class="tile" href="#/medical/savings"><span class="t">${R(bal)}</span><span class="s">Medical savings balance</span></a><a class="tile" href="#/medical/claims"><span class="t">${R(appr)}</span><span class="s">Claims approved in ${yr}</span></a></div>
    <div class="list">
    ${it('#/medical/claims', 'Medical aid claims', `${claims.length} saved${claims.length ? ', approved this year ' + R(appr) : ''}`)}
    ${it('#/medical/savings', 'Medical savings', `Balance ${R(bal)}`)}
    ${it('#/cycle', 'MC Tracker', 'Cycle log and fertile days, password protected')}
    ${it('#/medical/wellness', 'Wellness day', last ? `${wl.length} saved, last at age ${last.age}` : 'Yearly checkups at work')}</div>
    <span class="note">Medical savings are not part of your budget, so they are kept out of Expenses.</span>` };
}
export async function homeStats() { const sv = await load('medsave'), cl = await load('medclaim'), yr = H.today().slice(0, 4); return { bal: balance(sv), has: sv.length > 0, claims: cl.filter(c => c.date.startsWith(yr)).reduce((n, c) => n + (+c.approved || 0), 0) }; }
export async function counts() { const l = await H.db.getAll('records'); return l.filter(r => ['medclaim', 'medsave', 'wellness'].includes(r.mod)).length; }

/* ---------- claims ---------- */
let CY = 'all', CO = 'all', CQ = '';
async function claims() {
  const l = await load('medclaim');
  const years = [...new Set(l.map(c => c.date.slice(0, 4)))].sort().reverse();
  if (CY !== 'all' && !years.includes(CY)) CY = 'all';
  return { html: `<div class="head"><div class="col"><span class="sub">${l.length} saved</span><h1>Medical aid claims</h1></div><a class="fab" href="#/medical/claim/new" aria-label="Add claim">${H.svg(H.ICON.plus, 22, 2)}</a></div>
    ${back('#/more', 'More')}
    ${MT('claims')}
    <div class="row" style="gap:10px"><label class="f" style="flex:1;min-width:0">Year<select id="cy"><option value="all">All years</option>${years.map(y => `<option${y === CY ? ' selected' : ''}>${y}</option>`).join('')}</select></label>
      <label class="f" style="flex:1;min-width:0">Show<select id="co"><option value="all"${CO === 'all' ? ' selected' : ''}>Everything</option><option value="otc"${CO === 'otc' ? ' selected' : ''}>OTC only</option><option value="no"${CO === 'no' ? ' selected' : ''}>Not OTC</option></select></label></div>
    ${l.length > 5 ? `<input type="search" id="cq" placeholder="Search practice" value="${H.esc(CQ)}" autocomplete="off">` : ''}
    <div class="card" id="cs"></div><div id="cl"></div>
    <a class="item" href="#/medical/import/claims"><span class="col" style="flex:1"><span class="t">Import claims</span><span class="s">Bring in your Excel list</span></span>${H.svg(H.ICON.chev, 20, 2)}</a>`,
  bind(root) {
    const draw = () => {
      const q = CQ.trim().toLowerCase();
      const f = l.filter(c => (CY === 'all' || c.date.startsWith(CY)) && (CO === 'all' || (CO === 'otc') === !!c.otc) && (!q || (c.practice || '').toLowerCase().includes(q))).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
      const t = f.reduce((o, c) => ({ a: o.a + (+c.amount || 0), r: o.r + (+c.rejected || 0), d: o.d + (+c.discount || 0), p: o.p + (+c.approved || 0) }), { a: 0, r: 0, d: 0, p: 0 });
      root.querySelector('#cs').innerHTML = `<span class="sub">Approved${CY === 'all' ? '' : ' in ' + CY}</span><span class="big">${R(t.p)}</span>
        <div class="kv"><span>Claimed</span><b>${R(t.a)}</b></div><div class="kv"><span>Rejected</span><b>${R(t.r)}</b></div><div class="kv"><span>Discount</span><b>${R(t.d)}</b></div><div class="kv"><span>Claims</span><b>${f.length}</b></div>`;
      root.querySelector('#cl').innerHTML = f.length ? `<div class="list">${f.map(c => `<a class="item" href="#/medical/claim/${c.id}"><span class="col" style="flex:1;min-width:0"><span class="t">${H.esc(c.practice || 'Claim')}</span><span class="s">${dmy(c.date)}${+c.rejected ? ', rejected ' + R(c.rejected) : ''}${c.note ? ', ' + H.esc(c.note) : ''}</span></span><span class="col" style="align-items:flex-end;gap:4px"><b>${R(c.approved)}</b>${c.otc ? '<span class="pill">OTC</span>' : ''}</span></a>`).join('')}</div>` : '<div class="list"><div class="empty">No claims to show. Tap + to add one.</div></div>';
    };
    draw();
    root.querySelector('#cy').addEventListener('change', e => { CY = e.target.value; draw(); });
    root.querySelector('#co').addEventListener('change', e => { CO = e.target.value; draw(); });
    const q = root.querySelector('#cq'); if (q) q.addEventListener('input', () => { CQ = q.value; draw(); });
  } };
}

const nv = v => (v === '' || v == null || v === 0 ? '' : String(r2(v)));
async function claimForm(id) {
  const { esc } = H, all = await load('medclaim'), ex = id === 'new' ? null : all.find(r => r.id === +id);
  if (id !== 'new' && !ex) return { html: '<h1>Not found</h1>' + back('#/medical/claims', 'Claims') };
  const v = ex ? { ...ex } : { date: H.today(), practice: '', amount: '', rejected: '', discount: '', approved: '', otc: false, note: '' };
  const pr = [...new Set(all.map(r => r.practice).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const f = (i, l, val, extra = '') => `<label class="f">${l}<input type="text" inputmode="decimal" id="${i}" value="${esc(nv(val))}" placeholder="0.00" autocomplete="off" ${extra}></label>`;
  return { html: `${back('#/medical/claims', 'Claims')}<h1>${ex ? 'Edit claim' : 'Add claim'}</h1><div class="col" style="gap:14px">
    <label class="f">Date<input type="date" id="cd" value="${esc(v.date)}"></label>
    <label class="f">Practice or pharmacy<input type="text" id="cp" list="pl" value="${esc(v.practice)}" autocomplete="off" placeholder="Clicks, Dischem, Dr..."></label><datalist id="pl">${pr.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
    ${f('ca', 'Amount claimed', v.amount)}${f('cr', 'Rejected', v.rejected)}${f('cx', 'Discount', v.discount)}${f('cv', 'Approved', v.approved)}
    <span class="note" id="cn">Approved is worked out for you (amount minus rejected and discount). Type over it if the statement says otherwise.</span>
    <label class="f">Over the counter (OTC)<select id="co"><option value="no"${v.otc ? '' : ' selected'}>No</option><option value="yes"${v.otc ? ' selected' : ''}>Yes</option></select></label>
    <label class="f">Notes (optional)<input type="text" id="cm" value="${esc(v.note || '')}" autocomplete="off"></label>
    <button class="btn big" id="sv">Save</button>${ex ? '<button class="btn danger" id="del">Delete</button>' : ''}</div>`,
  bind(root) {
    const $ = s => root.querySelector(s); let manual = !!(ex && ex.approved !== '' && r2(ex.approved) !== r2((+ex.amount || 0) - (+ex.rejected || 0) - (+ex.discount || 0)));
    const calc = () => { if (manual) return; const a = $('#ca').value.trim() ? num($('#ca').value) : null; $('#cv').value = a == null ? '' : String(r2(a - num($('#cr').value) - num($('#cx').value))); };
    ['#ca', '#cr', '#cx'].forEach(s => $(s).addEventListener('input', calc));
    $('#cv').addEventListener('input', () => { manual = $('#cv').value.trim() !== ''; });
    if (!ex) calc();
    $('#sv').addEventListener('click', async () => {
      const date = $('#cd').value, a = num($('#ca').value);
      if (!date) { H.toast('Choose the date'); return; }
      if (!(a > 0)) { H.toast('Enter the amount claimed'); return; }
      const rj = num($('#cr').value), dc = num($('#cx').value), ap = $('#cv').value.trim() ? num($('#cv').value) : r2(a - rj - dc);
      const o = { mod: 'medclaim', date, practice: $('#cp').value.trim(), amount: r2(a), rejected: r2(rj), discount: r2(dc), approved: r2(ap), otc: $('#co').value === 'yes', note: $('#cm').value.trim(), updated: Date.now() };
      if (ex) await H.db.put('records', { ...ex, ...o }); else await H.db.add('records', { ...o, created: Date.now() });
      H.toast('Saved'); location.hash = '#/medical/claims';
    });
    const d = $('#del'); if (d) d.addEventListener('click', async () => { if (!confirm('Delete this claim?')) return; await H.db.del('records', ex.id); location.hash = '#/medical/claims'; });
  } };
}

/* ---------- medical savings ---------- */
const balance = l => r2(l.reduce((n, r) => n + (r.kind === 'Expense' ? -(+r.amount || 0) : (+r.amount || 0)), 0));
async function savings() {
  const l = (await load('medsave')).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id), monthly = await H.db.getSetting('medSaveMonthly', SAVE_MONTHLY);
  const today = H.today(), ym = today.slice(0, 7), yr = today.slice(0, 4);
  const have = l.some(r => r.kind === 'Deposit' && r.date.startsWith(ym));
  const sum = (k, y) => r2(l.filter(r => r.kind === k && (!y || r.date.startsWith(y))).reduce((n, r) => n + (+r.amount || 0), 0));
  return { html: `<div class="head"><div class="col"><span class="sub">${l.length} entries</span><h1>Medical savings</h1></div><a class="fab" href="#/medical/saving/new" aria-label="Add entry">${H.svg(H.ICON.plus, 22, 2)}</a></div>
    ${back('#/more', 'More')}
    ${MT('savings')}
    <div class="card"><span class="sub">Balance</span><span class="big" style="color:var(--${balance(l) < 0 ? 'red' : 'green-text'})">${R(balance(l))}</span>
      <div class="kv"><span>Saved in ${yr}</span><b>${R(sum('Deposit', yr) + sum('Opening balance', yr))}</b></div><div class="kv"><span>Spent in ${yr}</span><b>${R(sum('Expense', yr))}</b></div><div class="kv"><span>Spent in total</span><b>${R(sum('Expense'))}</b></div></div>
    <div class="card"><h2>Monthly saving</h2><label class="f">Amount saved each month<input type="text" inputmode="decimal" id="ma" value="${monthly}"></label>
      ${have ? `<span class="pill green" style="align-self:flex-start">${MN[+ym.slice(5) - 1]} saving is added</span>` : `<button class="btn" id="dep">Add ${R(monthly)} for ${MN[+ym.slice(5) - 1]}</button>`}
      <span class="note">Tap the button once a month. To add an earlier month, use + and choose the date.</span></div>
    <div class="col" style="gap:8px"><h2>History</h2>${l.length ? `<div class="list">${l.map(r => `<a class="item" href="#/medical/saving/${r.id}"><span class="col" style="flex:1;min-width:0"><span class="t">${H.esc(r.note || (r.kind === 'Deposit' ? 'Monthly saving' : r.kind))}</span><span class="s">${dmy(r.date)}${r.kind === 'Opening balance' ? ', opening balance' : ''}</span></span><b style="color:var(--${r.kind === 'Expense' ? 'red' : 'green-text'})">${r.kind === 'Expense' ? '-' : '+'}${R(r.amount)}</b></a>`).join('')}</div>` : '<div class="empty">Nothing yet. Add your opening balance with +.</div>'}</div>
    <a class="item" href="#/medical/import/savings"><span class="col" style="flex:1"><span class="t">Import savings history</span><span class="s">Bring in your Excel list</span></span>${H.svg(H.ICON.chev, 20, 2)}</a>`,
  bind(root) {
    const m = root.querySelector('#ma');
    m.addEventListener('change', async () => { const n = num(m.value); if (n > 0) { await H.db.setSetting('medSaveMonthly', n); H.toast('Saved'); H.render(true); } });
    const d = root.querySelector('#dep');
    if (d) d.addEventListener('click', async () => { await H.db.add('records', { mod: 'medsave', kind: 'Deposit', date: today, amount: r2(num(m.value) || monthly), note: 'Monthly saving', created: Date.now(), updated: Date.now() }); H.toast('Added'); H.render(true); });
  } };
}
async function savingForm(id) {
  const { esc } = H, all = await load('medsave'), ex = id === 'new' ? null : all.find(r => r.id === +id);
  if (id !== 'new' && !ex) return { html: '<h1>Not found</h1>' + back('#/medical/savings', 'Savings') };
  const v = ex ? { ...ex } : { kind: 'Expense', date: H.today(), amount: '', note: '' };
  return { html: `${back('#/medical/savings', 'Medical savings')}<h1>${ex ? 'Edit entry' : 'Add entry'}</h1><div class="col" style="gap:14px">
    <label class="f">What is it<select id="sk">${[['Expense', 'Money spent from the savings'], ['Deposit', 'Monthly saving'], ['Opening balance', 'Opening balance']].map(([k, l]) => `<option value="${k}"${k === v.kind ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="f">Date<input type="date" id="sd" value="${esc(v.date)}"></label>
    <label class="f">Amount<input type="text" inputmode="decimal" id="sa" value="${esc(nv(v.amount))}" placeholder="0.00" autocomplete="off"></label>
    <label class="f">What was it for (optional)<input type="text" id="sn" value="${esc(v.note || '')}" autocomplete="off" placeholder="Dentist, glasses, medicine..."></label>
    <button class="btn big" id="sv">Save</button>${ex ? '<button class="btn danger" id="del">Delete</button>' : ''}</div>`,
  bind(root) {
    const $ = s => root.querySelector(s);
    $('#sv').addEventListener('click', async () => {
      const a = num($('#sa').value), date = $('#sd').value;
      if (!date) { H.toast('Choose the date'); return; }
      if (!(a > 0)) { H.toast('Enter the amount'); return; }
      const o = { mod: 'medsave', kind: $('#sk').value, date, amount: r2(a), note: $('#sn').value.trim(), updated: Date.now() };
      if (ex) await H.db.put('records', { ...ex, ...o }); else await H.db.add('records', { ...o, created: Date.now() });
      H.toast('Saved'); location.hash = '#/medical/savings';
    });
    const d = $('#del'); if (d) d.addEventListener('click', async () => { if (!confirm('Delete this entry?')) return; await H.db.del('records', ex.id); location.hash = '#/medical/savings'; });
  } };
}

/* ---------- wellness day ---------- */
const MEAS = [['weight', 'Weight (kg)'], ['height', 'Height (cm)'], ['bmi', 'BMI'], ['sugar', 'Sugar (mmol/L)'], ['bp', 'Blood pressure'], ['pulse', 'Pulse (bpm)'], ['chol', 'Cholesterol (mmol/L)']];
const flagged = w => Object.values(w.yes || {}).reduce((n, a) => n + a.filter(q => q !== 'Referred').length, 0);
let WG = 'weight', WTAB = 'graph';
const MT = a => tabsBar([['claims', 'Claims', '#/medical/claims'], ['savings', 'Savings', '#/medical/savings'], ['wellness', 'Wellness', '#/medical/wellness']], a);
const GRAPHS = [['weight', 'Weight (kg)'], ['bmi', 'BMI'], ['sugar', 'Sugar (mmol/L)'], ['chol', 'Cholesterol (mmol/L)'], ['pulse', 'Pulse (bpm)'], ['bp', 'Blood pressure']];
/* simple line chart: age along the bottom, the chosen result up the side */
function lineChart(l, k) {
  const val = w => (k === 'bmi' ? (+w.bmi || bmiOf(+w.weight, +w.height)) : +w[k]) || null;
  const series = k === 'bp'
    ? [['Top number', 'var(--red)', l.map(w => { const m = String(w.bp || '').match(/(\d+)\s*\/\s*(\d+)/); return m ? { a: w.age, v: +m[1] } : null; })], ['Bottom number', 'var(--green-text)', l.map(w => { const m = String(w.bp || '').match(/(\d+)\s*\/\s*(\d+)/); return m ? { a: w.age, v: +m[2] } : null; })]]
    : [[GRAPHS.find(g => g[0] === k)[1], 'var(--green-text)', l.map(w => (val(w) ? { a: w.age, v: val(w) } : null))]];
  const pts = series.flatMap(s => s[2].filter(Boolean));
  if (pts.length < 2) return '<div class="empty">Add this result for at least two years to see a graph.</div>';
  const W = 340, Ht = 210, L = 38, Rr = 12, T = 14, B = 28;
  const ages = [...new Set(l.map(w => w.age))].sort((a, b) => a - b), a0 = ages[0], a1 = ages[ages.length - 1];
  let lo = Math.min(...pts.map(p => p.v)), hi = Math.max(...pts.map(p => p.v)); const pd = (hi - lo) * 0.15 || 1; lo -= pd; hi += pd;
  const X = a => L + (a1 === a0 ? 0.5 : (a - a0) / (a1 - a0)) * (W - L - Rr), Y = v => T + (1 - (v - lo) / (hi - lo)) * (Ht - T - B);
  const fmtv = v => String(Math.round(v * 10) / 10);
  const grid = [0, 0.5, 1].map(f => { const v = lo + (hi - lo) * f, y = Y(v); return `<line x1="${L}" x2="${W - Rr}" y1="${y}" y2="${y}" stroke="currentColor" opacity=".15"/><text x="${L - 5}" y="${y + 4}" text-anchor="end" font-size="11" fill="currentColor" opacity=".7">${fmtv(v)}</text>`; }).join('');
  const xl = ages.map(a => `<text x="${X(a)}" y="${Ht - 8}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".7">${a}</text>`).join('');
  const lines = series.map(([n, c, arr]) => { const p = arr.filter(Boolean); return `<polyline fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" points="${p.map(q => X(q.a) + ',' + Y(q.v)).join(' ')}"/>${p.map((q, i) => `<circle cx="${X(q.a)}" cy="${Y(q.v)}" r="3.5" fill="${c}"/>${p.length <= 8 || i === p.length - 1 || i === 0 ? `<text x="${X(q.a)}" y="${Y(q.v) - 8}" text-anchor="middle" font-size="10.5" fill="currentColor">${fmtv(q.v)}</text>` : ''}`).join('')}`; }).join('');
  const key = series.length > 1 ? `<div class="row" style="gap:14px;font-size:13px">${series.map(([n, c]) => `<span style="display:inline-flex;align-items:center;gap:6px"><i style="width:12px;height:12px;border-radius:3px;background:${c};display:inline-block"></i>${n}</span>`).join('')}</div>` : '';
  return `<svg viewBox="0 0 ${W} ${Ht}" width="100%" role="img" aria-label="Line graph of ${GRAPHS.find(g => g[0] === k)[1]} by age" style="display:block">${grid}${xl}${lines}</svg><span class="note" style="text-align:center">Age along the bottom</span>${key}`;
}
/* general adult guide values: 0 = fine, 1 = warning (yellow), 2 = bad (red) */
function level(k, w) {
  const n = k === 'bmi' ? (+w.bmi || bmiOf(+w.weight, +w.height)) : parseFloat(w[k]);
  if (k === 'hiv') return /pos/i.test(w.hiv || '') ? 2 : 0;
  if (k === 'bp') { const m = String(w.bp || '').match(/(\d+)\s*\/\s*(\d+)/); if (!m) return 0; const a = +m[1], d = +m[2]; return a >= 140 || d >= 90 ? 2 : a >= 120 || d >= 80 ? 1 : 0; }
  if (!(n > 0)) return 0;
  if (k === 'bmi') return n >= 30 ? 2 : n >= 25 || n < 18.5 ? 1 : 0;
  if (k === 'sugar') return n >= 7 ? 2 : n >= 5.6 || n < 4 ? 1 : 0;
  if (k === 'chol') return n >= 6.2 ? 2 : n >= 5 ? 1 : 0;
  if (k === 'pulse') return n > 110 || n < 50 ? 2 : n > 100 || n < 60 ? 1 : 0;
  return 0;
}
const LCOL = ['', 'color:#F2C94C;font-weight:700', 'color:var(--red);font-weight:700'];
async function wellness() {
  const l = (await load('wellness')).sort((a, b) => a.age - b.age || (a.date || '').localeCompare(b.date || ''));
  const val = (w, k) => (k === 'bmi' ? (w.bmi || bmiOf(w.weight, w.height)) : w[k]) || '';
  return { html: `<div class="head"><div class="col"><span class="sub">${l.length} saved</span><h1>Wellness day</h1></div><a class="fab" href="#/medical/well/new" aria-label="Add wellness day">${H.svg(H.ICON.plus, 22, 2)}</a></div>
    ${back('#/more', 'More')}
    ${MT('wellness')}
    ${l.length ? tabsBar([['graph', 'Graph'], ['table', 'Table'], ['years', 'Years']], WTAB) : ''}
    ${l.length ? `<div class="card" data-p="graph"><h2>Graph</h2><label class="f">Show<select id="wg">${GRAPHS.map(([k, n]) => `<option value="${k}"${k === WG ? ' selected' : ''}>${n}</option>`).join('')}</select></label><div id="wgc" class="col" style="gap:8px"></div></div>
    <div class="card" data-p="table"><h2>Over the years</h2><div style="overflow-x:auto"><table style="border-collapse:collapse;font-size:14px;white-space:nowrap"><tr><th style="text-align:left;padding:6px 10px 6px 0">Age</th>${l.map(w => `<th style="padding:6px 8px"><a href="#/medical/well/${w.id}" style="color:var(--accent,inherit)">${w.age}</a></th>`).join('')}</tr>
      ${[...MEAS, ['hiv', 'HIV']].map(([k, n]) => `<tr><td style="padding:6px 10px 6px 0;opacity:.8">${n}</td>${l.map(w => `<td style="padding:6px 8px;text-align:center;${LCOL[level(k, w)]}">${H.esc(txt(k === 'hiv' ? w.hiv : val(w, k)) || '-')}</td>`).join('')}</tr>`).join('')}</table></div><span class="note"><b style="color:#F2C94C">Yellow</b> is a warning and <b style="color:var(--red)">red</b> is bad, using general adult guide values: BMI 25 and up or under 18.5 (red from 30), blood pressure 120/80 and up (red from 140/90), sugar 5.6 and up (red from 7, taken as fasting), cholesterol 5.0 and up (red from 6.2), resting pulse over 100 or under 60 (red over 110 or under 50). This is a guide, not medical advice. Your doctor's targets come first.</span></div>` : ''}
    <div class="col" data-p="years" style="gap:8px"><h2>Each year</h2>${l.length ? `<div class="list">${[...l].reverse().map(w => `<a class="item" href="#/medical/well/${w.id}"><span class="col" style="flex:1;min-width:0"><span class="t">Age ${w.age}${w.date ? ', ' + dmy(w.date) : ''}</span><span class="s">${H.esc([w.weight && w.weight + ' kg', w.bp && 'BP ' + w.bp, w.sugar && 'sugar ' + w.sugar, w.chol && 'cholesterol ' + w.chol].filter(Boolean).join(', '))}</span></span>${flagged(w) ? `<span class="pill amber">${flagged(w)} flagged</span>` : ''}</a>`).join('')}</div>` : '<div class="list"><div class="empty">Nothing saved yet. Tap + after your next wellness day, or import your Excel.</div></div>'}</div>
    <a class="item" data-p="years" href="#/medical/import/wellness"><span class="col" style="flex:1"><span class="t">Import wellness results</span><span class="s">Use your Wellness Excel as it is</span></span>${H.svg(H.ICON.chev, 20, 2)}</a>`,
  bind(root) {
    bindPanes(root, l.length ? WTAB : 'years', k => { WTAB = k; });
    const sel = root.querySelector('#wg'), box = root.querySelector('#wgc'); if (!sel) return;
    const draw = () => { box.innerHTML = lineChart(l, WG); };
    sel.addEventListener('change', () => { WG = sel.value; draw(); }); draw();
  } };
}
async function wellForm(id) {
  const { esc } = H, all = await load('wellness'), ex = id === 'new' ? null : all.find(r => r.id === +id);
  if (id !== 'new' && !ex) return { html: '<h1>Not found</h1>' + back('#/medical/wellness', 'Wellness day') };
  const last = [...all].sort((a, b) => b.age - a.age)[0];
  const v = ex ? { ...ex, yes: { ...(ex.yes || {}) } } : { date: H.today(), age: last ? last.age + 1 : '', height: last ? last.height : '', hiv: 'Negative', yes: {} };
  const t = (i, l, val, mode = 'decimal', ph = '') => `<label class="f" style="flex:1;min-width:0">${l}<input type="text" inputmode="${mode}" id="${i}" value="${esc(txt(val))}" placeholder="${ph}" autocomplete="off"></label>`;
  return { html: `${back('#/medical/wellness', 'Wellness day')}<h1>${ex ? 'Edit wellness day' : 'Add wellness day'}</h1><div class="col" style="gap:14px">
    <div class="row" style="gap:10px"><label class="f" style="flex:1;min-width:0">Date<input type="date" id="wd" value="${esc(v.date || '')}"></label>${t('wa', 'Age', v.age, 'numeric')}</div>
    <div class="row" style="gap:10px">${t('ww', 'Weight (kg)', v.weight)}${t('wh', 'Height (cm)', v.height)}</div>
    <span class="note" id="wb"></span>
    <div class="row" style="gap:10px">${t('ws', 'Sugar (mmol/L)', v.sugar)}${t('wc', 'Cholesterol (mmol/L)', v.chol)}</div>
    <div class="row" style="gap:10px">${t('wp', 'Blood pressure', v.bp, 'text', '120/80')}${t('wu', 'Pulse (bpm)', v.pulse, 'numeric')}</div>
    <label class="f">HIV result<select id="wv">${['Negative', 'Positive', 'Not tested'].map(x => `<option${x === v.hiv ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
    <h2 style="margin-top:6px">Screening</h2><span class="note" style="margin-top:-8px">Tick what applied to you on the day.</span>
    ${Object.entries(SCREEN).map(([g, qs]) => { const have = new Set((v.yes[g] || []).map(q => squash(q))); return `<details class="nsec"${(v.yes[g] || []).length ? ' open' : ''}><summary>${SLABEL[g]}</summary><div class="nin">${qs.map(q => `<label class="row" style="gap:10px;align-items:center;padding:6px 0"><input type="checkbox" data-g="${g}" value="${esc(q)}"${have.has(squash(q)) ? ' checked' : ''} style="width:22px;height:22px;flex:none"><span>${esc(q)}</span></label>`).join('')}${(v.yes[g] || []).filter(q => !qs.some(x => squash(x) === squash(q))).map(q => `<label class="row" style="gap:10px;padding:6px 0"><input type="checkbox" data-g="${g}" value="${esc(q)}" checked style="width:22px;height:22px;flex:none"><span>${esc(q)}</span></label>`).join('')}</div></details>`; }).join('')}
    <label class="f">Notes (optional)<textarea id="wn" rows="3">${esc(v.note || '')}</textarea></label>
    <button class="btn big" id="sv">Save</button>${ex ? '<button class="btn danger" id="del">Delete</button>' : ''}</div>`,
  bind(root) {
    const $ = s => root.querySelector(s), n = s => { const x = parseFloat($(s).value.replace(',', '.')); return Number.isFinite(x) ? x : 0; };
    const bm = () => { const b = bmiOf(n('#ww'), n('#wh')); $('#wb').textContent = b ? `BMI ${b} (${bmiText(b)}), worked out from weight and height.` : ''; };
    ['#ww', '#wh'].forEach(s => $(s).addEventListener('input', bm)); bm();
    $('#sv').addEventListener('click', async () => {
      const age = parseInt($('#wa').value, 10);
      if (!(age > 0)) { H.toast('Enter your age'); return; }
      const yes = {}; root.querySelectorAll('input[data-g]:checked').forEach(c => { (yes[c.dataset.g] = yes[c.dataset.g] || []).push(c.value); });
      const w = n('#ww'), h = n('#wh');
      const o = { mod: 'wellness', date: $('#wd').value, age, weight: w || '', height: h || '', bmi: bmiOf(w, h) || '', sugar: n('#ws') || '', chol: n('#wc') || '', bp: $('#wp').value.trim(), pulse: n('#wu') || '', hiv: $('#wv').value, yes, note: $('#wn').value.trim(), updated: Date.now() };
      if (ex) await H.db.put('records', { ...ex, ...o }); else await H.db.add('records', { ...o, created: Date.now() });
      H.toast('Saved'); location.hash = '#/medical/wellness';
    });
    const d = $('#del'); if (d) d.addEventListener('click', async () => { if (!confirm('Delete this wellness day?')) return; await H.db.del('records', ex.id); location.hash = '#/medical/wellness'; });
  } };
}

/* ---------- imports ---------- */
const fc = (hdr, names) => { const h = hdr.map(x => String(x ?? '').replace(/\*/g, '').trim().toLowerCase()); for (const n of names) { const i = h.indexOf(n); if (i >= 0) return i; } return -1; };
const usable = sheets => sheets.filter(s => !/^read ?me/i.test(s.name));

export function parseClaims(sheets) {
  const items = [], errs = [];
  for (const sh of usable(sheets)) {
    const hi = headerIndex(sh.rows), hdr = sh.rows[hi] || [], c = {
      d: fc(hdr, ['date', 'day']), p: fc(hdr, ['practice', 'practitioner', 'provider', 'doctor', 'pharmacy', 'name']), a: fc(hdr, ['amount', 'claimed', 'amount claimed', 'total']),
      r: fc(hdr, ['rejected', 'rejected amount']), x: fc(hdr, ['discount']), v: fc(hdr, ['approved', 'paid', 'approved amount']), o: fc(hdr, ['otc', 'over the counter']), n: fc(hdr, ['notes', 'note', 'comment', 'comments']) };
    if (c.d < 0 || c.a < 0) { errs.push(`Sheet "${sh.name}": I could not find the Date and Amount columns.`); continue; }
    for (const r of sh.rows.slice(hi + 1)) {
      if (r.every(x => x === '' || x == null)) continue;
      const date = parseDate(r[c.d]), a = num(r[c.a]);
      if (!date) { errs.push(`${sh.name} row ${r.n}: the date is not clear`); continue; }
      if (!(a > 0)) { errs.push(`${sh.name} row ${r.n}: the amount is not clear`); continue; }
      const rj = c.r >= 0 ? num(r[c.r]) : 0, dc = c.x >= 0 ? num(r[c.x]) : 0, ap = c.v >= 0 && String(r[c.v] ?? '').trim() !== '' && String(r[c.v]).trim() !== '-' ? num(r[c.v]) : r2(a - rj - dc);
      items.push({ date, practice: c.p >= 0 ? txt(r[c.p]).trim() : '', amount: r2(a), rejected: r2(rj), discount: r2(dc), approved: r2(ap), otc: c.o >= 0 && isYes(r[c.o]), note: c.n >= 0 ? txt(r[c.n]).trim() : '' });
    }
  }
  return { items, errs };
}
export function parseSavings(sheets) {
  const items = [], errs = [];
  for (const sh of usable(sheets)) {
    const hi = headerIndex(sh.rows), hdr = sh.rows[hi] || [], c = { d: fc(hdr, ['date', 'day']), a: fc(hdr, ['amount', 'value']), k: fc(hdr, ['type', 'kind']), n: fc(hdr, ['what for', 'note', 'notes', 'description', 'comment']) };
    if (c.d < 0 || c.a < 0) { errs.push(`Sheet "${sh.name}": I could not find the Date and Amount columns.`); continue; }
    for (const r of sh.rows.slice(hi + 1)) {
      if (r.every(x => x === '' || x == null)) continue;
      const date = parseDate(r[c.d]); let a = num(r[c.a]);
      if (!date) { errs.push(`${sh.name} row ${r.n}: the date is not clear`); continue; }
      if (!a) { errs.push(`${sh.name} row ${r.n}: the amount is not clear`); continue; }
      const t = c.k >= 0 ? txt(r[c.k]).toLowerCase() : '';
      const kind = /open/.test(t) ? 'Opening balance' : /exp|spen|with|pay|claim/.test(t) || (!t && a < 0) ? 'Expense' : 'Deposit';
      items.push({ kind, date, amount: r2(Math.abs(a)), note: c.n >= 0 ? txt(r[c.n]).trim() : '' });
    }
  }
  return { items, errs };
}
/* Your Wellness Excel: one sheet per check, a column for each age. */
export function parseWellness(sheets) {
  const by = {}, errs = [], at = a => (by[a] = by[a] || { age: a, yes: {} });
  for (const sh of usable(sheets)) {
    const rows = sh.rows.filter(r => r.some(x => x !== '' && x != null)), hi = rows.findIndex(r => /^age$/i.test(txt(r[0]).trim()));
    if (hi < 0) { errs.push(`Sheet "${sh.name}": the first row should start with Age.`); continue; }
    const ages = rows[hi].map(x => parseInt(x, 10));
    const g = Object.keys(SCREEN).find(k => k.toLowerCase() === sh.name.trim().toLowerCase());
    for (const r of rows.slice(hi + 1)) {
      const label = txt(r[0]).trim(), key = label.toLowerCase(); if (!label) continue;
      for (let j = 1; j < ages.length; j++) {
        const a = ages[j], v = r[j]; if (!(a > 0) || v === '' || v == null) continue;
        if (g && g !== 'General') { if (isYes(v)) (at(a).yes[g] = at(a).yes[g] || []).push(canon(g, label)); continue; }
        if (/^general$/i.test(sh.name.trim())) {
          const w = at(a);
          if (key === 'weight') w.weight = num(v) || ''; else if (key === 'height') w.height = num(v) || ''; else if (key === 'sugar') w.sugar = num(v) || '';
          else if (/blood/.test(key)) w.bp = txt(v).trim(); else if (key === 'pulse') w.pulse = num(v) || ''; else if (/chol/.test(key)) w.chol = num(v) || '';
          else if (key === 'bmi') w.bmi = num(v) || ''; else if (key === 'hiv') w.hiv = /pos/i.test(txt(v)) ? 'Positive' : /neg/i.test(txt(v)) ? 'Negative' : txt(v).trim();
        }
      }
    }
    if (!g && !/^general$/i.test(sh.name.trim())) errs.push(`Sheet "${sh.name}" is not one I know, so it was skipped.`);
  }
  const items = Object.values(by).map(w => ({ ...w, date: '', bmi: w.bmi || bmiOf(w.weight, w.height) || '', hiv: w.hiv || 'Not tested', note: '' }));
  return { items, errs };
}

const IMP = {
  claims: { title: 'Import claims', mod: 'medclaim', tpl: 'Life-Tracker-medclaims-template.xlsx', help: 'Columns: Date, Practice, Amount, Rejected, Discount, Approved, OTC and Notes. Your current Excel list already has these, so you can import it as it is.', parse: parseClaims, key: r => [r.date, (r.practice || '').toLowerCase(), r.amount].join('|'), to: '#/medical/claims', noun: 'claim' },
  savings: { title: 'Import savings history', mod: 'medsave', tpl: 'Life-Tracker-medsavings-template.xlsx', help: 'Columns: Date, Type (Deposit, Expense or Opening balance), Amount and What for.', parse: parseSavings, key: r => [r.date, r.kind, r.amount].join('|'), to: '#/medical/savings', noun: 'entry', pl: 'entries' },
  wellness: { title: 'Import wellness results', mod: 'wellness', tpl: 'Life-Tracker-wellness-template.xlsx', help: 'Use your Wellness Excel as it is: the General sheet has Age, Weight, Height, Sugar, Blood Pressure, Pulse, Cholestrol, BMI and HIV in rows with a column for each age. The other sheets (Hypertension, Diabetes and so on) are read too: put Yes under an age for each thing that applied. A year you already saved is skipped.', parse: parseWellness, key: r => 'a' + r.age, to: '#/medical/wellness', noun: 'year' },
};
async function importScreen(kind) {
  const I = IMP[kind]; if (!I) return { html: '<h1>Not found</h1>' + back('#/medical', 'Medical') };
  const have = new Set((await load(I.mod)).map(I.key));
  return { html: `${back(I.to, 'Back')}<h1>${I.title}</h1>
    <div class="card"><h2>1. Get the template</h2><span class="note">${I.help}</span><a class="btn ghost" href="${I.tpl}" download>Download the Excel template</a></div>
    <div class="card"><h2>2. Choose your file</h2><button class="btn" id="pk">Choose an Excel or CSV file</button><input type="file" id="fl" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></div><div id="sm"></div>`,
  bind(root) {
    const sm = root.querySelector('#sm');
    root.querySelector('#pk').addEventListener('click', () => root.querySelector('#fl').click());
    root.querySelector('#fl').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return; let p;
      try { p = I.parse(await readFile(f)); } catch (err) { H.toast(err.message || 'Could not read that file'); return; }
      const seen = new Set(), fresh = p.items.filter(r => { const k = I.key(r); if (have.has(k) || seen.has(k)) return false; seen.add(k); return true; }), skip = p.items.length - fresh.length;
      sm.innerHTML = `<div class="card"><h2>3. Check the summary</h2><div class="kv"><span>To add</span><b>${fresh.length}</b></div>
        ${skip ? `<span class="note">${skip} already saved and will be skipped, so nothing is overwritten.</span>` : ''}
        ${p.errs.length ? `<span class="pill red" style="align-self:flex-start">${p.errs.length} row${p.errs.length === 1 ? '' : 's'} skipped</span><span class="note">${p.errs.slice(0, 6).map(x => H.esc(x)).join('<br>')}${p.errs.length > 6 ? '<br>and ' + (p.errs.length - 6) + ' more' : ''}</span>` : ''}
        <button class="btn big" id="go" ${fresh.length ? '' : 'disabled'}>Import ${fresh.length} ${fresh.length === 1 ? I.noun : (I.pl || I.noun + 's')}</button></div>`;
      sm.querySelector('#go').addEventListener('click', async () => {
        const now = Date.now(); for (const r of fresh) await H.db.add('records', { mod: I.mod, ...r, created: now, updated: now });
        H.toast('Imported'); location.hash = I.to;
      });
    });
  } };
}

export async function screen(a, b, c) {
  switch (a) {
    case 'claims': return claims();
    case 'claim': return claimForm(b || 'new');
    case 'savings': return savings();
    case 'saving': return savingForm(b || 'new');
    case 'wellness': return wellness();
    case 'well': return wellForm(b || 'new');
    case 'import': return importScreen(b);
    default: return hub();
  }
}
