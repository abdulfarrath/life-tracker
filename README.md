# Life Tracker

A personal app for your phone, written in plain HTML, CSS and JavaScript. There is no build step and nothing to install. Open this folder in Visual Studio Code to read or edit it.

All data stays on the phone, in the browser's storage. Nothing is sent anywhere. Back up regularly (see Backup below).

## What is in the app

Bottom bar: Home, Spend, Cars, Games, More.

All dates are typed and shown as dd/MM/yyyy (for example 06/12/2026). Type the digits and the slashes appear, or tap the calendar button next to a date box. Dates in the import templates can be written the same way.

**Home**
- This month's spending against your budget, the top category and an Add expense button.
- **Needs attention** (only when something is due): a car licence disc expiring within 30 days, a car service due within 30 days, a tank job due within 3 days or overdue, a school important date in the next 14 days, and a reminder when the last water reading is 4 weeks old or more. Tap an item to open it.
- Shortcut tiles to Grades, Cars, Aquariums, Warranties, Water readings and Emergency numbers.
- The latest expenses, and a reminder when your last backup is over 2 weeks old.

**More** is grouped as Spending (monthly budget, budget month, categories, stores), Your sections (A to Z; Food and Aquariums open a page with their lists; Cars and Games are on the bottom bar) and Data and privacy (import, backup, lock).

**Spend**
- Add an expense: amount first, then your most used stores, a remembered category per store, the date (it remembers the last date you used for 2 hours), an optional note and a receipt photo.
- A store's default category is the one you set with "Make X the default for Store", otherwise the one used most for that store.
- Categories: pick from your most used, or tap "+ More or new" to search all of them or type a new one. More > Categories lets you add, rename (this also updates old expenses) and remove them.
- Expenses screen: dropdowns for Period, Store and Category, with totals and a per-store breakdown. Tap an entry to edit or delete it.
- Stores: More > Stores lists every store with its expense count and total. Add a store before you use it, rename one (rename it to another store's name to merge them, and all its expenses move across), set its default category, or remove it when it has no expenses.
- Budget month: More > Budget month. Set your usual pay day, and change the dates of a single month if pay came early or late. Home and the Expenses periods follow your budget month.
- Home shows the budget month's spend, what is left and the days to go.

**More > Your sections**
- **Grades**: children, then school terms. Each term has a grade (RR, R, 1 to 12), start and end dates, class teachers (one per line), teacher comments, days absent, and "marks are given as" (a percentage, a level out of 7 or a level out of 5). Each term has subjects, and each subject has components (like Phonics) or assessments (tests, exams with dates and categories). The mark on the term report is the main subject mark, and the average of the components is shown beside it. Term and subject averages are rounded up (5.4 becomes 6). A category filter shows marks for one category only. Important dates per term (tests, camps, absences with the reason) show "In N days" when close. One report photo or PDF is kept per grade and year, because the latest report shows all the terms. Add it from any term's Report section.
- **Warranties** (was called Appliances; all your existing entries are kept): list anything that has a warranty, not just appliances. Fields: item, brand, model, serial number, store, date bought, price, warranty months, payment receipt and manual (photo or PDF). The list shows whether each is still under warranty.
- **Emergency numbers**: grouped, with a call button.
- **Software**: licence keys (hidden until you tap Show, with a Copy button).
- **Water readings**: meter readings, usage between readings, and a graph of the last 12 (Used or Per day).
- **DB board**: breakers per board, with number, what it is for, rating, type and room.
- **Windows**: window sizes per room (mm), blind type, colour or brand, and curtain type. The window name is only needed when a room has more than one window.
- **Computers**: one row per component, grouped by computer.

- **Cars** (bottom bar, opens a page with three lists)
- **Cars list**: your cars with make, model, year, colour, registration, VIN, engine number, insurance and a photo of the licence disc, plus a photo of the fuse box and a photo of the fuse breakdown (what each fuse is for). The licence expiry shows green, amber (within 30 days) or red (expired). When it is amber or red a Renewed button appears on the list: tap it and confirm, and the expiry moves forward one year. The edit screen has the same option.
- **Car services and repairs**: per car, newest first. Date, odometer, what was done, workshop, invoice number, invoice items (one line each for parts, labour and sundries, with amounts including VAT), total price (filled from the items if left empty), next service due (date and km) and an invoice photo or PDF. The car name suggests the cars you saved, and is filled in for you when you only have one car.
- **Car parts**: parts fitted per car (tyres, battery, filters...) with brand and part number, date fitted, odometer, where it was bought, price and warranty months.
- **Licence keys** (Software, and any other secret box): the key box now wraps and grows so the whole key is visible at once, with no scrolling sideways. It is still hidden as dots until you tap Show; Copy copies the full key.
- **Electricity units** (More, Family and home): an NMBM prepaid calculator using the inclining block tariff. *Rand to units*: type what you will spend and see the units you get in each block, with the total and the average price. *Units to rand*: type the units you want and see the cost per block and the total. "Units already bought this month" makes the blocks start from where you are (the blocks restart every month). The built-in tariff is the reinstated 2026/27 domestic prepaid inclining block tariff as reported after NERSA's September 2026 approval: first 300 kWh R3.36, 301 to 500 kWh R3.98, above 500 kWh R4.41, treated as VAT-inclusive with no fixed charge. Units are shown to 1 decimal place. Under each result an **Add R... to spend** button saves the purchase as an expense (store "Electricity (prepaid)" unless you set another in the "Store used when you add a purchase to Spend" box on the calculator, today's date, the category that store used before, otherwise Home) with a note listing the total units and each block's units, rate and rand value. You can edit it later in Spend. **Check or update tariffs** opens two Google searches (the municipality's tariff page and the block tariff); the phone cannot read the municipality site by itself, so you type the new block rates, VAT setting and fixed charge in (they change every 1 July). Your tariff is saved in the backup.
- **Games**: the Guides tab is gone. Collection and Minecraft are the two tabs, and all the guides (spawners, dyes, enchanting, food, music discs, ores, trading, world tips) now sit under a Guides heading on the Minecraft tab, below your builds, trades and world pictures.
- **Recipes picture**: the Photo box now accepts pictures only (the same picker as the other screens), and the recipe form has **Google Images** and **Find a recipe** buttons that search for the recipe name. PDFs now have their own **Recipe PDF** box. Recipes you saved earlier keep their file.
- **Back to top arrow**: a round arrow button appears at the bottom right once you have scrolled down a long screen; tap it to scroll back to the top.
- **Recipes grouped by source**: the recipe list is grouped by *Where it came from*. A web link shows as its site name (for example a link to www.example.com groups under example.com), recipes with nothing filled in go under **No source** (last), and every group starts **collapsed**. Tap a group to open it; groups you open stay open when you come back from a recipe. While you are searching, all groups with matches open.
- **Car services and repairs**: all money amounts (total price and each invoice item) are rounded to 2 decimal places when you save, and shown with 2 decimals. The form has an **Add to spend** button: it adds the total price (or the invoice items added up if the price is empty) as an expense dated the same day as the service, with the **workshop** as the store and a category of the car's maintenance (an existing category that mentions the car and "maintenance", such as Polo maintenance or Astra maintenance, otherwise it creates "<car> maintenance"). There is no note. After it is added the button changes to "Added to spend (R ...)" so it cannot be added twice.
- **MC Tracker** (Medical): a private cycle tracker made for trying to conceive, used with your wife's agreement. It has its own password (at least 6 characters, separate from the app lock) and everything in it is **encrypted** with that password, including inside backup files. **If the password is forgotten the data cannot be recovered.** It locks by itself after 5 minutes without use and when you leave the app; *Lock and settings* has Lock now, Change password and Erase. Log **Period started** (first day of bleeding) and **Observations** (date, cervical fluid from Dry to Egg white, and a free note). The Today tab shows the cycle day, an estimated estrogen level as a word (Low, Rising, At its peak, Dropping fast, Moderate, Falling) with a curve, the fertile window, the peak (wettest) days, estimated ovulation, the next expected period and the wettest observation this cycle. The Medical screen only shows the neutral name "MC Tracker" with the word Private. You do not need any old period dates: observations alone work. A **positive LH test** (best), otherwise the **wettest fluid you logged** (watery or egg white, ignored in the first 7 days after a period) sets ovulation at the next day, the fertile window 5 days before to 1 day after, and the next period 14 days later. With period dates, those win over the plain calendar average. Observations also have an optional **LH test** result. Cycle length (when there is no observed peak) is the average of the last 6 cycles (28 days until two periods are logged); ovulation is taken as 14 days before the next period. These are estimates for planning, not lab results.
- **Back button blocked**: the phone's back button or back swipe no longer moves around the app or closes it; it just stays on the screen you are on. Use the back links at the top of each screen instead. To leave the app, use the home gesture or the recent apps button. (If you ever want the normal back button again, remove the small script at the top of index.html.)
- **Pictures on the House screen**: each paint line has a thumbnail of its colour. On the paint form, tap **Find this colour on Google Images** (it searches the colour name, brand and code), press and hold a picture in Google, save it, then choose it under *Photo or colour swatch*. Paint without a picture shows a small paint-tin icon. Every window line has a soft, cloudy blue window icon.
- **House rooms start collapsed**: every room card is folded when you open House. Tap a room to expand it. The room you were last working in (you opened it, or added or edited something in it) stays expanded when you come back from the edit screen, until the app is closed.
- **Public holidays and leave days**: on a day covered by a full-day public holiday or leave, the Work today card, the Home card and the day screen no longer say hours are required. They show the kind (for example "Public holiday, nothing required today"), and if you clock in anyway they show what you worked. The month totals are unchanged.
- **Salary increases** (Work, ⋯ menu): enter your starting salary once (Rand, monthly or annual, optional start year), then add each increase with its year and percentage. The app works out the new salary after every increase (each step rounded to the cent) and shows your current salary, the total growth and the history grouped by year, with the before amount and the rand increase on each line. You can add more than one increase in a year; the optional "effective from" date keeps them in order (otherwise they follow the order you added them). Changing the starting salary recalculates everything. Backups include it.
- **Leave numbers** (Leave screen, Work tab, Home): leave balances and days are shown rounded to 4 decimal places (trailing zeros are dropped, so 37.84 stays 37.84 and a third of a day shows as 0.3333). The calculation itself is unchanged.
- **House** (More): one screen, one card per room or area (Outside first). Everything is captured from here; there are no separate Paint or Windows lists any more. Type a room or area at the top (suggestions included) and tap **+ Paint** or **+ Window**, or use the **+ Paint** and **+ Window** buttons inside a room's card, which fill in the room for you. Paint: what was painted (Walls, Feature wall, Ceiling, Skirting, Doors, Roof, Boundary wall, Outbuilding and more), an optional "which one" (for example the wall behind the bed), colour name, brand, colour code, finish, coats, litres, date, store, price, photo or swatch and notes. Add one entry per colour, so a wall can have several. Windows: size, blind and curtain details. Tap any line in a room to edit or delete it; saving returns you to House. Old windows you already captured appear under their rooms.
- **Known issues** (Cars): a note per car of something wrong (for example a rattle or a warning light), the date you noticed it, and a status of Open or Repaired. Issues are grouped by car and sorted A to Z, one line each with an amber Open or green Repaired tag. Open an issue and tap **Mark as repaired today** (then Save), or change the status and the optional repaired date yourself, and add notes on what was done. A Show filter lists All, Not repaired or Repaired.
- **Pictures and badges on lists:** each car has a **Logo or photo of the car** (pick it from your phone, for example a logo you saved from Google Images) that shows as a small thumbnail next to the car. A car with no picture shows a round coloured badge with the first letter of its name, and so does a note with no picture (a note with a picture still shows its first picture).

**Food** (More > Food)
- **Recipes**: name, type (grouped by type), serves, time, a numbered **ingredients** list and a numbered **method** list (tap + Add, or press Enter, to add the next line; Remove deletes a line), where it came from, family favourite, photo and notes.
- **Notes**: a title, date and tag, then content built from blocks: **Headings**, Level 1 to 10 (these fold up in the viewer like a tree), **Text**, **Code** (a box with a Copy button, good for commands and prompts), **Table** (starts as 3 x 3; use + Row, + Column, - Row, - Column, and tick or untick "First row is a heading"; wide tables scroll sideways when reading; tick **Fit columns to their contents (scroll sideways)** on a table to keep each cell on one line (new lines you type still count) and let the table grow as wide as it needs, scrolling sideways, instead of wrapping text inside narrow columns; table text is searchable; completely empty tables are dropped on save; each cell can hold several lines, press Enter inside a cell for a new line) and **Picture** (with an optional caption). Move blocks up or down, or remove them. Tap a note in the list to read it, with Open all and Close all for the headings, tap a picture to see it full size, and Edit to change it. The list shows the first picture as a thumbnail and has a search box once you have more than 4 notes. Older notes with one text box open as a Text block and their pictures as Picture blocks. Notes are in More.

**More > Aquariums** (opens a page with four lists)
- **Aquarium tanks**: name, water type, litres, date set up, where it stands, filter, heater, light, decor and a photo.
- **Tank maintenance**: water changes (with the percentage), filter cleans and so on, with an optional next due date. The badge turns amber 3 days before and red when overdue.
- **Fish and plants**: per tank, with the type (fish, plant, invertebrate, coral), how many, status (In tank, Died, Moved, Sold), date added and date died (both optional, and the list shows how long a fish lived), price, store, photo and notes. Rows show the saved photo as a small thumbnail (the same on any list that has a photo, such as games, collectables and recipes) and the count goes at the back, for example "Neon tetra x 6". Each tank heading shows the total, for example "12 fish, 3 plants in the tank", and the tank list shows the fish count. If some of a group die, open the entry, use **Did one die?**, enter how many and the date, and the dead ones are split off into their own record. The **Water and care** section holds temperature, pH, hardness, adult size and lifespan as separate boxes. **Search Google** and **Google Images** open the results in your browser. **Look up on Wikipedia** lists matching articles with a thumbnail: tap the right one to fill in the photo, description, link and any water details it can find in the article. If you found the fish on Google instead, paste the description into About and tap **Fill the water details from the text above**, or type the details in yourself.

**Games** (bottom bar, every list is A to Z)
- **My games**: platform, status (Playing, Finished, Backlog, Wishlist), where and when bought, price, cover photo and notes.
- **Collectables**: item, set or series, how many, condition, value and a photo.
- **Minecraft builds and places**: name, world, type, dimension, X Y Z coordinates, materials, a screenshot and notes.
- **Disabling spawners**: tips for each kind of spawner, plus a list where you add your own pictures or diagrams and notes.
- **Minecraft guide** (built into the app, nothing to enter): the **Enchanting guide** gives the cheapest anvil order and the level cost of every step for swords, axes, bows, crossbows, tridents, armour, pickaxes, shovels, hoes and fishing rods, so nothing becomes "Too expensive". **Ores and levels** lists the best Y level for each ore. **Trading tips** covers villagers, books and emeralds. **Dyes** shows how to make all 16 colours. **Music discs** is a checklist of every disc and where to find it (your ticks are saved). **Food and hunger** lists what each food restores and how to craft or cook it. Every item has a small drawn icon next to it (emoji, coloured ore blocks and spinning-disc pictures; these are not the game's own textures). The values are for Java Edition 1.21 and may differ slightly on Bedrock.

All the planned sections are now built.

**More > Fingerprint and PIN lock**
Set a 4 to 6 digit PIN, then optionally add your fingerprint. The app locks when it opens and after a minute away. The lock keeps people out of the screen. It does not encrypt the stored data.

**More > Backup and restore**
One file with everything, including photos and PDFs. On the share screen choose Drive to save it to Google Drive. If no share screen opens the file downloads instead. Restore replaces everything in the app with the file's contents. Back up before changing phones or clearing browser data.

**More > Import from Excel or CSV**
Choose what you are importing, download its template, fill it in, then choose the file. A summary shows first and nothing is added until you tap Import. Importing the same file twice skips what is already saved. Rows with a problem are skipped and listed with the reason. A CSV exported from Notion also works: the app guesses the columns and you can correct them.

| Importing | Template file |
|---|---|
| Expenses | Life-Tracker-expenses-template.xlsx |
| Water readings | Life-Tracker-water-template.xlsx |
| Warranties | Life-Tracker-appliances-template.xlsx |
| Grades | Life-Tracker-grades-template.xlsx |
| DB board | Life-Tracker-dbboard-template.xlsx |
| Windows | Life-Tracker-windows-template.xlsx |
| Cars | Life-Tracker-cars-template.xlsx |
| Car services and repairs | Life-Tracker-carservices-template.xlsx |
| Car parts | Life-Tracker-carparts-template.xlsx |
| Recipes | Life-Tracker-recipes-template.xlsx |
| Aquarium tanks | Life-Tracker-tanks-template.xlsx |
| Tank maintenance | Life-Tracker-tankmaint-template.xlsx |
| Fish and plants | Life-Tracker-fish-template.xlsx |
| My games | Life-Tracker-games-template.xlsx |
| Collectables | Life-Tracker-collectables-template.xlsx |
| Minecraft builds and places | Life-Tracker-mcbuilds-template.xlsx |
| Computers | Life-Tracker-computers-template.xlsx |
| Emergency numbers | Life-Tracker-emergency-template.xlsx |
| Software | Life-Tracker-software-template.xlsx |

Car services template: one row per invoice item. Fill in the car, date, odometer, what was done, workshop and invoice number on the first row of an invoice; the rows below can leave those empty. Each row has the Item, Item type (Part, Labour or Other, or leave empty and the app guesses) and Item amount including VAT. Total price is optional and is added up from the items when empty.

Grades template: the Grades sheet has one row per subject component with a column for each term, and a row with Component = Total (or empty) is the mark for the whole subject. The optional Terms sheet adds start and end dates, class teachers (separate with a semicolon), teacher comments, days absent and marks out of. The optional Important dates sheet adds dates per term. Existing terms are never overwritten: those details are only filled in where the app has none yet. Photos, PDFs and the grade report are added in the app afterwards.

Number boxes (amounts, prices, marks) ignore spaces, and a comma is turned into a decimal point, so the keyboard cannot add a space after a ".".

**Food > Kitchen guide** (built in, nothing to enter): **Measures** (cups, spoons, ml, weights, plus a converter where you type a number and see it in every unit), **Oven temperatures**, **Cups to grams**, **Substitutions** and **Safe cooking temperatures**. A cup is 250 ml, so 1/2 cup is 125 ml.

The Overview page also shows **Last backed up** with a **Back up now** button, so you can back up without opening More. An amber note appears when the last backup is over 2 weeks old.

On the **Warranties** form, **Google Images** and **Find user manual** open Google in your browser, searching for the item, brand and model you typed. Save a picture or the manual PDF from there, then add it under **Photo of the appliance** or **Manual**. The appliance list shows the photo as a thumbnail.

**Grades rounding:** on the Grades screen, choose **Round up** (any part of a mark counts as the next whole mark, which was how it worked before) or **Normal** (.5 and above goes up, below .5 goes down). It applies to term and subject averages. Individual marks are never rounded.

## Work hours (bottom bar: Work)
Clock in and out for today from Overview or the Work tab, or open any day to type the times by hand (HH:mm). A day can have several clock ins and outs, and a note.
- **Required:** Monday to Thursday 8:30, Friday 6:00 (40 hours a week). Change them under Work rules.
- **Lunch (30 minutes):** if you clock out and back in before 15:00, that gap is your lunch. This also applies on Fridays. A gap longer than 30 minutes, or any gap after 15:00, is AWOL that you work back.
- **Lunch taken off:** 30 minutes comes off the day only if you were still at work after 13:00 (so a morning-only day like 07:08 to 12:35 shows 3:03 AWOL, not 3:33). Change the 13:00 under Work rules. No lunch is taken off on Fridays unless you switch it on.
- **Weekends:** you can clock in, and all of it counts as extra time.
- **Leave and public holidays** fill the AWOL time, from a few minutes to whole days.
- **Today in the summary:** once you have clocked in, today counts in the month summary right away (it updates as the clock runs), so you can see whether you are still short or OK to leave. The Work screen is a bottom bar tab, so it has no back link.
- **Stand by:** on the Work screen, Stand by > Add: choose the first and last day (weekends count). The month summary shows Days on stand by. It has no effect on your hours.
- **Overtime:** Work > Overtime > Add: date, start and end time (HH:mm); add one entry for each period, so a day can have several. Overtime can start at 00:00, or end at midnight (type 00:00 or 24:00). It does not change your hours and never fills AWOL. Weekdays are x1.5, Saturday the first 5 hours of the day are x1.5 and the rest x2, Sunday is x2. The month summary shows the total at x1.5 and the total at x2. Public holidays are not treated specially. The import template has an optional Overtime sheet (Date, Start, End, Note).
- **Leave screen (Work > Leave, or More > Leave):** all leave is captured here, and it still fills AWOL on the Work screen. Add leave with + (type, date or date range, whole or part days, reason). Types: Annual, Overtime leave, Unpaid annual, Sick, Family responsibility, Study, Public holiday, Other. The month by month table follows your sheet: Opening + Earned (1.75 a month) + Credit - Taken = Annual, with Overtime leave as its own pool and a Total. Set it up once under Balance set up (start year, opening annual days, monthly earned, overtime days owed to you); later years carry forward. Overtime leave is the time owed to you by work: it is not topped up, so it only goes down as you use it and shows "Used up" at 0. Use "Credit and bought leave" for extra annual days. Sick, unpaid leave and public holidays do not change the balances, and a public holiday that falls inside a leave period (for example 25/12) is not counted as a leave day. Part days count as time off divided by that day's required hours.
- **Leave types** include Unpaid annual leave (it fills the time like other leave).
- **Notes:** every day has a Note box. The note shows under the day in the month list.
- **Import history:** Work > Import work times (or More > Import > Work hours). Download the template: the Work times sheet has Date, Clock in, Clock out and an optional Notes column (one row per clock in and out, same date twice for two pairs). The Leave sheet has Type, From, To, Days (1, 0.5...) or Time off (hh:mm), and Reason. A table with Date, Type, Days and Reason imports as it is. An optional Stand by sheet has From, To and Note. Days already saved in the app are skipped, so nothing is overwritten.

## Layout (round 45)
- **Work:** Summary, Days, Extras and Leave tabs under the month. The summary is one headline plus a grid (Required, Worked, Leave, AWOL, Extra, Stand by, OT x1.5, OT x2). Add a missed day is at the top of Days. Import and Work rules are under the three dots at the top.
- **More:** a search box, sections grouped (Work and health, Family and home, Vehicles and tech, Hobbies), and the budget settings folded into Spending settings.
- **Overview:** an At a glance block (hours this month, leave balance, medical savings, claims approved this year). The backup card turns amber after 7 days.
- **Leave:** balance first, then leave taken, then folds for Month by month and Credit and set up. **Medical:** balance tiles at the top.

- **DB board:** each breaker has an icon picked from what it is for (lights, plugs, geyser, stove, aircon, pool pump, gate, alarm, earth leakage, main switch and more), tinted amber, blue or red, with the amp rating on the right and a breaker count for each board.

- **Tabs (round 47):** the same tab bar is used on Games (Collection, Minecraft, Guides), Leave (Taken, Months, Credit), Wellness day (Graph, Table, Years) and across the Medical screens (Claims, Savings, Wellness). The tab you last used is remembered while the app is open.

## Shopping list (More > Shopping list, or the Shopping list tile on Overview)
- Type an item and tap Add (or press Enter on the keyboard). The cursor stays in the item box so you can keep adding. The store is optional and remembered for the next item.
- Items you have bought before are suggested as you type. "Add again" shows your most frequent items that are not on the list, one tap to add. Choosing a remembered item fills in the store it usually goes to.
- "Add several at once" takes one item on each line.
- The list is grouped by store. In the shop, tap a store name at the top to see only that store's items. Tap the circle to tick an item off: it moves to "Got it" (tap it again to put it back), and "Clear all" removes everything you have ticked. The pencil edits the name or store, or deletes an item.
- Adding an item that is already on the list is ignored. Share sends the list as text, grouped by store, through the phone's share sheet.
- Water tests were removed from Aquariums.

## Medical (More > Medical)
- **Medical aid claims:** date, practice, amount claimed, rejected, discount, approved (worked out as amount minus rejected and discount, or type over it) and OTC. Filter by year and OTC. The summary shows the approved, claimed, rejected and discount totals. Import your Excel list from the Claims screen (columns Date, Practice, Amount, Rejected, Discount, Approved, OTC, Notes), or More > Import > Medical aid claims.
- **Medical savings:** kept out of Expenses so it does not touch the budget. The balance is the opening balance plus the monthly savings minus what you spent from it. Tap "Add R600 for this month" once a month (the amount can be changed), and add expenses with +, for example Dentist. Import history with the template.
- **Wellness day:** one entry for each year (age): weight, height, BMI (worked out), sugar, blood pressure, pulse, cholesterol, HIV result and the screening questions (Hypertension, Diabetes, Mental health, Prostate, STI, TB, HIV risk). A line graph (weight, BMI, sugar, cholesterol, pulse or blood pressure by age) sits above the "Over the years" table, where values are coloured yellow (warning) or red (bad) using general guide values, and which follows the layout of your Excel. Import your own Wellness workbook as it is.
- Templates: `Life-Tracker-medclaims-template.xlsx`, `Life-Tracker-medsavings-template.xlsx`, `Life-Tracker-wellness-template.xlsx`.

## Put it on your phone (GitHub Pages, free)
1. Create a free account at github.com and a new **public** repository (for example `life-tracker`). It holds only the app code. Your data never leaves your phone.
2. Choose Add file, then Upload files. Drag in **everything inside this folder** (not the folder itself), so `index.html` sits at the top level. Click Commit changes.
3. Settings, then Pages. Source: Deploy from a branch. Branch: `main`, folder `/ (root)`. Save.
4. After a minute or two your address is `https://YOURNAME.github.io/life-tracker/`.
5. Open it in Chrome on your phone, then use the menu to Add to Home screen (or Install app). The app icon is a green tile grid (the `app-icon-*.png` files sit next to `index.html`, not in a folder). Press and hold the icon on your home screen for shortcuts to Add expense, Water reading, Grades and Emergency numbers. On Android 13 or newer you can also use themed icons. If you installed an older version, remove the old icon and install again to get the new one.

Another option: drag the folder onto https://app.netlify.com/drop for an instant address.

The fingerprint option needs the secure (https) address.

## Updating the app
1. Upload the changed files to the same repository (uploading a file with the same name replaces it) and click Commit changes. When in doubt, upload everything from the new zip.
2. Wait a minute or two. Open the app. It updates itself and reloads once.
3. More shows the app version at the bottom, and warns if a newer version is already on the server (for example `lt-v73`). If it shows an older number, the new files have not arrived yet: check the repository's file list and the Actions tab for a green tick.
4. When you edit any file yourself, bump `VERSION` in `sw.js` (for example `lt-v73`) so phones pick up the change. New files must also be added to the `FILES` list in `sw.js`.

Never use "Clear data" for the site in Chrome: that deletes your saved data. Back up first.

## The files
- `index.html`: the page shell.
- `app.js`: the router, Home, Spend, Expenses, More, Backup, lock screen, budget month, categories and the Import screen.
- `records.js`: the simple list sections (appliances, emergency numbers, software, water readings, DB board, windows, cars, computers). Each is a short definition near the top, so adding a field is a one-line change.
- `grades.js`: grades, terms, subjects, components, dates and reports.
- `medical.js`: Medical (claims, medical savings, wellness day and their imports).
- `hours.js`: Work hours (clock ins, AWOL, leave, import).
- `notes.js`: the Notes screens (list, viewer, editor).
- `kitchen.js`: the Kitchen guide on the Food page (measures, oven temperatures, substitutions).
- `minecraft.js`: the Minecraft guide (enchanting orders, ores, trading tips). To change a value, edit the lists near the top.
- `importer.js`: reads .xlsx and .csv files and understands dates, amounts and column names.
- `period.js`: budget months that follow your pay day.
- `db.js`: storage on the phone (IndexedDB) and backup/restore.
- `lock.js`: PIN and fingerprint.
- `styles.css`: the dark theme.
- `app-icon-192.png`, `app-icon-512.png`, `app-icon-mono-512.png`, `app-icon-maskable-192.png`, `app-icon-maskable-512.png`, `app-apple-touch-icon.png`: the app icon.
- `sw.js`: lets the app open offline and update itself. `manifest.webmanifest`: the installable app details (name, icon and the long-press shortcuts).
- `Life-Tracker-*-template.xlsx`: the import templates.

Every "Bought at" box (appliances, car parts, fish and plants, games) suggests the stores from More > Stores and the stores in your expenses, and a new store typed there is added to the Stores list.
