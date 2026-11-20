# Le Torri dei Numeri

Un tower defense di matematica per la 3ª elementare, nello stile di Bloons TD.
I mostriciattoli-palloncino escono dalla grotta e marciano verso il castello: **ogni risposta giusta costruisce o potenzia una torre**,
e le torri sparano da sole. Niente timer sulle domande, niente punizioni per gli errori.

## Come si usa

Il file da giocare è **`dist/torri-dei-numeri.html`**: è un frammento HTML pronto per un Artifact di claude.ai
(incollalo come pagina). Per provarlo nel browser apri `dist/preview.html`.

## I sette mondi

| # | Mondo | Domande |
|---|---|---|
| 1 | Prato Verde | Tabelline 2–10 (scegli quali) |
| 2 | Deserto | ×10, ×100, doppio, 2 cifre × 1 cifra, moltiplicazioni entro 1000 (3 risposte) |
| 3 | Neve | Numeri fino a 9.999: più grande/piccolo, ordinare, >/<, cifre e valore posizionale, prima/dopo |
| 4 | Spiaggia | Frazioni: numeratore/denominatore, frazione di un numero, confronto, scrittura |
| 5 | Spazio | Frazioni disegnate: pizze, barrette, cioccolata |
| 6 | Vulcano | Problemi a uno e due passaggi |
| 7 | Castello tra le Nuvole | **Gran finale**: tutto insieme (tabelline scelte, moltiplicazioni, numeri grandi, frazioni, frazioni disegnate, problemi), mai due argomenti uguali di fila. All'ondata 10 arriva il Re dei Mostriciattoli |

Vincere un mondo sblocca il successivo; vincere il Mondo 7 fa diventare **Campione delle Torri**. I bulloni guadagnati si spendono nel **Garage** (Catapulta, Mago, Lanciafiamme, Torre Tesla, Caserma con cavalieri o astronauti, aiuti di partenza, stili).
Prima di ogni mondo si sceglie **la squadra**: fino a 4 torri da portare in battaglia.
La pagina **Per papà** mostra la precisione per argomento, per tabellina e le tabelline da ripassare.
Ogni tanto passa un **Palloncino Regalo** con un premio a sorpresa; il castello della home cresce a ogni mondo vinto;
con **Nuova avventura** (pagina Mondi) si riparte dal Mondo 1 tenendo torri, stili, bulloni e medaglie.
Aperto da claude.ai con il proprio account, il gioco salva i progressi anche nell'account (si ritrovano su ogni dispositivo).

## Sviluppo

```
npm install
npm run build    # crea dist/
npm test         # build + test unitari + partita vera con Playwright (screenshot in tests/screens/)
npm run sim      # simulazione di bilanciamento (lenta)
npm run preview  # server locale su http://localhost:8080/preview.html
```

Vedi `CLAUDE.md` per struttura, regole di design e bilanciamento, e `CHANGELOG.md` per le novità.
