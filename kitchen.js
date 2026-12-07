// Kitchen guide: measures, oven temperatures, cups to grams, substitutions, safe temperatures. Metric (South African cup = 250 ml).
let H;
export const init = h => { H = h; };
const back = () => `<a class="back" href="#/food">${H.svg(H.ICON.back, 18, 2)} Food</a>`;
const tbl = (rows, head) => `<div class="list">${head ? `<div class="item" style="font-weight:700"><span class="col" style="flex:1">${H.esc(head[0])}</span><span>${H.esc(head[1])}</span></div>` : ''}${rows.map(r => `<div class="item"><span class="col" style="flex:1;min-width:0"><span class="t">${H.esc(r[0])}</span>${r[2] ? `<span class="s">${H.esc(r[2])}</span>` : ''}</span><span class="pill" style="flex:none">${H.esc(r[1])}</span></div>`).join('')}</div>`;
const sec = (t, body) => `<div class="col" style="gap:6px"><h2>${H.esc(t)}</h2>${body}</div>`;

const MEAS = [['1/4 cup', '62.5 ml', '4 tablespoons is about 60 ml'], ['1/3 cup', '83 ml'], ['1/2 cup', '125 ml'], ['2/3 cup', '167 ml'], ['3/4 cup', '187.5 ml'], ['1 cup', '250 ml', 'The standard South African cup. A US cup is 240 ml'], ['1 tablespoon', '15 ml', '3 teaspoons'], ['1 teaspoon', '5 ml'], ['1/2 teaspoon', '2.5 ml'], ['1/4 teaspoon', '1.25 ml'], ['1 dessertspoon', '10 ml'], ['1 litre', '4 cups'], ['1 fluid ounce', '30 ml'], ['1 pint (UK)', '568 ml'], ['1 pint (US)', '473 ml']];
const WT = [['1 oz', '28 g'], ['4 oz', '113 g'], ['8 oz', '225 g'], ['1 lb', '454 g'], ['2.2 lb', '1 kg'], ['500 g', '1.1 lb']];
const OVEN = [['Very cool', '120 C', 'Gas 1/2, 250 F'], ['Cool', '140 C', 'Gas 1, 275 F'], ['Slow', '150 C', 'Gas 2, 300 F'], ['Moderately slow', '160 C', 'Gas 3, 325 F'], ['Moderate', '180 C', 'Gas 4, 350 F'], ['Moderately hot', '190 C', 'Gas 5, 375 F'], ['Hot', '200 C', 'Gas 6, 400 F'], ['Very hot', '220 C', 'Gas 7, 425 F'], ['Extremely hot', '240 C', 'Gas 9, 475 F']];
const CUPS = [['Cake flour / flour', '140 g'], ['Bread flour', '150 g'], ['White sugar', '200 g'], ['Brown sugar (packed)', '210 g'], ['Icing sugar', '125 g'], ['Butter', '225 g'], ['Cocoa powder', '90 g'], ['Rolled oats', '90 g'], ['Rice (uncooked)', '190 g'], ['Honey or syrup', '340 g'], ['Grated cheese', '100 g'], ['Milk or water', '250 g'], ['Oil', '215 g'], ['Chopped nuts', '140 g']];
const SUBS = [['1 cup buttermilk', 'Milk with 1 tablespoon lemon juice or vinegar, left 5 minutes'], ['1 cup cake flour', '1 cup flour minus 2 tablespoons, plus 2 tablespoons cornflour'], ['Self-raising flour (1 cup)', '1 cup flour, 2 teaspoons baking powder and a pinch of salt'], ['1 teaspoon baking powder', '1/4 teaspoon bicarbonate of soda and 1/2 teaspoon cream of tartar'], ['1 egg', '1/4 cup yoghurt, or 1 tablespoon ground flax with 3 tablespoons water'], ['1 cup sour cream', '1 cup plain yoghurt'], ['1 cup brown sugar', '1 cup white sugar with 1 tablespoon molasses or syrup'], ['1 cup cream', '3/4 cup milk with 1/4 cup melted butter'], ['1 cup honey', '1 1/4 cups sugar with 1/4 cup water']];
const TEMPS = [['Chicken and turkey', '74 C', 'Thickest part, no pink juices'], ['Mince and sausages', '71 C'], ['Pork', '63 C', 'Rest 3 minutes'], ['Beef and lamb, medium rare', '57 C'], ['Beef and lamb, medium', '63 C'], ['Beef and lamb, well done', '71 C'], ['Fish', '63 C', 'Flakes easily'], ['Leftovers, reheated', '74 C'], ['Fridge', '4 C or colder'], ['Freezer', '-18 C or colder']];

function conv() {
  return { html: `${back()}<h1>Measures</h1>
    <div class="card"><span class="note">Type a number and pick what you have. The other measures update. A cup here is 250 ml.</span>
      <div class="row" style="gap:8px"><input id="cv" type="text" inputmode="decimal" placeholder="1" value="1"><select id="cu"><option value="250">cup</option><option value="15">tablespoon</option><option value="5">teaspoon</option><option value="1">ml</option><option value="1000">litre</option></select></div>
      <div id="co" class="col" style="gap:4px"></div></div>
    ${sec('Cups and spoons', tbl(MEAS))}${sec('Weight', tbl(WT))}` ,
    bind(root) {
      const v = root.querySelector('#cv'), u = root.querySelector('#cu'), o = root.querySelector('#co');
      const n = x => String(Math.round(x * 100) / 100);
      const go = () => { const ml = (parseFloat(v.value.replace(',', '.')) || 0) * +u.value; o.innerHTML = [['ml', ml], ['cups', ml / 250], ['tablespoons', ml / 15], ['teaspoons', ml / 5], ['litres', ml / 1000]].map(a => `<div class="row" style="justify-content:space-between"><span class="s">${a[0]}</span><span class="t">${n(a[1])}</span></div>`).join(''); };
      v.addEventListener('input', go); u.addEventListener('change', go); go();
    } };
}
const oven = () => ({ html: `${back()}<h1>Oven temperatures</h1>${tbl(OVEN, ['Oven', 'Celsius'])}` });
const cups = () => ({ html: `${back()}<h1>Cups to grams</h1><div class="card"><span class="note">One level cup (250 ml) of each ingredient. These are averages, so use a scale for baking when you can.</span></div>${tbl(CUPS)}` });
const subs = () => ({ html: `${back()}<h1>Substitutions</h1>${tbl(SUBS).replace(/<span class="pill" style="flex:none">([^<]*)<\/span>/g, '<span class="s" style="flex:1;text-align:right">$1</span>')}` });
const temps = () => ({ html: `${back()}<h1>Safe cooking temperatures</h1>${tbl(TEMPS)}` });

export async function screen(a) {
  switch (a) {
    case 'conv': return conv();
    case 'oven': return oven();
    case 'cups': return cups();
    case 'subs': return subs();
    case 'temps': return temps();
    default: return { html: '<h1>Not found</h1>' };
  }
}
