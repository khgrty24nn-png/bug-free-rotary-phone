# Le Torri dei Numeri — note per Claude

Tower defense di matematica per **Filippo (8 anni, 3ª elementare)**, commissionato dal papà Paolo.
Filippo ama Bloons TD 6: mostriciattoli-palloncino camminano su un percorso, le torri sparano da sole,
**la matematica è la moneta delle azioni** (risposta giusta = costruisci/potenzia una torre).

## Struttura

```
build.mjs            concatena src/ → dist/torri-dei-numeri.html (frammento) + dist/preview.html
src/00-head.html     <title> + Google Fonts (Bungee, Lexend) — il frammento DEVE iniziare con <title>
src/10-style.css     tutto il CSS (temi mappa .t-prato … .t-vulcano, .t-nuvole; colori nemici .tier-N)
src/20-body.html     schermate: home, mondi, setup, partita (+ overlay), garage, trofei, papà
src/30-core.js       $, svgEl, salvataggio (SAVE_KEY, DEFAULT_SAVE, migrate, loadSave), Snd (WebAudio)
src/40-rules.js      REGOLE PURE (niente DOM): costanti C, mappe, ondate, torri, step(), answer()…
src/41-questions.js  GENERATORI DI DOMANDE PURI, uno per mondo (il 7 = `misto`, mescola gli altri sei)
src/50-sprites.js    Art: tutta la grafica SVG come stringhe
src/60-map.js        MapView: disegna la mappa, pool di nodi nemici/proiettili, particelle, effetti
src/70-screen.js     Game: ciclo rAF, domande, HUD, reazioni agli eventi delle regole
src/80-result.js     Results: vittoria/medaglia, "Riprova", Campione delle Torri (Mondo 7 vinto)
src/85-ui.js         UI: home, mondi, setup, garage (SHOP), trofei (BADGES), papà
src/90-boot.js       avvio + API di test (solo se window.__TDN_TEST__ === true)
tests/unit.mjs       mappe, 18.000 domande generate, regole base (node, niente browser)
tests/play.mjs       Playwright: gioca davvero, screenshot in tests/screens/ (anche phone-tesla/-flame/-zeppelin, phone-cavalieri/-astronauti, phone-mondo7, phone-megaboss, phone-campione, phone-regalo, phone-home-campione, phone-nuova-avventura), migrazioni, no-storage
tests/sim.mjs        simulazione di bilanciamento sulle regole vere
tests/maps.mjs       controllo geometria piazzole/percorso
```

Tutti i `.js` finiscono in **una sola IIFE strict** (ordine = nome file). Niente import/export.
`40-rules.js` e `41-questions.js` sono caricati anche da node (`tests/load.mjs` con `new Function`):
**non usare DOM, `window`, `Math.random` lì dentro** (il random arriva come parametro `R`).

## Comandi

- `npm run build` — build + controlli piattaforma (fallisce su doctype/html/head/body, URL esterni, alert/confirm/prompt, errori di sintassi)
- `npm test` — build + unit + Playwright. **Poi guarda gli screenshot in `tests/screens/`**: i bug di layout non lanciano errori.
- `npm run sim` — tabella completa (lenta, ~10–15 min). Per esplorare: `SIM_QUICK=1 SIM_ONLY=1,6 SIM_SET='{"WAVE_HP0":8}' node tests/sim.mjs 200`
- Chromium nel cloud: `/opt/pw-browsers` (non fare `playwright install`). Se la versione attesa da Playwright non c'è,
  `tests/play.mjs` usa `/opt/pw-browsers/chromium`. In un container nuovo prima `npm install`.

## Regole di design (dal feedback di Filippo — non negoziabili)

- **Nessun timer sulle domande**, mai. Niente conti alla rovescia, niente "sbrigati".
- Errore = mostra la risposta giusta + pannello domande fermo ~1,5 s. **Le torri non smettono mai di sparare.**
  Niente contatori di errori, niente bulloni persi, niente che torna indietro. La domanda sbagliata torna 3 domande dopo ("↻ ripasso").
- Fine partita: testo gentile ("I mostriciattoli sono passati! Riprova, ce la puoi fare!"), mai "hai perso".
- **Riprova** riparte dall'inizio dell'ondata con le torri di allora (snapshot in `beginWave`), cuori ≥ 5,
  e **+2 risposte di preparazione per ogni Riprova** della stessa ondata (così un bambino in difficoltà non resta bloccato).
- Nessuna decisione di posizionamento: la piazzola giusta lampeggia (ordine automatico per copertura del percorso).
  L'unica scelta è *quale tipo* di torre costruire dopo (chip "Prossima torre", default a rotazione).
- Pulsanti risposta: niente li copre o li sposta mentre c'è una domanda (il suggerimento copre solo il riquadro domanda;
  radio torre e numero ondata stanno in una barra *sotto* la mappa, non sopra).
- Tap ≥ 48 px, funziona a 400 px senza scroll orizzontale, `prefers-reduced-motion` rispettato
  (niente coriandoli/shake/wobble), `[hidden]{display:none!important}`.

## Meccanica (riassunto)

- Ondata = **preparazione** (i mostri aspettano alla grotta; servono `BUILD_ANSWERS` risposte giuste) + **marcia**.
- Ogni risposta giusta = 1 energia. Costi: costruire 1, livello 2 → 2, livello 3 → 4 (anello a segmenti sulla piazzola).
  Piazzole aperte per ondata: 4,5,6,7,8… Si costruisce tutto, poi si potenzia sempre la torre col livello più basso.
- Tutto al massimo → ogni risposta +1 bullone, ogni 5 un **bombardamento** (scoppia tutti i normali, 20% al boss).
- **Super Fulmine**: si carica con 12 risposte giuste (non si scarica mai con gli errori), Filippo lo usa quando vuole: −40% vita a tutti.
- Torri (`C.TOWER_ORDER`): Cannone (base), Catapulta (splash, arco), Mago (raggio = tutta la mappa, debole),
  **Lanciafiamme** `fiamma` (kind `flame`: cono `cone` rad, colpi ogni 0,2 s a tutti nel cono, `inCone()`),
  **Tesla** `tesla` (kind `chain`: istantanea, `zapChain()` salta fino a `CHAIN_MAX`=5 nemici entro `chain` dal precedente,
  danno ×`CHAIN_FALLOFF` a ogni salto, ×`CHAIN_BIG_MUL` su boss/Zeppelin). Bersaglio: sempre il mostro più avanti.
  Eventi: `fire` (proiettili), `chain` {pts, ids}, `flame` {spot, ang, n}; `hurt.burn` = danno da fuoco (niente lampo bianco).
- **Caserma** `caserma` (kind `units`, 180 bulloni): non spara, manda soldatini (2/3/3 per livello; il 3 li rende più forti e veloci).
  `rallyPoint(mp, spot, range)` = punto del percorso dentro `range` e sullo schermo (margine 8) **più avanti** lungo il percorso
  (cache in `mp.rally`). `unitSlot(rp, i)` = posto attorno al rally (due affiancati, il terzo un passo verso i mostri).
  Stato in `t.units = [{ i, x, y, cd, walk, face, bump }]`, creato da `ensureUnits()` alla porta (`C.UNIT_DOOR` sotto la torre)
  → evento `unitOut`. `unitsTick()` (dentro `step`): camminano al posto (`walk`), da fermi colpiscono il nemico **più vicino**
  entro `C.LOOKS[look].reach + bulk(e)` → evento `strike` {spot, i, look, x, y, face, tx, ty} e `damage()` istantaneo.
  `advance()` in preparazione/fine ondata chiama `walkUnits()` (camminano, non attaccano).
  **Non bloccano i palloncini e non muoiono mai** (regola gentile): un palloncino vicino (`UNIT_BUMP_R`) li fa solo saltellare (`bump`).
  I soldatini non vanno nel salvataggio (`persistentPart` salva solo spot/tipo/livello): dopo Riprova/Continua escono di nuovo dalla porta.
  Aspetto `s.look` (da `newRun(m, { look })`, = `SAVE.caserma`): `cavalieri` (reach 19, danno ×1,3, arco della spada)
  o `astronauti` (reach 45, danno ×0,78, raggio dalla pistola `Art.UNIT_GUN`). MapView: `L.units` sopra i nemici, bandierina al rally,
  gambe alternate/respiro solo senza `REDUCED`, archi e raggi riusati (`freeArcs`/`freeBeams`).
- **Palloncino Regalo** (`e.gift`, v1.4): `isGiftWave(m, w)` = al massimo uno per ondata, 2–3 per mondo, mai ondata 1 né boss;
  vita `GIFT_HP`×media, velocità ×`GIFT_SPEED_MUL`. Se entra nel castello costo 0 (`leak.gift`, vola via). Scoppiato →
  `openGift()`: premio a rotazione tra `giftPool(s)` (turbo, bulloni, soldato solo con la Caserma in squadra e se non già preso,
  segreto solo se `!s.hasSecret` = `newRun({ hasSecret })`). `turbo` → `s.turboT` 10 s: torri e soldatini ricaricano ×2
  (`#map .turbo` sulle torri); `soldato` → `s.extraUnit` (salvato nello snapshot: resta dopo Riprova/Continua; 4° posto in `SLOTS`);
  `segreto` → Game aggiunge lo stile `cannone-arcobaleno` (voce `secret` nello SHOP, visibile solo se posseduto).
  Evento `gift` {prize, x, y, bolts}; `q.prize` forza il premio (test). Contatore `SAVE.totals.gifts`, trofeo b10.
- **Home che cresce**: `Art.logo({ medals, friend, name })` (ridisegnato in `UI.home()`): festone con una bandierina per mondo
  vinto (`.flag-w`, dorata con l'oro), castello d'oro + `friendInner()` (il Re amico, `.re-amico`, ondeggia) con fumetto
  "Forza <nome>!" se `SAVE.totals.megas ≥ 1`. In partita `MapView.build(..., { friend })` lo mette nel posto più libero
  accanto al castello (non nel Mondo 7) e `MapView.cheer(nome)` ogni 3 ondate. `live().friend` per i test.
- **Nuova avventura** (pagina Mondi, `renderRestart()`): due tocchi → `unlocked = 1`, `run = null`, `totals.adventures++`.
  Tutto il resto resta (torri, stili, aiuti, bulloni, medaglie, trofei, statistiche). Il "prossimo mondo" che lampeggia è
  il primo aperto senza medaglia, altrimenti (in una nuova avventura) l'ultimo aperto.
- Radio: `.infobar` ad altezza fissa e `#radio-text` al massimo su 2 righe (line-clamp): i messaggi non spostano le risposte.
  Tenere i messaggi sotto ~70 caratteri.
- **Squadra**: nel setup Filippo sceglie fino a `C.TEAM_MAX`=4 torri possedute (`SAVE.team`, `teamFor()`/`cleanTeam()` in 30-core).
  `Rules.newRun(m, { owned: squadra })`: rotazione e chip solo con quelle (il Cannone non è più obbligatorio).
- **Zeppelin** (`e.zep`): da `waveSpec`/`zepCount()`, mai ondate 1–3 né boss; Mondo 1 solo ondate 8 (1) e 9 (2).
  Prende il posto di `ZEP_REPLACE` normali, vita `ZEP_HP_MUL`×media, velocità ×0,75, entra = −`ZEP_LEAK` (2) cuori.
  Quando scoppia, `releaseKids()` mette 4–6 figli (`e.kid`, vita `ZEP_KID_HP`×leggeri) in `s.born`, che `cleanup()`
  sposta in `s.enemies`: non contano per `MAX_LIVE` e nessun ciclo in corso li colpisce nello stesso istante.
  `bulk(e)` = raggio extra di boss/Zeppelin per mira, colpi e catena.
- Colore nemico = vita attuale (verde→blu→rosso→viola→oro), cambia mentre lo colpisci (strati come Bloons).
- Boss alle ondate 5 e 10, costa 3 cuori se entra nel castello.
- **Mondo 7 "Castello tra le Nuvole"** (`MONDI_N` = 7 in 30-core, `C.MONDI[6].mega`): il gran finale. Spirale arcobaleno
  (MapView disegna 6 strisce sopra il percorso se il tema è `t-nuvole`, anche nell'anteprima), castello d'oro in mezzo
  (`Art.castle(x, y, gold)`), decorazioni nuvole/isole volanti/mongolfiere. Carta a tutta riga con bordo d'oro nei Mondi.
  Domande: `misto()` in 41-questions sceglie un argomento **diverso dall'ultimo** (peso = da quanto non esce), il gioco
  passa `ctx.topics` (ultimi 8 argomenti, `recentTopics` in 70-screen). Ogni domanda tiene il suo `topic` → statistiche giuste;
  le tabelline usano quelle scelte da papà (il setup mostra la scelta anche per il Mondo 7) e il ripasso dei fatti difficili
  (`ctx.force` passa solo alle tabelline).
- **Re dei Mostriciattoli** (Mega-Boss, `e.mega` + `e.boss`): ondata 10 dei mondi con `mega: true` (`isMegaWave()`).
  Vita = boss dell'ondata 10 × `MEGA_HP_MUL`, velocità ×`MEGA_SPEED_MUL`, `bulk` = `MEGA_BULK` (26). Sotto il 66% e il 33%
  (`MEGA_PHASES`) `megaPhases()` (chiamata da `damage()`) fa uscire `MEGA_ZEPS` Zeppelin **dalla grotta** (una volta per soglia;
  con `MEGA_ZEP_HP`/`MEGA_ZEP_KIDS` più leggeri dei normali). Escono dalla grotta perché il Re di solito scende sotto il 66%
  già a metà percorso: Zeppelin nati accanto a lui verso la fine entravano subito nel castello (prova: vittorie ~0%).
  Eventi: `megaPhase` {phase, x, y}, `pop.mega`, `leak.mega` (costo `MEGA_LEAK` = 5, mai una partita persa di colpo).
  Bulloni `BOLTS.mega` (30), primo finale vinto `BOLTS.winFirstFinal` (80). Barra della vita in alto sulla mappa con il nome
  (`megaBar` in MapView), banner `.banner.mega` + fanfara a inizio ondata 10, pioggia di palloncini (`balloonUp`, solo effetto)
  e coriandoli quando scoppia. Contatore `SAVE.totals.megas`, trofeo "Re dei Mostriciattoli". API test: `jumpWave(w)`.

## Bilanciamento

Tutte le costanti in `C` dentro `src/40-rules.js`. I moltiplicatori `C.MONDI[m].hp` sono tarati con la sim perché le mappe
hanno lunghezze diverse (Neve 900, Vulcano 1320). La difficoltà di ogni mondo entra gradualmente (`ramp` in `waveSpec`).
Mondo 7: squadra `OWNED[7]` = catapulta+fiamma+tesla+caserma (le torri nuove: quella che un bambino porta al finale).
Obiettivo (deciso in revisione): 90%/6 s **~70%** al primo colpo, e l'ondata 10 non dev'essere l'unico posto dove si perde
(controllo `ok7` nella sim: 62–78% e `where10` < 80%). `C.MONDI[6]` = hp 4,8, boss 1,45 (basso: il Re moltiplica già per
`MEGA_HP_MUL`; vale anche per il boss dell'ondata 5).
**Mondo 6, ondate 8–10 alleggerite** (v1.4.1, su segnalazione: con tutte le torri al massimo l'ondata 8 non si vinceva):
`C.MONDI[5].waves` = { 8: 0,65, 9: 0,5, 10: 0,8 } moltiplica la vita di palloncini, Zeppelin e boss di quell'ondata (`waveMul`
in `waveSpec`; vale per qualunque mondo). Il motivo: al Mondo 6 un giocatore tipico ha già tutte le torri al massimo all'ondata 8,
e da lì in poi vinceva solo con i bombardamenti (uno ogni 5 risposte "in più"); la sim risponde ogni ~6 s, ma i **problemi** si
leggono lentamente. Con una risposta ogni 15 s e torri al massimo, prima: ondata 8 superata 72% (−7 cuori), ondata 9 1%; ora ~100%.
Risultato sim: Mondo 6 a 90% 96%, a 80% 46% (ora il muro è l'ondata 7: 45% delle sconfitte). Il controllo "con tutte le torri"
della sim adesso guarda il Mondo 7 (≤ ~85%). Verificato (400 partite): 70% cavalieri, 63% astronauti, ondata 10 = 43%
delle sconfitte; la squadra cannone+catapulta+fiamma+tesla fa 36%.
**Attenzione, già misurato**: non è la Caserma a rendere facile il Mondo 7, è la **Tesla** (fiamma+tesla da sole 96% con hp 4,1;
fiamma+tesla+caserma con soldatini a danno zero 48%, con danno normale 98%). Ridurre il danno dei soldatini sul Re non cambia niente,
tenere il rally lontano dal castello nemmeno; rallentare la Tesla colpisce di più le squadre deboli. La leva usata è `C.MONDI[6].hp`.
Le squadre piene di Tesla (fiamma+tesla+caserma) restano >90%: stesso limite noto della Tesla al Mondo 6.
Per l'ondata 10: `node tests/wave10.mjs 150` dice chi entra nel castello (Re, Zeppelin, altri), quanti cuori si hanno
all'inizio dell'ondata e a che punto del percorso scattano le fasi (`M7='{"hp":4.1}'` e `SET='{...}'` per provare valori).
Obiettivi verificati dalla sim (v1.2): Mondo 1 a 80%/6 s vince 100% perdendo ≤3 cuori (mediana 0); Mondo 6 a 90%/6 s vince ~65% al primo colpo;
**con tutte le torri** (righe dedicate `ALL_TEAMS`: cannone+catapulta+fiamma+tesla, e catapulta+fiamma+tesla+caserma con i due aspetti;
`SIM_ALL=a,b,c,d` per provarne una) Mondo 6 a 90% ≤ ~90% (oggi ~78% la migliore; con la Caserma ~65%).
Aspetto in sim: `SIM_LOOK=astronauti` (default cavalieri). Caserma da sola al Mondo 6 a 90%: ~75% con tutti e due gli aspetti
(Cannone da solo ~47%, Lanciafiamme ~89%); a 80% i cavalieri vanno meglio (~48% contro ~24%).
Squadra tipica in `OWNED` di `tests/sim.mjs`: il Lanciafiamme solo al Mondo 6, la Tesla mai (costa 220).
Esplorare una squadra: `SIM_TEAM=tesla SIM_QUICK=1 SIM_ONLY=6 node tests/sim.mjs 150`.
Limite noto: con **solo Tesla** (scelta a mano a ogni piazzola) il Mondo 6 a 90% sale a ~99% (a 80%: ~70% contro ~20% tipico).
Abbassarla di più (rate, raggio, salti) rende peggiori le squadre miste contro i boss del Mondo 1; la leva più pulita resta `rate`.
Limite noto: il controllo "le torri reggono da sole" (≤2 cuori senza rispondere in marcia) vale per i mondi 1–3;
nelle ultime ondate dei mondi 4–6 rispondere durante la marcia conta davvero (è lì che sono "impegnativi").

## Salvataggio

Chiave **`torri-dei-numeri-v1`** (mai toccare `corsa-dei-robot-v1`). Ogni accesso a localStorage in try/catch; il gioco funziona senza.
`migrate()` ricostruisce sempre da `DEFAULT_SAVE` e copia solo campi validi. Se cambia il formato: alza `SAVE_VERSION`,
aggiungi un blocco `if ((raw.v || 0) < N)` in `migrate()` e uno scenario nella sezione "migrazioni" di `tests/play.mjs`.
`SAVE.run` = partita in corso (snapshot a inizio ondata) → pulsante "Continua" in home.
`SAVE_VERSION` = 4 (v1.3: `unlocked` e medaglie fino a `MONDI_N` = 7, `totals.megas`; i salvataggi < 4 con la medaglia del Mondo 6 hanno il 7 già aperto). Prima: 3 (v1.1: campo `team`; i salvataggi v1 hanno squadra vuota = tutte le torri possedute, max 4.
v1.2: campo `caserma` = aspetto dei soldatini, `'cavalieri'` per i salvataggi v1/v2 e per valori sconosciuti).
Lo snapshot di una partita contiene `owned` = la squadra di allora: "Continua" usa quella, non quella del setup.
`SAVE_VERSION` = 5 (v1.5): `upgradeLoaded(raw, s)`, chiamata da `loadSave()` e quando si riprende la copia dell'account, apre
una volta sola il Mondo 7 e dà almeno il bronzo al Mondo 6 a chi aveva un salvataggio < 5 (richiesta di papà: Filippo riparte
dal finale). Non vale per un salvataggio nuovo né per `migrate(null)` (Cancella i progressi). I test che provano funzioni del
gioco usano semi `v: 5`; gli scenari di migrazione restano con le versioni vecchie.
**Copia nell'account** (`Cloud` in 30-core, v1.5): con le capability `db` + `user` (dichiarate alla pubblicazione:
`capabilities: { db: {}, user: {} }`) il salvataggio va anche in `data/users/<id>/salvataggio` = `{ json, savedAt, v }`,
privato per chi gioca (regole di default: scrive chi è almeno Contributor, cioè il proprietario e chi ha quel livello).
`persist()` aggiorna `SAVE.savedAt` solo se il contenuto cambia (`saveContent` senza la data) e chiede `Cloud.push()`:
una scrittura dopo 2 s di pausa, una alla volta, subito su `visibilitychange`/`pagehide`. All'avvio `Cloud.init()`
confronta `savedAt`: se l'account è più recente riprende quella copia (toast "Ho ritrovato i progressi"), altrimenti carica la
locale. Fuori da claude.ai (`window.claude` assente), senza account o senza permesso di scrittura resta tutto nel browser.
Test: `tests/play.mjs` → "salvataggio nell'account" con un `window.claude` finto (`newPage(..., { fake: { store, reject } })`).

## Convenzioni

- Testi in italiano, brevi, per un bambino. Lessico: bulloni, garage, radio torre, mondo, ondata, cuori, Riprova.
- Grafica solo SVG inline; unico esterno ammesso: Google Fonts.
- Audio solo WebAudio, creato al primo tocco (`Snd.init`).
- Dopo ogni modifica: `npm test`, guarda gli screenshot, commit piccolo. Aggiorna `CHANGELOG.md` (in italiano, per Paolo).

## Roadmap

Fatti: `roadmap/BATCH_A.md` (v1.1: Tesla, Lanciafiamme, Zeppelin, squadra), `BATCH_B.md` (v1.2: Caserma, cavalieri/astronauti),
`BATCH_C.md` (v1.3: Mondo 7, Re dei Mostriciattoli, Campione delle Torri). Nessun batch successivo scritto: idee aperte in fondo a `BATCH_C.md`.
