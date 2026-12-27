# Pista!

A sticker album of the Folgaria ski slopes, for families, on iPhone. Ski a piste and win its sticker.

- **Map** of all 52 pistes of Folgaria–Fiorentini (plus 16 in nearby Lavarone), with lifts, huts and terrain in 3D
- **Every piste**: colour, length, drop, average and steepest slope drawn at their true angle, height profile
- **Your diary**: who skied it, how many times, how long it took, what the snow was like, how much fun it was
- **Tracking**: the phone's GPS recognises lifts and pistes by itself; when it is not sure, it asks
- **Album, race, missions and badges** for the kids, each with their own animal and helmet
- **Swap** diaries between phones with QR codes, without internet
- **SOS card** with 112, your position and a parent's number
- English and Italian. Works without signal. No account, no ads, no server: everything stays on the phone

## Put it on an iPhone

The app is a website that installs like an app. It needs to be online once, for example with GitHub Pages:
*Settings → Pages → Deploy from a branch*, choose the branch and `/ (root)`. Then, on each iPhone:

1. Open the page in **Safari**
2. Share → **Add to Home Screen**
3. Open Pista! from its new icon **while online** and wait for "Saved on this phone: works without internet"

Do this before writing anything down: the installed app does not see what was entered in Safari.

## Good to know

- An iPhone stops GPS for web apps when the screen locks. Keep Pista! open; *pocket mode* keeps the screen awake but black.
  If the phone sleeps anyway, the app asks which piste it was.
- Figures are measured on the map and a 30 m elevation model. They are close to the official ones, not identical.
- The map shows the pistes, not whether they are open. Follow the signs and the staff on the slopes.

## Work on it

No build step. Any static file server will do:

```bash
npm start
```

```bash
npm test
```

```bash
npm run e2e
```

After changing a file that the app loads, refresh the list for offline use (a test reminds you):

```bash
node tools/make_sw.mjs
```

| Where | What |
| --- | --- |
| `js/track.js` | turns GPS points into lifts and pistes |
| `js/store.js`, `js/stats.js` | the diary, counting, badges and missions |
| `js/codec.js` | QR codes, messages, GPX |
| `js/map.js`, `js/ui/` | the map and the screens |
| `tools/` | builds the map data, the stickers, the icon and the offline list |

## Credits

- Pistes, lifts, places: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, via [Overture Maps](https://overturemaps.org). The data files in `data/` made from them are available under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/)
- Terrain: Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved
- [MapLibre GL JS](https://maplibre.org), [jsQR](https://github.com/cozmo/jsQR), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), [fflate](https://github.com/101arrowz/fflate); fonts Lilita One and Nunito. Licences are next to the files

A private, home-made project, not connected with the ski area. Official information: [alpecimbra.it](https://www.alpecimbra.it/)
