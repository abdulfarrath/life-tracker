// Generic "list of records" sections: appliances, emergency numbers, software, water readings.
// Each section is described by a small definition; one set of screens serves them all.
import * as db from './db.js';
let H;
export const init = h => { H = h; };

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addMonths = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setMonth(d.getMonth() + n); return iso(d); };
// best-effort: find water and care numbers in a piece of text
function parseCare(t) {
  const o = {}, n = x => parseFloat(x), r1 = x => Math.round(x * 10) / 10; let m;
  if ((m = t.match(/(\d{2}(?:\.\d)?)\s*(?:–|-|—|to)\s*(\d{2}(?:\.\d)?)\s*(?:°|º|degrees)?\s*C\b/)) && n(m[1]) >= 5 && n(m[2]) <= 40) { o.tmin = n(m[1]); o.tmax = n(m[2]); }
  else if ((m = t.match(/(\d{2,3})\s*(?:–|-|—|to)\s*(\d{2,3})\s*(?:°|º)?\s*F\b/))) { o.tmin = r1((n(m[1]) - 32) * 5 / 9); o.tmax = r1((n(m[2]) - 32) * 5 / 9); }
  if ((m = t.match(/pH[^0-9]{0,40}(\d(?:\.\d)?)\s*(?:–|-|—|to)\s*(\d{1,2}(?:\.\d)?)/i)) && n(m[1]) <= n(m[2]) && n(m[2]) <= 14) { o.phmin = n(m[1]); o.phmax = n(m[2]); }
  if ((m = t.match(/(\d{1,2})\s*(?:–|-|—|to)\s*(\d{1,2})\s*°?\s*(?:dGH|dH|GH)/i))) { o.ghmin = n(m[1]); o.ghmax = n(m[2]); }
  if ((m = t.match(/(?:up to|reach(?:es|ing)?|grow(?:s|ing)? to|length of|maximum (?:size|length)(?: of)?|adult size[^.\d]{0,10})[^.\d]{0,25}(\d+(?:\.\d+)?)\s*(cm|centimet\w*|mm|millimet\w*|in\b|inch\w*)/i))) { const u = m[2].toLowerCase(); o.size = r1(u.startsWith('c') ? n(m[1]) : u.startsWith('m') ? n(m[1]) / 10 : n(m[1]) * 2.54); }
  if ((m = t.match(/(?:lifespan|life span|life expectancy|lives? (?:for|up to)|live (?:up to|for|about))[^.\d]{0,40}(\d+)(?:\s*(?:–|-|—|to)\s*(\d+))?\s*years/i))) o.life = n(m[2] || m[1]);
  return o;
}
// how long between two ISO dates, in words
const span = (a, b) => { const d = Math.round((new Date(b) - new Date(a)) / 864e5); if (!(d >= 0)) return ''; if (d < 60) return d + ' day' + (d === 1 ? '' : 's'); if (d < 730) { const m = Math.round(d / 30.4); return m + ' month' + (m === 1 ? '' : 's'); } const y = Math.floor(d / 365), m = Math.round((d - y * 365) / 30.4); return y + ' year' + (y === 1 ? '' : 's') + (m ? ' ' + m + ' month' + (m === 1 ? '' : 's') : ''); };
const fmt = s => { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };  // dd/MM/yyyy
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);

/* breaker icons: [stroke paths, tone] */
const BI = {
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z',
  plug: 'M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0V8zM12 17v5',
  flame: 'M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z',
  drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  snow: 'M12 2v20M4.5 7l15 10M19.5 7l-15 10',
  gate: 'M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M3 21h18M15 12v.01',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z',
  rcd: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM12.5 8l-2.5 4h4l-2.5 4',
  power: 'M12 3v9M6.4 6.6a8 8 0 1 0 11.2 0',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z',
  washer: 'M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM12 9a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM8 6h.01',
  net: 'M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01',
  tv: 'M3 6h18v11H3zM8 21h8M12 17v4',
  sw: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM10 7h4v5h-4zM10 16h4',
};
const bIcon = r => {
  const t = `${r.purpose || ''} ${r.area || ''}`.toLowerCase(), ty = (r.type || '').toLowerCase();
  let k = 'sw', tone = '';
  if (/main switch/.test(ty)) { k = 'power'; tone = 'red'; }
  else if (/earth|leak|rcd|elcb/.test(ty + ' ' + t)) { k = 'rcd'; tone = 'red'; }
  else if (/surge/.test(ty + ' ' + t)) { k = 'bolt'; tone = 'red'; }
  else if (/geyser|hot water|water heat|heat pump/.test(t)) { k = 'flame'; tone = 'amber'; }
  else if (/stove|oven|hob|cooker|braai|heater|fire/.test(t)) { k = 'flame'; tone = 'amber'; }
  else if (/air ?con|a\/c|\bac\b|fridge|freezer|cool/.test(t)) { k = 'snow'; tone = 'blue'; }
  else if (/pool|pump|borehole|irrigat|sprinkl|water|tap/.test(t)) { k = 'drop'; tone = 'blue'; }
  else if (/light|lamp|downlight|spot|bulb|flood|outside light|garden light/.test(t)) { k = 'bulb'; tone = 'amber'; }
  else if (/plug|socket|outlet|wall/.test(t)) k = 'plug';
  else if (/gate|garage|door|motor|fence|intercom/.test(t)) k = 'gate';
  else if (/alarm|security|cctv|camera|beam|siren/.test(t)) k = 'shield';
  else if (/wash|dryer|dish|tumble|laundry/.test(t)) k = 'washer';
  else if (/wifi|router|network|fibre|server|dstv|modem/.test(t)) k = 'net';
  else if (/\btv\b|television|lounge tv|entertainment/.test(t)) k = 'tv';
  return { icon: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${BI[k]}"/></svg>`, tone };
};
export const MODS = {
  appliances: {
    title: 'Warranties', one: 'item', blurb: 'Anything with a warranty: dates, serial numbers and receipts',
    fields: [
      { k: 'name', l: 'Item', t: 'text', req: 1, ph: 'Fridge, phone, power tool, mattress...' },
      { k: 'brand', l: 'Brand', t: 'text' },
      { k: 'model', l: 'Model', t: 'text' },
      { k: 'serial', l: 'Serial number', t: 'text' },
      { k: 'store', l: 'Bought at', t: 'combo', src: 'stores' },
      { k: 'bought', l: 'Date bought', t: 'date', def: 'today' },
      { k: 'price', l: 'Price', t: 'money' },
      { k: 'months', l: 'Warranty (months)', t: 'number', ph: '24' },
      { k: 'photo', l: 'Photo of the item', t: 'file', accept: 'image/*' },
      { k: 'receipt', l: 'Payment receipt', t: 'file', accept: 'image/*,application/pdf' },
      { k: 'manual', l: 'Manual', t: 'file', accept: 'image/*,application/pdf' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    sort: (a, b) => a.name.localeCompare(b.name),
    filter: { label: 'Show', opts: [['all', 'All'], ['under', 'Under warranty'], ['expired', 'Out of warranty']], test: (r, v) => v === 'all' || status(r).key === v },
    row: r => { const s = status(r); return { t: r.name, s: [r.brand, r.model, r.store].filter(Boolean).join(', '), pill: s.pill }; },
  },
  emergency: {
    title: 'Emergency numbers', one: 'number', blurb: 'Tap the phone icon to call',
    fields: [
      { k: 'name', l: 'Name', t: 'text', req: 1, ph: 'Dr Smith, Armed response...' },
      { k: 'number', l: 'Phone number', t: 'tel', req: 1 },
      { k: 'group', l: 'Group', t: 'combo', ph: 'Medical, Family, Police...' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    group: r => r.group || 'Ungrouped',
    sort: (a, b) => a.name.localeCompare(b.name),
    row: r => ({ t: r.name, s: r.number + (r.notes ? ', ' + r.notes.split('\n')[0] : ''), call: r.number }),
  },
  software: {
    title: 'Software', one: 'software', blurb: 'Programs and licence keys',
    fields: [
      { k: 'name', l: 'Software', t: 'text', req: 1 },
      { k: 'key', l: 'Licence key', t: 'secret' },
      { k: 'account', l: 'Account or email used', t: 'text' },
      { k: 'version', l: 'Version', t: 'text' },
      { k: 'bought', l: 'Date bought', t: 'date' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    sort: (a, b) => a.name.localeCompare(b.name),
    row: r => ({ t: r.name, s: [r.version, r.account].filter(Boolean).join(', ') || (r.key ? 'Key saved' : 'No key saved'), pill: r.key ? { label: 'Key', cls: 'green' } : null }),
  },
  dbboard: {
    title: 'DB board', one: 'breaker', blurb: 'Breakers and what they power',
    fields: [
      { k: 'board', l: 'Board', t: 'combo', def: 'Main DB', ph: 'Main DB, Garage DB...' },
      { k: 'number', l: 'Breaker number', t: 'text', req: 1, ph: '1, 2, 3...' },
      { k: 'purpose', l: 'What it is for', t: 'text', req: 1, ph: 'Kitchen plugs, geyser...' },
      { k: 'amps', l: 'Rating (amps)', t: 'number', ph: '20' },
      { k: 'type', l: 'Type', t: 'combo', sug: ['Breaker', 'Earth leakage', 'Main switch', 'Surge protection'] },
      { k: 'area', l: 'Area or room', t: 'combo' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    group: r => r.board || 'Main DB',
    sort: (a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true }),
    ginfo: rows => `${rows.length} ${rows.length === 1 ? 'breaker' : 'breakers'}`,
    row: r => ({ ...bIcon(r), t: r.purpose, s: [`Breaker ${r.number}`, r.type && r.type !== 'Breaker' ? r.type : '', r.area].filter(Boolean).join(' \u00B7 '), pill: r.amps !== '' && r.amps != null ? { cls: '', label: r.amps + ' A' } : null }),
  },
  paint: {
    title: 'Paint', one: 'paint entry', blurb: 'Colours used outside and in each room', home: '#/rooms', homeName: 'Rooms', hidden: 1,
    fields: [
      { k: 'area', l: 'Room or area', t: 'combo', req: 1, ph: 'Outside, Lounge, Main bedroom...', src: 'windows:room', nofill: 1, sug: ['Outside', 'Lounge', 'Dining room', 'Kitchen', 'Scullery', 'Main bedroom', 'Bedroom 2', 'Bedroom 3', 'Bathroom', 'Toilet', 'Passage', 'Study', 'Garage', 'Laundry'] },
      { k: 'surface', l: 'What was painted', t: 'combo', req: 1, sug: ['Walls', 'Feature wall', 'Ceiling', 'Skirting', 'Cornice', 'Doors', 'Door frames', 'Window frames', 'Cupboards', 'Roof', 'Boundary wall', 'Outbuilding', 'Gate', 'Fascia and barge boards', 'Pillars', 'Other'] },
      { k: 'where', l: 'Which one (optional)', t: 'text', ph: 'e.g. Wall behind the bed, left door' },
      { k: 'colour', l: 'Colour name', t: 'text', req: 1, ph: 'e.g. Whisper White' },
      { k: 'brand', l: 'Brand', t: 'combo', sug: ['Dulux', 'Plascon', 'Prominent', 'Sherwin-Williams', 'Duram', 'Hammerite', 'Other'] },
      { k: 'code', l: 'Colour code', t: 'text' },
      { k: 'finish', l: 'Finish', t: 'combo', sug: ['Matt', 'Low sheen', 'Eggshell', 'Satin', 'Semi-gloss', 'Gloss', 'Texture'] },
      { k: 'coats', l: 'Coats', t: 'number' },
      { k: 'litres', l: 'Litres used', t: 'number' },
      { k: 'date', l: 'Date painted', t: 'date' },
      { k: 'store', l: 'Bought at', t: 'combo', src: 'stores' },
      { k: 'price', l: 'Price', t: 'money' },
      { k: 'photo', l: 'Photo or colour swatch', t: 'file', accept: 'image/*' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    group: r => r.area,
    sort: (a, b) => (a.surface || '').localeCompare(b.surface || '') || (a.where || '').localeCompare(b.where || '') || (a.colour || '').localeCompare(b.colour || ''),
    row: r => ({ t: r.surface + (r.where ? ' (' + r.where + ')' : ''), s: [r.colour, [r.brand, r.code].filter(Boolean).join(' '), r.finish].filter(Boolean).join(', '), right: r.date ? fmt(r.date).slice(3) : '' }),
  },
  windows: {
    title: 'Windows', one: 'window', blurb: 'Sizes, blinds and curtains', home: '#/rooms', homeName: 'Rooms', hidden: 1,
    fields: [
      { k: 'room', l: 'Room', t: 'combo', req: 1, ph: 'Lounge, Main bedroom...', src: 'paint:area', nofill: 1, sug: ['Outside', 'Lounge', 'Dining room', 'Kitchen', 'Scullery', 'Main bedroom', 'Bedroom 2', 'Bedroom 3', 'Bathroom', 'Toilet', 'Passage', 'Study', 'Garage', 'Laundry'] },
      { k: 'window', l: 'Window name', t: 'text', ph: 'Only if the room has more than one window' },
      { k: 'ww', l: 'Window width (mm)', t: 'number' },
      { k: 'wh', l: 'Window height (mm)', t: 'number' },
      { k: 'blind', l: 'Blind type', t: 'combo', sug: ['Roller', 'Venetian', 'Vertical', 'Wooden', 'Zebra', 'Blockout'] },
      { k: 'bnote', l: 'Blind colour or brand', t: 'text' },
      { k: 'ctype', l: 'Curtain type', t: 'combo', sug: ['Eyelet', 'Pencil pleat', 'Pinch pleat', 'Tab top', 'Sheer', 'Blockout', 'Taped'] },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    group: r => r.room,
    sort: (a, b) => (a.window || '').localeCompare(b.window || ''),
    row: r => {
      const dim = (w, h) => (w !== '' && w != null && h !== '' && h != null ? `${w} x ${h} mm` : '');
      return { t: r.window || r.room, s: [dim(r.ww, r.wh) && 'Window ' + dim(r.ww, r.wh), r.blind && ('Blind: ' + r.blind), r.ctype && ('Curtains: ' + r.ctype)].filter(Boolean).join(', ') };
    },
  },
  recipes: {
    title: 'Recipes', one: 'recipe', blurb: 'Ingredients and method', back: ['#/food', 'Food'], hub: 'food',
    fields: [
      { k: 'name', l: 'Recipe', t: 'text', req: 1, ph: 'e.g. Chicken curry' },
      { k: 'cat', l: 'Type', t: 'combo', sug: ['Breakfast', 'Main', 'Side', 'Salad', 'Soup', 'Baking', 'Dessert', 'Snack', 'Drink', 'Sauce'] },
      { k: 'servings', l: 'Serves', t: 'number' },
      { k: 'time', l: 'Time', t: 'text', ph: 'e.g. 45 min' },
      { k: 'ingredients', l: 'Ingredients', t: 'list', one: 'ingredient', ph: 'e.g. 2 cups flour', syn: ['ingredient'] },
      { k: 'method', l: 'Method', t: 'list', one: 'step', ph: 'Describe this step', rows: 3, syn: ['steps', 'instructions', 'directions'] },
      { k: 'source', l: 'Where it came from (link or person)', t: 'text' },
      { k: 'fav', l: 'Family favourite?', t: 'combo', sug: ['Yes', 'No'] },
      { k: 'photo', l: 'Photo', t: 'file', accept: 'image/*' },
      { k: 'pdf', l: 'Recipe PDF', t: 'file', accept: 'application/pdf' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    group: r => srcGroup(r.source), fold: 1,
    ginfo: rows => rows.length + (rows.length === 1 ? ' recipe' : ' recipes'),
    sort: (a, b) => a.name.localeCompare(b.name),
    row: r => ({ t: r.name, s: [r.servings !== '' && r.servings != null ? 'Serves ' + r.servings : '', r.time].filter(Boolean).join(', '), pill: r.fav === 'Yes' ? { label: 'Favourite', cls: 'green' } : undefined }),
  },
  notes: {
    title: 'Notes', one: 'note', blurb: 'Text and pictures you want to keep',
    fields: [
      { k: 'name', l: 'Title', t: 'text', req: 1, ph: 'e.g. Wifi router settings' },
      { k: 'date', l: 'Date', t: 'date', def: 'today' },
      { k: 'tag', l: 'Tag', t: 'combo', sug: ['Home', 'Work', 'Ideas', 'Shopping', 'Travel', 'Other'] },
      { k: 'notes', l: 'Note', t: 'long', ph: 'Write your note here' },
      { k: 'photo', l: 'Picture 1', t: 'file', accept: 'image/*,application/pdf' },
      { k: 'photo2', l: 'Picture 2', t: 'file', accept: 'image/*,application/pdf' },
      { k: 'photo3', l: 'Picture 3', t: 'file', accept: 'image/*,application/pdf' },
      { k: 'photo4', l: 'Picture 4', t: 'file', accept: 'image/*,application/pdf' },
    ],
    sort: (a, b) => String(b.date || '').localeCompare(String(a.date || '')) || a.name.localeCompare(b.name),
    row: r => ({ t: r.name, s: [r.tag, (r.notes || '').split('\n')[0].slice(0, 60)].filter(Boolean).join(', ') }),
  },
  tanks: {
    title: 'Aquarium tanks', one: 'tank', blurb: 'Size, equipment and setup', back: ['#/hub/aquariums', 'Aquariums'], hub: 'aquariums',
    fields: [
      { k: 'name', l: 'Tank', t: 'text', req: 1, ph: 'e.g. Lounge tank' },
      { k: 'kind', l: 'Water type', t: 'combo', sug: ['Freshwater', 'Saltwater', 'Brackish'] },
      { k: 'litres', l: 'Size (litres)', t: 'number' },
      { k: 'setup', l: 'Date set up', t: 'date' },
      { k: 'place', l: 'Where it stands', t: 'text' },
      { k: 'filter', l: 'Filter', t: 'text' },
      { k: 'heater', l: 'Heater', t: 'text' },
      { k: 'light', l: 'Light', t: 'text' },
      { k: 'decor', l: 'Substrate, plants and decor', t: 'long' },
      { k: 'photo', l: 'Photo', t: 'file', accept: 'image/*' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    sort: (a, b) => a.name.localeCompare(b.name),
    row: (r, recs, ctx) => { const n = (ctx || []).filter(x => x.mod === 'fish' && x.tank === r.name && (x.status || 'In tank') === 'In tank' && (x.kind || 'Fish') === 'Fish').reduce((a, x) => a + (+x.qty || 1), 0); return { t: r.name, s: [r.kind, r.litres !== '' && r.litres != null ? r.litres + ' L' : '', r.place, n ? n + ' fish' : ''].filter(Boolean).join(', ') }; },
  },
  tankmaint: {
    title: 'Tank maintenance', one: 'job', blurb: 'Water changes, filter cleans and feeding', back: ['#/hub/aquariums', 'Aquariums'], hub: 'aquariums',
    fields: [
      { k: 'tank', l: 'Tank', t: 'combo', req: 1, src: 'tanks:name', ph: 'Which tank' },
      { k: 'date', l: 'Date', t: 'date', req: 1, def: 'today' },
      { k: 'task', l: 'What was done', t: 'combo', req: 1, sug: ['Water change', 'Filter cleaned', 'Filter media replaced', 'Glass cleaned', 'Plants trimmed', 'Medication added', 'Bulb replaced', 'Other'] },
      { k: 'pct', l: 'Water changed (%)', t: 'number', ph: '25' },
      { k: 'next', l: 'Next due', t: 'date' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    group: r => r.tank,
    sort: (a, b) => b.date.localeCompare(a.date) || b.id - a.id,
    row: r => {
      let pill; if (r.next) { const d = daysBetween(H.today(), r.next); pill = d < 0 ? { label: 'Overdue', cls: 'red' } : d <= 3 ? { label: 'Due in ' + d + ' day' + (d === 1 ? '' : 's'), cls: 'amber' } : undefined; }
      return { t: `${fmt(r.date)}: ${r.task}`, s: [r.pct !== '' && r.pct != null ? r.pct + '% changed' : '', r.next && 'Next ' + fmt(r.next)].filter(Boolean).join(', '), pill };
    },
  },
  fish: {
    title: 'Fish and plants', one: 'fish or plant', blurb: 'What lives in each tank', back: ['#/hub/aquariums', 'Aquariums'], hub: 'aquariums',
    fields: [
      { k: 'tank', l: 'Tank', t: 'combo', req: 1, src: 'tanks:name', ph: 'Which tank' },
      { k: 'name', l: 'Fish or plant', t: 'combo', req: 1, ph: 'e.g. Neon tetra' },
      { k: 'kind', l: 'Type', t: 'combo', def: 'Fish', sug: ['Fish', 'Plant', 'Invertebrate', 'Coral'] },
      { k: 'qty', l: 'How many', t: 'number', def: '1' },
      { k: 'status', l: 'Status', t: 'combo', def: 'In tank', sug: ['In tank', 'Died', 'Moved', 'Sold'] },
      { k: 'added', l: 'Date added (if you know it)', t: 'date', syn: ['date added', 'added'] },
      { k: 'died', l: 'Date it died, moved or was sold', t: 'date', syn: ['date died', 'died', 'date of death', 'date gone'] },
      { k: 'price', l: 'Price', t: 'money' },
      { k: 'store', l: 'Bought at', t: 'combo', src: 'stores' },
      { k: 'photo', l: 'Photo', t: 'file', accept: 'image/*' },
      { k: 'info', l: 'About this fish or plant', t: 'long' },
      { k: 'link', l: 'Source link', t: 'text' },
      { k: 'sect', l: 'Water and care', t: 'sect' },
      { k: 'tmin', l: 'Temperature from (C)', t: 'number' },
      { k: 'tmax', l: 'Temperature to (C)', t: 'number' },
      { k: 'phmin', l: 'pH from', t: 'number' },
      { k: 'phmax', l: 'pH to', t: 'number' },
      { k: 'ghmin', l: 'Hardness from (dGH)', t: 'number' },
      { k: 'ghmax', l: 'Hardness to (dGH)', t: 'number' },
      { k: 'size', l: 'Adult size (cm)', t: 'number' },
      { k: 'life', l: 'Lifespan (years)', t: 'number' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    filter: { label: 'Show', opts: [['all', 'All'], ['in', 'In tank'], ['gone', 'Died, moved or sold']], test: (r, v) => v === 'all' || ((r.status || 'In tank') === 'In tank') === (v === 'in') },
    group: r => r.tank,
    ginfo: rows => {
      const live = rows.filter(r => (r.status || 'In tank') === 'In tank'), n = k => live.filter(r => (r.kind || 'Fish') === k).reduce((a, r) => a + (+r.qty || 1), 0);
      const p = [n('Fish') && n('Fish') + ' fish', n('Plant') && n('Plant') + ' plant' + (n('Plant') === 1 ? '' : 's'), n('Invertebrate') && n('Invertebrate') + ' invertebrates', n('Coral') && n('Coral') + ' coral'].filter(Boolean);
      return p.length ? p.join(', ') + ' in the tank' : 'Nothing in the tank';
    },
    sort: (a, b) => a.name.localeCompare(b.name),
    row: r => {
      const gone = r.status && r.status !== 'In tank', life = r.added && r.died ? span(r.added, r.died) : '';
      return { t: `${r.name}${r.qty !== '' && r.qty != null && r.qty != 1 ? ' x ' + r.qty : ''}`, s: [r.added && 'Added ' + fmt(r.added), r.died && (r.status === 'Died' ? 'Died ' : 'Gone ') + fmt(r.died), r.store].filter(Boolean).join(', '), pill: gone ? { label: r.status === 'Died' && life ? 'Lived ' + life : r.status, cls: r.status === 'Died' ? 'red' : 'amber' } : undefined };
    },
  },
  games: {
    title: 'My games', one: 'game', blurb: 'What you own and what you are playing', back: ['#/games', 'Games'], hub: 'games',
    fields: [
      { k: 'name', l: 'Game', t: 'text', req: 1 },
      { k: 'platform', l: 'Platform', t: 'combo', sug: ['Board game', 'Phone', 'PC', 'PlayStation', 'Switch', 'Tablet', 'Xbox'] },
      { k: 'brand', l: 'Creator or brand', t: 'combo', ph: 'e.g. Hasbro, Mojang', syn: ['creator', 'brand', 'publisher', 'maker'] },
      { k: 'store', l: 'Bought at', t: 'combo', src: 'stores' },
      { k: 'bought', l: 'Date bought', t: 'date' },
      { k: 'price', l: 'Price', t: 'money' },
      { k: 'dlc', l: 'DLC and expansions', t: 'list', one: 'DLC', ph: 'e.g. Season pass', syn: ['dlcs', 'expansions', 'dlc and expansions'] },
      { k: 'photo', l: 'Cover photo', t: 'file', accept: 'image/*' },
      { k: 'manual', l: 'Manual or rules', t: 'file', accept: 'image/*,application/pdf' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    group: r => r.platform || 'Other platform',
    sort: (a, b) => a.name.localeCompare(b.name),
    row: r => ({ t: r.name, s: [r.brand, r.store, Array.isArray(r.dlc) && r.dlc.length ? r.dlc.length + ' DLC' : ''].filter(Boolean).join(', '), right: r.price !== '' && r.price != null ? 'R ' + Number(r.price).toLocaleString('en-ZA', { maximumFractionDigits: 2 }) : '' }),
  },
  collectables: {
    title: 'Collectables', one: 'collectable', blurb: 'Cards, figures and sets', back: ['#/games', 'Games'], hub: 'games',
    fields: [
      { k: 'name', l: 'Item', t: 'text', req: 1 },
      { k: 'series', l: 'Set or series', t: 'combo' },
      { k: 'game', l: 'Plays with game', t: 'combo', src: 'games:name', nofill: 1, syn: ['works with game', 'used with game'] },
      { k: 'qty', l: 'How many', t: 'number', def: '1' },
      { k: 'cond', l: 'Condition', t: 'combo', sug: ['New', 'Sealed', 'Good', 'Used'] },
      { k: 'value', l: 'Value', t: 'money' },
      { k: 'photo', l: 'Photo', t: 'file', accept: 'image/*' },
      { k: 'manual', l: 'Manual or instructions', t: 'file', accept: 'image/*,application/pdf' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    group: r => r.series || 'Other',
    sort: (a, b) => a.name.localeCompare(b.name),
    row: r => ({ t: `${r.name}${r.qty !== '' && r.qty != null && r.qty != 1 ? ' x ' + r.qty : ''}`, s: [r.cond, r.game].filter(Boolean).join(', '), right: r.value !== '' && r.value != null ? 'R ' + Number(r.value).toLocaleString('en-ZA', { maximumFractionDigits: 2 }) : '' }),
  },
  mcbuilds: {
    title: 'Minecraft builds and places', one: 'build', blurb: 'Your bases, farms and coordinates', back: ['#/games', 'Games'], hub: 'games',
    fields: [
      { k: 'name', l: 'Name', t: 'text', req: 1, ph: 'e.g. Main base, Iron farm' },
      { k: 'world', l: 'World', t: 'combo', ph: 'World name' },
      { k: 'kind', l: 'Type', t: 'combo', sug: ['Base', 'House', 'Farm', 'Redstone', 'Portal', 'Village', 'Mine', 'Monument', 'Other'] },
      { k: 'dim', l: 'Dimension', t: 'combo', def: 'Overworld', sug: ['Overworld', 'Nether', 'End'] },
      { k: 'x', l: 'X', t: 'number' },
      { k: 'y', l: 'Y', t: 'number' },
      { k: 'z', l: 'Z', t: 'number' },
      { k: 'materials', l: 'Materials or what is inside', t: 'long' },
      { k: 'photo', l: 'Screenshot', t: 'file', accept: 'image/*' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    group: r => r.world || 'No world',
    sort: (a, b) => a.name.localeCompare(b.name),
    row: r => { const has = v => v !== '' && v != null; return { t: r.name, s: [r.kind, r.dim !== 'Overworld' && r.dim, (has(r.x) || has(r.y) || has(r.z)) && `X ${r.x} Y ${r.y} Z ${r.z}`].filter(Boolean).join(', ') }; },
  },
  mctrades: {
    title: 'Villager trades', one: 'trade', blurb: 'What each villager wants and gives, by job', back: ['#/games', 'Games'], hub: 'games',
    fields: [
      { k: 'name', l: 'Job', t: 'combo', req: 1, ph: 'e.g. Butcher - Smoker', syn: ['job'], sug: ['Armorer - Blast Furnace', 'Butcher - Smoker', 'Cartographer - Cartography Table', 'Cleric - Brewing Stand', 'Farmer - Composter', 'Fisherman - Barrel', 'Fletcher - Fletching Table', 'Leatherworker - Cauldron', 'Librarian - Lectern', 'Mason - Stonecutter', 'Shepherd - Loom', 'Toolsmith - Smithing Table', 'Weaponsmith - Grindstone'] },
      { k: 'level', l: 'Level', t: 'combo', def: 'Novice', sug: ['Novice', 'Apprentice', 'Journeyman', 'Expert', 'Master'] },
      { k: 'wanted', l: 'Wanted', t: 'text', ph: 'e.g. Raw Chicken, or Emerald, Compass' },
      { k: 'wantqty', l: 'Wanted qty', t: 'text', ph: 'e.g. 14, or 13, 1 in the same order', syn: ['wanted qty', 'wanted quantity', 'wanted amount', 'wanted...'] },
      { k: 'given', l: 'Given', t: 'text', ph: 'e.g. Emerald' },
      { k: 'qty', l: 'Qty given', t: 'number', def: '1', syn: ['qty', 'quantity', 'given qty'] },
      { k: 'max', l: 'Max trades', t: 'number', syn: ['max', 'max uses'] },
      { k: 'xp', l: 'XP', t: 'number' },
    ],
    group: r => r.name,
    ginfo: rows => rows.length + (rows.length === 1 ? ' trade' : ' trades'),
    sort: (a, b) => ['Novice', 'Apprentice', 'Journeyman', 'Expert', 'Master'].indexOf(a.level) - ['Novice', 'Apprentice', 'Journeyman', 'Expert', 'Master'].indexOf(b.level) || String(a.wanted).localeCompare(String(b.wanted)),
    row: r => {
      const w = String(r.wanted || '').split(',').map(x => x.trim()).filter(Boolean), q = String(r.wantqty || '').split(',').map(x => x.trim());
      const want = w.map((x, i) => x + (q[i] && q[i] !== '1' ? ' x' + q[i] : '')).join(' + ') || '?';
      const give = (r.given || '?') + (r.qty !== '' && r.qty != null && r.qty != 1 ? ' x' + r.qty : '');
      return { t: `${want} for ${give}`, s: [r.max !== '' && r.max != null ? 'Max ' + r.max : '', r.xp !== '' && r.xp != null ? r.xp + ' XP' : ''].filter(Boolean).join(', '), pill: r.level ? { label: r.level, cls: r.level === 'Expert' || r.level === 'Master' ? 'green' : r.level === 'Journeyman' ? 'amber' : '' } : null };
    },
  },
  mcworlds: {
    title: 'World pictures', one: 'world', blurb: 'The picture and seed for each of your worlds', back: ['#/games', 'Games'], hub: 'games',
    fields: [
      { k: 'name', l: 'World', t: 'text', req: 1, ph: 'World name' },
      { k: 'seed', l: 'Seed', t: 'text', ph: 'Type /seed in chat to get it' },
      { k: 'photo', l: 'World picture (64 x 64 png)', t: 'file', accept: 'image/*' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    sort: (a, b) => a.name.localeCompare(b.name),
    row: r => ({ t: r.name, s: r.seed ? 'Seed ' + r.seed : '' }),
  },
  mcspawner: {
    title: 'Disabling spawners', one: 'spawner guide', blurb: 'Your own pictures and notes on switching spawners off', back: ['#/games', 'Games'], hub: 'games',
    fields: [
      { k: 'name', l: 'Title', t: 'text', req: 1, ph: 'e.g. Zombie spawner, light method' },
      { k: 'mob', l: 'Spawner type', t: 'combo', sug: ['Zombie', 'Skeleton', 'Spider', 'Cave spider', 'Blaze', 'Silverfish', 'Magma cube', 'Other'] },
      { k: 'photo', l: 'Picture or diagram', t: 'file', accept: 'image/*,application/pdf' },
      { k: 'photo2', l: 'Second picture', t: 'file', accept: 'image/*,application/pdf' },
      { k: 'notes', l: 'How it works', t: 'long' },
    ],
    group: r => r.mob || 'Other',
    sort: (a, b) => a.name.localeCompare(b.name),
    row: r => ({ t: r.name, s: (r.notes || '').split('\n')[0].slice(0, 60) }),
  },
  cars: {
    title: 'Cars', one: 'car', blurb: 'Your cars, registration and licence', back: ['#/cars', 'Cars'], hub: 'cars',
    fields: [
      { k: 'name', l: 'Car', t: 'text', req: 1, ph: 'e.g. Wife\'s Polo, Bakkie' },
      { k: 'photo', l: 'Logo or photo of the car', t: 'file', accept: 'image/*' },
      { k: 'make', l: 'Make', t: 'combo', ph: 'Toyota, VW...' },
      { k: 'model', l: 'Model', t: 'text' },
      { k: 'year', l: 'Year', t: 'number', ph: '2018' },
      { k: 'colour', l: 'Colour', t: 'text' },
      { k: 'reg', l: 'Registration number', t: 'text' },
      { k: 'vin', l: 'VIN number', t: 'text' },
      { k: 'engine', l: 'Engine number', t: 'text' },
      { k: 'licence', l: 'Licence disc expires', t: 'date' },
      { k: 'insurance', l: 'Insurance (company and policy number)', t: 'text' },
      { k: 'disc', l: 'Photo of licence disc or papers', t: 'file', accept: 'image/*,application/pdf' },
      { k: 'fusebox', l: 'Fuse box photo', t: 'file', accept: 'image/*,application/pdf' },
      { k: 'fuselist', l: 'Fuse breakdown (what each fuse is for)', t: 'file', accept: 'image/*,application/pdf' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    sort: (a, b) => a.name.localeCompare(b.name),
    row: r => {
      let pill; if (r.licence) { const d = daysBetween(H.today(), r.licence); pill = d < 0 ? { label: 'Licence expired', cls: 'red' } : d <= 30 ? { label: 'Licence in ' + d + ' day' + (d === 1 ? '' : 's'), cls: 'amber' } : { label: 'Licence ' + fmt(r.licence), cls: 'green' }; }
      return { t: r.name, badge: r.name, s: [[r.make, r.model, r.year].filter(Boolean).join(' '), r.reg].filter(Boolean).join(', '), pill, renew: !!(r.licence && daysBetween(H.today(), r.licence) <= 30) };
    },
  },
  carservices: {
    title: 'Car services and repairs', one: 'service', blurb: 'What was done, parts replaced, price and date', back: ['#/cars', 'Cars'], hub: 'cars',
    fields: [
      { k: 'car', l: 'Car', t: 'combo', req: 1, src: 'cars:name', ph: 'Which car' },
      { k: 'date', l: 'Date', t: 'date', req: 1, def: 'today' },
      { k: 'odo', l: 'Odometer (km)', t: 'number' },
      { k: 'type', l: 'What was done', t: 'combo', sug: ['Service', 'Repair', 'Tyres', 'Brakes', 'Battery', 'Oil change', 'Licence renewal', 'Inspection', 'Wheel alignment', 'Other'] },
      { k: 'workshop', l: 'Workshop', t: 'combo' },
      { k: 'inv', l: 'Invoice number', t: 'text' },
      { k: 'items', l: 'Invoice items', t: 'items' },
      { k: 'itemd', l: 'Item', t: 'text', noform: 1 },
      { k: 'itemk', l: 'Item type', t: 'text', noform: 1 },
      { k: 'itema', l: 'Item amount', t: 'money', noform: 1 },
      { k: 'parts', l: 'Parts replaced (old notes)', t: 'long', legacy: 1 },
      { k: 'price', l: 'Total price (incl. VAT)', t: 'money' },
      { k: 'next', l: 'Next service due (date)', t: 'date' },
      { k: 'nextkm', l: 'Next service due (km)', t: 'number' },
      { k: 'invoice', l: 'Invoice', t: 'file', accept: 'image/*,application/pdf' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    group: r => r.car,
    sort: (a, b) => b.date.localeCompare(a.date) || b.id - a.id,
    row: r => {
      const n = (r.items || []).length ? r.items.filter(x => x.k === 'Part').length : (r.parts || '').split(/[\n;,]/).filter(x => x.trim()).length;
      return { t: `${fmt(r.date)}${r.type ? ': ' + r.type : ''}`, s: [r.workshop, r.odo !== '' && r.odo != null ? r.odo + ' km' : '', n ? n + ' part' + (n === 1 ? '' : 's') + ' replaced' : ''].filter(Boolean).join(', '), right: r.price !== '' && r.price != null ? 'R ' + Number(r.price).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '' };
    },
  },
  carissues: {
    title: 'Known issues', one: 'issue', blurb: 'Things wrong with a car, and when they were fixed', back: ['#/cars', 'Cars'], hub: 'cars',
    fields: [
      { k: 'car', l: 'Car', t: 'combo', req: 1, src: 'cars:name', ph: 'Which car' },
      { k: 'issue', l: 'Issue', t: 'long', req: 1, ph: 'e.g. Rattle from the front left when going over bumps' },
      { k: 'date', l: 'Noticed on', t: 'date', def: 'today' },
      { k: 'status', l: 'Status', t: 'combo', def: 'Open', sug: ['Open', 'Repaired'] },
      { k: 'fixed', l: 'Repaired on (optional)', t: 'date' },
      { k: 'notes', l: 'Notes (what was done, cost)', t: 'long' },
    ],
    group: r => r.car,
    filter: { label: 'Show', opts: [['all', 'All'], ['open', 'Not repaired'], ['fixed', 'Repaired']], test: (r, v) => v === 'all' || ((r.status || 'Open') === 'Repaired') === (v === 'fixed') },
    sort: (a, b) => (a.issue || '').localeCompare(b.issue || '', undefined, { sensitivity: 'base' }) || b.id - a.id,
    row: r => {
      const fx = r.status === 'Repaired', one = (r.issue || '').split('\n')[0];
      return { t: one, s: fx ? (r.fixed ? 'Repaired ' + fmt(r.fixed) : '') : (r.date ? 'Noticed ' + fmt(r.date) : ''), pill: fx ? { cls: 'green', label: 'Repaired' } : { cls: 'amber', label: 'Open' } };
    },
  },
  carparts: {
    title: 'Car parts', one: 'part', blurb: 'Parts fitted: brand, part number, when and price', back: ['#/cars', 'Cars'], hub: 'cars',
    fields: [
      { k: 'car', l: 'Car', t: 'combo', req: 1, src: 'cars:name', ph: 'Which car' },
      { k: 'part', l: 'Part', t: 'combo', req: 1, sug: ['Tyres', 'Battery', 'Oil filter', 'Air filter', 'Fuel filter', 'Cabin filter', 'Spark plugs', 'Brake pads', 'Brake discs', 'Wiper blades', 'Shocks', 'Timing belt', 'Globes'] },
      { k: 'brand', l: 'Brand and part number', t: 'text' },
      { k: 'date', l: 'Date fitted', t: 'date', def: 'today' },
      { k: 'odo', l: 'Odometer (km)', t: 'number' },
      { k: 'store', l: 'Bought at', t: 'combo', src: 'stores' },
      { k: 'price', l: 'Price', t: 'money' },
      { k: 'months', l: 'Warranty (months)', t: 'number' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    group: r => r.car,
    sort: (a, b) => a.part.localeCompare(b.part) || (b.date || '').localeCompare(a.date || ''),
    row: r => ({ t: r.part, s: [r.brand, r.date && fmt(r.date), r.odo !== '' && r.odo != null ? r.odo + ' km' : ''].filter(Boolean).join(', '), right: r.price !== '' && r.price != null ? 'R ' + Number(r.price).toLocaleString('en-ZA', { maximumFractionDigits: 2 }) : '' }),
  },
  computers: {
    title: 'Computers', one: 'component', blurb: 'Components of each computer',
    fields: [
      { k: 'computer', l: 'Computer', t: 'combo', req: 1, ph: 'Gaming PC, Laptop...' },
      { k: 'part', l: 'Component', t: 'combo', req: 1, sug: ['CPU', 'Motherboard', 'RAM', 'GPU', 'Storage', 'Power supply', 'Case', 'Cooler', 'Monitor', 'Operating system'] },
      { k: 'model', l: 'Name and model', t: 'text', req: 1 },
      { k: 'spec', l: 'Details', t: 'text', ph: 'e.g. 32 GB DDR5 6000' },
      { k: 'serial', l: 'Serial number', t: 'text' },
      { k: 'bought', l: 'Date bought', t: 'date' },
      { k: 'price', l: 'Price', t: 'money' },
      { k: 'notes', l: 'Notes', t: 'long' },
    ],
    group: r => r.computer,
    sort: (a, b) => { const o = MODS.computers.fields[1].sug, ia = o.indexOf(a.part), ib = o.indexOf(b.part); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.part.localeCompare(b.part) || a.model.localeCompare(b.model); },
    row: r => ({ t: `${r.part}: ${r.model}`, s: r.spec || '' }),
  },
  water: {
    title: 'Water readings', one: 'reading', blurb: 'Meter readings and usage',
    fields: [
      { k: 'date', l: 'Date', t: 'date', req: 1, def: 'today' },
      { k: 'reading', l: 'Meter reading', t: 'number', req: 1, ph: 'e.g. 1234.5' },
      { k: 'note', l: 'Note', t: 'text' },
    ],
    sort: (a, b) => b.date.localeCompare(a.date) || b.id - a.id,
    row: (r, all) => {
      const prev = all.filter(x => x.date < r.date || (x.date === r.date && x.id < r.id)).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)[0];
      const used = prev ? Math.round((r.reading - prev.reading) * 100) / 100 : null, days = prev ? daysBetween(prev.date, r.date) : 0;
      return { t: `${fmt(r.date)}`, s: (prev ? `Used ${used} since ${fmt(prev.date)}${days > 0 ? ', ' + (Math.round(used / days * 100) / 100) + ' a day' : ''}` : 'First reading') + (r.note ? ', ' + r.note : ''), right: String(r.reading) };
    },
  },
};

const renewDate = lic => { let n = addMonths(lic, 12); if (n < H.today()) n = addMonths(H.today(), 12); return n; };

/* Recipe group name: a web link shows as its site name, a blank source as "No source". */
export const srcGroup = s => { let t = String(s || '').trim(); if (!t) return 'No source'; const m = t.match(/^(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:[/?#]|$)/i); if (m) return m[1].toLowerCase(); return t.length > 40 ? t.slice(0, 40) + '...' : t; };
const OPENG = {};
const badge = n => { const t = String(n || '?').trim(); const L = (t[0] || '?').toUpperCase(); let h = 0; for (const c of t.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 360; return `<span class="lth bdg" style="background:hsl(${h} 35% 28%);color:hsl(${h} 70% 85%)">${H.esc(L)}</span>`; };
function status(r) {
  const m = +r.months;
  if (!m || !r.bought) return { key: 'none', pill: { label: 'No warranty info', cls: '' } };
  const end = addMonths(r.bought, m);
  return end >= H.today() ? { key: 'under', end, pill: { label: 'Until ' + fmt(end), cls: 'green' } } : { key: 'expired', end, pill: { label: 'Expired', cls: 'amber' } };
}

const Q = {}, FLT = {};
const all = key => db.getAll('records').then(l => l.filter(r => r.mod === key));
const PHONE = '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>';

// Things that need attention soon, for the Home screen.
export async function attention() {
  const l = await db.getAll('records'), t = H.today(), out = [];
  const by = m => l.filter(r => r.mod === m);
  const when = (d, soon) => d < 0 ? ['Overdue', 'red'] : d === 0 ? ['Today', 'amber'] : d <= soon ? ['In ' + d + ' day' + (d === 1 ? '' : 's'), 'amber'] : null;
  for (const c of by('cars')) if (c.licence) {
    const d = daysBetween(t, c.licence), p = d < 0 ? ['Expired', 'red'] : when(d, 30);
    if (p) out.push({ d, t: c.name + ': licence disc', s: 'Expires ' + fmt(c.licence), pill: p, href: '#/m/cars/' + c.id });
  }
  const last = {};
  for (const r of by('carservices')) if (r.next && (!last[r.car] || r.date > last[r.car].date || (r.date === last[r.car].date && r.id > last[r.car].id))) last[r.car] = r;
  for (const r of Object.values(last)) { const d = daysBetween(t, r.next), p = when(d, 30); if (p) out.push({ d, t: r.car + ': service due', s: fmt(r.next) + (r.nextkm ? ' or at ' + r.nextkm + ' km' : ''), pill: p, href: '#/m/carservices/' + r.id }); }
  const lm = {};
  for (const r of by('tankmaint')) if (r.next) { const k = r.tank + '|' + r.task; if (!lm[k] || r.date > lm[k].date || (r.date === lm[k].date && r.id > lm[k].id)) lm[k] = r; }
  for (const r of Object.values(lm)) { const d = daysBetween(t, r.next), p = when(d, 3); if (p) out.push({ d, t: r.tank + ': ' + r.task.toLowerCase(), s: 'Due ' + fmt(r.next), pill: p, href: '#/m/tankmaint/' + r.id }); }
  const terms = by('term'), kids = by('kid');
  for (const x of by('tdate')) {
    const d = daysBetween(t, x.date); if (d < 0 || d > 14) continue;
    const tm = terms.find(q => q.id === x.term), kid = tm && kids.find(q => q.id === tm.kid);
    out.push({ d, t: x.text, s: [kid && kid.name, fmt(x.date)].filter(Boolean).join(', '), pill: d === 0 ? ['Today', 'amber'] : ['In ' + d + ' day' + (d === 1 ? '' : 's'), 'green'], href: '#/grades/term/' + x.term });
  }
  const w = by('water').sort((a, b) => b.date.localeCompare(a.date))[0];
  if (w) { const d = daysBetween(w.date, t); if (d >= 28) out.push({ d: -d, t: 'Time for a water reading', s: 'Last one was ' + fmt(w.date), pill: [d + ' days ago', 'amber'], href: '#/m/water/new' }); }
  return out.sort((a, b) => a.d - b.d);
}

export async function counts() {
  const l = await db.getAll('records'), c = {};
  l.forEach(r => { c[r.mod] = (c[r.mod] || 0) + 1; });
  return c;
}

export async function screen(key, arg, pre) {
  const M = MODS[key];
  if (!M) return { html: '<h1>Not found</h1>' };
  return arg ? form(key, M, arg, pre) : list(key, M);
}

/* ---------- list ---------- */
async function list(key, M) {
  const recs = await all(key), ctx = await db.getAll('records');
  const { esc, svg, ICON } = H;
  const html = `
    <div class="head"><div class="col"><span class="sub">${recs.length} saved</span><h1>${esc(M.title)}</h1></div>
      <a class="fab" href="#/m/${key}/new" aria-label="Add ${esc(M.one)}">${svg(ICON.plus, 22, 2)}</a></div>
    <a class="back" href="${M.back ? M.back[0] : '#/more'}" style="margin-top:-8px">${svg(ICON.back, 18, 2)} ${M.back ? M.back[1] : 'More'}</a>
    ${recs.length > 5 || Q[key] ? `<input type="search" id="q" placeholder="Search" value="${esc(Q[key] || '')}" autocomplete="off">` : ''}
    ${M.filter ? `<label class="f">${esc(M.filter.label)}<select id="flt">${M.filter.opts.map(([v, l]) => `<option value="${v}"${(FLT[key] || 'all') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
    ${key === 'water' && recs.length ? '<div id="ws" style="display:flex;flex-direction:column;gap:14px"></div>' : ''}
    <div id="rl"></div>`;
  function draw(root) {
    const q = (Q[key] || '').trim().toLowerCase(), fv = FLT[key] || 'all';
    let l = recs.filter(r => (!q || Object.values(r).join(' ').toLowerCase().includes(q)) && (!M.filter || M.filter.test(r, fv)));
    l.sort(M.sort);
    const rowHtml = r => {
      const x = M.row(r, recs, ctx);
      const ph = (M.fields.find(f => f.k === 'photo') && +r.photo) ? `<span class="lth" data-rid="${+r.photo}"></span>` : ''
      const bd = (!ph && x.badge) ? badge(x.badge) : '';
      const ic = x.icon ? `<span class="ico ${x.tone || ''}">${x.icon}</span>` : '';
      const main = `${ic}${ph}${bd}<span class="col" style="flex:1;min-width:0"><span class="t">${esc(x.t)}</span>${x.s ? `<span class="s">${esc(x.s)}</span>` : ''}</span>`;
      const tail = x.pill ? `<span class="pill ${x.pill.cls}">${esc(x.pill.label)}</span>` : x.right ? `<span class="amt">${esc(x.right)}</span>` : '';
      if (x.call) return `<div class="item"><a href="#/m/${key}/${r.id}" class="row" style="flex:1;min-width:0;text-decoration:none;color:inherit">${main}</a><a class="fab" href="tel:${esc(x.call.replace(/\s/g, ''))}" aria-label="Call ${esc(r.name)}" style="width:44px;height:44px">${svg(PHONE, 20, 2)}</a></div>`;
      if (x.fix) return `<div class="item" style="align-items:center"><a href="#/m/${key}/${r.id}" class="row" style="flex:1;min-width:0;text-decoration:none;color:inherit">${main}</a><span class="col" style="gap:6px;align-items:flex-end;flex:none">${tail}<button type="button" class="btn ghost" data-fix="${r.id}" style="min-height:36px;padding:0 12px;width:auto">Repaired</button></span></div>`;
      if (x.renew) return `<div class="item" style="align-items:center"><a href="#/m/${key}/${r.id}" class="row" style="flex:1;min-width:0;text-decoration:none;color:inherit">${main}</a><span class="col" style="gap:6px;align-items:flex-end;flex:none">${tail}<button type="button" class="btn ghost" data-renew="${r.id}" style="min-height:36px;padding:0 12px;width:auto">Renewed</button></span></div>`;
      return `<a class="item" href="#/m/${key}/${r.id}">${main}${tail}</a>`;
    };
    let out;
    if (!l.length) out = `<div class="list"><div class="empty">${recs.length ? 'Nothing matches.' : 'Nothing saved yet. Tap + to add a ' + esc(M.one) + '.'}</div></div>`;
    else if (M.group) {
      const g = {}; l.forEach(r => (g[M.group(r)] = g[M.group(r)] || []).push(r));
      if (M.fold) {
        const op = OPENG[key] = OPENG[key] || new Set(), searching = !!(Q[key] || '').trim();
        out = Object.keys(g).sort((a, b) => a === 'No source' ? 1 : b === 'No source' ? -1 : a.localeCompare(b)).map(n => `<details class="nsec gfold" data-g="${esc(n)}"${(searching || op.has(n)) ? ' open' : ''}><summary>${esc(n)} <span class="s">(${esc(M.ginfo ? M.ginfo(g[n]) : g[n].length)})</span></summary><div class="nin"><div class="list">${g[n].map(rowHtml).join('')}</div></div></details>`).join('');
      } else out = Object.keys(g).sort((a, b) => a.localeCompare(b)).map(n => `<div class="col" style="gap:6px;margin-bottom:10px"><h2>${esc(n)}</h2>${M.ginfo ? `<span class="s" style="margin-top:-4px">${esc(M.ginfo(g[n]))}</span>` : ''}<div class="list">${g[n].map(rowHtml).join('')}</div></div>`).join('');
    } else out = `<div class="list">${l.map(rowHtml).join('')}</div>`;
    $('#rl', root).innerHTML = out;
    root.querySelectorAll('details.gfold').forEach(d => d.addEventListener('toggle', () => { const op = OPENG[key] = OPENG[key] || new Set(); if (!(Q[key] || '').trim()) d.open ? op.add(d.dataset.g) : op.delete(d.dataset.g); }));
    TH.forEach(u => URL.revokeObjectURL(u)); TH = [];
    root.querySelectorAll('.lth[data-rid]').forEach(async el => { try { const b = await db.get('receipts', +el.dataset.rid); const bl = b && (b.blob || b.data || b); if (bl instanceof Blob && bl.type.startsWith('image/')) { const u = URL.createObjectURL(bl); TH.push(u); el.style.backgroundImage = `url(${u})`; el.classList.add('on'); } } catch (e) {} });
  }
  const $ = (s, r) => r.querySelector(s);
  return { html, bind(root) {
    draw(root);
    if (key === 'water' && recs.length) drawWs(root, recs);
    const q = $('#q', root); if (q) q.addEventListener('input', () => { Q[key] = q.value; draw(root); });
    $('#rl', root).addEventListener('click', async e => {
      const fb = e.target.closest('[data-fix]');
      if (fb) {
        const r = recs.find(x => x.id === +fb.dataset.fix); if (!r) return;
        r.status = 'Repaired'; if (!r.fixed) r.fixed = H.today(); r.updated = Date.now(); await db.put('records', r);
        H.toast('Marked as repaired today. Open it to change the date.'); draw(root); return;
      }
      const b = e.target.closest('[data-renew]'); if (!b) return;
      const r = recs.find(x => x.id === +b.dataset.renew); if (!r || !r.licence) return;
      const n = renewDate(r.licence);
      if (!confirm(`Licence renewed? The expiry date will move from ${fmt(r.licence)} to ${fmt(n)}.`)) return;
      r.licence = n; r.updated = Date.now(); await db.put('records', r); H.toast('Licence now expires ' + fmt(n)); draw(root);
    });
    const f = $('#flt', root); if (f) f.addEventListener('change', () => { FLT[key] = f.value; draw(root); });
  } };
}
let WMODE = 'used', TH = [];
function drawWs(root, recs) {
  const box = root.querySelector('#ws'); if (!box) return;
  box.innerHTML = summary(recs, WMODE);
  box.querySelectorAll('[data-wm]').forEach(b => b.addEventListener('click', () => { WMODE = b.dataset.wm; drawWs(root, recs); }));
}
const num = v => String(Math.round(v * 10) / 10);
function summary(recs, mode) {
  const asc = [...recs].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id), l = asc[asc.length - 1], p = asc[asc.length - 2];
  const used = p ? Math.round((l.reading - p.reading) * 100) / 100 : null;
  const items = [];
  for (let i = 1; i < asc.length; i++) {
    const d = daysBetween(asc[i - 1].date, asc[i].date), u = Math.round((asc[i].reading - asc[i - 1].reading) * 100) / 100;
    items.push({ date: asc[i].date, used: u, perDay: d > 0 ? u / d : u });
  }
  const last = items.slice(-12);
  const top = `<div class="card"><span class="sub">Latest reading, ${fmt(l.date)}</span><span class="big">${H.esc(l.reading)}</span>${p ? `<span class="sub">Used ${used} in ${daysBetween(p.date, l.date)} days since ${fmt(p.date)}</span>` : ''}</div>`;
  if (!last.length) return top;
  const day = mode === 'day', vals = last.map(x => Math.max(0, day ? x.perDay : x.used));
  const W = 340, Ht = 190, pt = 20, pb = 38, n = last.length, slot = (W - 12) / n, bw = Math.min(slot * 0.7, 34), max = Math.max(...vals, 0.0001);
  let bars = '', prevM = '';
  last.forEach((x, i) => {
    const h = (Ht - pt - pb) * (vals[i] / max), cx = 6 + slot * i + slot / 2, y = Ht - pb - h, [yy, mm, dd] = x.date.split('-'), mon = H.MON[mm - 1];
    bars += `<rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${Math.max(h, 1)}" rx="3" fill="${i === n - 1 ? '#5FC9A0' : 'var(--green)'}"/>
      <text x="${cx}" y="${y - 4}" text-anchor="middle" font-size="9" font-weight="600" fill="var(--text)">${num(vals[i])}</text>
      <text x="${cx}" y="${Ht - pb + 13}" text-anchor="middle" font-size="9" fill="var(--grey)">${+dd}</text>
      <text x="${cx}" y="${Ht - pb + 25}" text-anchor="middle" font-size="9" fill="var(--grey)">${mon !== prevM ? mon : ''}</text>`;
    prevM = mon;
  });
  const avg = last.reduce((s, x) => s + x.perDay, 0) / last.length;
  const chip = (m, t) => `<button type="button" class="chip" data-wm="${m}" aria-pressed="${mode === m || (m === 'used' && !day) ? 'true' : 'false'}" style="min-height:36px;padding:0 14px">${t}</button>`;
  return top + `<div class="card"><h2>Last ${last.length} reading${last.length === 1 ? '' : 's'}</h2>
    <div class="chips">${chip('used', 'Used')}${chip('day', 'Per day')}</div>
    <svg viewBox="0 0 ${W} ${Ht}" width="100%" role="img" aria-label="Water ${day ? 'used per day' : 'used'} for the last ${last.length} readings" style="display:block">
      <line x1="6" y1="${Ht - pb}" x2="${W - 6}" y2="${Ht - pb}" stroke="var(--line)"/>${bars}</svg>
    <span class="note">${day ? 'Average used per day' : 'Used between each reading and the one before it'}. Average over these readings: ${num(avg)} a day.</span></div>`;
}

/* ---------- form ---------- */
async function form(key, M, arg, pre) {
  M = { ...M, fields: M.fields.filter(f => !f.noform) };
  const { esc, svg, ICON, toast } = H;
  const editing = arg === 'new' ? null : (await db.getAll('records')).find(r => r.id === +arg && r.mod === key);
  if (arg !== 'new' && !editing) return { html: '<h1>Not found</h1><a class="back" href="#/m/' + key + '">Back</a>' };
  const v = editing ? { ...editing } : {};
  if (!editing) M.fields.forEach(f => { if (f.def) v[f.k] = f.def === 'today' ? H.today() : f.def; });
  if (!editing && pre) { const rf = M.fields.find(f => f.k === 'area' || f.k === 'room'); if (rf) v[rf.k] = decodeURIComponent(pre); }
  const others = (await all(key)).filter(r => !editing || r.id !== editing.id);
  const collsFor = key === 'games' ? await all('collectables') : [];
  const pend = {}, files = {}, ext = {};
  for (const f of M.fields) if (f.src === 'stores') ext[f.k] = await H.stores(); else if (f.src) { const [m, k] = f.src.split(':'); ext[f.k] = [...new Set((await all(m)).map(r => r[k]).filter(Boolean))]; if (!editing && !f.nofill && ext[f.k].length === 1 && !v[f.k]) v[f.k] = ext[f.k][0]; }
  for (const f of M.fields) if (f.t === 'file' && v[f.k]) files[f.k] = await db.get('receipts', v[f.k]);
  const urls = [];
  const url = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };
  const html = '<div id="form" style="display:flex;flex-direction:column;gap:14px"></div>';
  const sugg = f => [...new Set([...(ext[f.k] || []), ...others.map(r => r[f.k]).filter(Boolean), ...(f.sug || [])])].sort((a, b) => a.localeCompare(b));
  function field(f) {
    const id = 'f_' + f.k, val = v[f.k] ?? '';
    const lab = `<label class="f" for="${id}"><span>${esc(f.l)}${f.req ? '' : ' <span style="opacity:.6">(optional)</span>'}</span></label>`;
    switch (f.t) {
      case 'sect': return `<h2 style="margin-top:10px">${esc(f.l)}</h2>`;
      case 'long': return `<div class="col" style="gap:6px">${lab}<textarea id="${id}" rows="3">${esc(val)}</textarea></div>`;
      case 'date': return `<div class="col" style="gap:6px">${lab}<input type="date" id="${id}" value="${esc(val)}"></div>`;
      case 'number': return `<div class="col" style="gap:6px">${lab}<input type="text" inputmode="decimal" id="${id}" placeholder="${esc(f.ph || '')}" value="${esc(val)}"></div>`;
      case 'money': return `<div class="col" style="gap:6px">${lab}<input type="text" inputmode="decimal" id="${id}" placeholder="R" value="${esc(val !== '' && Number.isFinite(+val) ? String(Math.round(+val * 100) / 100) : val)}"></div>`;
      case 'tel': return `<div class="col" style="gap:6px">${lab}<input type="tel" id="${id}" value="${esc(val)}" autocomplete="off"></div>`;
      case 'combo': return `<div class="col" style="gap:6px">${lab}<input type="text" id="${id}" list="dl_${f.k}" placeholder="${esc(f.ph || '')}" value="${esc(val)}" autocomplete="off"><datalist id="dl_${f.k}">${sugg(f).map(s => `<option value="${esc(s)}">`).join('')}</datalist></div>`;
      case 'list': {
        let li = v[f.k]; if (typeof li === 'string') li = li.split(/\n+/).map(x => x.replace(/^\s*(\d+[.)]|[-*\u2022])\s*/, '').trim()).filter(Boolean);
        li = Array.isArray(li) && li.length ? li : (v[f.k] = ['']);
        return `<div class="col" style="gap:8px" data-li="${f.k}"><span class="sub">${esc(f.l)}</span>
          ${li.map((x, i) => `<div class="row" style="gap:8px;align-items:flex-start"><span class="mct" style="width:30px;height:30px;font-size:14px;font-weight:700;margin-top:8px">${i + 1}</span><textarea class="li-t" rows="${f.rows || 1}" placeholder="${esc(f.ph || '')}" style="flex:1;min-width:0;resize:none;min-height:48px;height:48px;overflow:hidden">${esc(x)}</textarea><button type="button" class="link" data-lirm="${f.k}:${i}" style="padding:8px 4px;flex:none">Remove</button></div>`).join('')}
          <button type="button" class="btn ghost" data-liadd="${f.k}">+ Add ${esc(f.one || 'line')}</button></div>`;
      }
      case 'items': {
        const it = v[f.k] || [];
        return `<div class="col" style="gap:8px"><span class="sub">${esc(f.l)} <span style="opacity:.6">(optional)</span></span>
          <span class="note">One line per item on the invoice: parts, labour, sundries. Amounts including VAT.</span>
          ${it.map((x, i) => `<div class="card" style="padding:12px;gap:8px;display:flex;flex-direction:column" data-it="${i}"><input class="it-d" type="text" placeholder="e.g. Timing belt kit" value="${esc(x.d)}" autocomplete="off"><div class="row" style="gap:8px;align-items:center"><select class="it-k" style="flex:0 0 108px;width:108px">${['Part', 'Labour', 'Other'].map(o => `<option${o === x.k ? ' selected' : ''}>${o}</option>`).join('')}</select><input class="it-a" type="text" inputmode="decimal" placeholder="R" value="${esc(x.a !== '' && Number.isFinite(+x.a) ? String(Math.round(+x.a * 100) / 100) : x.a)}" autocomplete="off"><button type="button" class="link" data-itrm="${i}" style="padding:0 6px;flex:none">Remove</button></div></div>`).join('')}
          <button type="button" class="btn ghost" data-itadd="${f.k}">+ Add item</button><span class="note" id="ittot"></span></div>`;
      }
      case 'secret': return `<div class="col" style="gap:6px">${lab}<textarea id="${id}" class="secret masked" rows="2" autocomplete="off" autocapitalize="off" spellcheck="false" style="word-break:break-all">${esc(val)}</textarea><div class="row" style="gap:16px"><button type="button" class="link" data-show="${f.k}">Show</button><button type="button" class="link" data-copy="${f.k}">Copy</button></div></div>`;
      case 'file': {
        const b = pend[f.k] || files[f.k]?.blob || files[f.k];
        const has = !!(pend[f.k] || (v[f.k] && files[f.k]));
        const name = pend[f.k] ? pend[f.k].name : files[f.k]?.name || 'Saved file';
        const isImg = has && ((pend[f.k] || files[f.k].blob).type || '').startsWith('image/');
        const pg = (key === 'paint' && f.k === 'photo') ? `<a class="btn ghost" id="pimg" target="_blank" rel="noopener" href="https://www.google.com/">Find this colour on Google Images</a><span class="note">Opens Google in your browser. Press and hold the picture, save it, then choose it below. It shows next to this paint on the House screen.</span>` : '';
        return `<div class="col" style="gap:8px"><span class="sub">${esc(f.l)} <span style="opacity:.6">(optional)</span></span>${pg}
          ${has ? (isImg ? `<img class="thumb" alt="${esc(f.l)}" src="${url(pend[f.k] || files[f.k].blob)}">` : `<span class="note">${esc(name)}</span>`) : ''}
          <div class="row" style="gap:8px">${has ? `<button type="button" class="btn ghost" data-view="${f.k}">Open</button>` : ''}<button type="button" class="btn ghost" data-add="${f.k}">${has ? 'Replace' : svg(ICON.cam, 20) + ' Photo or file'}</button>${has ? `<button type="button" class="btn danger" data-rm="${f.k}" style="width:auto;padding:0 16px">Remove</button>` : ''}</div>
          <input type="file" id="${id}" accept="${esc(f.accept || '*/*')}" hidden></div>`;
      }
      default: return `<div class="col" style="gap:6px">${lab}<input type="text" id="${id}" placeholder="${esc(f.ph || '')}" value="${esc(val)}" autocomplete="off"></div>`;
    }
  }
  function draw(root) {
    const box = root.querySelector('#form');
    box.innerHTML = `
      <div class="col"><a class="back" href="${M.home || '#/m/' + key}">${svg(ICON.back, 18, 2)} ${esc(M.home ? M.homeName : M.title)}</a><h1>${editing ? 'Edit ' + esc(M.one) : 'Add ' + esc(M.one)}</h1></div>
      ${M.fields.filter(f => !f.legacy || v[f.k]).map(f => field(f) + fishExtra(f)).join('')}
      ${key === 'carservices' ? (+v.spent > 0 ? `<button type="button" class="btn ghost" disabled>Added to spend (R ${(+v.spent).toFixed(2)})</button>` : '<button type="button" class="btn ghost" id="tospend">Add to spend</button>') : ''}
      ${key === 'carissues' && (v.status || 'Open') !== 'Repaired' ? '<button type="button" class="btn ghost" id="fixit">Mark as repaired today</button>' : ''}
      ${key === 'cars' && v.licence ? '<button type="button" class="btn ghost" id="renew">I renewed the licence: move expiry to next year</button>' : ''}
      ${key === 'appliances' && (v.bought && +v.months) ? `<div class="note">${status(v).key === 'under' ? 'Under warranty until ' + fmt(status(v).end) + '.' : 'The warranty ran out on ' + fmt(status(v).end) + '.'}</div>` : ''}
      <button type="button" class="btn big" id="save">${editing ? 'Save changes' : 'Save'}</button>
      ${editing ? '<button type="button" class="btn danger" id="del">Delete</button>' : ''}`;
    bind(box);
  }
  function fishExtra(f) {
    if ((key === 'games' || key === 'collectables') && f.k === 'name') return `<div class="col" style="gap:8px"><div class="row" style="gap:8px"><a class="btn ghost" id="aimg" target="_blank" rel="noopener" href="https://www.google.com/" style="flex:1;width:auto">Google Images</a><a class="btn ghost" id="aman" target="_blank" rel="noopener" href="https://www.google.com/" style="flex:1;width:auto">Find ${key === 'games' ? 'manual or rules' : 'instructions'}</a></div><span class="note">These open Google in your browser. To keep a picture, press and hold it, save it, then choose it under ${key === 'games' ? 'Cover photo' : 'Photo'}. For a manual or rules PDF, open it, download it, then choose it under ${key === 'games' ? 'Manual or rules' : 'Manual or instructions'}.</span></div>`;
    if (key === 'games' && f.k === 'dlc' && editing) { const mine = collsFor.filter(c => c.game && c.game === editing.name); return mine.length ? `<div class="col" style="gap:6px"><span class="sub">Collectables for this game</span><div class="list">${mine.map(c => `<a class="item" href="#/m/collectables/${c.id}"><span class="col" style="flex:1;min-width:0"><span class="t">${esc(c.name)}${c.qty && c.qty != 1 ? ' x ' + esc(c.qty) : ''}</span><span class="s">${esc([c.series, c.cond].filter(Boolean).join(', '))}</span></span>${svg(ICON.chev, 20, 2)}</a>`).join('')}</div></div>` : ''; }
    if (key === 'recipes' && f.k === 'name') return `<div class="col" style="gap:8px"><div class="row" style="gap:8px"><a class="btn ghost" id="aimg" target="_blank" rel="noopener" href="https://www.google.com/" style="flex:1;width:auto">Google Images</a><a class="btn ghost" id="aman" target="_blank" rel="noopener" href="https://www.google.com/" style="flex:1;width:auto">Find a recipe</a></div><span class="note">These open Google in your browser. To keep a picture, press and hold it, save it, then choose it under Photo. For a recipe PDF, download it, then choose it under Recipe PDF.</span></div>`;
    if (key === 'appliances' && f.k === 'model') return `<div class="col" style="gap:8px"><div class="row" style="gap:8px"><a class="btn ghost" id="aimg" target="_blank" rel="noopener" href="https://www.google.com/" style="flex:1;width:auto">Google Images</a><a class="btn ghost" id="aman" target="_blank" rel="noopener" href="https://www.google.com/" style="flex:1;width:auto">Find user manual</a></div><span class="note">These open Google in your browser, searching for the item, brand and model above. To keep a picture, press and hold it, save it, then choose it under Photo of the appliance. For the manual, open the PDF, download it, then choose it under Manual.</span></div>`;
    if (key !== 'fish') return '';
    if (f.k === 'name') return `<div class="col" style="gap:8px"><div class="row" style="gap:8px"><a class="btn ghost" id="gsearch" target="_blank" rel="noopener" href="https://www.google.com/" style="flex:1;width:auto">Search Google</a><a class="btn ghost" id="gimages" target="_blank" rel="noopener" href="https://www.google.com/" style="flex:1;width:auto">Google Images</a></div><button type="button" class="btn ghost" id="lookup">Look up on Wikipedia</button><span class="note" id="lkmsg">Search Google opens the results in your browser. To use a picture from there, press and hold it, save it, then choose it under Photo. Wikipedia can fill in a photo and description for you.</span><div class="list" id="lkres"></div></div>`;
    if (f.k === 'died' && editing && (v.status || 'In tank') === 'In tank') return `<div class="card" style="gap:8px"><span class="sub">Did one die?</span><span class="note">This splits the dead ones off into their own record with a date, so you can see how long they lived. Save any other changes first.</span><div class="row" style="gap:8px"><label class="f" style="flex:0 0 96px">How many<input type="text" inputmode="numeric" id="dn" value="1"></label><label class="f" style="flex:1">Date<input type="date" id="dd" value="${H.today()}"></label></div><button type="button" class="btn ghost" id="dsplit">Record the death</button></div>`;
    if (f.k === 'link') return `<button type="button" class="btn ghost" id="parsecare">Fill the water details from the text above</button><span class="note">Found it on Google? Copy the description from the page, paste it into About above, then tap this. It looks for temperature, pH, hardness, size and lifespan. You can also type them in below.</span>`;
    return '';
  }
  const grab = box => M.fields.forEach(f => {
    if (f.t === 'file' || f.t === 'sect') return;
    if (f.t === 'list') { const c = box.querySelector(`[data-li="${f.k}"]`); if (c) v[f.k] = [...c.querySelectorAll('.li-t')].map(t => t.value); return; }
    if (f.t === 'items') { v[f.k] = [...box.querySelectorAll('[data-it]')].map(r => ({ d: r.querySelector('.it-d').value.trim(), k: r.querySelector('.it-k').value, a: r.querySelector('.it-a').value.trim() })); return; } const e = box.querySelector('#f_' + f.k); if (e) v[f.k] = e.value; });
  function bind(box) {
    const redraw = () => { grab(box); draw(document); };
    const tot = () => { const e = box.querySelector('#ittot'); if (!e) return; const n = [...box.querySelectorAll('.it-a')].reduce((s, i) => s + (parseFloat(i.value.replace(/\s/g, '').replace(',', '.')) || 0), 0); e.textContent = n ? 'Items add up to R ' + n.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '. This fills the total price if you leave it empty.' : ''; };
    box.querySelectorAll('.it-a').forEach(i => i.addEventListener('input', tot)); tot();
    box.querySelectorAll('[data-itadd]').forEach(b => b.addEventListener('click', () => { grab(box); (v[b.dataset.itadd] = v[b.dataset.itadd] || []).push({ d: '', k: 'Part', a: '' }); draw(document); setTimeout(() => { const l = document.querySelectorAll('.it-d'); l[l.length - 1]?.focus(); }, 0); }));
    box.querySelectorAll('[data-itrm]').forEach(b => b.addEventListener('click', () => { grab(box); const f = M.fields.find(f => f.t === 'items'); v[f.k].splice(+b.dataset.itrm, 1); draw(document); }));
    const lfocus = (k, i) => setTimeout(() => { const c = document.querySelector(`[data-li="${k}"]`); c && c.querySelectorAll('.li-t')[i]?.focus(); }, 0);
    box.querySelectorAll('[data-liadd]').forEach(b => b.addEventListener('click', () => { grab(box); const k = b.dataset.liadd; v[k].push(''); draw(document); lfocus(k, v[k].length - 1); }));
    box.querySelectorAll('[data-lirm]').forEach(b => b.addEventListener('click', () => { grab(box); const [k, i] = b.dataset.lirm.split(':'); v[k].splice(+i, 1); if (!v[k].length) v[k] = ['']; draw(document); }));
    box.querySelectorAll('.li-t').forEach(t => {
      const fit = () => { t.style.height = '0px'; t.style.height = Math.max(48, t.scrollHeight) + 'px'; };
      t.addEventListener('input', fit); fit();
      t.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.shiftKey) return; e.preventDefault(); const c = t.closest('[data-li]'), k = c.dataset.li, i = [...c.querySelectorAll('.li-t')].indexOf(t); grab(box); v[k].splice(i + 1, 0, ''); draw(document); lfocus(k, i + 1); });
    });
    const nameNow = () => ((box.querySelector('#f_name') || {}).value || '').trim();
    const aq = () => (key === 'games' ? ['name', 'brand', 'platform'] : key === 'recipes' ? ['name'] : key === 'collectables' ? ['name', 'series'] : ['name', 'brand', 'model']).map(k => ((box.querySelector('#f_' + k) || {}).value || '').trim()).filter(Boolean).join(' ');
    const ts = box.querySelector('#tospend'); if (ts) ts.addEventListener('click', async () => {
      grab(box);
      const num = t => parseFloat(String(t ?? '').replace(/\s/g, '').replace(',', '.'));
      let amt = num(v.price); if (!(amt > 0)) amt = (v.items || []).reduce((a, x) => a + (num(x.a) || 0), 0);
      if (!String(v.car || '').trim()) { toast('Pick the car first'); return; }
      if (!String(v.workshop || '').trim()) { toast('Fill in the workshop first, it is used as the store'); return; }
      if (!(amt > 0)) { toast('Fill in the total price first'); return; }
      if (!v.date) { toast('Fill in the date first'); return; }
      amt = Math.round(amt * 100) / 100; ts.disabled = true;
      const cat = await H.addSpend({ car: v.car, store: String(v.workshop).trim(), amount: amt, date: v.date });
      v.spent = amt; if (editing) await db.put('records', { ...editing, spent: amt });
      toast(`Added R ${amt.toFixed(2)} to spend under ${cat}`); draw(document);
    });
    const pi = box.querySelector('#pimg'); if (pi) pi.addEventListener('click', e => { const q = ['colour', 'brand', 'code'].map(k => ((box.querySelector('#f_' + k) || {}).value || '').trim()).filter(Boolean).join(' '); if (!q) { e.preventDefault(); toast('Type the colour name first'); return; } pi.href = 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(q + ' paint colour swatch'); });
    const ai = box.querySelector('#aimg'); if (ai) ai.addEventListener('click', e => { const q = aq(); if (!q) { e.preventDefault(); toast('Type the name first'); return; } ai.href = 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(q + (key === 'recipes' ? ' recipe' : '')); });
    const am = box.querySelector('#aman'); if (am) am.addEventListener('click', e => { const q = aq(); if (!q) { e.preventDefault(); toast('Type the name first'); return; } am.href = 'https://www.google.com/search?q=' + encodeURIComponent(q + (key === 'games' ? (((box.querySelector('#f_platform') || {}).value || '') === 'Board game' ? ' rules pdf' : ' manual pdf') : key === 'collectables' ? ' instructions' : key === 'recipes' ? ' recipe' : ' user manual pdf')); });
    const gl = box.querySelector('#gsearch'); if (gl) gl.addEventListener('click', e => { const q = nameNow(); if (!q) { e.preventDefault(); toast('Type the fish or plant name first'); return; } gl.href = 'https://www.google.com/search?q=' + encodeURIComponent(q + ' aquarium'); });
    const gi = box.querySelector('#gimages'); if (gi) gi.addEventListener('click', e => { const q = nameNow(); if (!q) { e.preventDefault(); toast('Type the fish or plant name first'); return; } gi.href = 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(q + ' aquarium'); });
    const lk = box.querySelector('#lookup'); if (lk) lk.addEventListener('click', async () => {
      grab(box); const q = (v.name || '').trim(), msg = box.querySelector('#lkmsg'), res = box.querySelector('#lkres');
      if (!q) { toast('Type the fish or plant name first'); return; }
      lk.disabled = true; msg.textContent = 'Looking up ' + q + '...'; res.innerHTML = '';
      const api = 'https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrlimit=6&prop=pageimages%7Cextracts&piprop=thumbnail&pithumbsize=120&exintro=1&explaintext=1&exsentences=1&exlimit=6&format=json&origin=*&gsrsearch=';
      try {
        const seen = new Set(), hits = [];
        for (const term of [q + ' aquarium fish', q]) {
          const pg = ((await (await fetch(api + encodeURIComponent(term))).json()).query || {}).pages || {};
          for (const h of Object.values(pg).sort((a, b) => a.index - b.index)) if (!seen.has(h.title)) { seen.add(h.title); hits.push(h); }
        }
        lk.disabled = false;
        if (!hits.length) { msg.textContent = 'Wikipedia has nothing for that name. Try Search Google or Google Images above, then type the details in below.'; return; }
        msg.textContent = 'Tap the one that matches. If none do, use Search Google above.';
        res.innerHTML = hits.slice(0, 6).map((h, n) => `<button type="button" class="item" data-hit="${n}" style="text-align:left;width:100%;gap:12px;align-items:center">${h.thumbnail ? `<img src="${esc(h.thumbnail.source)}" alt="" style="flex:none;width:56px;height:56px;border-radius:10px;object-fit:cover">` : '<span style="flex:none;width:56px;height:56px;border-radius:10px;background:var(--field)"></span>'}<span class="col" style="flex:1;min-width:0"><span class="t">${esc(h.title)}</span><span class="s">${esc((h.extract || '').slice(0, 90))}</span></span></button>`).join('');
        res.querySelectorAll('[data-hit]').forEach(b => b.addEventListener('click', async () => {
          const hit = hits[+b.dataset.hit]; res.querySelectorAll('button').forEach(x => { x.disabled = true; });
          try {
            const sm = await (await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(hit.title.replace(/ /g, '_')))).json();
            let care = {};
            try { const fp = ((await (await fetch('https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&origin=*&titles=' + encodeURIComponent(hit.title))).json()).query || {}).pages || {}; care = parseCare(Object.values(fp).map(p => p.extract || '').join(' ')); } catch (e) {}
            grab(box); if (sm.extract) v.info = sm.extract;
            v.link = (sm.content_urls && sm.content_urls.desktop && sm.content_urls.desktop.page) || v.link || '';
            let found = 0; for (const [k, x] of Object.entries(care)) if (v[k] === '' || v[k] == null) { v[k] = x; found++; }
            let gotPic = false;
            if (sm.thumbnail && sm.thumbnail.source && !pend.photo && !(v.photo && files.photo)) {
              try { const bl = await (await fetch(sm.thumbnail.source)).blob(); if ((bl.type || '').startsWith('image/')) { pend.photo = new File([bl], q + '.jpg', { type: bl.type }); v._rm_photo = false; gotPic = true; } } catch (e) {}
            }
            draw(document); toast('Added: ' + sm.title + (gotPic ? '' : ', no photo') + (found ? ', ' + found + ' care detail' + (found === 1 ? '' : 's') + ' found' : ', no water details found'));
          } catch (e) { res.querySelectorAll('button').forEach(x => { x.disabled = false; }); msg.textContent = 'Could not load that page. Check your internet connection.'; }
        }));
      } catch (e) { lk.disabled = false; msg.textContent = 'Could not reach Wikipedia. Check your internet connection, or use Search Google above.'; }
    });
    const pc = box.querySelector('#parsecare'); if (pc) pc.addEventListener('click', () => {
      grab(box); const care = parseCare([v.info, v.notes].filter(Boolean).join(' ')); let found = 0;
      for (const [k, x] of Object.entries(care)) if (v[k] === '' || v[k] == null) { v[k] = x; found++; }
      draw(document); toast(found ? found + ' detail' + (found === 1 ? '' : 's') + ' filled in. Please check them' : 'No temperature, pH, hardness, size or lifespan found in that text');
    });
    const ds = box.querySelector('#dsplit'); if (ds) ds.addEventListener('click', async () => {
      const n = Math.max(1, parseInt(box.querySelector('#dn').value) || 1), d = box.querySelector('#dd').value || H.today(), q = +editing.qty || 1;
      if (n >= q) { editing.status = 'Died'; editing.died = d; await db.put('records', editing); }
      else { const c = { ...editing, qty: n, status: 'Died', died: d }; delete c.id; delete c.photo; await db.add('records', c); editing.qty = q - n; await db.put('records', editing); }
      toast(n >= q ? 'Recorded' : n + ' died, ' + (q - n) + ' still in the tank'); location.hash = '#/m/fish';
    });
    const fx = box.querySelector('#fixit'); if (fx) fx.addEventListener('click', () => { grab(box); v.status = 'Repaired'; if (!v.fixed) v.fixed = H.today(); draw(document); toast('Marked as repaired. Tap Save to keep it.'); });
    const rn = box.querySelector('#renew'); if (rn) rn.addEventListener('click', () => { grab(box); if (!v.licence) { toast('Enter the licence expiry date first'); return; } const n = renewDate(v.licence); v.licence = n; draw(document); toast('Moved to ' + fmt(n) + '. Tap Save to keep it.'); });
    box.querySelectorAll('[data-show]').forEach(b => b.addEventListener('click', () => {
      const i = box.querySelector('#f_' + b.dataset.show); i.classList.toggle('masked'); b.textContent = i.classList.contains('masked') ? 'Show' : 'Hide';
    }));
    box.querySelectorAll('textarea.secret').forEach(t => { const fit = () => { t.style.height = 'auto'; t.style.height = Math.max(t.scrollHeight, 56) + 'px'; }; fit(); t.addEventListener('input', fit); t.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); }); });
    box.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', async () => {
      const t = box.querySelector('#f_' + b.dataset.copy).value; if (!t) return;
      try { await navigator.clipboard.writeText(t); toast('Copied'); } catch { toast('Could not copy'); }
    }));
    box.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => box.querySelector('#f_' + b.dataset.add).click()));
    M.fields.filter(f => f.t === 'file').forEach(f => {
      const inp = box.querySelector('#f_' + f.k);
      inp.addEventListener('change', () => { if (inp.files[0]) { grab(box); pend[f.k] = inp.files[0]; v['_rm_' + f.k] = false; draw(document); } });
    });
    box.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.rm; delete pend[k]; delete files[k]; v['_rm_' + k] = true; redraw(); }));
    box.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.view, blob = pend[k] || (files[k] && files[k].blob); if (blob) window.open(url(blob), '_blank');
    }));
    box.querySelectorAll('input[list]').forEach(i => i.addEventListener('change', () => { v[i.id.slice(2)] = i.value; }));
    box.querySelector('#save').addEventListener('click', async () => {
      grab(box);
      for (const f of M.fields) if (f.req && f.t !== 'list' && !String(v[f.k] ?? '').trim()) { toast(`Fill in: ${f.l}`); box.querySelector('#f_' + f.k)?.focus(); return; }
      const rec = { mod: key };
      for (const f of M.fields) {
        if (f.t === 'file' || f.t === 'sect') continue;
        if (f.t === 'list') { rec[f.k] = (Array.isArray(v[f.k]) ? v[f.k] : String(v[f.k] || '').split(/\n+/)).map(x => String(x).trim()).filter(Boolean); continue; }
        if (f.t === 'items') {
          rec[f.k] = [];
          for (const x of (v[f.k] || [])) {
            if (!x.d && !x.a) continue;
            const n = x.a === '' ? '' : parseFloat(String(x.a).replace(/\s/g, '').replace(',', '.'));
            if (n !== '' && !Number.isFinite(n)) { toast(`Amount for "${x.d || 'item'}" must be a number`); return; }
            rec[f.k].push({ d: x.d, k: x.k, a: n === '' ? n : Math.round(n * 100) / 100 });
          }
          continue;
        }
        let x = String(v[f.k] ?? '').trim();
        if (f.t === 'number' || f.t === 'money') {
          if (x) { const n = parseFloat(x.replace(/\s/g, '').replace(',', '.')); if (!Number.isFinite(n)) { toast(`${f.l} must be a number`); return; } x = f.t === 'money' ? Math.round(n * 100) / 100 : n; }
        }
        rec[f.k] = x;
      }
      if (key === 'carservices' && +v.spent > 0) rec.spent = +v.spent;
      if (Array.isArray(rec.items) && rec.price === '') { const sum = rec.items.reduce((a, x) => a + (+x.a || 0), 0); if (sum) rec.price = Math.round(sum * 100) / 100; }
      for (const f of M.fields.filter(f => f.t === 'file')) {
        const old = editing ? editing[f.k] : null;
        if (pend[f.k]) {
          if (old) await db.del('receipts', old);
          const file = pend[f.k], blob = file.type.startsWith('image/') ? await H.shrink(file) : file;
          rec[f.k] = await db.add('receipts', { blob, name: file.name, type: blob.type || file.type });
        } else if (v['_rm_' + f.k]) { if (old) await db.del('receipts', old); rec[f.k] = null; }
        else rec[f.k] = old || null;
      }
      rec.created = editing ? editing.created : Date.now(); rec.updated = Date.now();
      for (const f of M.fields) if (f.src === 'stores' && rec[f.k]) await H.addStore(rec[f.k]);
      if (editing) { rec.id = editing.id; await db.put('records', rec); } else await db.add('records', rec);
      urls.forEach(u => URL.revokeObjectURL(u));
      toast('Saved'); location.hash = M.home || '#/m/' + key;
    });
    const dl = box.querySelector('#del');
    if (dl) dl.addEventListener('click', async () => {
      if (!confirm('Delete this ' + M.one + '?')) return;
      for (const f of M.fields.filter(f => f.t === 'file')) if (editing[f.k]) await db.del('receipts', editing[f.k]);
      await db.del('records', editing.id); toast('Deleted'); location.hash = M.home || '#/m/' + key;
    });
  }
  return { html, bind(root) { draw(root); } };
}
