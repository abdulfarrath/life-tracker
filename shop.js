// Shopping list: quick add, tick off, group by store, frequent items, share.
let H;
export const init = h => { H = h; };
let FS = 'all', LAST = '';                       // store filter and the store used last
const back = (href, label) => `<a class="back" href="${href}">${H.svg(H.ICON.back, 18, 2)} ${label}</a>`;
const PEN = '<path d="M4 20l1-4L16.500 4.500a2 2 0 0 1 3 3L8 19l-4 1z"/>';
const TICK = '<path d="M5 12.500l4.500 4.500L19 7.500"/>';
const low = s => String(s || '').trim().toLowerCase();
const load = async () => (await H.db.getAll('records')).filter(r => r.mod === 'shop');
const hist = async () => await H.db.getSetting('shopHist', {});
async function remember(name, store) { const h = await hist(), k = low(name); h[k] = { name: String(name).trim(), store: store || '', n: ((h[k] && h[k].n) || 0) + 1 }; await H.db.setSetting('shopHist', h); }

export async function count() { return (await load()).filter(r => !r.done).length; }

async function listScreen() {
  const stores = await H.stores();
  const state = { items: await load(), hist: await hist() };
  return { html: `<div class="head"><div class="col"><span class="sub" id="sc"></span><h1>Shopping list</h1></div><button class="btn ghost" id="shr" style="width:auto;padding:0 16px">Share</button></div>
    ${back('#/more', 'More')}
    <div class="card" style="gap:10px">
      <input type="text" id="sn" list="sug" placeholder="Add an item" enterkeyhint="done" autocomplete="off" autocapitalize="sentences" aria-label="Item">
      <datalist id="sug"></datalist>
      <div class="row" style="gap:10px"><input type="text" id="ss" list="stl" placeholder="Store (optional)" autocomplete="off" aria-label="Store" style="flex:1;min-width:0"><datalist id="stl">${stores.map(s => `<option value="${H.esc(s)}">`).join('')}</datalist><button class="btn" id="add" style="width:auto;flex:none;padding:0 22px">Add</button></div>
      <details class="nsec"><summary>Add several at once</summary><div class="nin col" style="gap:10px"><textarea id="bulk" rows="5" placeholder="One item on each line"></textarea><button class="btn ghost" id="addb">Add all to the store above</button></div></details>
    </div>
    <div id="freq"></div><div id="chips"></div><div id="lst" class="col" style="gap:16px"></div>`,
  bind(root) {
    const $ = s => root.querySelector(s);
    const refresh = async () => { state.items = await load(); state.hist = await hist(); draw(); };
    const draw = () => {
      const open = state.items.filter(r => !r.done), done = state.items.filter(r => r.done);
      $('#sc').textContent = open.length ? `${open.length} to buy${done.length ? ', ' + done.length + ' got' : ''}` : 'Nothing to buy';
      // store filter chips
      const names = [...new Set(open.map(r => r.store || ''))].sort((a, b) => (a === '' ) - (b === '') || a.localeCompare(b));
      if (FS !== 'all' && !names.includes(FS)) FS = 'all';
      $('#chips').innerHTML = names.length > 1 ? `<div style="display:flex;gap:8px;overflow-x:auto;padding:2px 0">${[['all', 'All'], ...names.map(n => [n, n || 'No store'])].map(([k, l]) => `<button type="button" class="chip" data-st="${H.esc(k)}" aria-pressed="${FS === k}">${H.esc(l)}</button>`).join('')}</div>` : '';
      // frequent items not on the list
      const onList = new Set(open.map(r => low(r.name)));
      const fq = Object.values(state.hist).filter(h => !onList.has(low(h.name))).sort((a, b) => b.n - a.n).slice(0, 8);
      $('#freq').innerHTML = fq.length ? `<div class="col" style="gap:6px"><span class="sub">Add again</span><div style="display:flex;gap:8px;flex-wrap:wrap">${fq.map(h => `<button type="button" class="chip" data-fq="${H.esc(low(h.name))}">+ ${H.esc(h.name)}</button>`).join('')}</div></div>` : '';
      $('#sug').innerHTML = Object.values(state.hist).sort((a, b) => b.n - a.n).slice(0, 60).map(h => `<option value="${H.esc(h.name)}">`).join('');
      const shown = open.filter(r => FS === 'all' || (r.store || '') === FS);
      const g = {}; shown.forEach(r => (g[r.store || ''] = g[r.store || ''] || []).push(r));
      const order = Object.keys(g).sort((a, b) => (a === '') - (b === '') || a.localeCompare(b));
      const row = r => `<div class="item shopit" style="align-items:center"><button type="button" class="shopck" data-t="${r.id}" aria-label="Tick ${H.esc(r.name)}"></button><span class="col" style="flex:1;min-width:0"><span class="t">${H.esc(r.name)}</span></span><a class="shopedit" href="#/shop/item/${r.id}" aria-label="Edit ${H.esc(r.name)}">${H.svg(PEN, 20, 2)}</a></div>`;
      $('#lst').innerHTML = (order.length ? order.map(k => `<div class="col" style="gap:6px"><h2>${H.esc(k || 'No store')} <span class="sub" style="font-weight:400">${g[k].length}</span></h2><div class="list">${g[k].sort((a, b) => a.name.localeCompare(b.name)).map(row).join('')}</div></div>`).join('') : `<div class="list"><div class="empty">${open.length ? 'Nothing for this store.' : 'Your list is empty. Type an item above and tap Add.'}</div></div>`)
        + (done.length ? `<div class="col" style="gap:6px"><div class="row between"><h2>Got it ${done.length}</h2><button type="button" class="link" id="clr" style="background:none;border:0">Clear all</button></div><div class="list">${done.sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)).map(r => `<div class="item shopit got" style="align-items:center"><button type="button" class="shopck on" data-u="${r.id}" aria-label="Put back ${H.esc(r.name)}">${H.svg(TICK, 18, 3)}</button><span class="col" style="flex:1;min-width:0"><span class="t">${H.esc(r.name)}</span><span class="s">${H.esc(r.store || '')}</span></span></div>`).join('')}</div></div>` : '');
    };
    const addItem = async (name, store, quiet) => {
      name = String(name).trim().replace(/\s+/g, ' '); if (!name) return false;
      const ex = state.items.find(r => low(r.name) === low(name) && (r.store || '') === (store || ''));
      if (ex && !ex.done) { if (!quiet) H.toast('Already on the list'); return false; }
      if (ex && ex.done) await H.db.put('records', { ...ex, done: false, doneAt: 0, updated: Date.now() });
      else await H.db.add('records', { mod: 'shop', name, store: store || '', done: false, created: Date.now(), updated: Date.now() });
      if (store) await H.addStore(store);
      await remember(name, store); return true;
    };
    const quick = async () => {
      const n = $('#sn'), s = $('#ss').value.trim(); LAST = s;
      if (!n.value.trim()) { n.focus(); return; }
      if (await addItem(n.value, s)) { n.value = ''; await refresh(); }
      n.focus();
    };
    $('#ss').value = LAST;
    $('#add').addEventListener('click', quick);
    $('#sn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); quick(); } });
    // choosing a remembered item fills in the store it was last bought at
    $('#sn').addEventListener('input', e => { if (e.inputType && e.inputType !== 'insertReplacementText') return; const h = state.hist[low($('#sn').value)]; if (h && h.store && !$('#ss').value.trim()) $('#ss').value = h.store; });
    $('#addb').addEventListener('click', async () => {
      const s = $('#ss').value.trim(); LAST = s; let n = 0;
      for (const ln of $('#bulk').value.split('\n')) if (await addItem(ln, s, true)) n++;
      $('#bulk').value = ''; H.toast(n ? n + ' added' : 'Nothing new to add'); await refresh();
    });
    root.addEventListener('click', async e => {
      const t = e.target.closest('[data-t],[data-u],[data-fq],[data-st],#clr'); if (!t) return;
      if (t.dataset.t) { const r = state.items.find(x => x.id === +t.dataset.t); if (r) { await H.db.put('records', { ...r, done: true, doneAt: Date.now(), updated: Date.now() }); await refresh(); } }
      else if (t.dataset.u) { const r = state.items.find(x => x.id === +t.dataset.u); if (r) { await H.db.put('records', { ...r, done: false, doneAt: 0, updated: Date.now() }); await refresh(); } }
      else if (t.dataset.fq) { const h = state.hist[t.dataset.fq]; if (h) { await addItem(h.name, h.store, true); await refresh(); } }
      else if (t.dataset.st !== undefined) { FS = t.dataset.st; draw(); }
      else if (t.id === 'clr') { if (!confirm('Remove all the items you have ticked?')) return; for (const r of state.items.filter(x => x.done)) await H.db.del('records', r.id); await refresh(); }
    });
    $('#shr').addEventListener('click', async () => {
      const open = state.items.filter(r => !r.done); if (!open.length) { H.toast('The list is empty'); return; }
      const g = {}; open.forEach(r => (g[r.store || ''] = g[r.store || ''] || []).push(r.name));
      const text = Object.keys(g).sort((a, b) => (a === '') - (b === '') || a.localeCompare(b)).map(k => (k ? k + '\n' : '') + g[k].sort().map(x => '- ' + x).join('\n')).join('\n\n');
      try { if (navigator.share) { await navigator.share({ title: 'Shopping list', text }); return; } } catch (er) { if (er && er.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(text); H.toast('List copied'); } catch (er) { H.toast('Could not share the list'); }
    });
    draw();
  } };
}

async function itemScreen(id) {
  const r = (await load()).find(x => x.id === +id), stores = await H.stores();
  if (!r) return { html: '<h1>Not found</h1>' + back('#/shop', 'Shopping list') };
  return { html: `${back('#/shop', 'Shopping list')}<h1>Edit item</h1><div class="col" style="gap:14px">
    <label class="f">Item<input type="text" id="en" value="${H.esc(r.name)}" autocomplete="off"></label>
    <label class="f">Store (optional)<input type="text" id="es" list="stl" value="${H.esc(r.store || '')}" autocomplete="off"><datalist id="stl">${stores.map(s => `<option value="${H.esc(s)}">`).join('')}</datalist></label>
    <button class="btn" id="sv">Save</button><button class="btn danger" id="del">Delete</button></div>`,
  bind(root) {
    const $ = s => root.querySelector(s);
    $('#sv').addEventListener('click', async () => { const n = $('#en').value.trim(); if (!n) { H.toast('Enter the item'); return; } const s = $('#es').value.trim(); if (s) await H.addStore(s); await H.db.put('records', { ...r, name: n, store: s, updated: Date.now() }); H.toast('Saved'); location.hash = '#/shop'; });
    $('#del').addEventListener('click', async () => { await H.db.del('records', r.id); location.hash = '#/shop'; });
  } };
}
export async function screen(a, b) { return a === 'item' ? itemScreen(b) : listScreen(); }
