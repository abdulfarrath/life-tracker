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

const DYES = [
  ['White', '#F2F2F2', 'Bone meal, or lily of the valley'],
  ['Light gray', '#9D9D97', 'Azure bluet, oxeye daisy or white tulip. Or gray + white, or black + 2 white'],
  ['Gray', '#474F52', 'Black + white'],
  ['Black', '#1D1D21', 'Ink sac, or wither rose'],
  ['Brown', '#835432', 'Cocoa beans'],
  ['Red', '#B02E26', 'Poppy, red tulip, rose bush or beetroot'],
  ['Orange', '#F9801D', 'Orange tulip or torchflower. Or red + yellow'],
  ['Yellow', '#FED83D', 'Dandelion or sunflower'],
  ['Lime', '#80C71F', 'Green + white'],
  ['Green', '#5E7C16', 'Smelt a cactus in a furnace'],
  ['Cyan', '#169C9C', 'Blue + green'],
  ['Light blue', '#3AB3DA', 'Blue orchid. Or blue + white'],
  ['Blue', '#3C44AA', 'Lapis lazuli, or cornflower'],
  ['Purple', '#8932B8', 'Blue + red'],
  ['Magenta', '#C74EBD', 'Allium or lilac. Or pink + purple, or red + blue + pink'],
  ['Pink', '#F38BAA', 'Pink tulip or peony. Or red + white'],
];

const DISCS = [
  ['13', 'Chests in dungeons, ancient cities and woodland mansions. Or a creeper killed by a skeleton'],
  ['Cat', 'Same chests as 13. Or a creeper killed by a skeleton'],
  ['Blocks', 'Creeper killed by a skeleton or stray'],
  ['Chirp', 'Creeper killed by a skeleton or stray'],
  ['Far', 'Creeper killed by a skeleton or stray'],
  ['Mall', 'Creeper killed by a skeleton or stray'],
  ['Mellohi', 'Creeper killed by a skeleton or stray (Bedrock: also buried treasure)'],
  ['Stal', 'Creeper killed by a skeleton or stray'],
  ['Strad', 'Creeper killed by a skeleton or stray'],
  ['Ward', 'Creeper killed by a skeleton or stray'],
  ['11', 'Creeper killed by a skeleton or stray'],
  ['Wait', 'Creeper killed by a skeleton or stray (Bedrock: also buried treasure)'],
  ['Otherside', 'Chests in dungeons, ancient cities and strongholds'],
  ['5', 'Find 9 disc fragments in ancient city chests, then craft them together'],
  ['Pigstep', 'Bastion remnant chests in the Nether'],
  ['Relic', 'Brush suspicious gravel in trail ruins'],
  ['Precipice', 'Vaults in trial chambers'],
  ['Creator', 'Ominous vaults in trial chambers'],
  ['Creator (Music Box)', 'Break decorated pots in trial chamber corridors, a very low chance'],
  ['Tears', 'Newer disc: reflect a ghast fireball back at the ghast. Check in game'],
  ['Lava Chicken', 'Newer disc: kill a chicken jockey rider before its chicken. Check in game'],
  ['Bounce', 'Newer disc: sulfur caves mineshaft chests. Check in game'],
  ['Flurry', 'Newer disc: igloo chests. Check in game'],
];

// [name, hunger points, saturation, how to get or make it, group]
const FOOD = [
  ['Cooked porkchop', 8, 12.8, 'Cook a raw porkchop in a furnace, smoker or campfire', 'Meat and fish'],
  ['Steak', 8, 12.8, 'Cook raw beef', 'Meat and fish'],
  ['Cooked mutton', 6, 9.6, 'Cook raw mutton', 'Meat and fish'],
  ['Cooked salmon', 6, 9.6, 'Cook raw salmon', 'Meat and fish'],
  ['Cooked chicken', 6, 7.2, 'Cook raw chicken', 'Meat and fish'],
  ['Cooked rabbit', 5, 6, 'Cook raw rabbit', 'Meat and fish'],
  ['Cooked cod', 5, 6, 'Cook raw cod', 'Meat and fish'],
  ['Raw beef', 3, 1.8, 'Eat as is. Cooking it is much better', 'Meat and fish'],
  ['Raw porkchop', 3, 1.8, 'Eat as is. Cooking it is much better', 'Meat and fish'],
  ['Raw rabbit', 3, 1.8, 'Eat as is. Cooking it is much better', 'Meat and fish'],
  ['Raw mutton', 2, 1.2, 'Eat as is. Cooking it is much better', 'Meat and fish'],
  ['Raw chicken', 2, 1.2, 'Can give the Hunger effect. Cook it first', 'Meat and fish'],
  ['Raw salmon', 2, 0.4, 'Eat as is. Cooking it is much better', 'Meat and fish'],
  ['Raw cod', 2, 0.4, 'Eat as is. Cooking it is much better', 'Meat and fish'],
  ['Tropical fish', 1, 0.2, 'Eat as is', 'Meat and fish'],
  ['Pufferfish', 1, 0.2, 'Poisons you. Do not eat it', 'Meat and fish'],
  ['Rotten flesh', 4, 0.8, 'Zombie drop. Can give the Hunger effect', 'Meat and fish'],
  ['Spider eye', 2, 3.2, 'Spider drop. Poisons you', 'Meat and fish'],
  ['Golden carrot', 6, 14.4, 'Craft a carrot surrounded by 8 gold nuggets. The best food for staying full', 'Farm foods'],
  ['Baked potato', 5, 6, 'Cook a potato in a furnace, smoker or campfire', 'Farm foods'],
  ['Carrot', 3, 3.6, 'Eat as is. Farm it', 'Farm foods'],
  ['Apple', 4, 2.4, 'Eat as is. Drops from oak and dark oak leaves', 'Farm foods'],
  ['Melon slice', 2, 1.2, 'Eat as is. Break a melon block', 'Farm foods'],
  ['Sweet berries', 2, 0.4, 'Eat as is. Found in taigas', 'Farm foods'],
  ['Glow berries', 2, 0.4, 'Eat as is. Hang in lush caves', 'Farm foods'],
  ['Beetroot', 1, 1.2, 'Eat as is. Farm it', 'Farm foods'],
  ['Potato', 1, 0.6, 'Eat as is. Cook it instead', 'Farm foods'],
  ['Poisonous potato', 2, 1.2, 'Sometimes found when harvesting potatoes. Can poison you', 'Farm foods'],
  ['Dried kelp', 1, 0.6, 'Smelt kelp in a furnace, smoker or campfire. Quick to eat', 'Farm foods'],
  ['Rabbit stew', 10, 12, 'Craft: cooked rabbit, carrot, baked potato, a mushroom and a bowl', 'Cooked and crafted'],
  ['Pumpkin pie', 8, 4.8, 'Craft: pumpkin, sugar and an egg', 'Cooked and crafted'],
  ['Bread', 5, 6, 'Craft: 3 wheat in a row', 'Cooked and crafted'],
  ['Beetroot soup', 6, 7.2, 'Craft: 6 beetroot and a bowl', 'Cooked and crafted'],
  ['Mushroom stew', 6, 7.2, 'Craft: a red mushroom, a brown mushroom and a bowl', 'Cooked and crafted'],
  ['Suspicious stew', 6, 7.2, 'Craft: red mushroom, brown mushroom, a flower and a bowl. The flower decides the effect', 'Cooked and crafted'],
  ['Honey bottle', 6, 1.2, 'Use a glass bottle on a bee nest, or craft 1 honey block and 4 bottles', 'Cooked and crafted'],
  ['Cookie', 2, 0.4, 'Craft: 2 wheat and 1 cocoa beans (makes 8)', 'Cooked and crafted'],
  ['Cake (per slice)', 2, 0.4, 'Craft: 3 milk buckets, 2 sugar, 1 egg and 3 wheat. A cake has 7 slices', 'Cooked and crafted'],
  ['Golden apple', 4, 9.6, 'Craft an apple surrounded by 8 gold ingots. Gives regeneration and absorption', 'Special'],
  ['Enchanted golden apple', 4, 9.6, 'Cannot be crafted. Only found in some loot chests', 'Special'],
  ['Chorus fruit', 4, 2.4, 'Grows in the End. Teleports you a short way', 'Special'],
];

const tile = (e, bg) => `<span class="mct" style="background:${bg || '#ffffff14'}">${e}</span>`;
const ORECOL = { Diamond: '#4EE3E0', Redstone: '#E23B3B', 'Lapis lazuli': '#2E55C9', Gold: '#F5C542', Iron: '#D9B79A', Copper: '#D9824A', Coal: '#2B2B2B', Emerald: '#33C46B', 'Ancient debris': '#7A4B3A', 'Nether gold and quartz': '#EDE6D8' };
const oreTile = n => { const c = ORECOL[n] || '#999', d = [[9, 10], [20, 8], [14, 19], [25, 21], [7, 24]]; return `<svg class="mct" viewBox="0 0 34 34" width="38" height="38"><rect width="34" height="34" rx="9" fill="${n === 'Ancient debris' || n.startsWith('Nether') ? '#5A2E2E' : '#6B6B6B'}"/>${d.map(p => `<rect x="${p[0]}" y="${p[1]}" width="6" height="6" rx="1.5" fill="${c}"/>`).join('')}</svg>`; };
const discTile = i => { const h = (i * 47) % 360; return `<svg class="mct" viewBox="0 0 34 34" width="38" height="38"><rect width="34" height="34" rx="9" fill="#ffffff10"/><circle cx="17" cy="17" r="13" fill="hsl(${h},55%,35%)"/><circle cx="17" cy="17" r="9" fill="none" stroke="#ffffff30" stroke-width="1"/><circle cx="17" cy="17" r="5" fill="hsl(${h},70%,65%)"/><circle cx="17" cy="17" r="1.6" fill="#111"/></svg>`; };
const ENIC = { Sword: '\u{1F5E1}\uFE0F', Axe: '\u{1FA93}', Bow: '\u{1F3F9}', Crossbow: '\u{1F3F9}', Trident: '\u{1F531}', Helmet: '\u{1FA96}', Chestplate: '\u{1F6E1}\uFE0F', Leggings: '\u{1F456}', Boots: '\u{1F462}', 'Pickaxe (Fortune)': '\u26CF\uFE0F', 'Pickaxe (Silk Touch)': '\u26CF\uFE0F', Shovel: '\u{1F6E0}\uFE0F', Hoe: '\u{1F33E}', 'Fishing rod': '\u{1F3A3}' };
const FIC = { 'Cooked porkchop': '\u{1F356}', Steak: '\u{1F969}', 'Cooked mutton': '\u{1F356}', 'Cooked salmon': '\u{1F363}', 'Cooked chicken': '\u{1F357}', 'Cooked rabbit': '\u{1F356}', 'Cooked cod': '\u{1F41F}', 'Raw beef': '\u{1F969}', 'Raw porkchop': '\u{1F953}', 'Raw rabbit': '\u{1F407}', 'Raw mutton': '\u{1F356}', 'Raw chicken': '\u{1F357}', 'Raw salmon': '\u{1F41F}', 'Raw cod': '\u{1F41F}', 'Tropical fish': '\u{1F420}', Pufferfish: '\u{1F421}', 'Rotten flesh': '\u{1F9DF}', 'Spider eye': '\u{1F577}\uFE0F', 'Golden carrot': '\u{1F955}', 'Baked potato': '\u{1F954}', Carrot: '\u{1F955}', Apple: '\u{1F34E}', 'Melon slice': '\u{1F349}', 'Sweet berries': '\u{1FAD0}', 'Glow berries': '\u{1F352}', Beetroot: '\u{1F96C}', Potato: '\u{1F954}', 'Poisonous potato': '\u{1F954}', 'Dried kelp': '\u{1F33F}', 'Rabbit stew': '\u{1F372}', 'Pumpkin pie': '\u{1F967}', Bread: '\u{1F35E}', 'Beetroot soup': '\u{1F963}', 'Mushroom stew': '\u{1F344}', 'Suspicious stew': '\u{1F372}', 'Honey bottle': '\u{1F36F}', Cookie: '\u{1F36A}', 'Cake (per slice)': '\u{1F370}', 'Golden apple': '\u{1F34F}', 'Enchanted golden apple': '\u2728', 'Chorus fruit': '\u{1F347}' };
const TIC = ['\u{1F9DF}', '\u{1F4D6}', '\u{1F4DA}', '\u{1F48E}', '\u26EA', '\u2764\uFE0F', '\u{1F3C6}', '\u{1F999}'];

const back = (href, label) => `<a class="back" href="${href}">${H.svg(H.ICON.back, 18, 2)} ${label}</a>`;
const item = (href, t, s, pill, ic) => `<a class="item" href="${href}">${ic || ''}<span class="col" style="flex:1;min-width:0"><span class="t">${H.esc(t)}</span>${s ? `<span class="s">${H.esc(s)}</span>` : ''}</span>${pill ? `<span class="pill ${pill[1]}">${H.esc(pill[0])}</span>` : ''}${H.svg(H.ICON.chev, 20, 2)}</a>`;

function enchList() {
  const groups = [...new Set(FLAT.map(x => x.g))];
  return { html: `${back('#/games', 'Games')}<h1>Enchanting guide</h1>
    <div class="card"><span class="note">The cheapest way to put several enchantments on one item using an anvil. Books are combined with each other first, then added to the item, so the cost stays low and never reaches "Too expensive" (40 levels). Java Edition.</span></div>
    ${groups.map(g => `<div class="col" style="gap:6px"><h2>${H.esc(g)}</h2><div class="list">${FLAT.map((x, i) => [x, i]).filter(([x]) => x.g === g).map(([x, i]) => item('#/mc/ench/' + i, x.n, x.ench.length + ' enchantments, ' + x.steps.length + ' anvil steps', [x.total + ' levels', x.max >= 30 ? 'amber' : 'green'], tile(ENIC[x.n] || '\u2728'))).join('')}</div></div>`).join('')}` };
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
    <div class="list">${ORES.map(o => `<div class="item" style="align-items:flex-start">${oreTile(o[0])}<span class="col" style="flex:1;min-width:0;gap:3px"><span class="t">${H.esc(o[0])}</span><span class="s">${H.esc(o[2])}, ${H.esc(o[3])}</span><span class="s">${H.esc(o[4])}</span></span><span class="pill green">${H.esc(o[1])}</span></div>`).join('')}</div>` };
}

function trade() {
  return { html: `${back('#/games', 'Games')}<h1>Trading tips</h1>
    ${TRADE.map((t, i) => `<div class="card"><div class="row" style="gap:10px;align-items:center">${tile(TIC[i % TIC.length])}<h2>${H.esc(t[0])}</h2></div><span class="note">${H.esc(t[1])}</span></div>`).join('')}` };
}

const toggle = async (key, name) => { const l = await H.db.getSetting(key, []); const i = l.indexOf(name); if (i >= 0) l.splice(i, 1); else l.push(name); await H.db.setSetting(key, l); };

function dyes() {
  return { html: `${back('#/games', 'Games')}<h1>Dyes</h1>
    <div class="card"><span class="note">Dye wool, beds, banners, glass, concrete, terracotta, leather armour and sheep. Dyes can also be bought from villagers.</span></div>
    <div class="list">${DYES.map(d => `<div class="item" style="align-items:flex-start"><span style="flex:none;width:34px;height:34px;border-radius:10px;background:${d[1]};border:1px solid #ffffff33"></span><span class="col" style="flex:1;min-width:0;gap:3px"><span class="t">${d[0]}</span><span class="s">${H.esc(d[2])}</span></span></div>`).join('')}</div>` };
}

async function discs() {
  const got = await H.db.getSetting('mcDiscs', []);
  return { html: `${back('#/games', 'Games')}<h1>Music discs</h1>
    <div class="card"><span class="sub">Collected</span><span class="big">${got.length} of ${DISCS.length}</span><span class="note">Tick each disc as you find it. Play them in a jukebox. The last four are newer discs and the details may change, so check them in the game.</span></div>
    <div class="list" id="dl">${DISCS.map((d, i) => `<label class="item" style="align-items:flex-start;cursor:pointer"><input type="checkbox" data-d="${H.esc(d[0])}" ${got.includes(d[0]) ? 'checked' : ''} style="flex:none;width:22px;height:22px;margin-top:2px">${discTile(i)}<span class="col" style="flex:1;min-width:0;gap:3px"><span class="t">${H.esc(d[0])}</span><span class="s">${H.esc(d[1])}</span></span></label>`).join('')}</div>`,
  bind(root) { root.querySelector('#dl').addEventListener('change', async e => { const c = e.target.closest('[data-d]'); if (!c) return; await toggle('mcDiscs', c.dataset.d); const n = (await H.db.getSetting('mcDiscs', [])).length; root.querySelector('.big').textContent = n + ' of ' + DISCS.length; }); } };
}

function food() {
  const groups = [...new Set(FOOD.map(f => f[4]))];
  return { html: `${back('#/games', 'Games')}<h1>Food and hunger</h1>
    <div class="card"><span class="note">Hunger points: 2 points fill one drumstick, and the bar has 10. Saturation is the hidden store that keeps you full for longer, so a high saturation means you eat less often. Java Edition.</span></div>
    ${groups.map(g => `<div class="col" style="gap:6px"><h2>${H.esc(g)}</h2><div class="list">${FOOD.filter(f => f[4] === g).map(f => `<div class="item" style="align-items:flex-start">${tile(FIC[f[0]] || '\u{1F37D}\uFE0F')}<span class="col" style="flex:1;min-width:0;gap:3px"><span class="t">${H.esc(f[0])}</span><span class="s">${H.esc(f[3])}</span><span class="s">Saturation ${f[2]}</span></span><span class="pill ${f[1] >= 8 ? 'green' : f[1] >= 5 ? '' : 'amber'}" style="flex:none">${f[1]} hunger</span></div>`).join('')}</div></div>`).join('')}` };
}

async function spawn() {
  const n = (await H.db.getAll('records')).filter(r => r.mod === 'mcspawner').length;
  return { html: `${back('#/games', 'Games')}<h1>Disabling spawners</h1>
    <a class="btn" href="#/m/mcspawner">Your pictures and notes${n ? ' (' + n + ')' : ''}</a>
    <div class="card"><div class="row" style="gap:10px;align-items:center">${tile('\u2699\uFE0F')}<h2>How it works (Java Edition)</h2></div><span class="note">A spawner places mobs in a 9 x 3 x 9 area around it. Stop that area from working and it stops spawning. Bedrock uses a slightly different shape, about 4 blocks out, so check your version.</span></div>
    <div class="card"><div class="row" style="gap:10px;align-items:center">${tile('\u{1F52E}')}<h2>Dark spawners (zombie, skeleton, spider)</h2></div><span class="note">These spawn in the dark. A torch placed next to the spawner usually lights the whole area and switches it off. Check it in your version.</span></div>
    <div class="card"><div class="row" style="gap:10px;align-items:center">${tile('\u{1F525}')}<h2>Blaze and silverfish</h2></div><span class="note">These need a brighter area, light level 12 or more, so one torch is not enough. Use several full-brightness light blocks around it, a close grid of torches on the spawner's level, or lava placed above it.</span></div>
    <div class="card"><div class="row" style="gap:10px;align-items:center">${tile('\u{1F9F1}')}<h2>Fill the space</h2></div><span class="note">Mobs need room to spawn. Filling the area with solid blocks stops any spawner. For a magma cube spawner, which ignores light, this is the main way.</span></div>
    <span class="note">Add your own pictures and notes with the button above, for example a screenshot of the torch layout that worked.</span>` };
}

async function tips() {
  const n = (await H.db.getAll('records')).filter(r => r.mod === 'mcworlds').length;
  return { html: `${back('#/games', 'Games')}<h1>World tips</h1>
    <div class="card"><h2>Tips</h2><ul class="mctl">
      <li>To view your co-ordinates, press the F3 key. Make sure reduced debug info is off in Options, Chat Settings.</li>
      <li>Chunk borders = F3 + G</li>
      <li>Add a hay bale underneath a campfire to make smoke signals.</li>
      <li>Search for a chunk in your world:<ul><li>Type /seed in chat to get your seed.</li><li>Open <a class="link" href="https://www.chunkbase.com/apps/" target="_blank" rel="noopener">chunkbase.com/apps</a> and enter the seed.</li></ul></li></ul></div>
    <div class="card"><h2>Change the picture on the Select World screen</h2><ol class="mctl">
      <li>Create or download a png image of size 64 x 64.</li><li>Rename the png file to icon.png.</li><li>Open Minecraft.</li><li>Select the world and click the Edit button.</li><li>Click the Open World Folder button.</li><li>Replace the icon.png file with the one from step 1.</li></ol></div>
    <a class="btn" href="#/m/mcworlds">Your world pictures and seeds${n ? ' (' + n + ')' : ''}</a>` };
}

export async function screen(a, b) {
  switch (a) {
    case 'ench': return b === undefined || b === '' ? enchList() : enchView(b);
    case 'ores': return ores();
    case 'trade': return trade();
    case 'dyes': return dyes();
    case 'discs': return discs();
    case 'food': return food();
    case 'spawn': return spawn();
    case 'tips': return tips();
    default: return { html: '<h1>Not found</h1>' };
  }
}
