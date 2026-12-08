// Grades: children, school terms, subjects, and the assessments that make up each subject's mark.
// Everything lives in the shared "records" store. mod = kid | term | subj | assess | tdate
import * as db from './db.js';
let H;
export const init = h => { H = h; };

const GR = ['RR', 'R', ...Array.from({ length: 12 }, (_, i) => String(i + 1))];
const gl = g => 'Grade ' + g;
const ACATS = ['Test', 'Exam', 'Assignment', 'Project', 'Practical', 'Oral', 'Classwork'];
const short = s => { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };  // dd/MM/yyyy
const full = s => short(s);
const daysTo = s => Math.round((new Date(s + 'T00:00:00') - new Date(H.today() + 'T00:00:00')) / 864e5);
const num = v => String(Math.round(v * 10) / 10);
const pc = v => (v == null ? '-' : num(v) + '%');
const cls = v => (v == null ? '' : v >= 70 ? 'green' : v >= 50 ? 'amber' : 'red');
const sc = t => +t.scale || 100;
const fm = (v, S) => (v == null ? '-' : S === 100 ? num(v) + '%' : num(v * S / 100) + ' / ' + S);
let RMODE = 'up';  // 'up' = always round up to the next whole mark, 'normal' = .5 and above goes up, below .5 goes down
const ceilScale = (v, S) => (RMODE === 'normal' ? Math.round(v * S / 100 + 1e-9) : Math.ceil(v * S / 100 - 1e-9));
const fmT = (v, S) => (v == null ? '-' : S === 100 ? ceilScale(v, 100) + '%' : ceilScale(v, S) + ' / ' + S);
const avg = l => { const o = l.reduce((s, a) => s + a.outOf, 0); return o > 0 ? l.reduce((s, a) => s + a.mark, 0) / o * 100 : null; };
const byName = (a, b) => a.localeCompare(b);

let KID = null, GF = 'all', CF = 'all', CFT = null;

async function load() {
  RMODE = (await db.getSetting('gradeRound', 'up')) === 'normal' ? 'normal' : 'up';
  const l = await db.getAll('records'), by = m => l.filter(r => r.mod === m);
  return { kids: by('kid'), terms: by('term'), subjs: by('subj'), assess: by('assess'), tdates: by('tdate'), greports: by('greport') };
}
const subjMark = (s, as, S) => (CF === 'all' && s.reported !== '' && s.reported != null ? +s.reported / S * 100 : avg(as));
function termAvg(d, t) {
  const S = sc(t), ms = d.subjs.filter(s => s.term === t.id).map(s => subjMark(s, d.assess.filter(a => a.subject === s.id), S)).filter(v => v != null);
  return ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : null;
}
const termCmp = (a, b) => b.year - a.year || b.term - a.term;
const termName = t => `${t.year}, Term ${t.term}`;

async function delFiles(ids) { for (const id of ids) if (id) await db.del('receipts', id); }
async function cascadeSubj(d, id) { for (const a of d.assess.filter(x => x.subject === id)) await db.del('records', a.id); await db.del('records', id); }
async function cascadeTerm(d, t) {
  for (const s of d.subjs.filter(x => x.term === t.id)) await cascadeSubj(d, s.id);
  for (const x of d.tdates.filter(x => x.term === t.id)) await db.del('records', x.id);
  await delFiles([t.report]); await db.del('records', t.id);
  const same = d.terms.filter(x => x.id !== t.id && x.kid === t.kid && x.grade === t.grade && x.year === t.year);
  if (!same.length) for (const g of d.greports.filter(x => x.kid === t.kid && x.grade === t.grade && x.year === t.year)) { await delFiles([g.report]); await db.del('records', g.id); }
}

/* ---------- small form engine ---------- */
async function form({ title, back, fields, v, onSave, onDelete, delText, delBack }) {
  const { esc, svg, ICON, toast } = H;
  const files = {}, pend = {}, urls = [];
  for (const f of fields) if (f.t === 'file' && v[f.k]) files[f.k] = await db.get('receipts', v[f.k]);
  const url = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };
  const input = f => {
    const id = 'f_' + f.k, val = v[f.k] ?? '';
    const lab = `<label class="f" for="${id}"><span>${esc(f.l)}${f.req || f.t === 'select' ? '' : ' <span style="opacity:.6">(optional)</span>'}</span></label>`;
    const wrap = x => `<div class="col" style="gap:6px">${lab}${x}</div>`;
    switch (f.t) {
      case 'hint': return `<span class="note">${esc(f.text)}</span>`;
      case 'select': return wrap(`<select id="${id}">${f.opts.map(([o, l]) => `<option value="${esc(o)}"${String(o) === String(val) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`);
      case 'date': return wrap(`<input type="date" id="${id}" value="${esc(val)}">`);
      case 'number': return wrap(`<input type="text" inputmode="decimal" id="${id}" placeholder="${esc(f.ph || '')}" value="${esc(val)}">`);
      case 'long': return wrap(`<textarea id="${id}" rows="3">${esc(val)}</textarea>`);
      case 'combo': return wrap(`<input type="text" id="${id}" list="dl_${f.k}" placeholder="${esc(f.ph || '')}" value="${esc(val)}" autocomplete="off"><datalist id="dl_${f.k}">${(f.list || []).map(s => `<option value="${esc(s)}">`).join('')}</datalist>`);
      case 'file': {
        const has = !!(pend[f.k] || files[f.k]), blob = pend[f.k] || (files[f.k] && files[f.k].blob);
        return `<div class="col" style="gap:8px"><span class="sub">${esc(f.l)} <span style="opacity:.6">(optional)</span></span>
          ${has && (blob.type || '').startsWith('image/') ? `<img class="thumb" alt="${esc(f.l)}" src="${url(blob)}">` : has ? `<span class="note">${esc(pend[f.k] ? pend[f.k].name : files[f.k].name || 'Saved file')}</span>` : ''}
          <div class="row" style="gap:8px">${has ? `<button type="button" class="btn ghost" data-view="${f.k}">Open</button>` : ''}<button type="button" class="btn ghost" data-add="${f.k}">${has ? 'Replace' : svg(ICON.cam, 20) + ' Photo or file'}</button>${has ? `<button type="button" class="btn danger" data-rm="${f.k}" style="width:auto;padding:0 16px">Remove</button>` : ''}</div>
          <input type="file" id="${id}" accept="image/*,application/pdf" hidden></div>`;
      }
      default: return wrap(`<input type="text" id="${id}" placeholder="${esc(f.ph || '')}" value="${esc(val)}" autocomplete="off">`);
    }
  };
  const grab = box => fields.forEach(f => { if (f.t === 'file' || f.t === 'hint') return; const e = box.querySelector('#f_' + f.k); if (e) v[f.k] = e.value; });
  function draw(root) {
    const box = root.querySelector('#gform');
    box.innerHTML = `<div class="col"><a class="back" href="${back}">${svg(ICON.back, 18, 2)} Back</a><h1>${esc(title)}</h1></div>
      ${fields.map(input).join('')}
      <button type="button" class="btn big" id="save">Save</button>
      ${onDelete ? `<button type="button" class="btn danger" id="del">${esc(delText || 'Delete')}</button>` : ''}`;
    box.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => box.querySelector('#f_' + b.dataset.add).click()));
    fields.filter(f => f.t === 'file').forEach(f => box.querySelector('#f_' + f.k).addEventListener('change', e => { if (e.target.files[0]) { grab(box); pend[f.k] = e.target.files[0]; v['_rm_' + f.k] = false; draw(document); } }));
    box.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { grab(box); delete pend[b.dataset.rm]; delete files[b.dataset.rm]; v['_rm_' + b.dataset.rm] = true; draw(document); }));
    box.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.view, bl = pend[k] || (files[k] && files[k].blob); if (bl) window.open(url(bl), '_blank'); }));
    box.querySelector('#save').addEventListener('click', async () => {
      grab(box);
      const out = {};
      for (const f of fields) {
        if (f.t === 'file' || f.t === 'hint') continue;
        let x = String(v[f.k] ?? '').trim();
        if (f.req && !x) { toast(`Fill in: ${f.l}`); return; }
        if (f.t === 'number' && x) { const n = parseFloat(x.replace(/\s/g, '').replace(',', '.')); if (!Number.isFinite(n)) { toast(`${f.l} must be a number`); return; } x = n; }
        out[f.k] = x;
      }
      for (const f of fields.filter(f => f.t === 'file')) {
        const old = v[f.k] || null;
        if (pend[f.k]) {
          if (old) await db.del('receipts', old);
          const file = pend[f.k], blob = file.type.startsWith('image/') ? await H.shrink(file) : file;
          out[f.k] = await db.add('receipts', { blob, name: file.name, type: blob.type || file.type });
        } else if (v['_rm_' + f.k]) { if (old) await db.del('receipts', old); out[f.k] = null; }
        else out[f.k] = old;
      }
      let to; try { to = await onSave(out); } catch (e) { return; }
      urls.forEach(u => URL.revokeObjectURL(u)); H.toast('Saved'); location.hash = typeof to === 'string' ? to : back;
    });
    const dl = box.querySelector('#del');
    if (dl) dl.addEventListener('click', async () => { if (!confirm(`${delText || 'Delete'}? This cannot be undone.`)) return; await onDelete(); H.toast('Deleted'); location.hash = delBack || back; });
  }
  return { html: '<div id="gform" style="display:flex;flex-direction:column;gap:14px"></div>', bind: draw };
}
const save = (mod, rec, existing) => existing
  ? db.put('records', { ...existing, ...rec, mod, updated: Date.now() })
  : db.add('records', { ...rec, mod, created: Date.now(), updated: Date.now() });

/* ---------- chart ---------- */
function chart(items) {
  const W = 340, Ht = 180, pt = 18, pb = 30, n = items.length, slot = (W - 12) / n, bw = Math.min(slot * 0.7, 34);
  let bars = '';
  items.forEach((x, i) => {
    const h = (Ht - pt - pb) * Math.min(x.v, 100) / 100, cx = 6 + slot * i + slot / 2, y = Ht - pb - h;
    bars += `<rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${Math.max(h, 1)}" rx="3" fill="${i === n - 1 ? '#5FC9A0' : 'var(--green)'}"/>
      <text x="${cx}" y="${y - 4}" text-anchor="middle" font-size="9" font-weight="600" fill="var(--text)">${Math.round(x.v)}</text>
      <text x="${cx}" y="${Ht - pb + 12}" text-anchor="middle" font-size="9" fill="var(--grey)">${H.esc(x.l1)}</text>
      <text x="${cx}" y="${Ht - pb + 23}" text-anchor="middle" font-size="9" fill="var(--grey)">${H.esc(x.l2 || '')}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${Ht}" width="100%" role="img" aria-label="Average per term" style="display:block"><line x1="6" y1="${Ht - pb}" x2="${W - 6}" y2="${Ht - pb}" stroke="var(--line)"/>${bars}</svg>`;
}

/* ---------- routing ---------- */
export async function counts() { return (await db.getAll('records')).filter(r => r.mod === 'kid').length; }
export async function screen(a, b) {
  switch (a) {
    case 'kid': return kidForm(b);
    case 'report': return reportForm(+b);
    case 'termnew': return termForm('new');
    case 'termedit': return termForm(+b);
    case 'term': return termView(+b);
    case 'subjnew': return subjForm(null, +b);
    case 'subjedit': return subjForm(+b);
    case 'subj': return subjView(+b);
    case 'anew': return assessForm(null, +b);
    case 'aedit': return assessForm(+b);
    case 'dnew': return dateForm(null, +b);
    case 'dedit': return dateForm(+b);
    default: return overview();
  }
}

/* ---------- overview ---------- */
async function overview() {
  const { esc, svg, ICON } = H, d = await load();
  const saved = await db.getSetting('gradesKid', null);
  if (!KID || !d.kids.some(k => k.id === KID)) KID = (d.kids.find(k => k.id === saved) || d.kids[0] || {}).id || null;
  const kid = d.kids.find(k => k.id === KID);
  if (!kid) return { html: `<div class="col"><a class="back" href="#/more">${svg(ICON.back, 18, 2)} More</a><h1>Grades</h1></div>
    <div class="card"><h2>Add your child first</h2><span class="note">Grades are kept per child, then per school term.</span><a class="btn" href="#/grades/kid/new">Add a child</a></div>` };
  const terms = d.terms.filter(t => t.kid === kid.id);
  const grades = [...new Set(terms.map(t => t.grade))].sort((x, y) => GR.indexOf(x) - GR.indexOf(y));
  if (GF !== 'all' && !grades.includes(GF)) GF = 'all';
  const shown = terms.filter(t => GF === 'all' || t.grade === GF).sort(termCmp);
  const pts = [...shown].reverse().map(t => ({ t, v: termAvg(d, t) })).filter(x => x.v != null).slice(-8);
  const html = `
    <div class="col"><a class="back" href="#/more">${svg(ICON.back, 18, 2)} More</a>
      <div class="head"><h1>Grades</h1><a class="fab" href="#/grades/termnew" aria-label="Add term">${svg(ICON.plus, 22, 2)}</a></div></div>
    <div class="row" style="gap:8px"><label class="f" style="flex:1;min-width:0">Child<select id="kid">${d.kids.map(k => `<option value="${k.id}"${k.id === KID ? ' selected' : ''}>${esc(k.name)}</option>`).join('')}<option value="new">+ Add a child</option></select></label>
      <label class="f" style="flex:1;min-width:0">Grade<select id="gf"><option value="all">All grades</option>${grades.map(g => `<option value="${g}"${GF === g ? ' selected' : ''}>${gl(g)}</option>`).join('')}</select></label></div>
    <label class="f">Rounding of term and subject averages<select id="rmode"><option value="up"${RMODE === 'up' ? ' selected' : ''}>Round up (6.1 becomes 7)</option><option value="normal"${RMODE === 'normal' ? ' selected' : ''}>Normal (6.4 becomes 6, 6.5 becomes 7)</option></select></label>
    <div class="row between"><span class="sub">${esc([kid.school, kid.grade ? gl(kid.grade) : ''].filter(Boolean).join(', '))}</span><a class="link" href="#/grades/kid/${kid.id}">Edit child</a></div>
    ${pts.length ? `<div class="card"><h2>Average per term</h2>${chart(pts.map(x => ({ v: x.v, l1: 'T' + x.t.term, l2: "'" + String(x.t.year).slice(2) })))}<span class="note">Each bar is the average of that term's subjects.</span></div>` : ''}
    <div class="col" style="gap:8px"><h2>Terms</h2>
      ${shown.length ? `<div class="list">${shown.map(t => { const v = termAvg(d, t); return `<a class="item" href="#/grades/term/${t.id}"><span class="col"><span class="t">${esc(termName(t))}</span><span class="s">${gl(t.grade)}${t.start && t.end ? ', ' + short(t.start) + ' to ' + short(t.end) : ''}${+t.absent > 0 ? ', ' + t.absent + ' day' + (+t.absent === 1 ? '' : 's') + ' absent' : ''}</span></span>${v != null ? `<span class="pill ${cls(v)}">${fmT(v, sc(t))}</span>` : ''}</a>`; }).join('')}</div>` : '<div class="list"><div class="empty">No terms yet. Tap + to add one.</div></div>'}</div>`;
  return { html, bind(root) {
    root.querySelector('#kid').addEventListener('change', async e => { if (e.target.value === 'new') { location.hash = '#/grades/kid/new'; return; } KID = +e.target.value; await db.setSetting('gradesKid', KID); H.render(); });
    root.querySelector('#rmode').addEventListener('change', async e => { await db.setSetting('gradeRound', e.target.value); H.render(true); });
    root.querySelector('#gf').addEventListener('change', e => { GF = e.target.value; H.render(true); });
  } };
}

/* ---------- child ---------- */
async function kidForm(arg) {
  const d = await load(), ex = arg === 'new' ? null : d.kids.find(k => k.id === +arg);
  return form({ title: ex ? 'Edit child' : 'Add a child', back: '#/grades', v: { ...(ex || {}) },
    fields: [
      { k: 'name', l: 'Name', t: 'text', req: 1 },
      { k: 'school', l: 'School', t: 'combo', list: [...new Set(d.kids.map(k => k.school).filter(Boolean))] },
      { k: 'grade', l: 'Current grade', t: 'select', opts: [['', 'Not set'], ...GR.map(g => [g, gl(g)])] },
    ],
    onSave: async o => { await save('kid', o, ex); if (!ex) { const l = await db.getAll('records'); KID = Math.max(...l.filter(r => r.mod === 'kid').map(r => r.id)); await db.setSetting('gradesKid', KID); } },
    onDelete: ex && (async () => { for (const t of d.terms.filter(t => t.kid === ex.id)) await cascadeTerm(d, t); for (const g of d.greports.filter(x => x.kid === ex.id)) { await delFiles([g.report]); await db.del('records', g.id); } await db.del('records', ex.id); KID = null; }),
    delText: 'Delete this child and all their grades' });
}

/* ---------- term ---------- */
async function termForm(arg) {
  const d = await load(), ex = arg === 'new' ? null : d.terms.find(t => t.id === arg);
  const kid = ex ? ex.kid : KID;
  const k = d.kids.find(x => x.id === kid);
  const lastT = d.terms.filter(x => x.kid === kid).sort(termCmp)[0];
  const sameYear = d.terms.filter(x => x.kid === kid && x.year === new Date().getFullYear() && x.teachers).sort(termCmp)[0];
  const v = ex ? { ...ex, scale: String(sc(ex)) } : { year: String(new Date().getFullYear()), term: '1', grade: (k && k.grade) || '1', scale: String(lastT ? sc(lastT) : 100), teachers: sameYear ? sameYear.teachers : '' };
  return form({ title: ex ? 'Edit term' : 'Add a term', back: ex ? '#/grades/term/' + ex.id : '#/grades', v,
    fields: [
      { k: 'year', l: 'Year', t: 'number', req: 1 },
      { k: 'term', l: 'Term', t: 'select', opts: [1, 2, 3, 4].map(n => [String(n), 'Term ' + n]) },
      { k: 'grade', l: 'Grade', t: 'select', opts: GR.map(g => [g, gl(g)]) },
      { k: 'scale', l: 'Marks are given as', t: 'select', opts: [['100', 'A percentage (out of 100)'], ['7', 'A level (out of 7)'], ['5', 'A level (out of 5)']] },
      { k: 'teachers', l: 'Class teachers (one name per line if more than one)', t: 'long' },
      { k: 'start', l: 'Term starts', t: 'date' },
      { k: 'end', l: 'Term ends', t: 'date' },
      { k: 'notes', l: 'Teacher comments', t: 'long' },
      { k: 'absent', l: 'Days absent this term', t: 'number', ph: '0' },
      { t: 'hint', text: 'Add the dates and the reasons for each absence under Important dates, for example "Absent: sick". The grade report is added from the term screen.' },
    ],
    onSave: async o => {
      o.term = +o.term; o.year = +o.year; o.scale = +o.scale;
      if (o.start && o.end && o.start > o.end) { H.toast('The term cannot end before it starts'); throw new Error('bad'); }
      await save('term', { ...o, kid }, ex);
    },
    onDelete: ex && (async () => cascadeTerm(d, ex)), delText: 'Delete this term and everything in it', delBack: '#/grades' });
}
async function termView(id) {
  const { esc, svg, ICON } = H, d = await load(), t = d.terms.find(x => x.id === id);
  if (!t) return { html: '<h1>Not found</h1><a class="back" href="#/grades">Back</a>' };
  if (CFT !== id) { CF = 'all'; CFT = id; }
  const subs = d.subjs.filter(s => s.term === id).sort((a, b) => byName(a.name, b.name));
  const cats = [...new Set(d.assess.filter(a => subs.some(s => s.id === a.subject)).map(a => a.category).filter(Boolean))].sort(byName);
  if (CF !== 'all' && !cats.includes(CF)) CF = 'all';
  const asOf = s => d.assess.filter(a => a.subject === s.id && (CF === 'all' || a.category === CF));
  const S = sc(t), rows = subs.map(s => ({ s, as: asOf(s), v: subjMark(s, asOf(s), S) }));
  const vals = rows.map(r => r.v).filter(v => v != null), tavg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  const gRep = d.greports.find(x => x.kid === t.kid && x.grade === t.grade && x.year === t.year);
  const legacy = d.terms.filter(x => x.kid === t.kid && x.grade === t.grade && x.year === t.year && x.report).sort(termCmp)[0];
  const repId = gRep ? gRep.report : legacy ? legacy.report : null;
  const rep = repId ? await db.get('receipts', repId) : null;
  const dates = d.tdates.filter(x => x.term === id).sort((a, b) => a.date.localeCompare(b.date));
  const chron = d.terms.filter(x => x.kid === t.kid).sort((p, q) => termCmp(q, p)), at = chron.findIndex(x => x.id === id);
  const prev = chron.filter(x => x.id !== id && d.subjs.some(s => s.term === x.id))
    .sort((p, q) => (q.grade === t.grade) - (p.grade === t.grade) || Math.abs(chron.indexOf(p) - at) - Math.abs(chron.indexOf(q) - at) || chron.indexOf(p) - chron.indexOf(q))[0];
  let url = null; if (rep && (rep.blob.type || '').startsWith('image/')) url = URL.createObjectURL(rep.blob);
  const html = `
    <div class="col"><a class="back" href="#/grades">${svg(ICON.back, 18, 2)} Grades</a>
      <div class="head"><div class="col"><span class="sub">${gl(t.grade)}${t.start && t.end ? ', ' + full(t.start) + ' to ' + full(t.end) : ''}, ${S === 100 ? 'marks are percentages' : 'levels out of ' + S}</span><h1>${esc(termName(t))}</h1></div><a class="link" href="#/grades/termedit/${id}">Edit</a></div></div>
    ${t.teachers ? `<div class="row" style="flex-wrap:wrap;gap:6px"><span class="sub">Class teacher${t.teachers.trim().split(/\n+/).length > 1 ? 's' : ''}:</span>${t.teachers.trim().split(/\n+/).map(n => `<span class="pill">${esc(n.trim())}</span>`).join('')}</div>` : ''}
    ${t.absent !== '' && t.absent != null ? `<div class="row" style="gap:8px"><span class="sub">Days absent:</span><span class="pill ${+t.absent > 0 ? 'amber' : 'green'}">${num(+t.absent)}</span></div>` : ''}
    <div class="card"><span class="sub">${CF === 'all' ? 'Term average' : esc(CF) + ' average'}</span><span class="big">${fmT(tavg, S)}</span></div>
    ${cats.length ? `<label class="f">Show marks for<select id="cf"><option value="all">All assessments</option>${cats.map(c => `<option value="${esc(c)}"${CF === c ? ' selected' : ''}>${esc(c)} only</option>`).join('')}</select></label>` : ''}
    <div class="col" style="gap:8px"><div class="row between"><h2>Subjects</h2><a class="link" href="#/grades/subjnew/${id}">+ Add subject</a></div>
      ${rows.length ? `<div class="list">${rows.map(r => `<a class="item" href="#/grades/subj/${r.s.id}"><span class="col"><span class="t">${esc(r.s.name)}</span><span class="s">${r.as.length} component${r.as.length === 1 ? '' : 's'} or assessment${r.as.length === 1 ? '' : 's'}</span></span>${r.v != null ? `<span class="pill ${cls(r.v)}">${fmT(r.v, S)}</span>` : ''}</a>`).join('')}</div>`
        : `<div class="list"><div class="empty">No subjects yet.</div></div>${prev ? `<button class="btn ghost" id="copy">Copy subjects from ${esc(termName(prev))}</button>` : ''}`}</div>
    <div class="col" style="gap:8px"><div class="row between"><h2>Teacher comments</h2><a class="link" href="#/grades/termedit/${id}">${t.notes ? 'Edit' : '+ Add'}</a></div>
      ${t.notes ? `<div class="card"><span style="white-space:pre-wrap;font-size:15px;line-height:1.5">${esc(t.notes)}</span></div>` : '<div class="list"><div class="empty">No comments added yet.</div></div>'}</div>
    <div class="col" style="gap:8px"><div class="row between"><h2>Report, ${gl(t.grade)} ${t.year}</h2><a class="link" href="#/grades/report/${id}">${rep ? 'Replace' : '+ Add'}</a></div><span class="note">One report for the whole grade. It shows all the terms, so keep the latest one.</span>
      ${rep ? `${url ? `<img class="thumb" alt="Term report" src="${url}" style="max-height:260px">` : `<span class="note">${esc(rep.name || 'Report file')}</span>`}<button class="btn ghost" id="openrep">Open full size</button>` : `<div class="list"><div class="empty">No report added yet.</div></div>`}</div>
    <div class="col" style="gap:8px"><div class="row between"><h2>Important dates</h2><a class="link" href="#/grades/dnew/${id}">+ Add date</a></div>
      ${dates.length ? `<div class="list">${dates.map(x => { const n = daysTo(x.date); return `<a class="item" href="#/grades/dedit/${x.id}"><span class="col"><span class="t">${esc(x.text)}</span><span class="s">${full(x.date)}</span></span>${n >= 0 && n <= 30 ? `<span class="pill ${n <= 7 ? 'amber' : 'green'}">${n === 0 ? 'Today' : 'In ' + n + ' day' + (n === 1 ? '' : 's')}</span>` : ''}</a>`; }).join('')}</div>` : '<div class="list"><div class="empty">Nothing added. Tests, camps, sports days...</div></div>'}</div>`;
  return { html, bind(root) {
    const cf = root.querySelector('#cf'); if (cf) cf.addEventListener('change', () => { CF = cf.value; H.render(true); });
    const cp = root.querySelector('#copy');
    if (cp) cp.addEventListener('click', async () => { for (const s of d.subjs.filter(x => x.term === prev.id)) await db.add('records', { mod: 'subj', term: id, name: s.name, reported: '', created: Date.now(), updated: Date.now() }); H.toast('Subjects copied'); H.render(); });
    const op = root.querySelector('#openrep'); if (op) op.addEventListener('click', () => window.open(URL.createObjectURL(rep.blob), '_blank'));
  } };
}
async function reportForm(termId) {
  const d = await load(), t = d.terms.find(x => x.id === termId);
  if (!t) return { html: '<h1>Not found</h1><a class="back" href="#/grades">Back</a>' };
  const same = x => x.kid === t.kid && x.grade === t.grade && x.year === t.year;
  const gRep = d.greports.find(same), legacy = d.terms.filter(x => same(x) && x.report).sort(termCmp)[0];
  return form({ title: `Report, ${gl(t.grade)} ${t.year}`, back: '#/grades/term/' + termId, v: { report: gRep ? gRep.report : legacy ? legacy.report : null },
    fields: [{ t: 'hint', text: 'One report for the whole grade. It shows all the terms, so add the latest one and replace it when a newer report arrives.' }, { k: 'report', l: 'Report (photo or PDF)', t: 'file' }],
    onSave: async o => {
      for (const x of d.terms.filter(x => same(x) && x.report)) { await db.put('records', { ...x, report: null }); if (x.report !== o.report) await delFiles([x.report]); }
      if (!o.report) { if (gRep) await db.del('records', gRep.id); return; }
      if (gRep) await db.put('records', { ...gRep, report: o.report, updated: Date.now() }); else await save('greport', { kid: t.kid, grade: t.grade, year: t.year, report: o.report });
    } });
}
async function dateForm(arg, termId) {
  const d = await load(), item = arg == null ? null : d.tdates.find(x => x.id === arg);
  const isNew = arg == null, tid = isNew ? termId : item.term;
  return form({ title: isNew ? 'Add important date' : 'Edit date', back: '#/grades/term/' + tid, v: isNew ? { date: H.today() } : { ...item },
    fields: [{ k: 'date', l: 'Date', t: 'date', req: 1 }, { k: 'text', l: 'What is happening', t: 'text', req: 1, ph: 'Maths test, school camp...' }],
    onSave: o => save('tdate', { ...o, term: tid }, item), onDelete: item && (() => db.del('records', item.id)), delText: 'Delete this date' });
}

/* ---------- subject ---------- */
async function subjForm(arg, termId) {
  const d = await load(), ex = arg == null ? null : d.subjs.find(s => s.id === arg), tid = ex ? ex.term : termId;
  const t = d.terms.find(x => x.id === tid), S = sc(t);
  const have = new Set(d.subjs.filter(s => s.term === tid && (!ex || s.id !== ex.id)).map(s => s.name.toLowerCase()));
  const list = [...new Set(d.subjs.filter(s => d.terms.find(x => x.id === s.term && x.grade === t.grade)).map(s => s.name))].filter(n => !have.has(n.toLowerCase())).sort(byName);
  return form({ title: ex ? 'Edit subject' : 'Add subject', back: ex ? '#/grades/subj/' + ex.id : '#/grades/term/' + tid, v: { ...(ex || {}) },
    fields: [
      { k: 'name', l: 'Subject', t: 'combo', req: 1, list, ph: 'Mathematics, English...' },
      { t: 'hint', text: S === 100 ? 'Marks for this term are percentages. If this school gives levels out of 7, change that with Edit term. After saving you can add the parts of the subject (components), like Phonics or Writing.' : `Marks for this term are levels out of ${S}. After saving you can add the parts of the subject (components), like Phonics or Writing.` },
      { k: 'reported', l: S === 100 ? 'Mark on the term report (%)' : `Mark on the term report (out of ${S})`, t: 'number', ph: S === 100 ? 'e.g. 72' : 'e.g. 6' },
    ],
    onSave: async o => { if (o.reported !== '' && o.reported > S) { H.toast(`The mark cannot be above ${S}`); throw new Error('bad'); } const id = await save('subj', { ...o, term: tid }, ex); return ex ? undefined : '#/grades/subj/' + id; },
    onDelete: ex && (() => cascadeSubj(d, ex.id)), delText: 'Delete this subject and its assessments', delBack: '#/grades/term/' + tid });
}
async function subjView(id) {
  const { esc, svg, ICON } = H, d = await load(), s = d.subjs.find(x => x.id === id);
  if (!s) return { html: '<h1>Not found</h1><a class="back" href="#/grades">Back</a>' };
  const t = d.terms.find(x => x.id === s.term), S = sc(t);
  const all = d.assess.filter(a => a.subject === id), cats = [...new Set(all.map(a => a.category).filter(Boolean))].sort(byName);
  if (CF !== 'all' && !cats.includes(CF)) CF = 'all';
  const list = all.filter(a => CF === 'all' || a.category === CF).sort((a, b) => (a.date && b.date ? b.date.localeCompare(a.date) || b.id - a.id : a.id - b.id));
  const sugg = [...new Set(d.subjs.filter(x => x.id !== id && x.name.toLowerCase() === s.name.toLowerCase()).flatMap(x => d.assess.filter(a => a.subject === x.id).sort((p, q) => p.id - q.id).map(a => a.name)))].filter(n => !all.some(a => a.name.toLowerCase() === n.toLowerCase()));
  const hasRep = s.reported !== '' && s.reported != null, v = avg(list), byCat = cats.map(c => ({ c, v: avg(all.filter(a => a.category === c)), n: all.filter(a => a.category === c).length }));
  const html = `
    <div class="col"><a class="back" href="#/grades/term/${t.id}">${svg(ICON.back, 18, 2)} ${esc(termName(t))}</a>
      <div class="head"><div class="col"><span class="sub">${gl(t.grade)}</span><h1>${esc(s.name)}</h1></div><a class="fab" href="#/grades/anew/${id}" aria-label="Add assessment">${svg(ICON.plus, 22, 2)}</a></div></div>
    <div class="card">${CF === 'all' && hasRep ? `<span class="sub">Mark on the term report</span><span class="big">${fm(+s.reported / S * 100, S)}</span>${v != null ? `<span class="sub">Average of the items below: ${fmT(v, S)}</span>` : ''}`
      : `<span class="sub">${CF === 'all' ? 'Average of the items below' : esc(CF) + ' average'}</span><span class="big">${fmT(v, S)}</span>`}
      ${byCat.length > 1 && CF === 'all' ? `<div style="display:flex;flex-direction:column;gap:7px;margin-top:6px">${byCat.map(x => `<div class="bar"><span>${esc(x.c)}</span><div class="tr"><i style="width:${Math.min(100, x.v || 0)}%"></i></div><b>${fm(x.v, S)}</b></div>`).join('')}</div>` : ''}</div>
    ${cats.length ? `<label class="f">Category<select id="cf"><option value="all">All categories</option>${cats.map(c => `<option value="${esc(c)}"${CF === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label>` : ''}
    <div class="card"><h2>Quick add</h2><span class="note">A part of the subject (like Phonics) and its mark out of ${S}. For tests with a date, use the + button.</span>
      ${sugg.length ? `<div class="chips wrap" id="sg">${sugg.map(n => `<button type="button" class="chip" data-n="${esc(n)}" aria-pressed="false">${esc(n)}</button>`).join('')}</div>` : ''}
      <div class="row"><input type="text" id="qn" placeholder="Component, e.g. Phonics" autocomplete="off"><input type="text" id="qm" inputmode="decimal" placeholder="Mark" autocomplete="off" style="width:96px;flex:none"></div>
      <button class="btn" id="qa">Add</button></div>
    <div class="col" style="gap:8px"><h2>Components and assessments</h2>
      ${list.length ? `<div class="list">${list.map(a => `<a class="item" href="#/grades/aedit/${a.id}"><span class="col"><span class="t">${esc(a.name)}</span><span class="s">${esc([a.category, a.date ? full(a.date) : ''].filter(Boolean).join(', ') || ' ')}</span></span><span class="col" style="align-items:flex-end"><span class="amt">${num(a.mark)} / ${num(a.outOf)}</span><span class="pill ${cls(a.mark / a.outOf * 100)}">${pc(a.mark / a.outOf * 100)}</span></span></a>`).join('')}</div>` : `<div class="list"><div class="empty">${all.length ? 'Nothing in this category.' : 'Nothing yet. Tap + to add a component (like Phonics) or a test, exam or assignment.'}</div></div>`}</div>
    <a class="link" href="#/grades/subjedit/${id}">Edit subject</a>`;
  return { html, bind(root) {
    const cf = root.querySelector('#cf'); if (cf) cf.addEventListener('change', () => { CF = cf.value; H.render(true); });
    const qn = root.querySelector('#qn'), qm = root.querySelector('#qm');
    root.querySelectorAll('#sg .chip').forEach(c => c.addEventListener('click', () => { qn.value = c.dataset.n; qm.focus(); }));
    root.querySelector('#qa').addEventListener('click', async () => {
      const name = qn.value.trim(), mark = parseFloat(qm.value.replace(/\s/g, '').replace(',', '.'));
      if (!name) { H.toast('Type the component name'); qn.focus(); return; }
      if (!(mark >= 0 && mark <= S)) { H.toast(`Mark must be from 0 to ${S}`); qm.focus(); return; }
      if (all.some(a => a.name.toLowerCase() === name.toLowerCase())) { H.toast('That component is already here'); return; }
      await db.add('records', { mod: 'assess', subject: id, name, category: '', date: '', mark, outOf: S, note: '', created: Date.now(), updated: Date.now() });
      H.toast(`Added ${name}`); H.render(true);
    });
    qm.addEventListener('keydown', e => { if (e.key === 'Enter') root.querySelector('#qa').click(); });
  } };
}

/* ---------- assessment ---------- */
async function assessForm(arg, subjId) {
  const d = await load(), ex = arg == null ? null : d.assess.find(a => a.id === arg), sid = ex ? ex.subject : subjId;
  const subj = d.subjs.find(s => s.id === sid), S = sc(d.terms.find(t => t.id === subj.term));
  const cats = [...new Set([...ACATS, ...d.assess.map(a => a.category).filter(Boolean)])].sort(byName);
  return form({ title: ex ? 'Edit assessment' : 'Add assessment', back: '#/grades/subj/' + sid, v: ex ? { ...ex } : { date: S === 100 ? H.today() : '', outOf: String(S) },
    fields: [
      { k: 'name', l: 'Component or assessment', t: 'text', req: 1, ph: 'Phonics, Fractions test, Term exam...' },
      { k: 'category', l: 'Category', t: 'combo', list: cats },
      { k: 'date', l: 'Date', t: 'date' },
      { k: 'mark', l: 'Mark obtained', t: 'number', req: 1 },
      { k: 'outOf', l: 'Out of', t: 'number', req: 1 },
      { k: 'note', l: 'Note', t: 'long' },
    ],
    onSave: async o => { if (!(o.outOf > 0)) { H.toast('"Out of" must be above zero'); throw new Error('bad'); } await save('assess', { ...o, subject: sid }, ex); },
    onDelete: ex && (() => db.del('records', ex.id)), delText: 'Delete this assessment' });
}
