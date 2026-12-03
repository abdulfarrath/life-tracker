# Life Tracker, round 1 (Spend, Lock, Backup)

Plain HTML/CSS/JavaScript. No build step, no installs. Open the folder in Visual Studio Code to edit.

## Put it on your phone (GitHub Pages, free)
1. Create a free account at github.com and a new **public** repository (e.g. `life-tracker`). It holds only the app code. Your data never leaves your phone.
2. Click **Add file > Upload files**, drag in everything from this folder (index.html, app.js, db.js, lock.js, styles.css, sw.js, manifest.webmanifest and the icons folder), then **Commit**.
3. Repository **Settings > Pages**: Source = "Deploy from a branch", Branch = `main`, folder `/ (root)`, Save.
4. After about a minute, your address is `https://YOURNAME.github.io/life-tracker/`.
5. On your Android phone open that address in Chrome, tap the **⋮ menu > Add to Home screen** (or "Install app").

Alternative: drag the folder onto https://app.netlify.com/drop for an instant address.

## Notes
- The fingerprint option needs the secure (https) address above. It will not work when opening the files straight from storage.
- Back up regularly (More > Backup and restore). Choose Drive on the share screen.
- **When you change any file, bump `VERSION` in `sw.js`** (e.g. `lt-v2`) so phones pick up the update.
- The lock keeps people out of the screen. It does not encrypt the stored data.
