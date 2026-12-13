// Shared tab bar. Tabs either switch blocks on the same screen, or link to other screens.
export const tabsBar = (tabs, active) => `<div class="wtabs" role="tablist" style="--n:${tabs.length}">${tabs.map(([k, n, href]) => href
  ? `<a role="tab" href="${href}" aria-selected="${k === active}">${n}</a>`
  : `<button type="button" role="tab" data-t="${k}" aria-selected="${k === active}">${n}</button>`).join('')}</div>`;
/* Blocks marked data-p="<tab>" are shown only for the chosen tab. */
export function bindPanes(root, active, onPick) {
  const show = k => {
    root.querySelectorAll('[data-p]').forEach(p => { p.hidden = p.dataset.p !== k; });
    root.querySelectorAll('.wtabs [data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === k)));
  };
  root.querySelectorAll('.wtabs [data-t]').forEach(b => b.addEventListener('click', () => { if (onPick) onPick(b.dataset.t); show(b.dataset.t); }));
  show(active);
}
