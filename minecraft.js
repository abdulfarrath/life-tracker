// Minecraft guide: enchant orders for the anvil, ore levels and trading tips (Java Edition, 1.21).
let H;
export const init = h => { H = h; };

const ENCH = {"Weapons":{"Sword":{"ench":["Sharpness V","Looting III","Fire Aspect II","Sweeping Edge III","Unbreaking III","Mending I"],"total":44,"max":13,"steps":[["the item","Sweeping Edge III book",6],["Fire Aspect II book","Mending I book",2],["the item","(Fire Aspect II + Mending I) book",8],["Looting III book","Unbreaking III book",3],["the item","(Looting III + Unbreaking III) book",13],["the item","Sharpness V book",12]]},"Axe":{"ench":["Sharpness V","Efficiency V","Unbreaking III","Mending I"],"total":22,"max":9,"steps":[["the item","Unbreaking III book",3],["Efficiency V book","Mending I book",2],["the item","(Efficiency V + Mending I) book",9],["the item","Sharpness V book",8]]},"Bow":{"ench":["Power V","Flame I","Punch II","Unbreaking III","Infinity I"],"total":29,"max":11,"steps":[["the item","Infinity I book",4],["Punch II book","Unbreaking III book",3],["the item","(Punch II + Unbreaking III) book",9],["Power V book","Flame I book",2],["the item","(Power V + Flame I) book",11]]},"Crossbow":{"ench":["Quick Charge III","Piercing IV","Unbreaking III","Mending I"],"total":19,"max":8,"steps":[["the item","Unbreaking III book",3],["Piercing IV book","Mending I book",2],["the item","(Piercing IV + Mending I) book",8],["the item","Quick Charge III book",6]]},"Trident":{"ench":["Impaling V","Loyalty III","Unbreaking III","Mending I"],"total":25,"max":13,"steps":[["the item","Unbreaking III book",3],["Loyalty III book","Mending I book",2],["the item","(Loyalty III + Mending I) book",7],["the item","Impaling V book",13]]}},"Armour":{"Helmet":{"ench":["Protection IV","Respiration III","Aqua Affinity I","Unbreaking III","Mending I"],"total":27,"max":10,"steps":[["the item","Unbreaking III book",3],["Respiration III book","Mending I book",2],["the item","(Respiration III + Mending I) book",10],["Protection IV book","Aqua Affinity I book",2],["the item","(Protection IV + Aqua Affinity I) book",10]]},"Chestplate":{"ench":["Protection IV","Unbreaking III","Mending I"],"total":13,"max":7,"steps":[["the item","Mending I book",2],["the item","Unbreaking III book",4],["the item","Protection IV book",7]]},"Leggings":{"ench":["Protection IV","Swift Sneak III","Unbreaking III","Mending I"],"total":28,"max":16,"steps":[["the item","Unbreaking III book",3],["Swift Sneak III book","Mending I book",2],["the item","(Swift Sneak III + Mending I) book",16],["the item","Protection IV book",7]]},"Boots":{"ench":["Protection IV","Feather Falling IV","Depth Strider III","Soul Speed III","Unbreaking III","Mending I"],"total":49,"max":12,"steps":[["the item","Soul Speed III book",12],["Depth Strider III book","Mending I book",2],["the item","(Depth Strider III + Mending I) book",10],["Feather Falling IV book","Unbreaking III book",3],["the item","(Feather Falling IV + Unbreaking III) book",11],["the item","Protection IV book",11]]}},"Tools":{"Pickaxe (Fortune)":{"ench":["Efficiency V","Fortune III","Unbreaking III","Mending I"],"total":23,"max":10,"steps":[["the item","Unbreaking III book",3],["Fortune III book","Mending I book",2],["the item","(Fortune III + Mending I) book",10],["the item","Efficiency V book",8]]},"Pickaxe (Silk Touch)":{"ench":["Efficiency V","Silk Touch I","Unbreaking III","Mending I"],"total":21,"max":8,"steps":[["the item","Unbreaking III book",3],["Silk Touch I book","Mending I book",2],["the item","(Silk Touch I + Mending I) book",8],["the item","Efficiency V book",8]]},"Shovel":{"ench":["Efficiency V","Fortune III","Unbreaking III","Mending I"],"total":23,"max":10,"steps":[["the item","Unbreaking III book",3],["Fortune III book","Mending I book",2],["the item","(Fortune III + Mending I) book",10],["the item","Efficiency V book",8]]},"Hoe":{"ench":["Efficiency V","Fortune III","Unbreaking III","Mending I"],"total":23,"max":10,"steps":[["the item","Unbreaking III book",3],["Fortune III book","Mending I book",2],["the item","(Fortune III + Mending I) book",10],["the item","Efficiency V book",8]]},"Fishing rod":{"ench":["Luck of the Sea III","Lure III","Unbreaking III","Mending I"],"total":24,"max":10,"steps":[["the item","Unbreaking III book",3],["Lure III book","Mending I book",2],["the item","(Lure III + Mending I) book",10],["the item","Luck of the Sea III book",9]]}}};
const FLAT = Object.entries(ENCH).flatMap(([g, items]) => Object.entries(items).map(([n, v]) => ({ g, n, ...v })));

const ORES = [
  ['Diamond', 'Y -59', 'Range -64 to 16', 'Overworld', 'Mine at the very bottom, just above bedrock. Iron pickaxe or better.'],
  ['Redstone', 'Y -59', 'Range -64 to 15', 'Overworld', 'Found near diamonds. Iron pickaxe or better.'],
  ['Lapis lazuli', 'Y 0', 'Range -64 to 64', 'Overworld', 'Stone pickaxe or better.'],
  ['Gold', 'Y -16', 'Range -64 to 32', 'Overworld', 'Badlands biomes have lots of gold higher up.'],
  ['Iron', 'Y 16', 'Range -64 to 320', 'Overworld', 'Also plentiful at Y 232 in mountains.'],
  ['Copper', 'Y 48', 'Range -16 to 112', 'Overworld', 'Common in dripstone caves.'],
  ['Coal', 'Y 96', 'Range 0 to 320', 'Overworld', 'Very common. Easy to find on cave walls.'],
  ['Emerald', 'Y 232', 'Range -16 to 320', 'Overworld', 'Only in mountain biomes, one ore at a time. Villager trades are easier.'],
  ['Ancient debris', 'Y 15', 'Range 8 to 22', 'Nether', 'For netherite. Beds explode in the Nether, which is a fast way to uncover debris.'],
  ['Nether gold and quartz', 'Y 10 to 117', 'Anywhere in the Nether', 'Nether', 'Plentiful and found on cave walls.'],
];

const TRADE = [
  ['Cure a zombie villager', 'Hit it with a splash potion of weakness, then feed it a golden apple. A cured villager gives you big, lasting discounts. Curing the same villager again lowers the prices further, up to a limit.'],
  ['Get the book you want', 'Place a lectern next to a villager with no job. Check the first enchanted book it offers before trading. If you do not want it, break the lectern and place it again until the book is right. Once you trade with the villager its offers are locked in.'],
  ['Books worth buying', 'Mending, Unbreaking III, Efficiency V, Protection IV, Sharpness V, Fortune III. Prices go up with the level, so cure the villager first.'],
  ['Easy emeralds', 'Farmers buy crops (wheat, carrots, potatoes, beetroot, pumpkins, melons). Fishermen, shepherds, fletchers and cartographers each buy things you can farm cheaply.'],
  ['Clerics', 'Sell ender pearls, lapis lazuli, redstone, glowstone and bottles o\' enchanting.'],
  ['Keep villagers healthy', 'Each villager needs its own workstation and bed, and restocks its trades when it uses the workstation. Protect them from zombies and keep them out of the open.'],
  ['Hero of the Village', 'Win a raid and every villager in the village gives you a discount for a while.'],
  ['Wandering trader', 'Sometimes arrives with two llamas. Sells saplings, dyes, flowers and other rare blocks for emeralds.'],
];

const back = (href, label) => `<a class="back" href="${href}">${H.svg(H.ICON.back, 18, 2)} ${label}</a>`;
const item = (href, t, s, pill) => `<a class="item" href="${href}"><span class="col" style="flex:1;min-width:0"><span class="t">${H.esc(t)}</span>${s ? `<span class="s">${H.esc(s)}</span>` : ''}</span>${pill ? `<span class="pill ${pill[1]}">${H.esc(pill[0])}</span>` : ''}${H.svg(H.ICON.chev, 20, 2)}</a>`;

function enchList() {
  const groups = [...new Set(FLAT.map(x => x.g))];
  return { html: `${back('#/games', 'Games')}<h1>Enchanting guide</h1>
    <div class="card"><span class="note">The cheapest way to put several enchantments on one item using an anvil. Books are combined with each other first, then added to the item, so the cost stays low and never reaches "Too expensive" (40 levels). Java Edition.</span></div>
    ${groups.map(g => `<div class="col" style="gap:6px"><h2>${H.esc(g)}</h2><div class="list">${FLAT.map((x, i) => [x, i]).filter(([x]) => x.g === g).map(([x, i]) => item('#/mc/ench/' + i, x.n, x.ench.length + ' enchantments, ' + x.steps.length + ' anvil steps', [x.total + ' levels', x.max >= 30 ? 'amber' : 'green'])).join('')}</div></div>`).join('')}` };
}

function enchView(i) {
  const x = FLAT[+i]; if (!x) return { html: '<h1>Not found</h1>' + back('#/mc/ench', 'Enchanting guide') };
  return { html: `${back('#/mc/ench', 'Enchanting guide')}<h1>${H.esc(x.n)}</h1>
    <div class="card"><span class="sub">Total cost</span><span class="big">${x.total} levels</span><span class="sub">Most expensive single step: ${x.max} levels</span></div>
    <div class="col" style="gap:8px"><h2>Enchantments</h2><div class="chips" style="flex-wrap:wrap">${x.ench.map(e => `<span class="pill">${H.esc(e)}</span>`).join('')}</div></div>
    <div class="col" style="gap:8px"><h2>Do it in this order</h2><div class="list">${x.steps.map((s, n) => `<div class="item" style="align-items:flex-start"><span class="col" style="flex:1;min-width:0;gap:4px"><span class="s">Step ${n + 1}. Anvil, left then right:</span><span class="t">${H.esc(cap(s[0]))}</span><span class="t">+ ${H.esc(s[1])}</span></span><span class="pill ${s[2] >= 30 ? 'amber' : 'green'}">${s[2]} levels</span></div>`).join('')}</div></div>
    <span class="note">Put the first thing in the left slot and the second in the right. "(A + B) book" means the book you made in an earlier step. Collect the levels for the most expensive step before you start.</span>` };
}
const cap = s => s[0].toUpperCase() + s.slice(1);

function ores() {
  return { html: `${back('#/games', 'Games')}<h1>Ores and levels</h1>
    <div class="card"><span class="note">The "best" level is where the ore is most common. Java Edition 1.21, Bedrock is very close. Press F3 to see your Y level.</span></div>
    <div class="list">${ORES.map(o => `<div class="item" style="align-items:flex-start"><span class="col" style="flex:1;min-width:0;gap:3px"><span class="t">${H.esc(o[0])}</span><span class="s">${H.esc(o[2])}, ${H.esc(o[3])}</span><span class="s">${H.esc(o[4])}</span></span><span class="pill green">${H.esc(o[1])}</span></div>`).join('')}</div>` };
}

function trade() {
  return { html: `${back('#/games', 'Games')}<h1>Trading tips</h1>
    ${TRADE.map(t => `<div class="card"><h2>${H.esc(t[0])}</h2><span class="note">${H.esc(t[1])}</span></div>`).join('')}` };
}

export async function screen(a, b) {
  switch (a) {
    case 'ench': return b === undefined || b === '' ? enchList() : enchView(b);
    case 'ores': return ores();
    case 'trade': return trade();
    default: return { html: '<h1>Not found</h1>' };
  }
}
