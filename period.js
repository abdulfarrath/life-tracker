// Budget months that follow pay day instead of the calendar month.
// "payday" is the usual start day. "explicit" holds months you changed by hand: [{start,end}] as YYYY-MM-DD.
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => new Date(s + 'T00:00:00');
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const dayDiff = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const startIn = (y, m, day) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()));

export function defaultFor(ds, payday) {
  const d = parse(ds);
  let s = startIn(d.getFullYear(), d.getMonth(), payday);
  if (s > d) s = startIn(d.getFullYear(), d.getMonth() - 1, payday);
  const n = startIn(s.getFullYear(), s.getMonth() + 1, payday);
  n.setDate(n.getDate() - 1);
  return { start: iso(s), end: iso(n) };
}

export function periodFor(ds, payday, explicit) {
  const hit = explicit.find(p => p.start <= ds && ds <= p.end);
  if (hit) return { start: hit.start, end: hit.end };
  const D = defaultFor(ds, payday);
  let s = D.start, e = D.end;
  const before = explicit.filter(p => p.end < ds).sort((a, b) => b.end.localeCompare(a.end))[0];
  const after = explicit.filter(p => p.start > ds).sort((a, b) => a.start.localeCompare(b.start))[0];
  if (before && before.end >= D.start) {
    const mid = addDays(before.start, Math.floor(dayDiff(before.start, before.end) / 2));
    const nat = defaultFor(mid, payday).end;
    s = addDays(before.end, 1);
    if (ds <= nat) e = defaultFor(addDays(nat, 1), payday).end;
  } else if (after && after.start <= e && after.start > s && dayDiff(s, after.start) < dayDiff(s, e) / 2) {
    s = defaultFor(addDays(s, -1), payday).start;
  }
  if (after && after.start <= e) e = addDays(after.start, -1);
  return { start: s, end: e };
}
export const previous = (p, payday, explicit) => periodFor(addDays(p.start, -1), payday, explicit);
