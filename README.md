# AMÈ TRAINING · sito

Sito di AMÈ TRAINING, formazione pratica in medicina estetica per medici.
Sito statico (HTML, CSS, JavaScript) pubblicabile su GitHub Pages, con database, accessi e funzioni server su **Supabase** (progetto `ame-training`, organizzazione AMÈ TRAINING, regione Francoforte).

## Struttura

| Percorso | Contenuto |
|---|---|
| `tools/build.py` | Genera tutte le pagine HTML (header, menu, footer in un solo punto). Dopo ogni modifica: `python3 tools/build.py` |
| `tools/content.py` | Testi dei 5 corsi (obiettivi, destinatari, descrizioni) e FAQ |
| `*.html` | Pagine generate: home, academy, docenti, corsi, 5 schede corso, calendario, prenotazione, area riservata, conferma, contatti, pannello admin, coming soon, privacy, cookie, termini, 404 |
| `assets/css/site.css` | Stile: palette ESPRESSO, pulsanti 3D, menu a tendina, schede con inclinazione 3D |
| `assets/js/` | `site.js` (comune), `booking.js`, `area.js`, `admin.js`, `conferma.js`, `config.js` (URL e chiave pubblica Supabase), `data.js` (generato) |
| `assets/vendor/supabase.js` | Libreria supabase-js v2 (copia locale) |
| `supabase/migrations/` | Schema del database con regole di sicurezza (RLS) |
| `supabase/seed.sql` | Dati iniziali: 5 corsi, edizione pilota, lezioni segnaposto |
| `supabase/functions/` | Edge Functions: `waitlist` (lista d'attesa + email di conferma), `checkout` (prenotazione + Stripe), `stripe-webhook` (pagamento confermato → area video sbloccata) |

## Database (Supabase)

Tabelle: `courses`, `sessions` (date, posti, prezzo, prenotazioni aperte), `bookings`, `enrollments` (sbloccano l'area video), `lessons`, `course_materials`, `lesson_progress`, `waitlist` (double opt-in), `contact_requests`, `admins`. Bucket privato `materiali` per i Course Book.

Il pubblico legge solo corsi e date; prenotazioni, lista d'attesa e messaggi sono visibili solo agli amministratori. Le prenotazioni passano dalla funzione `checkout`, che blocca la data per evitare l'overbooking.

## Da configurare per andare online

1. **Amministratori**: in Supabase → SQL Editor: `insert into admins (email) values ('nome@dominio.it');` poi accesso da `admin.html`.
2. **Accesso con link via email (area riservata e pannello)**: Supabase → Authentication → URL Configuration: Site URL = indirizzo del sito, Redirect URLs = `https://<dominio>/*`. Il server email integrato di Supabase invia solo ai membri del team: impostare un SMTP (es. Resend) in Authentication → SMTP Settings.
3. **Email transazionali** (conferma lista d'attesa, conferma iscrizione): secret `RESEND_API_KEY`, `EMAIL_FROM` (es. `AMÈ TRAINING <info@dominio.it>`), facoltativi `EMAIL_REPLY_TO`, `ADMIN_NOTIFY_EMAIL`.
4. **Pagamenti Stripe**: secret `STRIPE_SECRET_KEY`; in Stripe → Webhook verso `https://dwbkqwluqmtojfrgvyqq.supabase.co/functions/v1/stripe-webhook` con eventi `checkout.session.completed` e `checkout.session.expired`, poi secret `STRIPE_WEBHOOK_SECRET`. Codici sconto (tariffa di lancio): Stripe → Coupon e codici promozionali.
5. **Indirizzo del sito**: secret `SITE_URL` se diverso da `https://mgvisconti-cloud.github.io/ame-training`.
6. **Prezzi e date**: dal pannello `admin.html` (scheda "Date e posti"): inserire il prezzo e spuntare "aperte" per attivare la prenotazione online.
7. **Video**: Vimeo con privacy "Nascondi da Vimeo" e dominio consentito; incollare l'ID nel pannello (scheda "Lezioni").
8. **Lancio**: in `tools/build.py` impostare `LAUNCHED = True` (toglie il `noindex` e il pulsante principale diventa "Prenota"), poi rigenerare.

## Stato: anteprima

- Testi tra [parentesi quadre] = segnaposto (biografie, contatti, P.IVA, assicurazione, condizioni di rimborso).
- Programmi e obiettivi dei corsi: bozza da validare con le docenti.
- Foto provvisorie, ricavate dai mockup: sostituire con le foto reali (con liberatorie).
- Nessun prezzo pubblicato; partner (Galderma, Teoxane) non citati finché gli accordi non sono formalizzati.
- Testi legali: bozza da far verificare a un professionista.
