// Notes: a title, date and tag, then ordered blocks (section, subsection, text, code, picture).
// Sections fold up in the viewer, code has a Copy button, pictures open full size.
let H;
export const init = h => { H = h; };
const KINDS = { h: 'Heading', text: 'Text', code: 'Code', img: 'Picture', table: 'Table' };
const MAXL = 10;
const norm = b => { if (b.k === 's1') return { ...b, k: 'h', lv: 1 }; if (b.k === 's2') return { ...b, k: 'h', lv: 2 }; return { ...b }; };
const badge = n => { const t = String(n || '?').trim(); const L = (t[0] || '?').toUpperCase(); let h = 0; for (const c of t.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 360; return `<span class="lth bdg" style="background:hsl(${h} 35% 28%);color:hsl(${h} 70% 85%)">${H.esc(L)}</span>`; };
const TAGS = ['Home', 'Work', 'Ideas', 'Shopping', 'Travel', 'Computer', 'Other'];

const mine = async () => (await H.db.getAll('records')).filter(r => r.mod === 'notes');
const stamp = d => (d && /^\d{4}-\d{2}-\d{2}/.test(d)) ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '';
// Older notes had one text box and up to four pictures. They open as blocks.
export function blocksOf(r) {
  if (Array.isArray(r.blocks)) return r.blocks.map(norm);
  const out = [];
  if (r.notes) out.push({ k: 'text', t: r.notes });
  ['photo', 'photo2', 'photo3', 'photo4'].forEach(k => { if (r[k]) out.push({ k: 'img', t: '', img: r[k] }); });
  return out;
}
const firstImg = r => (blocksOf(r).find(b => b.k === 'img' && b.img) || {}).img;
const snippet = r => (blocksOf(r).find(b => b.k === 'text' || b.k === 'h') || {}).t || '';
const allText = r => [r.name, r.tag, ...blocksOf(r).map(b => b.k === 'table' ? (b.rows || []).flat().join(' ') : b.t)].join(' ').toLowerCase();
const back = (href, label) => `<a class="back" href="${href}">${H.svg(H.ICON.back, 18, 2)} ${label}</a>`;

/* ---------- list ---------- */
async function list() {
  const all = (await mine()).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(a.name).localeCompare(String(b.name)));
  return { html: `<div class="row between"><div class="col"><span class="sub">${all.length} saved</span><h1>Notes</h1></div><a class="fab" href="#/m/notes/new" aria-label="Add note">${H.svg(H.ICON.plus, 22, 2)}</a></div>
    ${back('#/more', 'More')}
    ${all.length > 4 ? '<input type="search" id="nq" placeholder="Search notes" autocomplete="off">' : ''}
    <div id="nl" class="list"></div>`,
  bind(root) {
    const urls = [];
    const draw = () => {
      const q = (root.querySelector('#nq') || {}).value || '', ql = q.trim().toLowerCase();
      const l = ql ? all.filter(r => allText(r).includes(ql)) : all;
      root.querySelector('#nl').innerHTML = l.length ? l.map(r => {
        const im = firstImg(r), s = [stamp(r.date), r.tag, snippet(r).split('\n')[0].slice(0, 50)].filter(Boolean).join(', ');
        return `<a class="item" href="#/m/notes/${r.id}">${im ? `<span class="lth" data-rid="${im}"></span>` : badge(r.name)}<span class="col" style="flex:1;min-width:0"><span class="t">${H.esc(r.name)}</span><span class="s">${H.esc(s)}</span></span>${H.svg(H.ICON.chev, 20, 2)}</a>`;
      }).join('') : `<div class="empty">${all.length ? 'Nothing matches.' : 'No notes yet. Tap + to add one.'}</div>`;
      root.querySelectorAll('.lth[data-rid]').forEach(async el => { try { const b = await H.db.get('receipts', +el.dataset.rid); const bl = b && b.blob; if (bl && (bl.type || '').startsWith('image/')) { const u = URL.createObjectURL(bl); urls.push(u); el.style.backgroundImage = `url(${u})`; el.classList.add('on'); } } catch (e) {} });
    };
    const q = root.querySelector('#nq'); if (q) q.addEventListener('input', draw);
    draw();
  } };
}

/* ---------- view ---------- */
async function view(id) {
  const r = (await mine()).find(x => x.id === +id);
  if (!r) return { html: `<h1>Not found</h1>${back('#/m/notes', 'Notes')}` };
  const bl = blocksOf(r);
  const blobs = {};
  for (const b of bl) if (b.img) { const x = await H.db.get('receipts', b.img); if (x) blobs[b.img] = x; }
  const nSec = bl.filter(b => b.k === 'h').length;
  const leaf = b => {
    if (b.k === 'text') return `<p class="ntx">${H.esc(b.t)}</p>`;
    if (b.k === 'code') return `<div class="ncode"><button type="button" class="link ncp">Copy</button><pre>${H.esc(b.t)}</pre></div>`;
    if (b.k === 'table') {
      const rs = b.rows || []; if (!rs.length) return '';
      const row = (r, th) => `<tr>${r.map(c => `<${th ? 'th' : 'td'}>${H.esc(c)}</${th ? 'th' : 'td'}>`).join('')}</tr>`;
      return `<div class="ntblw"><table class="ntbl${b.fit ? ' fit' : ''}">${b.head ? `<thead>${row(rs[0], true)}</thead>` : ''}<tbody>${rs.slice(b.head ? 1 : 0).map(r => row(r, false)).join('')}</tbody></table></div>`;
    }
    if (b.k === 'img') {
      const x = blobs[b.img]; if (!x) return '';
      const isImg = (x.blob.type || '').startsWith('image/');
      return `<figure class="nfig">${isImg ? `<img class="thumb nimg" data-rid="${b.img}" alt="${H.esc(b.t || 'Picture')}">` : `<button type="button" class="btn ghost nimg" data-rid="${b.img}">Open ${H.esc(x.name || 'file')}</button>`}${b.t ? `<figcaption class="s">${H.esc(b.t)}</figcaption>` : ''}</figure>`;
    }
    return '';
  };
  // A heading at level N holds everything after it until the next heading at level N or higher up.
  let i = 0;
  const parse = level => {
    let html = '';
    while (i < bl.length) {
      const b = bl[i];
      if (b.k === 'h') {
        const lv = Math.min(MAXL, Math.max(1, +b.lv || 1));
        if (lv <= level) break;
        i++; html += `<details class="nsec ${lv > 1 ? 'n2' : ''}" ${nSec <= 2 ? 'open' : ''}><summary style="${lv > 1 ? 'font-weight:600;' : ''}">${H.esc(b.t)}</summary><div class="nin">${parse(lv)}</div></details>`;
      } else { i++; html += leaf(b); }
    }
    return html;
  };
  const body = parse(0);
  return { html: `${back('#/m/notes', 'Notes')}
    <div class="row between" style="align-items:flex-start;gap:10px"><div class="col" style="min-width:0"><h1 style="overflow-wrap:anywhere">${H.esc(r.name)}</h1><span class="sub">${H.esc([stamp(r.date), r.tag].filter(Boolean).join(', '))}</span></div><a class="btn ghost" href="#/m/notes/${r.id}/edit" style="width:auto;flex:none;padding:0 16px">Edit</a></div>
    ${nSec > 1 ? '<div class="row" style="gap:8px"><button type="button" class="btn ghost" id="nopen">Open all</button><button type="button" class="btn ghost" id="nshut">Close all</button></div>' : ''}
    <div class="col" style="gap:10px" id="nbody">${body || '<div class="empty">This note is empty. Tap Edit to add to it.</div>'}</div>`,
  bind(root) {
    const urls = [];
    const u = id => { const x = blobs[id]; if (!x) return ''; const s = URL.createObjectURL(x.blob); urls.push(s); return s; };
    root.querySelectorAll('img.nimg').forEach(im => { im.src = u(+im.dataset.rid); im.style.cursor = 'zoom-in'; im.addEventListener('click', () => window.open(im.src, '_blank')); });
    root.querySelectorAll('button.nimg').forEach(b => b.addEventListener('click', () => window.open(u(+b.dataset.rid), '_blank')));
    root.querySelectorAll('.ncp').forEach(b => b.addEventListener('click', async () => {
      const t = b.parentNode.querySelector('pre').textContent;
      try { await navigator.clipboard.writeText(t); } catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (x) {} a.remove(); }
      b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500);
    }));
    const all = on => root.querySelectorAll('details').forEach(d => { d.open = on; });
    const o = root.querySelector('#nopen'), s = root.querySelector('#nshut');
    if (o) o.addEventListener('click', () => all(true)); if (s) s.addEventListener('click', () => all(false));
  } };
}

/* ---------- edit ---------- */
async function edit(arg) {
  const editing = arg === 'new' ? null : (await mine()).find(x => x.id === +arg);
  if (arg !== 'new' && !editing) return { html: `<h1>Not found</h1>${back('#/m/notes', 'Notes')}` };
  const head = editing ? { name: editing.name, date: editing.date || '', tag: editing.tag || '' } : { name: '', date: H.today(), tag: '' };
  const bl = editing ? blocksOf(editing) : [];
  const origIds = bl.filter(b => b.img).map(b => b.img);
  const blobs = {};
  for (const b of bl) if (b.img) { const x = await H.db.get('receipts', b.img); if (x) blobs[b.img] = x; }
  const tags = [...new Set([...TAGS, ...(await mine()).map(r => r.tag).filter(Boolean)])];
  return { html: '<div id="ne" class="col" style="gap:14px"></div>',
  bind(root) {
    const box = root.querySelector('#ne'), urls = [];
    const grab = () => {
      head.name = box.querySelector('#nn').value; head.date = box.querySelector('#nd').value; head.tag = box.querySelector('#nt').value;
      box.querySelectorAll('[data-i]').forEach(el => { bl[+el.dataset.i].t = el.value; });
      box.querySelectorAll('[data-c]').forEach(el => { const [i, r, c] = el.dataset.c.split(':').map(Number); bl[i].rows[r][c] = el.value; });
      box.querySelectorAll('[data-hd]').forEach(el => { bl[+el.dataset.hd].head = el.checked; });
      box.querySelectorAll('[data-fit]').forEach(el => { bl[+el.dataset.fit].fit = el.checked; });
    };
    const prev = b => { const f = b._file || (b.img && blobs[b.img] && blobs[b.img].blob); if (!f) return ''; const t = f.type || ''; if (t.startsWith('image/')) { const u = URL.createObjectURL(f); urls.push(u); return `<img class="thumb" alt="Picture" src="${u}">`; } return `<span class="note">${H.esc(b._file ? b._file.name : (blobs[b.img] && blobs[b.img].name) || 'Saved file')}</span>`; };
    const draw = () => {
      const cards = bl.map((b, i) => {
        const margin = b.k === 'h' ? (b.lv - 1) * 10 : (() => { for (let q = i - 1; q >= 0; q--) if (bl[q].k === 'h') return bl[q].lv * 10; return 0; })();
        let inner;
        if (b.k === 'h') inner = `<div class="row" style="gap:8px"><input type="text" data-i="${i}" value="${H.esc(b.t || '')}" placeholder="Heading" autocomplete="off" style="flex:1;min-width:0"><select data-lv="${i}" style="flex:none;width:92px">${Array.from({ length: MAXL }, (_, q) => `<option value="${q + 1}" ${q + 1 === b.lv ? 'selected' : ''}>Level ${q + 1}</option>`).join('')}</select></div>`;
        else if (b.k === 'img') inner = `${prev(b)}<div class="row" style="gap:8px"><button type="button" class="btn ghost" data-pick="${i}">${(b._file || b.img) ? 'Replace' : H.svg(H.ICON.cam, 20) + ' Photo or file'}</button></div><input type="file" accept="image/*,application/pdf" data-file="${i}" hidden><input type="text" data-i="${i}" value="${H.esc(b.t || '')}" placeholder="Caption (optional)" autocomplete="off">`;
        else if (b.k === 'table') inner = `<div class="ntblw"><table class="ntbl ned${b.fit ? ' fit' : ''}">${b.rows.map((r, ri) => `<tr>${r.map((c, ci) => `<td><textarea rows="1" data-c="${i}:${ri}:${ci}" aria-label="Row ${ri + 1} column ${ci + 1}" class="${b.head && ri === 0 ? 'nth' : ''}">${H.esc(c)}</textarea></td>`).join('')}</tr>`).join('')}</table></div><div class="row" style="gap:6px;flex-wrap:wrap"><button type="button" class="btn ghost sm" data-tr="${i}">+ Row</button><button type="button" class="btn ghost sm" data-tc="${i}">+ Column</button><button type="button" class="btn ghost sm" data-xr="${i}" ${b.rows.length < 2 ? 'disabled' : ''}>- Row</button><button type="button" class="btn ghost sm" data-xc="${i}" ${b.rows[0].length < 2 ? 'disabled' : ''}>- Column</button></div><label class="row" style="gap:8px;font-size:14px"><input type="checkbox" data-hd="${i}" ${b.head ? 'checked' : ''} style="width:auto"> First row is a heading</label><label class="row" style="gap:8px;font-size:14px"><input type="checkbox" data-fit="${i}" ${b.fit ? 'checked' : ''} style="width:auto"> Fit columns to their contents (scroll sideways)</label>`;
        else inner = `<textarea data-i="${i}" rows="${b.k === 'code' ? 4 : 3}" class="${b.k === 'code' ? 'ncodein' : ''}" placeholder="${b.k === 'code' ? 'Paste a command or prompt here' : 'Write here'}">${H.esc(b.t || '')}</textarea>`;
        return `<div class="nbk" style="margin-left:${margin}px"><div class="row between"><span class="pill ${b.k === 'code' ? 'amber' : b.k === 'img' ? 'green' : ''}">${b.k === 'h' ? 'Heading ' + b.lv : KINDS[b.k]}</span><span class="row" style="gap:2px"><button type="button" class="link" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move up">&#9650;</button><button type="button" class="link" data-dn="${i}" ${i === bl.length - 1 ? 'disabled' : ''} aria-label="Move down">&#9660;</button><button type="button" class="link" data-rm="${i}">Remove</button></span></div>${inner}</div>`;
      }).join('');
      box.innerHTML = `${back(editing ? '#/m/notes/' + editing.id : '#/m/notes', editing ? 'Cancel' : 'Notes')}<h1>${editing ? 'Edit note' : 'New note'}</h1>
        <div class="col" style="gap:6px"><label class="f" for="nn"><span>Title</span></label><input type="text" id="nn" value="${H.esc(head.name)}" placeholder="e.g. Stable Diffusion setup" autocomplete="off"></div>
        <div class="row" style="gap:10px"><div class="col" style="gap:6px;flex:1"><label class="f" for="nd"><span>Date</span></label><input type="date" id="nd" value="${H.esc(head.date)}"></div><div class="col" style="gap:6px;flex:1"><label class="f" for="nt"><span>Tag</span></label><input type="text" id="nt" list="ntl" value="${H.esc(head.tag)}" autocomplete="off"><datalist id="ntl">${tags.map(t => `<option value="${H.esc(t)}">`).join('')}</datalist></div></div>
        <h2>Content</h2><span class="note">Add blocks in the order you want them. A heading folds up everything under it until the next heading of the same level or higher. Use Level 1 to 10 to go as deep as you need.</span>
        ${cards || '<div class="empty">Nothing yet. Add a block below.</div>'}
        <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn ghost" data-add="h1" style="width:auto;padding:0 14px">+ Section</button><button type="button" class="btn ghost" data-add="h2" style="width:auto;padding:0 14px">+ Sub-heading</button>${['text', 'code', 'img', 'table'].map(k => `<button type="button" class="btn ghost" data-add="${k}" style="width:auto;padding:0 14px">+ ${KINDS[k]}</button>`).join('')}</div>
        <button class="btn" id="nsave">Save</button>${editing ? '<button class="btn danger" id="ndel">Delete note</button>' : ''}`;
      box.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => { grab(); const a = b.dataset.add; if (a === 'h1') bl.push({ k: 'h', lv: 1, t: '' }); else if (a === 'h2') { const last = [...bl].reverse().find(x => x.k === 'h'); bl.push({ k: 'h', lv: last ? Math.min(MAXL, last.lv + 1) : 1, t: '' }); } else if (a === 'table') bl.push({ k: 'table', t: '', head: true, rows: [['', '', ''], ['', '', ''], ['', '', '']] }); else bl.push({ k: a, t: '' }); draw(); const l = box.querySelectorAll('[data-i]'); if (a === 'table') { const f = box.querySelectorAll('[data-c]'); if (f.length) f[f.length - 9 < 0 ? 0 : f.length - 9].focus(); } else if (l.length && a !== 'img') l[l.length - 1].focus(); }));
      const fit = el => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; };
      box.querySelectorAll('textarea[data-c]').forEach(el => { fit(el); el.addEventListener('input', () => fit(el)); });
      box.querySelectorAll('[data-fit]').forEach(el => el.addEventListener('change', () => { grab(); draw(); }));
      const tb = (sel, fn) => box.querySelectorAll(sel).forEach(b => b.addEventListener('click', () => { grab(); const t = bl[+b.dataset[sel.slice(6, -1)]]; fn(t); draw(); }));
      tb('[data-tr]', t => t.rows.push(t.rows[0].map(() => '')));
      tb('[data-tc]', t => t.rows.forEach(r => r.push('')));
      tb('[data-xr]', t => { if (t.rows.length > 1) t.rows.pop(); });
      tb('[data-xc]', t => { if (t.rows[0].length > 1) t.rows.forEach(r => r.pop()); });
      box.querySelectorAll('[data-lv]').forEach(s => s.addEventListener('change', () => { grab(); bl[+s.dataset.lv].lv = +s.value; draw(); }));
      box.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { grab(); bl.splice(+b.dataset.rm, 1); draw(); }));
      box.querySelectorAll('[data-up]').forEach(b => b.addEventListener('click', () => { grab(); const i = +b.dataset.up; [bl[i - 1], bl[i]] = [bl[i], bl[i - 1]]; draw(); }));
      box.querySelectorAll('[data-dn]').forEach(b => b.addEventListener('click', () => { grab(); const i = +b.dataset.dn; [bl[i + 1], bl[i]] = [bl[i], bl[i + 1]]; draw(); }));
      box.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => box.querySelector(`[data-file="${b.dataset.pick}"]`).click()));
      box.querySelectorAll('[data-file]').forEach(inp => inp.addEventListener('change', () => { if (inp.files[0]) { grab(); bl[+inp.dataset.file]._file = inp.files[0]; draw(); } }));
      box.querySelector('#nsave').addEventListener('click', save);
      const dl = box.querySelector('#ndel'); if (dl) dl.addEventListener('click', del);
    };
    const save = async () => {
      grab();
      if (!head.name.trim()) { H.toast('Please give the note a title'); box.querySelector('#nn').focus(); return; }
      const out = [];
      for (const b of bl) {
        const o = { k: b.k, t: (b.t || '').replace(/\s+$/, '') }; if (b.k === 'h') o.lv = b.lv;
        if (b.k === 'table') {
          const rows = b.rows.map(r => r.map(c => c.replace(/\s+$/, '').replace(/^\s*\n/, '')));
          if (!rows.flat().some(Boolean)) continue;
          out.push({ k: 'table', t: '', head: !!b.head, fit: !!b.fit, rows }); continue;
        }
        if (b.k === 'img') {
          if (b._file) { const f = b._file, blob = f.type.startsWith('image/') ? await H.shrink(f) : f; o.img = await H.db.add('receipts', { blob, name: f.name, type: blob.type || f.type }); }
          else if (b.img) o.img = b.img; else continue;
        } else if (!o.t.trim()) continue;
        out.push(o);
      }
      const keep = new Set(out.filter(b => b.img).map(b => b.img));
      for (const id of origIds) if (!keep.has(id)) await H.db.del('receipts', id);
      const rec = { mod: 'notes', name: head.name.trim(), date: head.date, tag: head.tag.trim(), blocks: out, notes: '', photo: null, photo2: null, photo3: null, photo4: null, created: editing ? editing.created : Date.now(), updated: Date.now() };
      if (editing) { rec.id = editing.id; await H.db.put('records', rec); } else await H.db.add('records', rec);
      urls.forEach(u => URL.revokeObjectURL(u));
      H.toast('Saved'); location.hash = editing ? '#/m/notes/' + editing.id : '#/m/notes';
    };
    const del = async () => {
      if (!confirm('Delete this note and its pictures?')) return;
      for (const id of origIds) await H.db.del('receipts', id);
      await H.db.del('records', editing.id); H.toast('Deleted'); location.hash = '#/m/notes';
    };
    draw();
  } };
}

export async function screen(arg, arg2) {
  if (!arg) return list();
  if (arg === 'new') return edit('new');
  return arg2 === 'edit' ? edit(arg) : view(arg);
}
