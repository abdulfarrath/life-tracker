// Work hours: clock in and out, lunch, AWOL, leave and public holidays, monthly summary.
let H;
export const init = h => { H = h; };
export const DEF = { mt: 510, fr: 360, lunch: 30, cut: 900, lunchAfter: 0, lunchFri: false };   // Mon-Thu 8:30, Fri 6:00, 30 min lunch off every day worked, a gap that ends before 15:00 counts as lunch
const pad = n => String(n).padStart(2, '0');
export const hm = m => { const s = m < 0 ? '-' : ''; m = Math.abs(Math.round(m)); return `${s}${Math.floor(m / 60)}:${pad(m % 60)}`; };
export const toMin = t => { if (!t || !/^\d{1,2}:\d{2}/.test(t)) return null; const [h, m] = t.split(':'); return +h * 60 + +m; };
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const dow = s => parse(s).getDay();
export const reqFor = (s, cfg) => { const w = dow(s); return w >= 1 && w <= 4 ? cfg.mt : w === 5 ? cfg.fr : 0; };
const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dmy = s => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
const dm = s => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const nowStr = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

/* One day. punches: [{in:'07:30', out:'12:00'}, ...]. credit: minutes of leave or holiday that day.
   live: minutes since midnight when the day is still in progress (an open session counts up to then). */
export function calcDay(date, punches, credit, cfg, live) {
  const req = reqFor(date, cfg);
  const ss = [];
  let open = false, bad = false;
  for (const p of (punches || []).slice().sort((a, b) => (toMin(a.in) ?? 0) - (toMin(b.in) ?? 0))) {
    const a = toMin(p.in); if (a == null) { bad = true; continue; }
    let b = toMin(p.out);
    if (b == null) { if (live != null) { b = Math.max(a, live); open = true; } else { bad = true; continue; } }
    if (b < a) { bad = true; continue; }
    ss.push([a, b]);
  }
  const present = ss.reduce((n, s) => n + (s[1] - s[0]), 0);
  let before = 0, after = 0;
  for (let i = 1; i < ss.length; i++) {
    const g = ss[i][0] - ss[i - 1][1]; if (g <= 0) continue;
    if (ss[i][0] <= cfg.cut) before += g; else after += g;     // back in before the cut-off: the gap is the lunch break
  }
  const lunch = dow(date) === 5 && !cfg.lunchFri ? 0 : cfg.lunch;   // no lunch is taken off on a Friday unless switched on
  const lunchUsed = Math.min(lunch, before);
  const lunchLeft = req > 0 && present > (cfg.lunchAfter ?? 0) ? lunch - lunchUsed : 0;   // weekend hours have no lunch taken off and all count as extra
  const net = Math.max(0, present - lunchLeft);
  const gapAwol = req > 0 ? before - lunchUsed + after : 0;                 // time out of the office beyond the lunch break
  const short = Math.max(0, req - net);
  const cr = Math.min(Math.max(0, credit || 0), req, short);
  const effShort = short - cr;
  const surplus = Math.max(0, net - req);
  return { req, present, net, lunchUsed, lunchOff: Math.min(lunchLeft, present), gapAwol, short, credit: cr, effShort, surplus, diff: net + cr - req, open, bad, count: ss.length };
}

export function creditMap(leaves, cfg) {
  const m = {};
  for (const l of leaves) {
    if (!l.from) continue;
    if (l.mins != null && l.mins !== '') { m[l.from] = (m[l.from] || 0) + +l.mins; continue; }
    for (let d = l.from, n = 0; d <= (l.to || l.from) && n < 400; d = addDays(d, 1), n++) { const r = reqFor(d, cfg); if (r) m[d] = (m[d] || 0) + r; }
  }
  return m;
}

export const tin = (attr, v) => `<input type="text" class="tmask" inputmode="numeric" maxlength="5" placeholder="HH:mm" autocomplete="off" ${attr} value="${H.esc(v || '')}">`;
const fixTime = s => { const d = String(s || '').replace(/\D/g, '').slice(0, 4); if (!d) return ''; let hh, mm; if (d.length <= 2) { hh = d; mm = '00'; } else if (d.length === 3) { hh = '0' + d[0]; mm = d.slice(1); } else { hh = d.slice(0, 2); mm = d.slice(2); } return `${pad(Math.min(23, +hh))}:${pad(Math.min(59, +mm))}`; };
const maskTimes = root => {
  root.addEventListener('input', e => { const t = e.target; if (!t.classList || !t.classList.contains('tmask')) return; const d = t.value.replace(/\D/g, '').slice(0, 4); let hh = d.slice(0, 2); if (hh.length === 2 && +hh > 23) hh = '23'; let o = hh + d.slice(2); if (o.length > 2) o = o.slice(0, 2) + ':' + o.slice(2); if (+o.slice(3, 5) > 59 && o.length >= 5) o = o.slice(0, 3) + '59'; t.value = o; });
  root.addEventListener('focusout', e => { const t = e.target; if (t.classList && t.classList.contains('tmask')) t.value = fixTime(t.value); });
};
const loadCfg = async () => ({ ...DEF, ...(await H.db.getSetting('hoursCfg', {})) });
const loadAll = async () => { const l = await H.db.getAll('records'); return { days: l.filter(r => r.mod === 'workday'), leaves: l.filter(r => r.mod === 'leave') }; };

/* Everything for one month */
export function monthData(ym, data, cfg, today, nowM) {
  const { days, leaves } = data, byDate = {}; days.forEach(d => { byDate[d.date] = d; });
  const start = days.reduce((m, d) => (!m || d.date < m ? d.date : m), '');
  const cm = creditMap(leaves, cfg);
  const [y, mo] = ym.split('-').map(Number), last = new Date(y, mo, 0).getDate();
  const rows = [];
  for (let d = 1; d <= last; d++) {
    const date = `${ym}-${pad(d)}`, rec = byDate[date], isToday = date === today;
    const c = calcDay(date, rec ? rec.punches : [], cm[date] || 0, cfg, isToday ? nowM : null);
    const counted = !!start && date >= start && (date < today || (isToday && !c.open && !!rec && c.count > 0));
    rows.push({ date, rec, c, counted, isToday, credited: cm[date] || 0 });
  }
  const t = { req: 0, net: 0, credit: 0, short: 0, extra: 0 };
  for (const r of rows) if (r.counted) { t.req += r.c.req; t.net += r.c.net; t.credit += r.c.credit; t.short += r.c.effShort; t.extra += r.c.surplus; }
  t.bal = t.extra - t.short;
  return { rows, t, start };
}

let HM = null;   // month shown
const back = (href, label) => `<a class="back" href="${href}">${H.svg(H.ICON.back, 18, 2)} ${label}</a>`;
const monthLabel = ym => `${MN[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
const shiftMonth = (ym, n) => { const d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const sessText = p => (p || []).slice().sort((a, b) => (toMin(a.in) ?? 0) - (toMin(b.in) ?? 0)).map(s => `${s.in}-${s.out || '...'}`).join(', ');

async function saveDay(date, punches, rec) {
  const clean = punches.filter(p => p.in).map(p => ({ in: p.in, out: p.out || '' }));
  if (!clean.length) { if (rec) await H.db.del('records', rec.id); return; }
  if (rec) await H.db.put('records', { ...rec, punches: clean, updated: Date.now() });
  else await H.db.add('records', { mod: 'workday', date, punches: clean, created: Date.now(), updated: Date.now() });
}

async function clockNow() {
  const today = H.today(), now = nowStr(), rec = (await loadAll()).days.find(d => d.date === today), p = rec ? rec.punches.map(x => ({ ...x })) : [];
  const l = p[p.length - 1];
  if (l && !l.out) { if (toMin(now) < toMin(l.in)) { H.toast('That is before you clocked in'); return; } l.out = now; H.toast('Clocked out ' + now); }
  else { p.push({ in: now, out: '' }); H.toast('Clocked in ' + now); }
  await saveDay(today, p, rec); H.render(true);
}
/* A small card for the Overview screen */
export async function homeCard() {
  const cfg = await loadCfg(), data = await loadAll(), today = H.today(), tr = data.days.find(d => d.date === today);
  const tc = calcDay(today, tr ? tr.punches : [], creditMap(data.leaves, cfg)[today] || 0, cfg, nowMin());
  const l = tr && tr.punches.length ? tr.punches[tr.punches.length - 1] : null, open = l && !l.out;
  const st = open ? `Clocked in since ${H.esc(l.in)}` : tr ? `Clocked out at ${H.esc(l.out)}` : 'Not clocked in';
  return { html: `<div class="card"><div class="row between" style="gap:10px"><div class="col" style="min-width:0"><span class="sub">Work today</span><span class="t" style="font-size:18px;font-weight:700">${st}</span><span class="s">${tc.req ? (tr ? 'Worked ' + hm(tc.net) + ' of ' + hm(tc.req) : 'Required ' + hm(tc.req)) : (tr ? 'Weekend, ' + hm(tc.net) + ' extra' : 'Weekend, all hours count as extra')}</span></div><button class="btn ${open ? '' : 'ghost'}" id="hclk" style="width:auto;flex:none;padding:0 16px">${open ? 'Clock out' : 'Clock in'}</button></div></div>`,
    bind: root => { const b = root.querySelector('#hclk'); if (b) b.addEventListener('click', clockNow); } };
}

/* ---------- main screen ---------- */
async function main() {
  const { esc } = H, cfg = await loadCfg(), data = await loadAll(), today = H.today();
  if (!HM) HM = today.slice(0, 7);
  const md = monthData(HM, data, cfg, today, nowMin()), t = md.t;
  const tr = data.days.find(d => d.date === today), tc = calcDay(today, tr ? tr.punches : [], creditMap(data.leaves, cfg)[today] || 0, cfg, nowMin());
  const lastIn = tr && tr.punches.length ? tr.punches[tr.punches.length - 1] : null;
  const isOpen = lastIn && !lastIn.out;
  const status = isOpen ? `Clocked in since ${esc(lastIn.in)}` : tr ? `Clocked out at ${esc(lastIn.out)}` : 'Not clocked in yet';
  const todayCard = `<div class="card"><span class="sub">Today, ${DN[dow(today)]} ${dmy(today)}</span><span class="big">${status}</span>
      ${tr ? `<span class="s">Worked so far ${hm(tc.net)} of ${hm(tc.req)}${tc.gapAwol ? `, out of the office beyond lunch ${hm(tc.gapAwol)}` : ''}</span>` : `<span class="s">${tc.req ? 'Required today: ' + hm(tc.req) : 'Weekend: all the time you work counts as extra'}</span>`}
      <button class="btn big" id="clk">${isOpen ? 'Clock out now' : 'Clock in now'}</button>
      <a class="link" href="#/hours/day/${today}">Add or change today's times</a></div>`;
  const yday = addDays(today, -1);
  const otherDay = `<div class="card"><h2>Another day</h2><span class="note">Add or fix the times for a day you missed.</span><div class="row" style="gap:10px"><input type="date" id="od" value="${yday}" style="flex:1;min-width:0"><button class="btn" id="og" style="width:auto;flex:none;padding:0 18px">Open</button></div></div>`;
  const weeks = {};
  for (const r of md.rows) if (r.counted) { const w = addDays(r.date, -((dow(r.date) + 6) % 7)); (weeks[w] = weeks[w] || { req: 0, got: 0 }); weeks[w].req += r.c.req; weeks[w].got += r.c.net + r.c.credit; }
  const wk = Object.keys(weeks).sort().reverse();
  const rowsHtml = md.rows.filter(r => r.date <= today && (r.date >= md.start || r.rec || r.credited) && (r.c.req > 0 || r.rec || r.credited)).reverse().map(r => {
    const c = r.c; let pill = '';
    if (r.isToday && c.open) pill = '<span class="pill amber">Clocked in</span>';
    else if (r.counted && c.effShort > 0) pill = `<span class="pill red">AWOL ${hm(c.effShort)}</span>`;
    else if (r.counted && c.surplus > 0) pill = `<span class="pill green">+${hm(c.surplus)}</span>`;
    else if (r.credited && c.credit > 0) pill = '<span class="pill">Leave</span>';
    const sub = [r.rec ? sessText(r.rec.punches) : (r.counted ? 'No times captured' : ''), c.gapAwol ? `out beyond lunch ${hm(c.gapAwol)}` : '', c.bad ? 'check the times' : '', r.credited ? 'leave ' + hm(Math.min(r.credited, c.req || r.credited)) : ''].filter(Boolean).join(', ');
    return `<a class="item" href="#/hours/day/${r.date}"><span class="col" style="flex:1;min-width:0"><span class="t">${DN[dow(r.date)]} ${dm(r.date)}</span><span class="s">${esc(sub)}</span></span><span class="col" style="align-items:flex-end;gap:4px"><b>${r.rec || r.counted ? hm(c.net) : ''}</b>${pill}</span></a>`;
  }).join('');
  const lv = data.leaves.filter(l => (l.to || l.from) >= `${HM}-01` && l.from <= `${HM}-31`).sort((a, b) => b.from.localeCompare(a.from));
  const lvHtml = lv.map(l => `<a class="item" href="#/hours/leave/${l.id}"><span class="col" style="flex:1;min-width:0"><span class="t">${esc(l.kind)}</span><span class="s">${dmy(l.from)}${l.to && l.to !== l.from ? ' to ' + dmy(l.to) : ''}</span></span><span class="pill">${l.mins != null && l.mins !== '' ? hm(+l.mins) : (l.to && l.to !== l.from ? 'Days' : 'Full day')}</span></a>`).join('');
  const bal = t.bal;
  return { html: `${back('#/more', 'More')}<h1>Work hours</h1>${todayCard}${otherDay}
    <div class="row between"><button class="btn ghost" id="mp" style="width:auto;padding:0 16px" aria-label="Previous month">&#9664;</button><h2 style="margin:0">${monthLabel(HM)}</h2><button class="btn ghost" id="mn" style="width:auto;padding:0 16px" aria-label="Next month">&#9654;</button></div>
    <div class="card"><span class="sub">${bal < 0 ? 'AWOL still to work back' : 'Ahead of the required hours'}</span><span class="big" style="color:var(--${bal < 0 ? 'red' : 'green-text'})">${hm(Math.abs(bal))}</span>
      <div class="kv"><span>Required</span><b>${hm(t.req)}</b></div><div class="kv"><span>Worked (lunch taken off)</span><b>${hm(t.net)}</b></div><div class="kv"><span>Leave and public holidays</span><b>${hm(t.credit)}</b></div>
      <div class="kv"><span>Short (AWOL)</span><b>${hm(t.short)}</b></div><div class="kv"><span>Extra worked</span><b>${hm(t.extra)}</b></div>
      <span class="note">${md.start ? `Counting from ${dmy(md.start)}, your first entry. Extra time on other days works off AWOL time.` : 'Clock in or add your times to start.'}</span></div>
    ${wk.length ? `<details class="nsec"><summary>Weeks (40:00 is the target)</summary><div class="nin">${wk.map(w => `<div class="kv"><span>Week of ${dm(w)}</span><b>${hm(weeks[w].got)} of ${hm(weeks[w].req)}</b></div>`).join('')}</div></details>` : ''}
    <div class="col" style="gap:8px"><h2>Days</h2>${rowsHtml ? `<div class="list">${rowsHtml}</div>` : '<div class="empty">No days to show yet.</div>'}</div>
    <div class="col" style="gap:8px"><div class="row between"><h2>Leave and public holidays</h2><a class="link" href="#/hours/leave/new">Add</a></div>${lvHtml ? `<div class="list">${lvHtml}</div>` : '<div class="empty">None this month.</div>'}</div>
    <a class="item" href="#/hours/rules"><span class="col" style="flex:1"><span class="t">Work rules</span><span class="s">Mon to Thu ${hm(cfg.mt)}, Fri ${hm(cfg.fr)}, lunch ${cfg.lunch} min before ${hm(cfg.cut)}</span></span>${H.svg(H.ICON.chev, 20, 2)}</a>`,
  bind(root) {
    root.querySelector('#mp').addEventListener('click', () => { HM = shiftMonth(HM, -1); H.render(true); });
    root.querySelector('#mn').addEventListener('click', () => { HM = shiftMonth(HM, 1); H.render(true); });
    root.querySelector('#clk').addEventListener('click', clockNow);
    root.querySelector('#og').addEventListener('click', () => { const v = root.querySelector('#od').value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { H.toast('Choose a date'); return; } location.hash = '#/hours/day/' + v; });
  } };
}

/* ---------- one day ---------- */
async function day(date) {
  const { esc } = H, cfg = await loadCfg(), data = await loadAll();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return { html: '<h1>Not found</h1>' + back('#/hours', 'Work hours') };
  const rec = data.days.find(d => d.date === date), cr = creditMap(data.leaves, cfg)[date] || 0, today = H.today();
  const p = rec ? rec.punches.map(x => ({ ...x })) : [];
  const lv = data.leaves.filter(l => l.from <= date && (l.to || l.from) >= date);
  return { html: `${back('#/hours', 'Work hours')}<h1>${DN[dow(date)]} ${dmy(date)}</h1>
    <div id="dd" class="col" style="gap:12px"></div>
    <div class="card" id="dsum"></div>
    ${lv.length ? `<div class="col" style="gap:8px"><h2>Leave or holiday this day</h2><div class="list">${lv.map(l => `<a class="item" href="#/hours/leave/${l.id}"><span class="col" style="flex:1"><span class="t">${esc(l.kind)}</span><span class="s">${l.mins != null && l.mins !== '' ? hm(+l.mins) : 'Full day'}</span></span>${H.svg(H.ICON.chev, 20, 2)}</a>`).join('')}</div></div>` : ''}
    <a class="btn ghost" href="#/hours/leave/new/${date}">Add leave or a public holiday for this day</a>`,
  bind(root) {
    const box = root.querySelector('#dd'), sum = root.querySelector('#dsum'); maskTimes(root);
    const grab = () => box.querySelectorAll('[data-r]').forEach(r => { const i = +r.dataset.r; p[i].in = r.querySelector('[data-in]').value; p[i].out = r.querySelector('[data-out]').value; });
    const calc = () => {
      grab(); const c = calcDay(date, p.filter(x => x.in), cr, cfg, date === today ? nowMin() : null);
      sum.innerHTML = `<div class="kv"><span>Required</span><b>${hm(c.req)}</b></div><div class="kv"><span>Time in the office</span><b>${hm(c.present)}</b></div>
        <div class="kv"><span>Lunch taken off</span><b>${hm(c.lunchOff)}</b></div><div class="kv"><span>Worked</span><b>${hm(c.net)}</b></div>
        ${c.gapAwol ? `<div class="kv"><span>Out of the office beyond lunch</span><b>${hm(c.gapAwol)}</b></div>` : ''}${c.credit ? `<div class="kv"><span>Leave or holiday</span><b>${hm(c.credit)}</b></div>` : ''}
        ${c.effShort > 0 ? `<span class="pill red" style="align-self:flex-start">AWOL ${hm(c.effShort)}</span>` : c.surplus > 0 ? `<span class="pill green" style="align-self:flex-start">Extra ${hm(c.surplus)}</span>` : ''}${c.bad ? '<span class="note">Check the times: a clock out is missing or earlier than the clock in.</span>' : ''}`;
    };
    const draw = () => {
      box.innerHTML = `${p.map((s, i) => `<div class="nbk" data-r="${i}"><div class="row" style="gap:10px"><label class="f" style="flex:1;min-width:0">In${tin("data-in", s.in)}</label><label class="f" style="flex:1;min-width:0">Out${tin("data-out", s.out)}</label></div><button type="button" class="link" data-rm="${i}" style="align-self:flex-end">Remove</button></div>`).join('') || '<div class="empty">No times yet.</div>'}
        <button type="button" class="btn ghost" id="add">+ Clock in / out</button><button class="btn" id="sv">Save</button>${rec ? '<button class="btn danger" id="del">Delete this day\'s times</button>' : ''}`;
      box.querySelectorAll('input').forEach(i => i.addEventListener('input', calc));
      box.querySelector('#add').addEventListener('click', () => { grab(); p.push({ in: '', out: '' }); draw(); });
      box.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { grab(); p.splice(+b.dataset.rm, 1); draw(); }));
      box.querySelector('#sv').addEventListener('click', async () => {
        grab(); const used = p.filter(x => x.in);
        for (const x of used) if (!/^\d{2}:\d{2}$/.test(x.in) || (x.out && !/^\d{2}:\d{2}$/.test(x.out))) { H.toast('Type the times like 07:30'); return; }
        for (const x of used) if (x.out && toMin(x.out) < toMin(x.in)) { H.toast('A clock out is earlier than its clock in'); return; }
        await saveDay(date, used, rec); H.toast('Saved'); location.hash = '#/hours';
      });
      const d = box.querySelector('#del'); if (d) d.addEventListener('click', async () => { if (!confirm('Delete the times for this day?')) return; await H.db.del('records', rec.id); location.hash = '#/hours'; });
      calc();
    };
    draw();
  } };
}

/* ---------- leave and public holidays ---------- */
async function leave(id, presetDate) {
  const { esc } = H, data = await loadAll(), ex = id === 'new' ? null : data.leaves.find(l => l.id === +id);
  if (id !== 'new' && !ex) return { html: '<h1>Not found</h1>' + back('#/hours', 'Work hours') };
  const v = ex ? { ...ex } : { kind: 'Annual leave', from: /^\d{4}-\d{2}-\d{2}$/.test(presetDate || '') ? presetDate : H.today(), to: '', mins: null };
  const part = v.mins != null && v.mins !== '';
  const KINDS = ['Annual leave', 'Sick leave', 'Family responsibility', 'Study leave', 'Public holiday', 'Other'];
  return { html: `${back('#/hours', 'Work hours')}<h1>${ex ? 'Edit leave' : 'Add leave or holiday'}</h1>
    <div class="col" style="gap:14px">
      <label class="f">Type<select id="lk">${KINDS.map(k => `<option${k === v.kind ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
      <label class="f">Length<select id="lm"><option value="full"${part ? '' : ' selected'}>Whole day or days</option><option value="part"${part ? ' selected' : ''}>Part of a day (hours and minutes)</option></select></label>
      <label class="f">Date<input type="date" id="lf" value="${esc(v.from)}"></label>
      <label class="f" id="lt-w">Last day (leave empty for one day)<input type="date" id="lt" value="${esc(v.to || '')}"></label>
      <div class="row" style="gap:10px" id="lp-w"><label class="f" style="flex:1">Hours<input type="text" inputmode="numeric" id="lh" value="${part ? Math.floor(+v.mins / 60) : ''}" placeholder="0"></label><label class="f" style="flex:1">Minutes<input type="text" inputmode="numeric" id="lmin" value="${part ? +v.mins % 60 : ''}" placeholder="0"></label></div>
      <span class="note">Leave and public holidays fill the time you were short on those days, so they stop it counting as AWOL. Weekends are skipped.</span>
      <button class="btn" id="sv">Save</button>${ex ? '<button class="btn danger" id="del">Delete</button>' : ''}</div>`,
  bind(root) {
    const $ = s => root.querySelector(s), sync = () => { const p = $('#lm').value === 'part'; $('#lp-w').style.display = p ? '' : 'none'; $('#lt-w').style.display = p ? 'none' : ''; };
    $('#lm').addEventListener('change', sync); sync();
    $('#sv').addEventListener('click', async () => {
      const p = $('#lm').value === 'part', from = $('#lf').value, to = p ? '' : $('#lt').value;
      if (!from) { H.toast('Choose the date'); return; }
      if (to && to < from) { H.toast('The last day is before the first day'); return; }
      const mins = p ? (parseInt($('#lh').value, 10) || 0) * 60 + (parseInt($('#lmin').value, 10) || 0) : null;
      if (p && !(mins > 0)) { H.toast('Enter the hours and minutes'); return; }
      const rec = { mod: 'leave', kind: $('#lk').value, from, to: to === from ? '' : to, mins, created: ex ? ex.created : Date.now(), updated: Date.now() };
      if (ex) { rec.id = ex.id; await H.db.put('records', rec); } else await H.db.add('records', rec);
      HM = from.slice(0, 7); H.toast('Saved'); location.hash = '#/hours';
    });
    const d = $('#del'); if (d) d.addEventListener('click', async () => { if (!confirm('Delete this entry?')) return; await H.db.del('records', ex.id); location.hash = '#/hours'; });
  } };
}

/* ---------- rules ---------- */
async function rules() {
  const cfg = await loadCfg(), f = (id, l, v) => `<label class="f" style="flex:1">${l}<input type="text" inputmode="numeric" id="${id}" value="${v}"></label>`;
  return { html: `${back('#/hours', 'Work hours')}<h1>Work rules</h1>
    <div class="card"><h2>Required hours (after lunch)</h2><span class="sub">Monday to Thursday</span><div class="row" style="gap:10px">${f('mth', 'Hours', Math.floor(cfg.mt / 60))}${f('mtm', 'Minutes', cfg.mt % 60)}</div>
      <span class="sub">Friday</span><div class="row" style="gap:10px">${f('frh', 'Hours', Math.floor(cfg.fr / 60))}${f('frm', 'Minutes', cfg.fr % 60)}</div></div>
    <div class="card"><h2>Lunch</h2><label class="f">Lunch break in minutes<input type="text" inputmode="numeric" id="lu" value="${cfg.lunch}"></label>
      <label class="f">If you are back in before this time, the gap counts as lunch${tin('id="cut"', pad(Math.floor(cfg.cut / 60)) + ":" + pad(cfg.cut % 60))}</label>
      <label class="f">Take lunch off on Fridays<select id="lf"><option value="no"${cfg.lunchFri ? '' : ' selected'}>No</option><option value="yes"${cfg.lunchFri ? ' selected' : ''}>Yes</option></select></label>
      <label class="f">Lunch is only taken off days longer than (hours, 0 = every day)<input type="text" inputmode="decimal" id="la" value="${cfg.lunchAfter / 60}"></label>
      <span class="note">Any time out of the office beyond the lunch break is counted as AWOL.</span></div>
    <button class="btn" id="sv">Save</button><button class="btn ghost" id="rs">Back to the standard rules</button>`,
  bind(root) {
    maskTimes(root);
    const g = id => parseInt(root.querySelector('#' + id).value, 10) || 0;
    root.querySelector('#sv').addEventListener('click', async () => {
      const c = { mt: g('mth') * 60 + g('mtm'), fr: g('frh') * 60 + g('frm'), lunch: g('lu'), cut: toMin(root.querySelector('#cut').value) ?? DEF.cut, lunchFri: root.querySelector('#lf').value === 'yes', lunchAfter: Math.round((parseFloat(root.querySelector('#la').value.replace(',', '.')) || 0) * 60) };
      await H.db.setSetting('hoursCfg', c); H.toast('Saved'); location.hash = '#/hours';
    });
    root.querySelector('#rs').addEventListener('click', async () => { await H.db.setSetting('hoursCfg', { ...DEF }); H.toast('Standard rules restored'); location.hash = '#/hours'; });
  } };
}

export async function screen(a, b, c) {
  switch (a) {
    case 'day': return day(b);
    case 'leave': return leave(b || 'new', c);
    case 'rules': return rules();
    default: return main();
  }
}
