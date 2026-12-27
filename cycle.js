// MC Tracker: cycle log with fertile-window estimates, kept in an encrypted vault behind its own password.
// Everything (period dates and observations) is encrypted with a key made from the password (PBKDF2 + AES-GCM).
// The password is never stored. If it is forgotten the data cannot be recovered.
import { tabsBar, bindPanes } from './ui.js';
let H, KEY = null, SALT = null, DATA = null, LAST = 0, TAB = 'today';
export const init = h => {
  H = h;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (KEY) { relock(); H.pendingRender = location.hash.startsWith('#/cycle'); } }
    else if (H.pendingRender) { H.pendingRender = false; H.render(); }
  });
};
const relock = () => { KEY = null; SALT = null; DATA = null; };
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function derive(pw, salt) {
  const km = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function save() {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, KEY, enc.encode(JSON.stringify(DATA)));
  await H.db.setSetting('cycleVault', { s: b64(SALT), i: b64(iv), c: b64(ct) });
}
async function create(pw) {
  SALT = crypto.getRandomValues(new Uint8Array(16)); KEY = await derive(pw, SALT); DATA = { starts: [], obs: [], n: 1 }; await save();
}
async function open(pw) {
  const v = await H.db.getSetting('cycleVault', null); if (!v) return false;
  try {
    const salt = unb64(v.s), key = await derive(pw, salt);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(v.i) }, key, unb64(v.c));
    DATA = JSON.parse(dec.decode(pt)); KEY = key; SALT = salt; return true;
  } catch (e) { return false; }
}

/* ---------- dates and estimates ---------- */
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const par = s => new Date(s + 'T12:00:00');
export const addDays = (s, n) => { const d = par(s); d.setDate(d.getDate() + n); return iso(d); };
export const diff = (a, b) => Math.round((par(b) - par(a)) / 864e5);
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const lab = s => `${+s.slice(8, 10)} ${MN[+s.slice(5, 7) - 1]}`;
const labY = s => `${lab(s)} ${s.slice(0, 4)}`;
export const FLUID = [['Dry', 0], ['Sticky', 1], ['Creamy', 2], ['Watery', 3], ['Egg white', 4]];
const LUTEAL = 14;
export const LH = ['Not done', 'Negative', 'Faint line', 'Positive'];

/* Best estimate: an LH test or the wettest fluid you saw beats the calendar. Works even with no period dates at all. */
export function estimateAll(starts, obs, today) {
  const e0 = estimate(starts, today), from = e0 ? e0.start : addDays(today, -35);
  const cur = obs.filter(o => o.d >= from && o.d <= today).sort((a, b) => a.d.localeCompare(b.d));
  const ok = o => !e0 || diff(e0.start, o.d) >= 7;                       // ignore fluid right after the period
  const lh = [...cur].reverse().find(o => o.lh === 3 && ok(o));
  const wet = lh ? null : [...cur].reverse().find(o => o.f >= 3 && ok(o));
  const hit = lh || wet; if (!hit) return e0 ? { ...e0, src: 'calendar' } : null;
  const ov = addDays(hit.d, 1), next = addDays(ov, LUTEAL), start = e0 ? e0.start : addDays(ov, -14);
  const len = e0 ? diff(start, next) : 28;
  return { start, len, known: e0 ? e0.known : 0, day: diff(start, today) + 1, next, ov, fertile: [addDays(ov, -5), addDays(ov, 1)], peak: [addDays(ov, -2), ov], ovDay: diff(start, ov) + 1, src: lh ? 'LH test' : 'fluid', seen: hit.d, synth: !e0 };
}

export function cycleLen(starts) {
  const s = [...starts].sort(), d = [];
  for (let i = 1; i < s.length; i++) { const n = diff(s[i - 1], s[i]); if (n >= 18 && n <= 50) d.push(n); }
  const use = d.slice(-6);
  return use.length ? { len: Math.round(use.reduce((a, b) => a + b, 0) / use.length), known: use.length } : { len: 28, known: 0 };
}
export function estimate(starts, today) {
  const s = [...starts].sort().filter(x => x <= today); if (!s.length) return null;
  const start = s[s.length - 1], { len, known } = cycleLen(starts), day = diff(start, today) + 1;
  const next = addDays(start, len), ov = addDays(next, -LUTEAL);
  return { start, len, known, day, next, ov, fertile: [addDays(ov, -5), addDays(ov, 1)], peak: [addDays(ov, -2), ov], ovDay: len - LUTEAL + 1 };
}
/* Estrogen is shown as a shape (0 to 1), not a lab value: low in the period, rising to a peak just before ovulation,
   a sharp drop, a smaller second rise, then low again before the next period. */
export function estroCurve(len) {
  const ov = len - LUTEAL + 1, raw = [[1, .15], [5, .15], [ov - 4, .35], [ov - 1, 1], [ov, .9], [ov + 2, .35], [ov + 7, .6], [len - 2, .25], [len, .15]];
  const pts = []; raw.forEach(p => { if (p[0] >= 1 && p[0] <= len && (!pts.length || p[0] > pts[pts.length - 1][0])) pts.push(p); });
  return d => { if (d <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (d <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (d - x0) / (x1 - x0); } return pts[pts.length - 1][1]; };
}
export function estroLabel(e) {
  const d = e.day, ov = e.ovDay;
  if (!e.synth && d > e.len + 3) return ['Period late', 'The expected period date has passed. A pregnancy test may be worth doing.'];
  if (d <= 5) return ['Low', 'Period days. Estrogen is at its lowest.'];
  if (d < ov - 1) return ['Rising', 'Estrogen is climbing towards ovulation.'];
  if (d <= ov) return ['At its peak', 'Highest estrogen, just before ovulation. This is usually when cervical fluid is wettest.'];
  if (d <= ov + 2) return ['Dropping fast', 'Ovulation has probably just happened.'];
  if (d <= ov + 9) return ['Moderate', 'The smaller second rise after ovulation.'];
  return ['Falling', 'Estrogen is falling towards the next period.'];
}

/* ---------- screens ---------- */
const back = (href, label) => `<a class="back" href="${href}">${H.svg(H.ICON.back, 18, 2)} ${label}</a>`;
const field = (id, label, extra = '') => `<label class="f">${label}<input type="password" id="${id}" autocomplete="off" ${extra}></label>`;

async function gate() {
  const has = !!(await H.db.getSetting('cycleVault', null));
  if (!has) return { html: `${back('#/medical', 'Medical')}<h1>MC Tracker</h1><div class="card" style="gap:10px"><h2>Choose a password</h2>
      <span class="note">This section has its own password, separate from the app lock. Everything in it is encrypted with the password, so nobody can read it without the password, even from a backup file. <b>If you forget it, the data cannot be recovered.</b></span>
      ${field('p1', 'Password (at least 6 characters)')}${field('p2', 'Repeat password')}<button class="btn" id="go">Create</button></div>`,
    bind(root) {
      root.querySelector('#go').addEventListener('click', async () => {
        const a = root.querySelector('#p1').value, b = root.querySelector('#p2').value;
        if (a.length < 6) return H.toast('Use at least 6 characters');
        if (a !== b) return H.toast('The two passwords are different');
        await create(a); LAST = Date.now(); H.toast('MC Tracker is ready'); H.render();
      });
    } };
  return { html: `${back('#/medical', 'Medical')}<h1>MC Tracker</h1><div class="card" style="gap:10px"><h2>Locked</h2>${field('pw', 'Password')}<button class="btn" id="go">Unlock</button></div>`,
    bind(root) {
      const pw = root.querySelector('#pw'), go = async () => {
        const b = root.querySelector('#go'); b.disabled = true;
        if (await open(pw.value)) { LAST = Date.now(); H.render(); return; }
        await new Promise(r => setTimeout(r, 1200)); H.toast('Wrong password'); b.disabled = false; pw.select();
      };
      root.querySelector('#go').addEventListener('click', go); pw.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); pw.focus();
    } };
}

function chart(e) {
  const L = e.len, f = estroCurve(L), W = 320, Hh = 110, px = d => 8 + (d - 1) * (W - 16) / (L - 1), py = v => 96 - v * 80;
  const pts = []; for (let d = 1; d <= L; d++) pts.push(`${px(d).toFixed(1)},${py(f(d)).toFixed(1)}`);
  const ov = e.ovDay, band = (a, b, c) => `<rect x="${px(Math.max(1, a)).toFixed(1)}" y="8" width="${(px(Math.min(L, b)) - px(Math.max(1, a))).toFixed(1)}" height="88" fill="${c}"/>`;
  const t = Math.min(L, Math.max(1, e.day));
  return `<svg viewBox="0 0 ${W} ${Hh}" width="100%" role="img" aria-label="Estimated estrogen over the cycle" style="display:block">
    ${band(ov - 5, ov + 1, 'rgba(95,201,160,.14)')}${band(ov - 2, ov, 'rgba(95,201,160,.28)')}
    <path d="M${pts.join(' L')}" fill="none" stroke="#e58fb4" stroke-width="2.4" stroke-linejoin="round"/>
    <line x1="${px(t).toFixed(1)}" x2="${px(t).toFixed(1)}" y1="8" y2="96" stroke="#fff" stroke-opacity=".8" stroke-dasharray="3 3"/>
    <circle cx="${px(t).toFixed(1)}" cy="${py(f(t)).toFixed(1)}" r="4" fill="#fff"/>
    <line x1="8" x2="${W - 8}" y1="96" y2="96" stroke="#fff" stroke-opacity=".2"/>
    <text x="8" y="108" font-size="9" fill="#9aa">Day 1</text><text x="${W - 8}" y="108" font-size="9" fill="#9aa" text-anchor="end">Day ${L}</text></svg>`;
}

async function main() {
  const today = H.today(), e = estimateAll(DATA.starts.map(s => s.d), DATA.obs, today);
  const cur = e ? DATA.obs.filter(o => o.d >= e.start).sort((a, b) => b.d.localeCompare(a.d)) : [];
  const wet = cur.filter(o => o.f >= 3).sort((a, b) => b.f - a.f || b.d.localeCompare(a.d))[0];
  const rows = (a, f) => `<div class="list">${a.map(f).join('')}</div>`;
  const chev = H.svg(H.ICON.chev, 20, 2);
  const starts = [...DATA.starts].sort((a, b) => b.d.localeCompare(a.d));
  const todayPane = !e ? `<div class="card"><h2>Start here</h2><span class="note">You do not need old period dates. Add an <b>Observation</b> each day (cervical fluid, and an ovulation (LH) test if you use them). Once watery or egg white fluid or a positive LH test is logged, the fertile days are worked out from that. When the next period starts, tap <b>Period started</b>; each period logged makes the estimates better.</span></div>` : (() => {
    const [lbl, why] = estroLabel(e), inF = today >= e.fertile[0] && today <= e.fertile[1], inP = today >= e.peak[0] && today <= e.peak[1];
    const until = d => { const n = diff(today, d); return n === 0 ? 'today' : n > 0 ? 'in ' + n + ' day' + (n === 1 ? '' : 's') : Math.abs(n) + ' day' + (n === -1 ? '' : 's') + ' ago'; };
    return `<div class="card" style="gap:6px"><span class="sub">${e.synth ? 'Worked out from your observations (no period dates yet)' : `Cycle day ${e.day} of about ${e.len}`}</span><span class="big">${H.esc(lbl)}</span><span class="s">Estimated estrogen. ${H.esc(why)}</span>
        ${inP ? '<span class="pill green" style="align-self:flex-start">Peak fertile days, wettest time</span>' : inF ? '<span class="pill green" style="align-self:flex-start">In the fertile window</span>' : ''}</div>
      <div class="card">${chart(e)}<span class="note">The pink line is the typical estrogen shape for a cycle of this length. The light green band is the fertile window and the darker band the peak days.</span></div>
      <div class="card"><div class="kv"><span>Fertile window</span><b>${lab(e.fertile[0])} to ${lab(e.fertile[1])}</b></div>
        <div class="kv"><span>Peak days (wettest)</span><b>${lab(e.peak[0])} to ${lab(e.peak[1])}</b></div>
        <div class="kv"><span>Based on</span><b>${e.src === 'calendar' ? 'Cycle length' : e.src === 'LH test' ? 'Positive LH test, ' + lab(e.seen) : 'Wettest fluid, ' + lab(e.seen)}</b></div>
        <div class="kv"><span>Ovulation (estimate)</span><b>${lab(e.ov)}, ${until(e.ov)}</b></div>
        <div class="kv"><span>Next period expected</span><b>${lab(e.next)}, ${until(e.next)}</b></div>
        ${wet && e.src === 'calendar' ? `<div class="kv"><span>Wettest seen this cycle</span><b>${lab(wet.d)} (${FLUID[wet.f][0]})</b></div>` : ''}</div>
      <span class="note">${e.synth ? 'With no period dates the next period is simply 14 days after the estimated ovulation.' : e.known ? `Based on the average of your last ${e.known} cycle${e.known === 1 ? '' : 's'} (${e.len} days).` : 'Using a 28 day cycle until two periods are logged.'} Ovulation is assumed 14 days before the next period. These are estimates for planning, not lab results; cycles vary. Observations of cervical fluid are the best way to confirm the real peak.</span>`;
  })();
  return { html: `${back('#/medical', 'Medical')}<div class="head"><div class="col"><span class="sub">Private, encrypted</span><h1>MC Tracker</h1></div><a class="btn ghost sm" href="#/cycle/set" style="width:auto">Lock and settings</a></div>
    <div class="row" style="gap:8px"><a class="btn" href="#/cycle/start/new" style="flex:1">+ Period started</a><a class="btn ghost" href="#/cycle/obs/new" style="flex:1">+ Observation</a></div>
    ${tabsBar([['today', 'Today'], ['obs', 'Observations'], ['hist', 'Periods']], TAB)}
    <div data-p="today" class="col" style="gap:12px">${todayPane}</div>
    <div data-p="obs">${DATA.obs.length ? rows([...DATA.obs].sort((a, b) => b.d.localeCompare(a.d)), o => `<a class="item" href="#/cycle/obs/${o.id}"><span class="col" style="flex:1;min-width:0"><span class="t">${labY(o.d)}: ${FLUID[o.f][0]}${o.lh > 1 ? ', LH ' + LH[o.lh].toLowerCase() : ''}</span>${o.n ? `<span class="s">${H.esc(o.n)}</span>` : ''}</span>${chev}</a>`) : '<div class="empty">No observations yet. Tap + Observation to note cervical fluid or anything else you notice.</div>'}</div>
    <div data-p="hist">${starts.length ? rows(starts, (s) => { const nx = [...DATA.starts].map(x => x.d).sort().find(d => d > s.d); return `<a class="item" href="#/cycle/start/${s.id}"><span class="col" style="flex:1"><span class="t">${labY(s.d)}</span><span class="s">${nx ? diff(s.d, nx) + ' day cycle' : 'Current cycle'}${s.n ? ', ' + H.esc(s.n) : ''}</span></span>${chev}</a>`; }) : '<div class="empty">No periods logged yet.</div>'}</div>`,
  bind(root) { bindPanes(root, TAB, k => { TAB = k; }); } };
}

function startForm(id) {
  const ex = id === 'new' ? null : DATA.starts.find(s => s.id === +id), v = ex || { d: H.today(), n: '' };
  return { html: `${back('#/cycle', 'MC Tracker')}<h1>${ex ? 'Edit period' : 'Period started'}</h1><div class="col" style="gap:14px">
    <label class="f">First day of bleeding<input type="date" id="d" value="${v.d}"></label>
    <label class="f">Note (optional)<input type="text" id="n" value="${H.esc(v.n || '')}" autocomplete="off"></label>
    <button class="btn" id="sv">Save</button>${ex ? '<button class="btn danger" id="del">Delete</button>' : ''}</div>`,
  bind(root) {
    const $ = s => root.querySelector(s);
    $('#sv').addEventListener('click', async () => {
      const d = $('#d').value; if (!d) return H.toast('Pick the date');
      if (DATA.starts.some(s => s.d === d && (!ex || s.id !== ex.id))) return H.toast('That date is already logged');
      if (ex) { ex.d = d; ex.n = $('#n').value.trim(); } else DATA.starts.push({ id: DATA.n++, d, n: $('#n').value.trim() });
      await save(); H.toast('Saved'); location.hash = '#/cycle';
    });
    const del = $('#del'); if (del) del.addEventListener('click', async () => { if (!confirm('Delete this period?')) return; DATA.starts = DATA.starts.filter(s => s.id !== ex.id); await save(); location.hash = '#/cycle'; });
  } };
}
function obsForm(id) {
  const ex = id === 'new' ? null : DATA.obs.find(o => o.id === +id), v = ex || { d: H.today(), f: 0, lh: 0, n: '' };
  return { html: `${back('#/cycle', 'MC Tracker')}<h1>${ex ? 'Edit observation' : 'Observation'}</h1><div class="col" style="gap:14px">
    <label class="f">Date<input type="date" id="d" value="${v.d}"></label>
    <div class="col" style="gap:6px"><span class="sub">Cervical fluid</span><div class="row" style="gap:6px;flex-wrap:wrap" id="fl">${FLUID.map(([n, i]) => `<button type="button" class="chip" aria-pressed="${i === v.f}" data-f="${i}">${n}</button>`).join('')}</div>
      <span class="note">From driest to wettest. Watery and egg white (clear and stretchy) mean the most fertile days.</span></div>
    <div class="col" style="gap:6px"><span class="sub">Ovulation (LH) test, if you use them</span><div class="row" style="gap:6px;flex-wrap:wrap">${LH.map((n, i) => `<button type="button" class="chip" aria-pressed="${i === (v.lh || 0)}" data-l="${i}">${n}</button>`).join('')}</div>
      <span class="note">A positive test usually means ovulation within 12 to 36 hours. It is the most reliable sign here.</span></div>
    <label class="f">Notes (optional)<textarea id="n" rows="3" placeholder="Anything else you noticed">${H.esc(v.n || '')}</textarea></label>
    <button class="btn" id="sv">Save</button>${ex ? '<button class="btn danger" id="del">Delete</button>' : ''}</div>`,
  bind(root) {
    const $ = s => root.querySelector(s); let f = v.f, lh = v.lh || 0;
    root.querySelectorAll('[data-l]').forEach(b => b.addEventListener('click', () => { lh = +b.dataset.l; root.querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }));
    root.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => { f = +b.dataset.f; root.querySelectorAll('[data-f]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }));
    $('#sv').addEventListener('click', async () => {
      const d = $('#d').value; if (!d) return H.toast('Pick the date');
      if (ex) { ex.d = d; ex.f = f; ex.lh = lh; ex.n = $('#n').value.trim(); } else DATA.obs.push({ id: DATA.n++, d, f, lh, n: $('#n').value.trim() });
      await save(); H.toast('Saved'); location.hash = '#/cycle';
    });
    const del = $('#del'); if (del) del.addEventListener('click', async () => { if (!confirm('Delete this observation?')) return; DATA.obs = DATA.obs.filter(o => o.id !== ex.id); await save(); location.hash = '#/cycle'; });
  } };
}
function settings() {
  return { html: `${back('#/cycle', 'MC Tracker')}<h1>Lock and settings</h1>
    <div class="card" style="gap:10px"><h2>Lock now</h2><span class="note">It also locks by itself after 5 minutes without use, and whenever you leave the app.</span><button class="btn" id="lk">Lock now</button></div>
    <div class="card" style="gap:10px"><h2>Change password</h2>${field('o', 'Current password')}${field('p1', 'New password (at least 6 characters)')}${field('p2', 'Repeat new password')}<button class="btn" id="ch">Change password</button></div>
    <div class="card" style="gap:10px"><h2>Delete everything</h2><span class="note">Erases all periods and observations and removes the password. This cannot be undone.</span>${field('dp', 'Password')}<button class="btn danger" id="er">Erase MC Tracker</button></div>`,
  bind(root) {
    const $ = s => root.querySelector(s);
    $('#lk').addEventListener('click', () => { relock(); location.hash = '#/medical'; });
    $('#ch').addEventListener('click', async () => {
      const a = $('#p1').value; if (a.length < 6) return H.toast('Use at least 6 characters'); if (a !== $('#p2').value) return H.toast('The new passwords are different');
      const keep = DATA, vault = await H.db.getSetting('cycleVault', null);
      try { const k = await derive($('#o').value, unb64(vault.s)); await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(vault.i) }, k, unb64(vault.c)); } catch (e) { return H.toast('Current password is wrong'); }
      SALT = crypto.getRandomValues(new Uint8Array(16)); KEY = await derive(a, SALT); DATA = keep; await save(); H.toast('Password changed'); location.hash = '#/cycle';
    });
    $('#er').addEventListener('click', async () => {
      const vault = await H.db.getSetting('cycleVault', null);
      try { const k = await derive($('#dp').value, unb64(vault.s)); await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(vault.i) }, k, unb64(vault.c)); } catch (e) { return H.toast('Password is wrong'); }
      if (!confirm('Erase all MC Tracker data for good?')) return;
      await H.db.setSetting('cycleVault', null); relock(); H.toast('Erased'); location.hash = '#/medical';
    });
  } };
}

export async function screen(a, b) {
  if (KEY && Date.now() - LAST > 5 * 60 * 1000) relock();
  if (!KEY) return gate();
  LAST = Date.now();
  switch (a) {
    case 'start': return startForm(b || 'new');
    case 'obs': return obsForm(b || 'new');
    case 'set': return settings();
    default: return main();
  }
}
export const hasVault = async () => !!(await H.db.getSetting('cycleVault', null));
