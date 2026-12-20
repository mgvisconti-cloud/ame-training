# AMÈ TRAINING · sito

Sito statico (HTML, CSS e JavaScript senza librerie) di AMÈ TRAINING, formazione pratica in medicina estetica per medici. Ricavato dal design su Claude (canvas «AMÈ TRAINING · Sito»).

## Pagine

| File | Pagina |
|---|---|
| `index.html` | Home |
| `corso-toxin-1.html` | Scheda corso AMÈ TOXIN 1 (modello per gli altri corsi) |
| `calendario.html` | Calendario con filtro per corso |
| `prenotazione.html` | Iscrizione in 4 passaggi |
| `area-riservata.html` | Area video riservata |
| `coming-soon.html` | Fase 1: pagina pre-lancio con lista d'attesa |
| `privacy.html`, `cookie.html`, `termini.html` | Testi legali (da redigere) |

Home, scheda corso e calendario usano le classi di `assets/css/site.css`; prenotazione, area riservata e coming soon hanno ancora stili in linea (classe `legacy`). Stili condivisi in `assets/css/site.css`, interazioni in `assets/js/site.js`, foto in `assets/img/`.

## Stato: anteprima

- Tutte le pagine hanno `noindex`: i motori di ricerca non le indicizzano finché non lo si toglie al lancio.
- Prezzi: ovunque «Prezzo in definizione» / `[Prezzo]`. Date, posti, contatti, P.IVA e biografie sono segnaposto tra parentesi quadre.
- Le foto sono provvisorie (ritagli dei mockup): vanno sostituite con le foto reali, con liberatorie.
- Partner (Galderma, Teoxane): non inseriti finché gli accordi non sono formalizzati.
- I moduli (lista d'attesa, prenotazione, pagamento) e l'area video sono solo interfaccia: vanno collegati a un servizio email con double opt-in, a un sistema di pagamento (es. Stripe) e a un hosting video protetto.
- Manca il banner cookie: va aggiunto prima di attivare statistiche o marketing.

## Pubblicazione

Il sito si pubblica da GitHub Pages dal ramo `main`, cartella principale. Ogni modifica caricata su `main` aggiorna il sito online.
