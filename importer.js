// Reads .xlsx and .csv files for the Import screen. No library needed: an .xlsx is a zip of XML files.
const td = new TextDecoder();
const u16 = (v, o) => v.getUint16(o, true), u32 = (v, o) => v.getUint32(o, true);

async function inflate(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function unzip(buf) {
  const v = new DataView(buf);
  let e = buf.byteLength - 22;
  while (e >= 0 && u32(v, e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('This does not look like an Excel file.');
  const count = u16(v, e + 10); let p = u32(v, e + 16); const files = {};
  for (let i = 0; i < count && u32(v, p) === 0x02014b50; i++) {
    const method = u16(v, p + 10), csize = u32(v, p + 20), nl = u16(v, p + 28), el = u16(v, p + 30), cl = u16(v, p + 32), lo = u32(v, p + 42);
    const name = td.decode(new Uint8Array(buf, p + 46, nl));
    files[name] = { method, csize, start: lo + 30 + u16(v, lo + 26) + u16(v, lo + 28) };
    p += 46 + nl + el + cl;
  }
  return { async text(name) {
    const f = files[name]; if (!f) return null;
    const raw = new Uint8Array(buf, f.start, f.csize);
    return td.decode(f.method === 0 ? raw : await inflate(raw));
  } };
}
const xml = s => new DOMParser().parseFromString(s, 'application/xml');
const all = (el, tag) => [...el.getElementsByTagName(tag)];
const colIndex = ref => { let n = 0; for (const ch of ref.replace(/\d/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

async function readXlsx(buf) {
  const z = await unzip(buf);
  const wbText = await z.text('xl/workbook.xml');
  if (!wbText) throw new Error('This does not look like an Excel file.');
  const wb = xml(wbText), rels = xml(await z.text('xl/_rels/workbook.xml.rels'));
  const target = {}; all(rels, 'Relationship').forEach(r => { target[r.getAttribute('Id')] = r.getAttribute('Target'); });
  const sst = [], st = await z.text('xl/sharedStrings.xml');
  if (st) all(xml(st), 'si').forEach(si => sst.push(all(si, 't').map(t => t.textContent).join('')));
  const out = [];
  for (const sh of all(wb, 'sheet')) {
    let t = (target[sh.getAttribute('r:id')] || '').replace(/^\//, ''); if (!t.startsWith('xl/')) t = 'xl/' + t;
    const body = await z.text(t); if (!body) continue;
    const rows = [];
    for (const r of all(xml(body), 'row')) {
      const row = [];
      for (const c of all(r, 'c')) {
        const type = c.getAttribute('t'), v = c.getElementsByTagName('v')[0]; let val = '';
        if (type === 'inlineStr') val = all(c, 't').map(x => x.textContent).join('');
        else if (v) {
          const tx = v.textContent;
          val = type === 's' ? (sst[+tx] ?? '') : type === 'str' || type === 'e' ? tx : type === 'b' ? (tx === '1' ? 'TRUE' : 'FALSE') : tx === '' ? '' : Number(tx);
        }
        row[colIndex(c.getAttribute('r') || 'A1')] = val;
      }
      rows.push(Object.assign(Array.from(row, x => x ?? ''), { n: +r.getAttribute('r') || rows.length + 1 }));
    }
    out.push({ name: sh.getAttribute('name'), rows });
  }
  return out;
}

function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.map((r, i) => Object.assign(r, { n: i + 1 }));
}

export async function readFile(file) {
  if (/\.csv$/i.test(file.name) || file.type === 'text/csv') return [{ name: 'CSV file', rows: parseCsv(await file.text()) }];
  if (/\.xls$/i.test(file.name)) throw new Error('Please save it as .xlsx first (File, Save as).');
  return readXlsx(await file.arrayBuffer());
}

/* ----- cell parsers ----- */
const pad = n => String(n).padStart(2, '0');
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function ymd(y, m, d) {
  y = +y; m = +m; d = +d; if (y < 100) y += 2000;
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : '';
}
export function parseDate(v) {
  if (typeof v === 'number') {
    if (v < 20000 || v > 80000) return '';
    const t = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5);
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
  }
  const s = String(v ?? '').trim(); let m;
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return ymd(m[1], m[2], m[3]);
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/))) return ymd(m[3], +m[2] > 12 && +m[1] <= 12 ? m[1] : m[2], +m[2] > 12 && +m[1] <= 12 ? m[2] : m[1]);
  if ((m = s.match(/^([A-Za-z]{3,})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/)) && MONTHS.includes(m[1].slice(0, 3).toLowerCase())) return ymd(m[3], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, m[2]);
  if ((m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,})\.?,?\s+(\d{4})/)) && MONTHS.includes(m[2].slice(0, 3).toLowerCase())) return ymd(m[3], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, m[1]);
  return '';
}
export function parseAmount(v) {
  if (typeof v === 'number') return Math.round(v * 100) / 100;
  let s = String(v ?? '').replace(/[^\d,.\-]/g, '');
  if (!s) return NaN;
  const c = s.lastIndexOf(','), d = s.lastIndexOf('.');
  if (c >= 0 && d >= 0) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (c >= 0) s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
  else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

/* ----- columns ----- */
export const headerIndex = rows => { const i = rows.findIndex(r => r.filter(x => x !== '' && x != null).length >= 2); return i < 0 ? 0 : i; };
const SYN = {
  date: ['date', 'day', 'purchase date', 'when'],
  store: ['store', 'shop', 'merchant', 'vendor', 'place', 'name', 'title'],
  category: ['category', 'type', 'tag', 'tags'],
  amount: ['amount', 'price', 'cost', 'total', 'spent', 'value'],
  note: ['note', 'notes', 'description', 'details', 'comment', 'memo'],
};
const SYN_WATER = {
  date: ['date', 'day', 'when', 'reading date'],
  reading: ['reading', 'meter reading', 'meter', 'value', 'kl', 'litres', 'level'],
  note: ['note', 'notes', 'comment', 'description'],
};
const SYN_APPL = {
  name: ['item', 'appliance', 'name', 'product', 'title'],
  brand: ['brand', 'make', 'manufacturer'],
  model: ['model', 'model number', 'model no', 'model no.'],
  serial: ['serial number', 'serial', 'serial no', 'serial no.', 'sn'],
  store: ['store', 'bought at', 'shop', 'retailer', 'purchased from'],
  bought: ['date bought', 'date', 'purchase date', 'bought', 'purchased'],
  price: ['price', 'cost', 'amount', 'paid'],
  months: ['warranty (months)', 'warranty months', 'warranty', 'months', 'warranty period'],
  notes: ['notes', 'note', 'comment', 'description'],
};
const SYN_GRADES = {
  child: ['child', 'learner', 'student'], school: ['school'], year: ['year'], grade: ['grade'],
  subject: ['subject name', 'learning area', 'name'],
  component: ['component', 'assessment', 'skill', 'subject'],
  t1: ['term 1', 't1', 'term1'], t2: ['term 2', 't2', 'term2'], t3: ['term 3', 't3', 'term3'], t4: ['term 4', 't4', 'term4'],
  scale: ['marks out of', 'out of', 'scale'],
};
const TERM_KEY = { child: ['child', 'learner', 'student'], year: ['year'], grade: ['grade'], term: ['term', 'term number', 'term no'] };
const SYN_GTERMS = { ...TERM_KEY, start: ['start date', 'term starts', 'starts', 'start'], end: ['end date', 'term ends', 'ends', 'end'], teachers: ['class teachers', 'class teacher', 'teachers', 'teacher'], notes: ['teacher comments', 'comments', 'notes'], absent: ['days absent', 'absent', 'absent days', 'absences'], scale: ['marks out of', 'out of'] };
const SYN_GDATES = { ...TERM_KEY, date: ['date', 'important date'], text: ['what is happening', 'what', 'description', 'event', 'note'] };
export function autoMap(headers, kind = 'expenses') {
  const h = headers.map(x => String(x ?? '').trim().toLowerCase()), map = {}, used = new Set(), syn = { water: SYN_WATER, appliances: SYN_APPL, grades: SYN_GRADES, gterms: SYN_GTERMS, gdates: SYN_GDATES }[kind] || SYN;
  for (const f of Object.keys(syn)) {
    let hit = -1;
    for (const w of syn[f]) { const i = h.findIndex((x, j) => x === w && !used.has(j)); if (i >= 0) { hit = i; break; } }
    map[f] = hit; if (hit >= 0) used.add(hit);
  }
  return map;
}
