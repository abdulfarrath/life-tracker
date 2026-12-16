// Work hours: clock in and out, lunch, AWOL, leave and public holidays, monthly summary.
import { readFile, parseDate, headerIndex } from './importer.js';
import { tabsBar, bindPanes } from './ui.js';
let H;
export const init = h => { H = h; };
export const DEF = { mt: 510, fr: 360, lunch: 30, cut: 900, lunchBy: 780, lunchFri: false };   // Mon-Thu 8:30, Fri 6:00, 30 min lunch off days you are still at work after 13:00, a gap that ends before 15:00 counts as lunch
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
  const lunch = cfg.lunch, noOff = dow(date) === 5 && !cfg.lunchFri;   // on a Friday no lunch is taken off, but a gap still fills the lunch break first
  const lunchUsed = Math.min(lunch, before);
  const lastEnd = ss.reduce((m, s) => Math.max(m, s[1]), 0);
  const lunchLeft = !noOff && req > 0 && present > 0 && (lunchUsed > 0 || lastEnd > (cfg.lunchBy ?? 780)) ? lunch - lunchUsed : 0;   // a day that ends before lunch time has no lunch taken off   // weekend hours have no lunch taken off and all count as extra
  const net = Math.max(0, present - lunchLeft);
  const gapAwol = req > 0 ? before - lunchUsed + after : 0;                 // time out of the office beyond the lunch break
  const short = Math.max(0, req - net);
  const cr = Math.min(Math.max(0, credit || 0), req, short);
  const effShort = short - cr;
  const surplus = Math.max(0, net - req);
  return { req, present, net, lunchUsed, lunchOff: Math.min(lunchLeft, present), gapAwol, short, credit: cr, effShort, surplus, diff: net + cr - req, open, bad, count: ss.length };
}

/* The kind of full-day leave or public holiday that covers this date (null if it is a normal working day). */
export function offKind(leaves, date, cfg) {
  if (!reqFor(date, cfg)) return null;
  for (const l of leaves) { if (!l.from || (l.mins != null && l.mins !== '')) continue; if (date >= l.from && date <= (l.to || l.from)) return l.kind || 'Leave'; }
  return null;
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
const fixTime = s => { const d = String(s || '').replace(/\D/g, '').slice(0, 4); if (!d) return ''; let hh, mm; if (d.length <= 2) { hh = d; mm = '00'; } else if (d.length === 3) { hh = '0' + d[0]; mm = d.slice(1); } else { hh = d.slice(0, 2); mm = d.slice(2); } return +hh === 24 && +mm === 0 ? '24:00' : `${pad(Math.min(23, +hh))}:${pad(Math.min(59, +mm))}`; };
const maskTimes = root => {
  root.addEventListener('input', e => { const t = e.target; if (!t.classList || !t.classList.contains('tmask')) return; const d = t.value.replace(/\D/g, '').slice(0, 4); let hh = d.slice(0, 2); if (hh.length === 2 && +hh > 23 && !(hh === '24' && /^0*$/.test(d.slice(2)))) hh = '23'; let o = hh + d.slice(2); if (o.length > 2) o = o.slice(0, 2) + ':' + o.slice(2); if (+o.slice(3, 5) > 59 && o.length >= 5) o = o.slice(0, 3) + '59'; t.value = o; });
  root.addEventListener('focusout', e => { const t = e.target; if (t.classList && t.classList.contains('tmask')) t.value = fixTime(t.value); });
};
const loadCfg = async () => ({ ...DEF, ...(await H.db.getSetting('hoursCfg', {})) });
const loadAll = async () => { const l = await H.db.getAll('records'); return { days: l.filter(r => r.mod === 'workday'), leaves: l.filter(r => r.mod === 'leave'), stands: l.filter(r => r.mod === 'standby'), ots: l.filter(r => r.mod === 'overtime'), adjs: l.filter(r => r.mod === 'leaveadj') }; };
/* Overtime: Mon to Fri x1.5, Saturday first 5 hours x1.5 then x2, Sunday x2. Returns minutes at each rate for one date's entries. */
const otEnd = (e, a) => { const t = toMin(e.to) ?? 0; return t === 0 && a > 0 ? 1440 : t; };
export const otSplit = (date, entries) => { let t = 0, a = 0, b = 0; const d = dow(date); for (const e of entries.slice().sort((p, q) => (toMin(p.from) ?? 0) - (toMin(q.from) ?? 0))) { const a0 = toMin(e.from) ?? 0, m = Math.max(0, otEnd(e, a0) - a0); if (d === 0) b += m; else if (d === 6) { const lo = Math.max(0, Math.min(m, 300 - t)); a += lo; b += m - lo; t += m; } else a += m; } return { x15: a, x2: b }; };
export const otMonth = (ym, ots) => { const by = {}; ots.filter(o => o.date.startsWith(ym)).forEach(o => (by[o.date] = by[o.date] || []).push(o)); return Object.entries(by).reduce((n, [d, e]) => { const r = otSplit(d, e); return { x15: n.x15 + r.x15, x2: n.x2 + r.x2 }; }, { x15: 0, x2: 0 }); };
/* number of days of month ym (YYYY-MM) that fall inside any stand by period */
export const leaveCount = async () => (await H.db.getAll('records')).filter(r => r.mod === 'leave').length;
export const standDays = (ym, stands) => { const [y, mo] = ym.split('-').map(Number), last = new Date(y, mo, 0).getDate(); let n = 0; for (let d = 1; d <= last; d++) { const date = `${ym}-${pad(d)}`; if (stands.some(x => x.from <= date && (x.to || x.from) >= date)) n++; } return n; };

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
    const counted = !!start && date >= start && (date < today || (isToday && !!rec && c.count > 0));
    rows.push({ date, rec, c, counted, isToday, credited: cm[date] || 0 });
  }
  const t = { req: 0, net: 0, credit: 0, short: 0, extra: 0 };
  for (const r of rows) if (r.counted) { t.req += r.c.req; t.net += r.c.net; t.credit += r.c.credit; t.short += r.c.effShort; t.extra += r.c.surplus; }
  t.bal = t.extra - t.short;
  return { rows, t, start };
}

let HM = null;   // month shown
let WT = 'sum';
let LT = 'taken';
const back = (href, label) => `<a class="back" href="${href}">${H.svg(H.ICON.back, 18, 2)} ${label}</a>`;
const monthLabel = ym => `${MN[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
const shiftMonth = (ym, n) => { const d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const sessText = p => (p || []).slice().sort((a, b) => (toMin(a.in) ?? 0) - (toMin(b.in) ?? 0)).map(s => `${s.in}-${s.out || '...'}`).join(', ');

async function saveDay(date, punches, rec, note) {
  const clean = punches.filter(p => p.in).map(p => ({ in: p.in, out: p.out || '' }));
  const nt = note === undefined ? (rec ? rec.note || '' : '') : String(note).trim();
  if (!clean.length && !nt) { if (rec) await H.db.del('records', rec.id); return; }
  if (rec) await H.db.put('records', { ...rec, punches: clean, note: nt, updated: Date.now() });
  else await H.db.add('records', { mod: 'workday', date, punches: clean, note: nt, created: Date.now(), updated: Date.now() });
}

async function clockNow() {
  const today = H.today(), now = nowStr(), rec = (await loadAll()).days.find(d => d.date === today), p = rec ? rec.punches.map(x => ({ ...x })) : [];
  const l = p[p.length - 1];
  if (l && !l.out) { if (toMin(now) < toMin(l.in)) { H.toast('That is before you clocked in'); return; } l.out = now; H.toast('Clocked out ' + now); }
  else { p.push({ in: now, out: '' }); H.toast('Clocked in ' + now); }
  await saveDay(today, p, rec); H.render(true);
}
/* A small card for the Overview screen */
export async function homeStats() {
  const cfg = await loadCfg(), data = await loadAll(), today = H.today(), md = monthData(today.slice(0, 7), data, cfg, today, nowMin()), lc = await loadLvCfg();
  const lr = leaveCalc(today.slice(0, 4), data, lc, cfg).rows[+today.slice(5, 7) - 1], b = md.t.bal;
  return { bal: b, balText: md.start ? (b < 0 ? 'AWOL ' + hm(-b) : 'Ahead ' + hm(b)) : 'No hours yet', annual: lr ? fd(lr.closeA) : '0', ot: lr ? fd(lr.closeO) : '0', setup: !!(await H.db.getSetting('leaveCfg', null)) };
}
export async function homeCard() {
  const cfg = await loadCfg(), data = await loadAll(), today = H.today(), tr = data.days.find(d => d.date === today);
  const tc = calcDay(today, tr ? tr.punches : [], creditMap(data.leaves, cfg)[today] || 0, cfg, nowMin());
  const off = offKind(data.leaves, today, cfg), l = tr && tr.punches.length ? tr.punches[tr.punches.length - 1] : null, open = l && !l.out;
  const st = open ? `Clocked in since ${H.esc(l.in)}` : tr ? `Clocked out at ${H.esc(l.out)}` : 'Not clocked in';
  return { html: `<div class="card"><div class="row between" style="gap:10px"><div class="col" style="min-width:0"><span class="sub">Work today</span><span class="t" style="font-size:18px;font-weight:700">${st}</span><span class="s">${off ? (tr ? H.esc(off) + ', ' + hm(tc.net) + ' worked' : H.esc(off) + ', nothing required today') : tc.req ? (tr ? 'Worked ' + hm(tc.net) + ' of ' + hm(tc.req) : 'Required ' + hm(tc.req)) : (tr ? 'Weekend, ' + hm(tc.net) + ' extra' : 'Weekend, all hours count as extra')}</span></div><button class="btn ${open ? '' : 'ghost'}" id="hclk" style="width:auto;flex:none;padding:0 16px">${open ? 'Clock out' : 'Clock in'}</button></div></div>`,
    bind: root => { const b = root.querySelector('#hclk'); if (b) b.addEventListener('click', clockNow); } };
}

/* ---------- main screen ---------- */
async function main() {
  const { esc } = H, cfg = await loadCfg(), data = await loadAll(), today = H.today();
  if (!HM) HM = today.slice(0, 7);
  const md = monthData(HM, data, cfg, today, nowMin()), t = md.t;
  const tr = data.days.find(d => d.date === today), tc = calcDay(today, tr ? tr.punches : [], creditMap(data.leaves, cfg)[today] || 0, cfg, nowMin());
  const off = offKind(data.leaves, today, cfg), lastIn = tr && tr.punches.length ? tr.punches[tr.punches.length - 1] : null;
  const isOpen = lastIn && !lastIn.out;
  const status = isOpen ? `Clocked in since ${esc(lastIn.in)}` : tr ? `Clocked out at ${esc(lastIn.out)}` : 'Not clocked in yet';
  const todayCard = `<div class="card"><span class="sub">Today, ${DN[dow(today)]} ${dmy(today)}</span><span class="big">${status}</span>
      ${off ? `<span class="s">${esc(off)}: nothing required today${tr ? ', worked so far ' + hm(tc.net) : ''}</span>` : tr ? `<span class="s">Worked so far ${hm(tc.net)} of ${hm(tc.req)}${tc.gapAwol ? `, out of the office beyond lunch ${hm(tc.gapAwol)}` : ''}</span>` : `<span class="s">${tc.req ? 'Required today: ' + hm(tc.req) : 'Weekend: all the time you work counts as extra'}</span>`}
      <button class="btn big" id="clk">${isOpen ? 'Clock out now' : 'Clock in now'}</button>
      <a class="link" href="#/hours/day/${today}">Add or change today's times</a></div>`;
  const yday = addDays(today, -1);
  const weeks = {};
  for (const r of md.rows) if (r.counted) { const w = addDays(r.date, -((dow(r.date) + 6) % 7)); (weeks[w] = weeks[w] || { req: 0, got: 0 }); weeks[w].req += r.c.req; weeks[w].got += r.c.net + r.c.credit; }
  const wk = Object.keys(weeks).sort().reverse();
  const rowsHtml = md.rows.filter(r => r.date <= today && (r.date >= md.start || r.rec || r.credited) && (r.c.req > 0 || r.rec || r.credited)).reverse().map(r => {
    const c = r.c; let pill = '';
    if (r.isToday && c.open) pill = c.effShort > 0 ? `<span class="pill amber">${hm(c.effShort)} still to go</span>` : '<span class="pill green">OK to leave</span>';
    else if (r.counted && c.effShort > 0) pill = `<span class="pill red">AWOL ${hm(c.effShort)}</span>`;
    else if (r.counted && c.surplus > 0) pill = `<span class="pill green">+${hm(c.surplus)}</span>`;
    else if (r.credited && c.credit > 0) pill = '<span class="pill">Leave</span>';
    const sub = [r.rec ? sessText(r.rec.punches) : (r.counted ? 'No times captured' : ''), c.gapAwol ? `out beyond lunch ${hm(c.gapAwol)}` : '', c.bad ? 'check the times' : '', r.rec && r.rec.note ? 'Note: ' + r.rec.note.replace(/\s+/g, ' ') : '', r.credited ? 'leave ' + hm(Math.min(r.credited, c.req || r.credited)) : ''].filter(Boolean).join(', ');
    return `<a class="item" href="#/hours/day/${r.date}"><span class="col" style="flex:1;min-width:0"><span class="t">${DN[dow(r.date)]} ${dm(r.date)}</span><span class="s">${esc(sub)}</span></span><span class="col" style="align-items:flex-end;gap:4px"><b>${r.rec || r.counted ? hm(c.net) : ''}</b>${pill}</span></a>`;
  }).join('');
  const lv = data.leaves.filter(l => (l.to || l.from) >= `${HM}-01` && l.from <= `${HM}-31`).sort((a, b) => b.from.localeCompare(a.from));
  const lvHtml = lv.map(l => `<a class="item" href="#/hours/leave/${l.id}"><span class="col" style="flex:1;min-width:0"><span class="t">${esc(l.kind)}</span><span class="s">${dmy(l.from)}${l.to && l.to !== l.from ? ' to ' + dmy(l.to) : ''}</span></span><span class="pill">${l.mins != null && l.mins !== '' ? hm(+l.mins) : (l.to && l.to !== l.from ? 'Days' : 'Full day')}</span></a>`).join('');
  const sb = data.stands.filter(x => (x.to || x.from) >= `${HM}-01` && x.from <= `${HM}-31`).sort((a, b) => b.from.localeCompare(a.from));
  const sbHtml = sb.map(x => `<a class="item" href="#/hours/stand/${x.id}"><span class="col" style="flex:1;min-width:0"><span class="t">${dmy(x.from)}${x.to && x.to !== x.from ? ' to ' + dmy(x.to) : ''}</span><span class="s">${esc(x.note || '')}</span></span><span class="pill">${Math.round((parse(x.to || x.from) - parse(x.from)) / 864e5) + 1} day${x.to && x.to !== x.from ? 's' : ''}</span></a>`).join('');
  const otm = otMonth(HM, data.ots);
  const otl = data.ots.filter(o => o.date.startsWith(HM)).sort((a, b) => b.date.localeCompare(a.date) || b.from.localeCompare(a.from));
  const otHtml = otl.map(o => { const r = otSplit(o.date, [o]), d = otEnd(o, toMin(o.from)) - toMin(o.from), sat = dow(o.date) === 6; return `<a class="item" href="#/hours/ot/${o.id}"><span class="col" style="flex:1;min-width:0"><span class="t">${dmy(o.date)}, ${o.from} to ${o.to}</span><span class="s">${esc(o.note || '')}</span></span><span class="pill">${hm(d)}${sat ? '' : dow(o.date) === 0 ? ' x2' : ' x1.5'}</span></a>`; }).join('');
  const lcfg = await loadLvCfg(), lcalc = leaveCalc(HM.slice(0, 4), data, lcfg, cfg), curm = Math.min(11, Math.max(0, (HM.slice(0, 4) === today.slice(0, 4) ? +today.slice(5, 7) : 12) - 1)), lrow = lcalc.rows[curm];
  const lvSum = lrow ? `Annual ${fd(lrow.closeA)} days, overtime leave ${fd(lrow.closeO)} days` : 'Balances, leave taken and public holidays';
  const bal = t.bal;
  const sub = (k, v) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`;
  const tabs = [['sum', 'Summary'], ['days', 'Days'], ['ext', 'Extras'], ['lv', 'Leave']];
  const pane = (k, h) => `<div class="wpane" data-p="${k}"${WT === k ? '' : ' hidden'}>${h}</div>`;
  return { html: `<div class="row between"><h1>Work hours</h1><button class="btn ghost" id="wm" aria-label="More options" aria-expanded="false" style="width:48px;flex:none;padding:0;font-size:22px;line-height:1">&#8943;</button></div>
    <div class="list" id="wmenu" hidden><a class="item" href="#/hours/import"><span class="col" style="flex:1"><span class="t">Import work times</span><span class="s">Bring in your history from Excel or CSV</span></span>${H.svg(H.ICON.chev, 20, 2)}</a>
      <a class="item" href="#/hours/pay"><span class="col" style="flex:1"><span class="t">Salary increases</span><span class="s">Starting salary and every increase, with the new salary worked out</span></span>${H.svg(H.ICON.chev, 20, 2)}</a>
      <a class="item" href="#/hours/rules"><span class="col" style="flex:1"><span class="t">Work rules</span><span class="s">Mon to Thu ${hm(cfg.mt)}, Fri ${hm(cfg.fr)}, lunch ${cfg.lunch} min before ${hm(cfg.cut)}</span></span>${H.svg(H.ICON.chev, 20, 2)}</a></div>
    ${todayCard}
    <div class="row between"><button class="btn ghost" id="mp" style="width:auto;padding:0 16px" aria-label="Previous month">&#9664;</button><h2 style="margin:0">${monthLabel(HM)}</h2><button class="btn ghost" id="mn" style="width:auto;padding:0 16px" aria-label="Next month">&#9654;</button></div>
    <div class="wtabs" role="tablist">${tabs.map(([k, n]) => `<button role="tab" data-t="${k}" aria-selected="${WT === k}">${n}</button>`).join('')}</div>
    ${pane('sum', `<div class="card"><span class="sub">${bal < 0 ? 'AWOL still to work back' : 'Ahead of the required hours'}</span><span class="big" style="color:var(--${bal < 0 ? 'red' : 'green-text'})">${hm(Math.abs(bal))}</span>
      <div class="stats">${sub('Required', hm(t.req))}${sub('Worked', hm(t.net))}${sub('Leave', hm(t.credit))}${sub('AWOL', hm(t.short))}${sub('Extra', hm(t.extra))}${sub('Stand by', standDays(HM, data.stands) + ' d')}${sub('OT x1.5', hm(otm.x15))}${sub('OT x2', hm(otm.x2))}</div>
      <details class="nsec"><summary>About these numbers</summary><div class="nin"><span class="note">${md.start ? `Counting from ${dmy(md.start)}, your first entry. Includes today so far. Worked has the lunch taken off. Extra time on other days works off AWOL time. Overtime and stand by never change your hours.` : 'Clock in or add your times to start.'}</span></div></details></div>
      ${wk.length ? `<details class="nsec"><summary>Weeks (40:00 is the target)</summary><div class="nin">${wk.map(w => `<div class="kv"><span>Week of ${dm(w)}</span><b>${hm(weeks[w].got)} of ${hm(weeks[w].req)}</b></div>`).join('')}</div></details>` : ''}`)}
    ${pane('days', `<div class="row" style="gap:10px"><input type="date" id="od" value="${yday}" style="flex:1;min-width:0" aria-label="Day to add or fix"><button class="btn ghost" id="og" style="width:auto;flex:none;padding:0 16px">Add a missed day</button></div>
      ${rowsHtml ? `<div class="list">${rowsHtml}</div>` : '<div class="empty">No days to show yet.</div>'}`)}
    ${pane('ext', `<div class="col" style="gap:8px"><div class="row between"><h2>Overtime</h2><a class="link" href="#/hours/ot/new">Add</a></div>${otHtml ? `<div class="list">${otHtml}</div>` : '<div class="empty">None this month.</div>'}<span class="note">Does not change your hours or fill AWOL. Weekdays x1.5, Saturday the first 5 hours x1.5 then x2, Sunday x2. One entry for each start and end time.</span></div>
      <div class="col" style="gap:8px"><div class="row between"><h2>Stand by</h2><a class="link" href="#/hours/stand/new">Add</a></div>${sbHtml ? `<div class="list">${sbHtml}</div>` : '<div class="empty">None this month.</div>'}<span class="note">Stand by does not change your hours. It only counts the days.</span></div>`)}
    ${pane('lv', `<a class="item" href="#/hours/lv"><span class="col" style="flex:1;min-width:0"><span class="t">Leave balance</span><span class="s">${lvSum}</span></span>${H.svg(H.ICON.chev, 20, 2)}</a>
      <div class="col" style="gap:8px"><div class="row between"><h2>Leave this month</h2><a class="link" href="#/hours/leave/new">Add</a></div>${lvHtml ? `<div class="list">${lvHtml}</div>` : '<div class="empty">None this month.</div>'}</div>`)}`,
  bind(root) {
    root.querySelector('#mp').addEventListener('click', () => { HM = shiftMonth(HM, -1); H.render(true); });
    root.querySelector('#mn').addEventListener('click', () => { HM = shiftMonth(HM, 1); H.render(true); });
    root.querySelector('#clk').addEventListener('click', clockNow);
    root.querySelector('#og').addEventListener('click', () => { const v = root.querySelector('#od').value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { H.toast('Choose a date'); return; } location.hash = '#/hours/day/' + v; });
    const m = root.querySelector('#wm'), mm = root.querySelector('#wmenu');
    m.addEventListener('click', () => { mm.hidden = !mm.hidden; m.setAttribute('aria-expanded', String(!mm.hidden)); });
    root.querySelectorAll('.wtabs button').forEach(bt => bt.addEventListener('click', () => {
      WT = bt.dataset.t;
      root.querySelectorAll('.wtabs button').forEach(x => x.setAttribute('aria-selected', String(x === bt)));
      root.querySelectorAll('.wpane').forEach(p => { p.hidden = p.dataset.p !== WT; });
    }));
  } };
}

/* ---------- one day ---------- */
async function day(date) {
  const { esc } = H, cfg = await loadCfg(), data = await loadAll();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return { html: '<h1>Not found</h1>' + back('#/hours', 'Work hours') };
  const off = offKind(data.leaves, date, cfg), rec = data.days.find(d => d.date === date), cr = creditMap(data.leaves, cfg)[date] || 0, today = H.today();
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
      sum.innerHTML = `<div class="kv"><span>Required</span><b>${off ? 'None (' + esc(off) + ')' : hm(c.req)}</b></div><div class="kv"><span>Time in the office</span><b>${hm(c.present)}</b></div>
        <div class="kv"><span>Lunch taken off</span><b>${hm(c.lunchOff)}</b></div><div class="kv"><span>Worked</span><b>${hm(c.net)}</b></div>
        ${c.gapAwol ? `<div class="kv"><span>Out of the office beyond lunch</span><b>${hm(c.gapAwol)}</b></div>` : ''}${c.credit ? `<div class="kv"><span>Leave or holiday</span><b>${hm(c.credit)}</b></div>` : ''}
        ${c.effShort > 0 ? `<span class="pill red" style="align-self:flex-start">AWOL ${hm(c.effShort)}</span>` : c.surplus > 0 ? `<span class="pill green" style="align-self:flex-start">Extra ${hm(c.surplus)}</span>` : ''}${c.bad ? '<span class="note">Check the times: a clock out is missing or earlier than the clock in.</span>' : ''}`;
    };
    const draw = () => {
      box.innerHTML = `${p.map((s, i) => `<div class="nbk" data-r="${i}"><div class="row" style="gap:10px"><label class="f" style="flex:1;min-width:0">In${tin("data-in", s.in)}</label><label class="f" style="flex:1;min-width:0">Out${tin("data-out", s.out)}</label></div><button type="button" class="link" data-rm="${i}" style="align-self:flex-end">Remove</button></div>`).join('') || '<div class="empty">No times yet.</div>'}
        <button type="button" class="btn ghost" id="add">+ Clock in / out</button><label class="f">Note for this day<textarea id="dn" rows="3" placeholder="For example: doctor at 10:00, worked from home">${esc(rec && rec.note || '')}</textarea></label><button class="btn" id="sv">Save</button>${rec ? '<button class="btn danger" id="del">Delete this day\'s times</button>' : ''}`;
      box.querySelectorAll('input').forEach(i => i.addEventListener('input', () => setTimeout(calc, 0)));
      box.querySelector('#add').addEventListener('click', () => { grab(); p.push({ in: '', out: '' }); draw(); });
      box.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { grab(); p.splice(+b.dataset.rm, 1); draw(); }));
      box.querySelector('#sv').addEventListener('click', async () => {
        grab(); const used = p.filter(x => x.in);
        for (const x of used) if (!/^\d{2}:\d{2}$/.test(x.in) || (x.out && !/^\d{2}:\d{2}$/.test(x.out))) { H.toast('Type the times like 07:30'); return; }
        for (const x of used) if (x.out && toMin(x.out) < toMin(x.in)) { H.toast('A clock out is earlier than its clock in'); return; }
        await saveDay(date, used, rec, box.querySelector('#dn').value); H.toast('Saved'); location.hash = '#/hours';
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
  const KINDS = ['Annual leave', 'Overtime leave', 'Unpaid annual leave', 'Sick leave', 'Family responsibility', 'Study leave', 'Public holiday', 'Other'];
  return { html: `${back('#/hours/lv', 'Leave')}<h1>${ex ? 'Edit leave' : 'Add leave or holiday'}</h1>
    <div class="col" style="gap:14px">
      <label class="f">Type<select id="lk">${KINDS.map(k => `<option${k === v.kind ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
      <label class="f">Length<select id="lm"><option value="full"${part ? '' : ' selected'}>Whole day or days</option><option value="part"${part ? ' selected' : ''}>Part of a day (hours and minutes)</option></select></label>
      <label class="f">Date<input type="date" id="lf" value="${esc(v.from)}"></label>
      <label class="f" id="lt-w">Last day (leave empty for one day)<input type="date" id="lt" value="${esc(v.to || '')}"></label>
      <div class="row" style="gap:10px" id="lp-w"><label class="f" style="flex:1">Hours<input type="text" inputmode="numeric" id="lh" value="${part ? Math.floor(+v.mins / 60) : ''}" placeholder="0"></label><label class="f" style="flex:1">Minutes<input type="text" inputmode="numeric" id="lmin" value="${part ? +v.mins % 60 : ''}" placeholder="0"></label></div>
      <label class="f">Reason (optional)<input type="text" id="lr" value="${esc(v.note || '')}" autocomplete="off" placeholder="Shutdown, Annual check up..."></label>
      <span class="note">Leave and public holidays fill the time you were short on those days, so they stop it counting as AWOL. Weekends are skipped. Annual, sick and overtime leave also show on the Leave screen.</span>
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
      const rec = { mod: 'leave', kind: $('#lk').value, from, to: to === from ? '' : to, mins, note: $('#lr').value.trim(), created: ex ? ex.created : Date.now(), updated: Date.now() };
      if (ex) { rec.id = ex.id; await H.db.put('records', rec); } else await H.db.add('records', rec);
      HM = from.slice(0, 7); LY = from.slice(0, 4); H.toast('Saved'); location.hash = '#/hours/lv';
    });
    const d = $('#del'); if (d) d.addEventListener('click', async () => { if (!confirm('Delete this entry?')) return; await H.db.del('records', ex.id); location.hash = '#/hours/lv'; });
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
      <label class="f">Lunch is only taken off if you were still at work after${'' }${tin('id="lb"', pad(Math.floor((cfg.lunchBy ?? 780) / 60)) + ':' + pad((cfg.lunchBy ?? 780) % 60))}</label>
      <span class="note">Any time out of the office beyond the lunch break is counted as AWOL.</span></div>
    <button class="btn" id="sv">Save</button><button class="btn ghost" id="rs">Back to the standard rules</button>`,
  bind(root) {
    maskTimes(root);
    const g = id => parseInt(root.querySelector('#' + id).value, 10) || 0;
    root.querySelector('#sv').addEventListener('click', async () => {
      const c = { mt: g('mth') * 60 + g('mtm'), fr: g('frh') * 60 + g('frm'), lunch: g('lu'), cut: toMin(root.querySelector('#cut').value) ?? DEF.cut, lunchFri: root.querySelector('#lf').value === 'yes', lunchBy: toMin(root.querySelector('#lb').value) ?? DEF.lunchBy };
      await H.db.setSetting('hoursCfg', c); H.toast('Saved'); location.hash = '#/hours';
    });
    root.querySelector('#rs').addEventListener('click', async () => { await H.db.setSetting('hoursCfg', { ...DEF }); H.toast('Standard rules restored'); location.hash = '#/hours'; });
  } };
}


/* ---------- salary increases ---------- */
const rand = n => 'R ' + (Number(n) || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const pc = n => (Math.round(n * 1000) / 1000).toString() + '%';
export function salaryCalc(cfg, raises) {
  if (!cfg || !(cfg.amount > 0)) return null;
  const list = [...raises].sort((a, b) => (+a.year - +b.year) || String(a.eff || '').localeCompare(String(b.eff || '')) || a.id - b.id);
  let cur = Math.round(cfg.amount * 100) / 100;
  const rows = list.map(r => { const before = cur; cur = Math.round(before * (1 + r.pct / 100) * 100) / 100; return { ...r, before, after: cur, diff: Math.round((cur - before) * 100) / 100 }; });
  return { start: Math.round(cfg.amount * 100) / 100, rows, now: cur, total: cfg.amount ? (cur / cfg.amount - 1) * 100 : 0 };
}
async function pay() {
  const { esc } = H, cfg = await H.db.getSetting('salaryCfg', null);
  const raises = (await H.db.getAll('records')).filter(r => r.mod === 'raise');
  const c = salaryCalc(cfg, raises), per = cfg && cfg.per === 'Annual' ? 'per year' : 'per month';
  if (!c) return { html: `${back('#/hours', 'Work hours')}<h1>Salary increases</h1><div class="card"><h2>Set your starting salary</h2><span class="note">Enter the salary you started from. Then add each increase with its year and percentage, and the app works out the new salary every time.</span><a class="btn" href="#/hours/payset">Set starting salary</a></div>` };
  const byYear = {}; c.rows.forEach(r => (byYear[r.year] = byYear[r.year] || []).push(r));
  const years = Object.keys(byYear).sort((a, b) => b - a);
  return { html: `${back('#/hours', 'Work hours')}<div class="head"><div class="col"><span class="sub">${esc(per)}</span><h1>Salary increases</h1></div><a class="fab" href="#/hours/raise/new" aria-label="Add increase">${H.svg(H.ICON.plus, 22, 2)}</a></div>
    <div class="card"><span class="sub">Current salary</span><span class="big">${rand(c.now)}</span>
      <div class="kv"><span>Starting salary${cfg.year ? ' (' + esc(String(cfg.year)) + ')' : ''}</span><b>${rand(c.start)}</b></div>
      <div class="kv"><span>Increases so far</span><b>${c.rows.length}</b></div>
      <div class="kv"><span>Total growth</span><b>${pc(c.total)}</b></div>
      <a class="link" href="#/hours/payset">Change starting salary</a></div>
    ${c.rows.length ? years.map(y => `<div class="col" style="gap:8px"><h2>${esc(y)}</h2><div class="list">${byYear[y].map(r => `<a class="item" href="#/hours/raise/${r.id}"><span class="col" style="flex:1;min-width:0"><span class="t">+${pc(r.pct)} to ${rand(r.after)}</span><span class="s">${rand(r.before)} + ${rand(r.diff)}${r.eff ? ', from ' + esc(r.eff) : ''}${r.note ? ', ' + esc(r.note) : ''}</span></span>${H.svg(H.ICON.chev, 20, 2)}</a>`).join('')}</div></div>`).join('') : '<div class="empty">No increases yet. Tap + to add the first one.</div>'}` };
}
async function paySet() {
  const { esc } = H, cfg = await H.db.getSetting('salaryCfg', null) || { amount: '', year: '', per: 'Monthly' };
  return { html: `${back('#/hours/pay', 'Salary')}<h1>Starting salary</h1><div class="col" style="gap:14px">
    <label class="f">Starting salary (Rand)<input type="text" inputmode="decimal" id="sa" value="${esc(String(cfg.amount ?? ''))}" placeholder="0.00" autocomplete="off"></label>
    <label class="f">This is<select id="sp"><option${cfg.per !== 'Annual' ? ' selected' : ''}>Monthly</option><option${cfg.per === 'Annual' ? ' selected' : ''}>Annual</option></select></label>
    <label class="f">Year it started (optional)<input type="text" inputmode="numeric" id="sy" value="${esc(String(cfg.year || ''))}" maxlength="4" placeholder="2020" autocomplete="off"></label>
    <span class="note">Changing this recalculates every increase.</span><button class="btn" id="sv">Save</button></div>`,
  bind(root) {
    root.querySelector('#sv').addEventListener('click', async () => {
      const amount = parseFloat(root.querySelector('#sa').value.replace(/\s/g, '').replace(',', '.'));
      if (!(amount > 0)) { H.toast('Enter the starting salary'); return; }
      await H.db.setSetting('salaryCfg', { amount, per: root.querySelector('#sp').value, year: root.querySelector('#sy').value.trim() });
      H.toast('Saved'); location.hash = '#/hours/pay';
    });
  } };
}
async function raise(id) {
  const { esc } = H, ex = id === 'new' ? null : (await H.db.getAll('records')).find(r => r.id === +id && r.mod === 'raise');
  if (id !== 'new' && !ex) return { html: '<h1>Not found</h1>' + back('#/hours/pay', 'Salary') };
  const cfg = await H.db.getSetting('salaryCfg', null);
  if (!cfg) { location.hash = '#/hours/payset'; return { html: '' }; }
  const v = ex ? { ...ex } : { year: H.today().slice(0, 4), pct: '', eff: '', note: '' };
  return { html: `${back('#/hours/pay', 'Salary')}<h1>${ex ? 'Edit increase' : 'Add increase'}</h1><div class="col" style="gap:14px">
    <label class="f">Year<input type="text" inputmode="numeric" id="ry" value="${esc(String(v.year))}" maxlength="4" autocomplete="off"></label>
    <label class="f">Increase (%)<input type="text" inputmode="decimal" id="rp" value="${esc(String(v.pct))}" placeholder="5.5" autocomplete="off"></label>
    <label class="f">Effective from, so two in one year stay in order (optional)<input type="date" id="re" value="${esc(v.eff || '')}"></label>
    <label class="f">Note (optional)<input type="text" id="rn" value="${esc(v.note || '')}" placeholder="Annual increase, promotion..." autocomplete="off"></label>
    <div class="card" id="rv" style="display:none"></div>
    <button class="btn" id="sv">Save</button>${ex ? '<button class="btn danger" id="del">Delete</button>' : ''}</div>`,
  bind(root) {
    const $ = s => root.querySelector(s);
    const num = () => parseFloat($('#rp').value.replace(',', '.'));
    const prev = async () => { const rs = (await H.db.getAll('records')).filter(r => r.mod === 'raise' && (!ex || r.id !== ex.id)); const c = salaryCalc(cfg, rs); return c ? c.now : 0; };
    const calc = async () => { const p = num(), el = $('#rv'); if (!Number.isFinite(p) || ex) { el.style.display = 'none'; return; } const b = await prev(); el.style.display = ''; el.innerHTML = `<span class="sub">Latest salary ${rand(b)} becomes</span><span class="big">${rand(Math.round(b * (1 + p / 100) * 100) / 100)}</span>`; };
    $('#rp').addEventListener('input', calc);
    $('#sv').addEventListener('click', async () => {
      const year = $('#ry').value.trim(), pct = num();
      if (!/^\d{4}$/.test(year)) { H.toast('Enter the year, for example 2026'); return; }
      if (!Number.isFinite(pct)) { H.toast('Enter the percentage'); return; }
      const o = { mod: 'raise', year, pct, eff: $('#re').value, note: $('#rn').value.trim(), updated: Date.now() };
      if (ex) await H.db.put('records', { ...ex, ...o }); else await H.db.add('records', { ...o, created: Date.now() });
      H.toast('Saved'); location.hash = '#/hours/pay';
    });
    const d = $('#del'); if (d) d.addEventListener('click', async () => { if (!confirm('Delete this increase?')) return; await H.db.del('records', ex.id); location.hash = '#/hours/pay'; });
  } };
}

/* ---------- leave balance ---------- */
const fd = n => (Math.round(n * 10000) / 10000).toFixed(4).replace(/\.?0+$/, '') || '0';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let LY = null;
const loadLvCfg = async () => ({ start: H.today().slice(0, 4), openA: 0, acc: 1.75, openO: 0, ...(await H.db.getSetting('leaveCfg', {})) });
/* the days of each leave entry as [date, days] */
export const holidaySet = (leaves, cfg) => { const h = new Set(); for (const l of leaves) if (l.kind === 'Public holiday' && !(l.mins != null && l.mins !== '')) for (const [d] of leaveDays(l, cfg)) h.add(d); return h; };
export function leaveDays(l, cfg, hol) {
  if (!l.from) return [];
  if (hol && l.kind !== 'Public holiday') return leaveDays(l, cfg).filter(([d]) => !hol.has(d));
  if (l.mins != null && l.mins !== '') { const r = reqFor(l.from, cfg) || cfg.mt; return [[l.from, +l.mins / r]]; }
  const o = []; for (let d = l.from, n = 0; d <= (l.to || l.from) && n < 400; d = addDays(d, 1), n++) if (reqFor(d, cfg)) o.push([d, 1]);
  return o;
}
/* Month by month balances: annual opening + accrual + credit - taken; overtime leave separately. Chains from the start year. */
export function leaveCalc(year, data, lc, cfg) {
  const y0 = +lc.start || +year, taken = { A: {}, O: {} }, byKind = {}, adj = { A: {}, O: {} }, hol = holidaySet(data.leaves, cfg);
  for (const l of data.leaves) for (const [d, n] of leaveDays(l, cfg, hol)) {
    const ym = d.slice(0, 7), p = l.kind === 'Annual leave' ? 'A' : l.kind === 'Overtime leave' ? 'O' : null;
    if (p) taken[p][ym] = (taken[p][ym] || 0) + n;
    if (d.startsWith(year)) byKind[l.kind] = (byKind[l.kind] || 0) + n;
  }
  for (const a of data.adjs) { const p = a.pool === 'Overtime leave' ? 'O' : 'A', ym = a.date.slice(0, 7); adj[p][ym] = (adj[p][ym] || 0) + (+a.days || 0); }
  let oA = +lc.openA || 0, oO = +lc.openO || 0; const rows = [];
  for (let y = y0; y <= +year; y++) for (let m = 1; m <= 12; m++) {
    const ym = `${y}-${pad(m)}`, tA = taken.A[ym] || 0, tO = taken.O[ym] || 0, cr = adj.A[ym] || 0, ea = adj.O[ym] || 0, acc = +lc.acc || 0;
    const cA = oA + acc + cr - tA, cO = oO + ea - tO;
    if (y === +year) rows.push({ m, ym, openA: oA, acc, cred: cr, takenA: tA, closeA: cA, earnO: ea, takenO: tO, closeO: cO, total: cA + cO });
    oA = cA; oO = cO;
  }
  return { rows, byKind };
}
async function lvScreen() {
  const { esc } = H, data = await loadAll(), lc = await loadLvCfg(), cfg = await loadCfg(), today = H.today();
  const year = LY || today.slice(0, 4), calc = leaveCalc(year, data, lc, cfg), set = !!(await H.db.getSetting('leaveCfg', null));
  const years = [...new Set([today.slice(0, 4), lc.start, ...data.leaves.map(l => l.from.slice(0, 4))])].sort();
  const cm = year === today.slice(0, 4) ? +today.slice(5, 7) : 12, cur = calc.rows[cm - 1], last = calc.rows[11];
  const list = data.leaves.filter(l => (l.to || l.from) >= year + '-01-01' && l.from <= year + '-12-31').sort((a, b) => b.from.localeCompare(a.from));
  const adjs = data.adjs.filter(a => a.date.startsWith(year)).sort((a, b) => b.date.localeCompare(a.date));
  const hol = holidaySet(data.leaves, cfg), daysOf = l => leaveDays(l, cfg, hol).filter(([d]) => d.startsWith(year)).reduce((n, x) => n + x[1], 0);
  const th = 'padding:6px 8px;text-align:right;white-space:nowrap';
  return { html: `${back('#/hours', 'Work hours')}<div class="head"><div class="col"><span class="sub">Work hours</span><h1>Leave</h1></div><a class="fab" href="#/hours/leave/new" aria-label="Add leave">${H.svg(H.ICON.plus, 22, 2)}</a></div>
    <div class="row" style="gap:10px"><button class="btn ghost" id="py" style="flex:none;width:52px">${H.svg(H.ICON.back, 18, 2)}</button><div class="card" style="flex:1;text-align:center;padding:10px"><b>${year}</b></div><button class="btn ghost" id="ny" style="flex:none;width:52px">${H.svg(H.ICON.chev, 18, 2)}</button></div>
    ${!set ? '<div class="card"><h2>Set up your balances first</h2><span class="note">Enter your opening annual leave, the monthly amount you earn and your overtime leave days. Use the January figures from your sheet.</span><a class="btn" href="#/hours/lvset">Set up balances</a></div>' : ''}
    <div class="card"><span class="sub">Annual leave left (end of ${MONTHS[cm - 1]})</span><span class="big">${cur ? fd(cur.closeA) : '0'} days</span>
      <div class="kv"><span>Overtime leave owed to you</span><b style="${cur && cur.closeO < -0.001 ? 'color:var(--red)' : ''}">${cur ? (cur.closeO > 0.001 ? fd(cur.closeO) + ' days' : cur.closeO < -0.001 ? fd(cur.closeO) + ' days (more taken than owed)' : 'Used up') : '0 days'}</b></div><div class="kv"><span>Annual and overtime together</span><b>${cur ? fd(cur.total) : '0'} days</b></div>${cm === 12 ? '' : `<div class="kv"><span>Annual at the end of December</span><b>${last ? fd(last.closeA) : '0'} days</b></div>`}</div>
    ${tabsBar([['taken', 'Taken'], ['months', 'Months'], ['credit', 'Credit']], LT)}
    <div class="col" data-p="taken" style="gap:8px"><div class="row between"><h2>Leave taken</h2><a class="link" href="#/hours/leave/new">Add</a></div>${list.length ? `<div class="list">${list.map(l => `<a class="item" href="#/hours/leave/${l.id}"><span class="col" style="flex:1;min-width:0"><span class="t">${dmy(l.from)}${l.to && l.to !== l.from ? ' to ' + dmy(l.to) : ''}, ${esc(l.kind)}</span><span class="s">${esc(l.note || '')}</span></span><span class="pill">${fd(daysOf(l))} day${daysOf(l) === 1 ? '' : 's'}</span></a>`).join('')}</div>` : '<div class="empty">No leave captured for this year.</div>'}</div>
    <div class="card" data-p="taken"><h2>Leave taken in ${year}</h2>${Object.keys(calc.byKind).length ? Object.entries(calc.byKind).map(([k, n]) => `<div class="kv"><span>${esc(k)}</span><b>${fd(n)}</b></div>`).join('') : '<span class="note">None yet.</span>'}</div>
    <div class="card" data-p="months"><h2>Month by month (days)</h2><div style="overflow-x:auto"><table style="border-collapse:collapse;font-size:13.5px"><tr style="opacity:.75"><th style="text-align:left;padding:6px 8px 6px 0">Month</th><th style="${th}">Opening</th><th style="${th}">Earned</th><th style="${th}">Credit</th><th style="${th}">Taken</th><th style="${th}">Annual</th><th style="${th}">Overtime</th><th style="${th}">Total</th></tr>
      ${calc.rows.map(r => `<tr${r.m === cm ? ' style="font-weight:700"' : ''}><td style="padding:6px 8px 6px 0">${MONTHS[r.m - 1]}</td><td style="${th}">${fd(r.openA)}</td><td style="${th}">${fd(r.acc)}</td><td style="${th}">${r.cred ? fd(r.cred) : ''}</td><td style="${th}">${r.takenA ? fd(r.takenA) : ''}</td><td style="${th}">${fd(r.closeA)}</td><td style="${th}">${fd(r.closeO)}</td><td style="${th}">${fd(r.total)}</td></tr>`).join('')}</table></div>
      <span class="note">Annual = opening + earned + credit - taken. Overtime leave is its own pool that only goes down as you use it. Sick leave, unpaid leave and public holidays do not change either balance, and a public holiday inside a leave period is not counted as a leave day.</span></div>
    <div class="col" data-p="credit" style="gap:10px"><div class="col" style="gap:8px"><div class="row between"><h2>Credit and bought leave</h2><a class="link" href="#/hours/lvadj/new">Add</a></div>${adjs.length ? `<div class="list">${adjs.map(a => `<a class="item" href="#/hours/lvadj/${a.id}"><span class="col" style="flex:1;min-width:0"><span class="t">${dmy(a.date)}, ${esc(a.pool)}</span><span class="s">${esc(a.note || '')}</span></span><span class="pill">${+a.days > 0 ? '+' : ''}${fd(+a.days)}</span></a>`).join('')}</div>` : '<div class="empty">None. Use this for bought leave or leave credited to you.</div>'}</div>
    <a class="item" href="#/hours/lvset"><span class="col" style="flex:1"><span class="t">Balance set up</span><span class="s">Opening balance, monthly earned, start year</span></span>${H.svg(H.ICON.chev, 20, 2)}</a></div>`,
  bind(root) {
    bindPanes(root, LT, k => { LT = k; });
    root.querySelector('#py').addEventListener('click', () => { LY = String(+year - 1); H.render(true); });
    root.querySelector('#ny').addEventListener('click', () => { LY = String(+year + 1); H.render(true); });
  } };
}
async function lvSet() {
  const lc = await loadLvCfg(), f = (id, l, v, m = 'decimal') => `<label class="f">${l}<input type="text" inputmode="${m}" id="${id}" value="${H.esc(String(v))}" autocomplete="off"></label>`;
  return { html: `${back('#/hours/lv', 'Leave')}<h1>Balance set up</h1><div class="col" style="gap:14px">
    ${f('ls', 'Year your balances start', lc.start, 'numeric')}${f('lo', 'Annual leave you had on 1 January of that year (days)', lc.openA)}${f('la', 'Annual leave you earn each month (days)', lc.acc)}${f('lt', 'Overtime leave owed to you on 1 January of that year (days)', lc.openO)}
    <span class="note">Use the Opening figure for January from your sheet, 1.75 a month if that is what you earn, and the overtime leave days owed to you before any were taken in January. Overtime leave is not topped up again, so once those days are used up it stays at 0. Later years carry forward by themselves. Capture leave from before the start year is ignored for the balance.</span>
    <button class="btn" id="sv">Save</button></div>`,
  bind(root) {
    const n = id => parseFloat(root.querySelector('#' + id).value.replace(',', '.')) || 0;
    root.querySelector('#sv').addEventListener('click', async () => {
      const st = parseInt(root.querySelector('#ls').value, 10); if (!(st > 2000)) { H.toast('Enter a year like 2026'); return; }
      await H.db.setSetting('leaveCfg', { start: String(st), openA: n('lo'), acc: n('la'), openO: n('lt') }); LY = null; H.toast('Saved'); location.hash = '#/hours/lv';
    });
  } };
}
async function lvAdj(id) {
  const { esc } = H, data = await loadAll(), ex = id === 'new' ? null : data.adjs.find(a => a.id === +id);
  if (id !== 'new' && !ex) return { html: '<h1>Not found</h1>' + back('#/hours/lv', 'Leave') };
  const v = ex ? { ...ex } : { pool: 'Annual leave', date: H.today(), days: '', note: '' };
  return { html: `${back('#/hours/lv', 'Leave')}<h1>${ex ? 'Edit entry' : 'Add credit or bought leave'}</h1><div class="col" style="gap:14px">
    <label class="f">Which leave<select id="ap">${(ex && ex.pool === 'Overtime leave' ? ['Annual leave', 'Overtime leave'] : ['Annual leave']).map(k => `<option${k === v.pool ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
    <label class="f">Date<input type="date" id="ad" value="${esc(v.date)}"></label>
    <label class="f">Days (use a minus to take days off)<input type="text" inputmode="decimal" id="an" value="${esc(String(v.days ?? ''))}" placeholder="1" autocomplete="off"></label>
    <label class="f">Note (optional)<input type="text" id="at" value="${esc(v.note || '')}" autocomplete="off" placeholder="Bought leave, worked Saturday..."></label>
    <button class="btn" id="sv">Save</button>${ex ? '<button class="btn danger" id="del">Delete</button>' : ''}</div>`,
  bind(root) {
    const $ = s => root.querySelector(s);
    $('#sv').addEventListener('click', async () => {
      const days = parseFloat($('#an').value.replace(',', '.')), date = $('#ad').value;
      if (!date) { H.toast('Choose the date'); return; } if (!Number.isFinite(days) || !days) { H.toast('Enter the number of days'); return; }
      const o = { mod: 'leaveadj', pool: $('#ap').value, date, days, note: $('#at').value.trim(), updated: Date.now() };
      if (ex) await H.db.put('records', { ...ex, ...o }); else await H.db.add('records', { ...o, created: Date.now() });
      LY = date.slice(0, 4); H.toast('Saved'); location.hash = '#/hours/lv';
    });
    const d = $('#del'); if (d) d.addEventListener('click', async () => { if (!confirm('Delete this entry?')) return; await H.db.del('records', ex.id); location.hash = '#/hours/lv'; });
  } };
}

/* ---------- overtime ---------- */
async function overtime(id, pre) {
  const { esc } = H, data = await loadAll(), ex = id === 'new' ? null : data.ots.find(l => l.id === +id);
  if (id !== 'new' && !ex) return { html: '<h1>Not found</h1>' + back('#/hours', 'Work hours') };
  const v = ex ? { ...ex } : { date: /^\d{4}-\d{2}-\d{2}$/.test(pre || '') ? pre : H.today(), from: '', to: '', note: '' };
  return { html: `${back('#/hours', 'Work hours')}<h1>${ex ? 'Edit overtime' : 'Add overtime'}</h1>
    <div class="col" style="gap:14px">
      <label class="f">Date<input type="date" id="od" value="${esc(v.date)}"></label>
      <div class="row" style="gap:10px"><label class="f" style="flex:1;min-width:0">Start${tin('id="of"', v.from)}</label><label class="f" style="flex:1;min-width:0">End${tin('id="ot"', v.to)}</label></div>
      <label class="f">Note (optional)<input type="text" id="on" value="${esc(v.note || '')}" autocomplete="off"></label>
      <span class="note" id="op"></span>
      <span class="note">Add another entry for a second period on the same day. Overtime never fills AWOL and does not count as hours worked.</span>
      <button class="btn" id="sv">Save</button>${ex ? '<button class="btn danger" id="del">Delete</button>' : ''}</div>`,
  bind(root) {
    const $ = s => root.querySelector(s); maskTimes(root);
    const prev = () => { const a = toMin(fixTime($('#of').value)), b = toMin(fixTime($('#ot').value)), d = $('#od').value; $('#op').textContent = a != null && b != null && (b === 0 && a > 0 ? 1440 : b) > a && d ? (() => { const others = data.ots.filter(o => o.date === d && (!ex || o.id !== ex.id)), r = otSplit(d, [...others, { from: fixTime($('#of').value), to: fixTime($('#ot').value) }]), q = otSplit(d, others); const x = r.x15 - q.x15, y = r.x2 - q.x2; return `This entry: ${x ? hm(x) + ' at x1.5' : ''}${x && y ? ' and ' : ''}${y ? hm(y) + ' at x2' : ''}.`; })() : ''; };
    ['#of', '#ot', '#od'].forEach(s => { $(s).addEventListener('input', () => setTimeout(prev, 0)); $(s).addEventListener('change', prev); }); prev();
    $('#sv').addEventListener('click', async () => {
      const date = $('#od').value, from = fixTime($('#of').value), to = fixTime($('#ot').value);
      if (!date) { H.toast('Choose the date'); return; }
      if (toMin(from) == null || toMin(to) == null) { H.toast('Enter the start and end time'); return; }
      if (otEnd({ to }, toMin(from)) <= toMin(from)) { H.toast('The end must be after the start. For midnight use 00:00.'); return; }
      const o = { mod: 'overtime', date, from, to, note: $('#on').value.trim(), updated: Date.now() };
      if (ex) await H.db.put('records', { ...ex, ...o }); else await H.db.add('records', { ...o, created: Date.now() });
      HM = date.slice(0, 7); H.toast('Saved'); location.hash = '#/hours';
    });
    const d = $('#del'); if (d) d.addEventListener('click', async () => { if (!confirm('Delete this overtime?')) return; await H.db.del('records', ex.id); location.hash = '#/hours'; });
  } };
}

/* ---------- stand by ---------- */
async function stand(id) {
  const { esc } = H, data = await loadAll(), ex = id === 'new' ? null : data.stands.find(l => l.id === +id);
  if (id !== 'new' && !ex) return { html: '<h1>Not found</h1>' + back('#/hours', 'Work hours') };
  const v = ex ? { ...ex } : { from: H.today(), to: '', note: '' };
  return { html: `${back('#/hours', 'Work hours')}<h1>${ex ? 'Edit stand by' : 'Add stand by'}</h1>
    <div class="col" style="gap:14px">
      <label class="f">First day<input type="date" id="sf" value="${esc(v.from)}"></label>
      <label class="f">Last day (leave empty for one day)<input type="date" id="st" value="${esc(v.to || '')}"></label>
      <label class="f">Note (optional)<input type="text" id="sn" value="${esc(v.note || '')}" autocomplete="off"></label>
      <span class="note">Weekends count. A stand by week is the first and last day of the week, for example Monday to Sunday. It has no effect on your hours.</span>
      <button class="btn" id="sv">Save</button>${ex ? '<button class="btn danger" id="del">Delete</button>' : ''}</div>`,
  bind(root) {
    const $ = s => root.querySelector(s);
    $('#sv').addEventListener('click', async () => {
      const from = $('#sf').value, to = $('#st').value;
      if (!from) { H.toast('Choose the first day'); return; }
      if (to && to < from) { H.toast('The last day is before the first day'); return; }
      const o = { mod: 'standby', from, to: to === from ? '' : to, note: $('#sn').value.trim(), updated: Date.now() };
      if (ex) await H.db.put('records', { ...ex, ...o }); else await H.db.add('records', { ...o, created: Date.now() });
      HM = from.slice(0, 7); H.toast('Saved'); location.hash = '#/hours';
    });
    const d = $('#del'); if (d) d.addEventListener('click', async () => { if (!confirm('Delete this stand by?')) return; await H.db.del('records', ex.id); location.hash = '#/hours'; });
  } };
}

/* ---------- import history ---------- */
const parseClock = v => {
  if (typeof v === 'number') { const f = v - Math.floor(v); return f > 0 || v === 0 ? Math.round(f * 1440) % 1440 : null; }
  const s = String(v ?? '').trim(); let m;
  if ((m = s.match(/(\d{1,2})\s*[:h.]\s*(\d{2})/i))) return +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
  if ((m = s.match(/^(\d{3,4})$/))) { const d = m[1].padStart(4, '0'); return +d.slice(0, 2) < 24 && +d.slice(2) < 60 ? +d.slice(0, 2) * 60 + +d.slice(2) : null; }
  return null;
};
const parseSpan = v => {
  if (v === '' || v == null) return null;
  if (typeof v === 'number') return v < 1 ? Math.round(v * 1440) : Math.round(v * 60);     // 0.1 = 2:24 as an Excel time, 2 = 2 hours
  const s = String(v).trim(); let m;
  if ((m = s.match(/^(\d{1,2}):(\d{2})/))) return +m[1] * 60 + +m[2];
  if ((m = s.match(/^(\d+(?:[.,]\d+)?)\s*h(?:ours?)?\s*(?:(\d+)\s*m(?:in\w*)?)?$/i))) return Math.round(parseFloat(m[1].replace(',', '.')) * 60) + (+m[2] || 0);
  if ((m = s.match(/^(\d+)\s*m(?:in\w*)?$/i))) return +m[1];
  if ((m = s.match(/^\d+(?:[.,]\d+)?$/))) return Math.round(parseFloat(s.replace(',', '.')) * 60);
  return NaN;
};
const hhmm = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const KINDNAMES = ['Annual leave', 'Overtime leave', 'Unpaid annual leave', 'Sick leave', 'Family responsibility', 'Study leave', 'Public holiday', 'Other'];
const findCol = (hdr, names) => { const h = hdr.map(x => String(x ?? '').replace(/\*/g, '').trim().toLowerCase()); for (const n of names) { const i = h.indexOf(n); if (i >= 0) return i; } return -1; };

/* Reads the sheets of a file into work days and leave. Nothing is saved here. */
export function parseSheets(sheets) {
  const days = {}, notes = {}, leaves = [], stands = [], ots = [], errs = [];
  for (const sh of sheets) {
    if (/^read ?me/i.test(sh.name)) continue;
    const hi = headerIndex(sh.rows), hdr = sh.rows[hi] || [], data = sh.rows.slice(hi + 1);
    const cDate = findCol(hdr, ['date', 'day']), cIn = findCol(hdr, ['clock in', 'in', 'time in', 'start', 'start time', 'arrive', 'arrival']), cNote = findCol(hdr, ['notes', 'note', 'comment', 'comments']), cOut = findCol(hdr, ['clock out', 'out', 'time out', 'end', 'end time', 'depart', 'departure']);
    if (/overtime|over ?time/i.test(sh.name)) {
      const oN = findCol(hdr, ['note', 'notes', 'comment']);
      if (cDate < 0 || cIn < 0 || cOut < 0) { errs.push(`Sheet "${sh.name}": I could not find the Date, Start and End columns.`); continue; }
      for (const r of data) {
        if (r.every(x => x === '' || x == null)) continue;
        const date = parseDate(r[cDate]), a = parseClock(r[cIn]), b = parseClock(r[cOut]);
        if (!date) { errs.push(`${sh.name} row ${r.n}: the date is not clear`); continue; }
        if (a == null || b == null || (b === 0 && a > 0 ? 1440 : b) <= a) { errs.push(`${sh.name} row ${r.n}: the start and end times are not clear`); continue; }
        ots.push({ date, from: hhmm(a), to: hhmm(b), note: oN >= 0 ? String(r[oN] ?? '').trim() : '' });
      }
      continue;
    }
    if (cDate >= 0 && cIn >= 0 && cOut >= 0) {
      for (const r of data) {
        if (r.every(x => x === '' || x == null)) continue;
        const date = parseDate(r[cDate]), a = parseClock(r[cIn]), b = parseClock(r[cOut]);
        if (!date) { errs.push(`${sh.name} row ${r.n}: the date is not clear`); continue; }
        if (a == null) { errs.push(`${sh.name} row ${r.n}: the clock in time is not clear`); continue; }
        if (b == null && String(r[cOut] ?? '').trim() !== '') { errs.push(`${sh.name} row ${r.n}: the clock out time is not clear`); continue; }
        if (b != null && b < a) { errs.push(`${sh.name} row ${r.n}: the clock out is before the clock in`); continue; }
        (days[date] = days[date] || []).push({ in: hhmm(a), out: b == null ? '' : hhmm(b) });
        const nn = cNote >= 0 ? String(r[cNote] ?? '').trim() : ''; if (nn) notes[date] = notes[date] ? notes[date] + (notes[date].includes(nn) ? '' : '; ' + nn) : nn;
      }
      continue;
    }
    if (/stand ?by/i.test(sh.name)) {
      const sf = findCol(hdr, ['from', 'from date', 'start', 'start date', 'first day', 'date']), stt = findCol(hdr, ['to', 'to date', 'end', 'end date', 'last day']), sn = findCol(hdr, ['note', 'notes', 'comment']);
      if (sf < 0) { errs.push(`Sheet "${sh.name}": I could not find the From column.`); continue; }
      for (const r of data) {
        if (r.every(x => x === '' || x == null)) continue;
        const from = parseDate(r[sf]), to = stt >= 0 ? parseDate(r[stt]) : '';
        if (!from) { errs.push(`${sh.name} row ${r.n}: the date is not clear`); continue; }
        if (to && to < from) { errs.push(`${sh.name} row ${r.n}: the last day is before the first day`); continue; }
        stands.push({ from, to: to === from ? '' : to, note: sn >= 0 ? String(r[sn] ?? '').trim() : '' });
      }
      continue;
    }
    const cType = findCol(hdr, ['type', 'kind', 'leave type', 'reason']), cFrom = findCol(hdr, ['from', 'from date', 'start date', 'first day', 'date']), cTo = findCol(hdr, ['to', 'to date', 'end date', 'last day']), cLen = findCol(hdr, ['time off', 'time off (hh:mm)', 'hours', 'duration', 'length']), cDays = findCol(hdr, ['days', 'day count', 'no of days']), cRea = findCol(hdr, ['reason', 'note', 'notes', 'comment']);
    if (cFrom >= 0 && (cType >= 0 || cLen >= 0 || cDays >= 0)) {
      for (const r of data) {
        if (r.every(x => x === '' || x == null)) continue;
        const from = parseDate(r[cFrom]), to = cTo >= 0 ? parseDate(r[cTo]) : '', len = cLen >= 0 ? parseSpan(r[cLen]) : null;
        if (!from) { errs.push(`${sh.name} row ${r.n}: the date is not clear`); continue; }
        if (len != null && !(len > 0)) { errs.push(`${sh.name} row ${r.n}: the time off is not clear`); continue; }
        if (to && to < from) { errs.push(`${sh.name} row ${r.n}: the last day is before the first day`); continue; }
        const t = String(cType >= 0 ? r[cType] : '').trim().toLowerCase();
        const kind = KINDNAMES.find(k => k.toLowerCase() === t) || (/unpaid/.test(t) ? 'Unpaid annual leave' : /overtime|\bot\b|time in lieu|toil/.test(t) ? 'Overtime leave' : /public|holiday/.test(t) ? 'Public holiday' : /sick/.test(t) ? 'Sick leave' : /famil/.test(t) ? 'Family responsibility' : /study|exam/.test(t) ? 'Study leave' : /annual|leave|vacation/.test(t) ? 'Annual leave' : 'Other');
        let mins = len, end = to;
        const nd = cDays >= 0 ? parseFloat(String(r[cDays]).replace(',', '.')) : NaN;
        if (len == null && Number.isFinite(nd) && nd > 0) { if (nd < 1) mins = Math.round(nd * (reqFor(from, DEF) || DEF.mt)); else if (nd > 1 && !to) { let d = from, left = Math.round(nd) - 1, n = 0; while (left > 0 && n++ < 400) { d = addDays(d, 1); if (reqFor(d, DEF)) left--; } end = d; } }
        const note = cRea >= 0 && cRea !== cType ? String(r[cRea] ?? '').trim() : '';
        leaves.push({ kind, from, to: mins != null || end === from ? '' : end, mins: mins != null ? mins : null, note });
      }
      continue;
    }
    errs.push(`Sheet "${sh.name}": I could not find the columns. A times sheet needs Date, Clock in and Clock out. A leave sheet needs Type and From.`);
  }
  return { days, notes, leaves, stands, ots, errs };
}

async function importScreen() {
  const data = await loadAll(), haveDay = new Set(data.days.map(d => d.date));
  const haveLeave = new Set(data.leaves.map(l => [l.kind, l.from, l.to || '', l.mins ?? ''].join('|')));
  let parsed = null;
  return { html: `${back('#/hours', 'Work hours')}<h1>Import work times</h1>
    <div class="card"><h2>1. Get the template</h2><span class="note">The Work times sheet has one row for each clock in and out: Date, Clock in, Clock out. If you clocked in and out twice in a day, use two rows with the same date. The Leave sheet is for leave and public holidays.</span>
      <a class="btn ghost" href="Life-Tracker-workhours-template.xlsx" download>Download the Excel template</a></div>
    <div class="card"><h2>2. Choose your file</h2><button class="btn" id="pk">Choose an Excel or CSV file</button><input type="file" id="fl" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></div>
    <div id="sm"></div>`,
  bind(root) {
    const sm = root.querySelector('#sm');
    root.querySelector('#pk').addEventListener('click', () => root.querySelector('#fl').click());
    root.querySelector('#fl').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try { parsed = parseSheets(await readFile(f)); } catch (err) { H.toast(err.message || 'Could not read that file'); return; }
      const newDays = Object.keys(parsed.days).filter(d => !haveDay.has(d)), skipDays = Object.keys(parsed.days).length - newDays.length;
      const newLeave = parsed.leaves.filter(l => !haveLeave.has([l.kind, l.from, l.to || '', l.mins ?? ''].join('|')));
      const sessions = newDays.reduce((n, d) => n + parsed.days[d].length, 0);
      parsed.newDays = newDays; parsed.newLeave = newLeave;
      const haveStand = new Set(data.stands.map(x => x.from + '|' + (x.to || ''))); const newStands = parsed.stands.filter(x => !haveStand.has(x.from + '|' + (x.to || ''))); parsed.newStands = newStands;
      const haveOt = new Set(data.ots.map(x => x.date + '|' + x.from + '|' + x.to)); const newOts = parsed.ots.filter(x => !haveOt.has(x.date + '|' + x.from + '|' + x.to)); parsed.newOts = newOts;
      const nothing = !newDays.length && !newLeave.length && !newStands.length && !newOts.length;
      sm.innerHTML = `<div class="card"><h2>3. Check the summary</h2>
        <div class="kv"><span>Days to add</span><b>${newDays.length}</b></div><div class="kv"><span>Clock in and out pairs</span><b>${sessions}</b></div><div class="kv"><span>Leave and holiday entries</span><b>${newLeave.length}</b></div><div class="kv"><span>Stand by periods</span><b>${newStands.length}</b></div><div class="kv"><span>Overtime entries</span><b>${newOts.length}</b></div>
        ${skipDays ? `<span class="note">${skipDays} day${skipDays === 1 ? '' : 's'} already captured in the app will be skipped, so nothing is overwritten.</span>` : ''}
        ${parsed.leaves.length - newLeave.length ? `<span class="note">${parsed.leaves.length - newLeave.length} leave entr${parsed.leaves.length - newLeave.length === 1 ? 'y is' : 'ies are'} already saved and will be skipped.</span>` : ''}
        ${parsed.errs.length ? `<span class="pill red" style="align-self:flex-start">${parsed.errs.length} row${parsed.errs.length === 1 ? '' : 's'} skipped</span><span class="note">${parsed.errs.slice(0, 6).map(x => H.esc(x)).join('<br>')}${parsed.errs.length > 6 ? '<br>and ' + (parsed.errs.length - 6) + ' more' : ''}</span>` : ''}
        <button class="btn big" id="go" ${nothing ? 'disabled' : ''}>Import ${newDays.length} day${newDays.length === 1 ? '' : 's'}${newLeave.length ? ' and ' + newLeave.length + ' leave' : ''}${newStands.length ? ' and ' + newStands.length + ' stand by' : ''}${newOts.length ? ' and ' + newOts.length + ' overtime' : ''}</button></div>`;
      sm.querySelector('#go').addEventListener('click', async () => {
        const now = Date.now();
        for (const d of newDays) await H.db.add('records', { mod: 'workday', date: d, punches: parsed.days[d].sort((a, b) => a.in.localeCompare(b.in)), note: parsed.notes[d] || '', created: now, updated: now });
        for (const l of newLeave) await H.db.add('records', { mod: 'leave', ...l, created: now, updated: now });
        for (const x of newStands) await H.db.add('records', { mod: 'standby', ...x, created: now, updated: now });
        for (const x of newOts) await H.db.add('records', { mod: 'overtime', ...x, created: now, updated: now });
        const all = [...newDays, ...newLeave.map(l => l.from), ...newStands.map(l => l.from), ...newOts.map(l => l.date)].sort(); if (all.length) HM = all[all.length - 1].slice(0, 7);
        H.toast('Imported'); location.hash = '#/hours';
      });
    });
  } };
}

export async function screen(a, b, c) {
  switch (a) {
    case 'day': return day(b);
    case 'leave': return leave(b || 'new', c);
    case 'stand': return stand(b || 'new');
    case 'ot': return overtime(b || 'new', c);
    case 'lv': return lvScreen();
    case 'lvset': return lvSet();
    case 'lvadj': return lvAdj(b || 'new');
    case 'pay': return pay();
    case 'payset': return paySet();
    case 'raise': return raise(b || 'new');
    case 'rules': return rules();
    case 'import': return importScreen();
    default: return main();
  }
}
