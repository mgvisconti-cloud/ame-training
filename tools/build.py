#!/usr/bin/env python3
"""AMÈ TRAINING · generatore del sito statico.

Uso:  python3 tools/build.py      (dalla cartella del repository)
Scrive le pagine HTML nella radice del repository, pronte per GitHub Pages.
Header, menu, footer e schede corso sono definiti qui una sola volta.
"""
import json
import os
from html import escape

from content import COURSES, FAQ

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BY_ID = {c["id"]: c for c in COURSES}
SITE = "AMÈ TRAINING"
DESC = "Formazione pratica in medicina estetica per medici: teoria online e pratica guidata su pazienti reali a Vicenza, in piccoli gruppi."
LAUNCHED = False  # al lancio: True → tolto il noindex e il pulsante principale diventa "Prenota"

# ---------------------------------------------------------------- icone (tratto sottile)
def ic(name, size=20, stroke="currentColor", sw=1.3):
    paths = {
        "cal": '<rect x="3" y="5" width="18" height="16" rx="1"/><path d="M3 10h18M8 3v4M16 3v4"/>',
        "play": '<rect x="3" y="5" width="18" height="13" rx="1"/><path d="M10 9l4 2.5-4 2.5z"/>',
        "hand": '<path d="M14 4l6 6M17 7l-9 9-3 1 1-3 9-9M3 21l3-3"/>',
        "cert": '<rect x="4" y="3" width="16" height="13" rx="1"/><path d="M8 7h8M8 10h5M10 16l-1 5 3-2 3 2-1-5"/>',
        "steth": '<path d="M6 3v6a4 4 0 0 0 8 0V3M10 13v3a5 5 0 0 0 10 0v-2"/><circle cx="20" cy="12" r="2"/>',
        "user": '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
        "group": '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.5 2.7-5.5 6-5.5s6 2 6 5.5M15 14.6c3 0 6 1.6 6 4.9"/>',
        "pin": '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
        "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        "book": '<path d="M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-5a3 3 0 0 0-3 3"/><path d="M20 4v14h-6"/>',
        "chev": '<path d="M6 9l6 6 6-6"/>',
        "arrow": '<path d="M5 12h14M13 6l6 6-6 6"/>',
        "up": '<path d="M12 19V5M6 11l6-6 6 6"/>',
        "ig": '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/>',
        "mail": '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 7l9 6 9-6"/>',
        "lock": '<rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
        "shield": '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
        "card": '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>',
        "split": '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 12l6.4-6.4"/>',
        "bank": '<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18"/>',
        "receipt": '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
        "home": '<path d="M3 11l9-7 9 7M5 10v10h14V10"/>',
        "copy": '<rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
        "download": '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
        "logout": '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
        "check": '<path d="M5 12l5 5 9-10"/>',
    }
    return (f'<svg aria-hidden="true" width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" '
            f'stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round">{paths[name]}</svg>')

ARR = '<span class="arr" aria-hidden="true">→</span>'

def cta_main(cls="btn", label=None):
    if LAUNCHED:
        return f'<a href="prenotazione.html" class="{cls}">{label or "Prenota"} {ARR}</a>'
    return f'<a href="index.html#lista" class="{cls}">{label or "Lista d’attesa"} {ARR}</a>'

def url(c):
    return f'corso-{c["id"]}.html'

# ---------------------------------------------------------------- layout
def head(title, desc=DESC, img="assets/img/hero.jpg", extra=""):
    robots = "index, follow" if LAUNCHED else "noindex, nofollow"
    full = f"{title} · {SITE}" if title != SITE else f"{SITE} · Formazione pratica in medicina estetica per medici"
    return f'''<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{escape(full)}</title>
<meta name="claude:search" content="Anteprima del sito di AMÈ TRAINING, academy di formazione pratica in medicina estetica per medici a Vicenza. Si naviga tra home, corsi, calendario, prenotazione, area riservata e pannello di gestione. Stile caldo espresso e avorio con titoli serif e pulsanti in rilievo.">
<meta name="description" content="{escape(desc)}">
<meta name="robots" content="{robots}">
<meta property="og:title" content="{escape(full)}">
<meta property="og:description" content="{escape(desc)}">
<meta property="og:image" content="{img}">
<meta property="og:type" content="website">
<meta property="og:locale" content="it_IT">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#2A1810">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400..600;1,6..96,400..600&amp;family=Jost:wght@300;400;500&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/css/site.css">
{extra}</head>'''


def header(active=""):
    def cur(k):
        return ' aria-current="page"' if k == active else ""
    course_links = "".join(
        f'<a href="{url(c)}"><img src="assets/img/{c["img"]}" alt="" loading="lazy"><span><b>{c["name"]}</b>'
        f'<small>{c["kicker"]} · {c["level"]}</small></span><span class="go">→</span></a>' for c in COURSES)
    drawer_courses = "".join(f'<a href="{url(c)}"><b>{c["name"].replace("AMÈ ", "")}</b><small>{c["family"] if c["family"]==c["level"] else c["family"]+" · "+c["level"]}</small></a>' for c in COURSES)
    return f'''
<a href="#main" class="skip">Vai al contenuto</a>
<div class="notice" id="notice"><span class="dot" aria-hidden="true"></span>Prima edizione a Vicenza · metà febbraio 2027 · <a href="index.html#lista">Entra nella lista d'attesa</a></div>
<header class="site-h" id="top">
<div class="wrap">
<a href="index.html" class="logo" aria-label="AMÈ TRAINING, home"><b>AMÈ</b><span>TRAINING</span><i></i></a>
<nav class="nav" aria-label="Principale">
<div class="dd sm"><button type="button" aria-expanded="false"{cur("academy")}>Academy {ic("chev", 9, sw=2)}</button>
<div class="mega"><div class="mega-in"><div class="mega-l">
<a href="academy.html"><span><b>Chi siamo</b><small>La storia di Adele e Marta</small></span><span class="go">→</span></a>
<a href="academy.html#metodo"><span><b>Il metodo</b><small>Teoria online, pratica in ambulatorio</small></span><span class="go">→</span></a>
<a href="docenti.html"><span><b>Le docenti</b><small>Chi ti guida, paziente per paziente</small></span><span class="go">→</span></a>
<a href="academy.html#sede"><span><b>La sede</b><small>Ambulatorio a Vicenza</small></span><span class="go">→</span></a>
</div></div></div></div>
<div class="dd"><button type="button" aria-expanded="false"{cur("corsi")}>Corsi {ic("chev", 9, sw=2)}</button>
<div class="mega"><div class="mega-in"><div class="mega-l">{course_links}</div>
<div class="mega-r"><p class="kicker">Giornata tipo</p><h4>Mattina TOXIN 1, pomeriggio FILLER 2.</h4><p>Due moduli di mezza giornata, prenotabili anche separatamente.</p>
<a href="corsi.html" class="btn sand sm" style="align-self:flex-start;margin-top:auto">Tutti i corsi {ARR}</a></div></div></div></div>
<a href="docenti.html"{cur("docenti")}>Docenti</a>
<a href="calendario.html"{cur("calendario")}>Calendario</a>
<a href="contatti.html"{cur("contatti")}>Contatti</a>
</nav>
<div class="h-cta">
<a href="area-riservata.html" class="area">{ic("user", 16)}Area riservata</a>
{cta_main("btn sm")}
<button type="button" class="burger" aria-label="Apri il menu" aria-expanded="false" aria-controls="drawer"><i></i><i></i><i></i></button>
</div>
</div>
</header>
<div class="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="Menu" hidden>
<div class="drawer-top"><a href="index.html" class="logo" aria-label="AMÈ TRAINING, home"><b>AMÈ</b><span>TRAINING</span><i></i></a>
<button type="button" class="drawer-x" aria-label="Chiudi il menu"><i></i><i></i></button></div>
<nav class="drawer-nav" aria-label="Menu mobile">
<a href="index.html">Home</a>
<a href="academy.html">Academy</a>
<div class="dw-group"><div class="dw-row"><a href="corsi.html">Corsi</a><button type="button" class="dw-tog" aria-expanded="false" aria-controls="dw-corsi" aria-label="Mostra i corsi">{ic("chev", 12, sw=2)}</button></div>
<div class="dw-courses" id="dw-corsi">{drawer_courses}</div></div>
<a href="docenti.html">Docenti</a>
<a href="calendario.html">Calendario</a>
<a href="contatti.html">Contatti</a>
</nav>
<div class="drawer-f"><a href="area-riservata.html" class="btn glass block">{ic("user", 16)}Area riservata</a>{cta_main("btn sand block")}</div>
</div>'''


def footer(scripts=()):
    links = "".join(f'<li><a href="{url(c)}">{c["name"]}</a></li>' for c in COURSES)
    js = "".join(f'\n<script src="assets/js/{s}.js" defer></script>' for s in scripts)
    return f'''
<footer class="foot">
<div class="wrap">
<div class="foot-t">
<div style="display:flex;flex-direction:column;gap:24px">
<a href="index.html" class="logo" aria-label="AMÈ TRAINING, home"><b>AMÈ</b><span>TRAINING</span><i></i></a>
<p style="max-width:340px">Formazione pratica in medicina estetica, riservata ai medici. Teoria online, pratica guidata su pazienti reali in ambulatorio a Vicenza.</p>
<div class="social"><a href="#instagram" aria-label="Instagram">{ic("ig", 18)}</a><a href="contatti.html" aria-label="Scrivici">{ic("mail", 18)}</a></div>
</div>
<div><h4>Academy</h4><ul><li><a href="academy.html">Chi siamo</a></li><li><a href="academy.html#metodo">Il metodo</a></li><li><a href="docenti.html">Docenti</a></li><li><a href="calendario.html">Calendario</a></li><li><a href="area-riservata.html">Area riservata</a></li></ul></div>
<div><h4>Corsi</h4><ul>{links}</ul></div>
<div><h4>Contatti</h4><ul><li><a href="contatti.html">Scrivici</a></li><li>[email@dominio.it]</li><li>[Telefono]</li><li>Ambulatorio a Vicenza</li><li><a href="index.html#lista">Lista d'attesa</a></li></ul></div>
</div>
<div class="foot-b"><span>© 2027 AMÈ TRAINING · [Ragione sociale] · P.IVA [da inserire]</span><span><a href="privacy.html">Privacy</a> · <a href="cookie.html">Cookie</a> · <a href="termini.html">Termini</a> · <a href="#" data-cookie-open>Preferenze cookie</a> · Attestato privato, non ECM</span></div>
</div>
</footer>
<button type="button" class="back-top" aria-label="Torna su">{ic("up", 20, sw=1.6)}</button>
<script src="assets/js/config.js"></script>
<script src="assets/js/data.js"></script>
<script src="assets/vendor/supabase.js" defer></script>
<script src="assets/js/site.js" defer></script>{js}
</body>
</html>
'''


def page(name, title, body, active="", desc=DESC, scripts=(), body_cls="", img="assets/img/hero.jpg", extra=""):
    cls = f' class="{body_cls}"' if body_cls else ""
    html = head(title, desc, img, extra) + f"\n<body{cls}>" + header(active) + f'\n<main id="main">\n{body}\n</main>' + footer(scripts)
    with open(os.path.join(ROOT, name), "w", encoding="utf-8") as f:
        f.write(html)
    print("scritto", name)


def page_head(kicker, h1, lead="", img="seta.jpg", crumb=None):
    cr = ""
    if crumb:
        cr = '<nav class="crumb" aria-label="Percorso">' + " / ".join(
            f'<a href="{h}">{t}</a>' if h else t for t, h in crumb) + "</nav>"
    ld = f'<p class="lead rv rv-d2">{lead}</p>' if lead else ""
    return f'''<section class="page-h grain" style="--img:url(../img/{img})"><div class="wrap">{cr}
<p class="kicker rv">{kicker}</p><h1 class="rv rv-d1">{h1}</h1>{ld}</div></section>'''

# ---------------------------------------------------------------- blocchi riusabili
def course_card(c, i):
    meta = (f'<li>{ic("cal", 18)}{c["duration"]}</li><li>{ic("play", 18)}Teoria online · ~30 minuti</li>'
            f'<li>{ic("hand", 18)}Pratica su 3–4 pazienti a testa</li>')
    foot = "Edizione pilota · feb 2027" if c.get("pilot") else "Date in definizione"
    return f'''<a class="card rv rv-d{i % 3}" href="{url(c)}" data-tilt data-family="{c["family"]}">
<div class="ph"><img src="assets/img/{c["img"]}" alt="" loading="lazy"><span class="tag">{c["level"]}</span><span class="num">0{i + 1}</span></div>
<div class="card-b"><span class="kicker">{c["kicker"]}</span><h3>{c["name"]}</h3><p>{c["summary"]}</p>
<ul class="meta">{meta}</ul>
<div class="card-f"><span>{foot}</span><span class="go" aria-hidden="true">→</span></div></div></a>'''


def course_grid(filters=True):
    chips = ""
    if filters:
        chips = ('<div class="filters" role="group" aria-label="Filtra i corsi">'
                 + "".join(f'<button type="button" class="chip" data-filter="{f}" aria-pressed="{str(f == "Tutti").lower()}">{f}<span class="cnt">{n}</span></button>'
                           for f, n in [("Tutti", len(COURSES))] + [(fam, sum(c["family"] == fam for c in COURSES)) for fam in ["Introduttivo", "Tossina", "Filler"]]) + "</div>")
    cards = "".join(course_card(c, i) for i, c in enumerate(COURSES))
    feature = f'''<div class="card feature rv rv-d2" data-family="Tossina Filler"><div class="card-b" style="justify-content:center;gap:20px;position:relative">
<p class="kicker">Giornata tipo</p><h3>Mattina e pomeriggio, <em>due moduli.</em></h3>
<div class="rows"><div><span>Mattina</span><span>AMÈ TOXIN 1</span></div><div><span>Pomeriggio</span><span>AMÈ FILLER 2</span></div></div>
<p style="font-size:15px;color:#CDBFA6">Prenotabili anche separatamente.</p></div></div>'''
    return chips + f'<div class="cards" id="course-grid">{cards}{feature}</div>'


def faq_block(items, open_first=True):
    return '<div class="faq">' + "".join(
        f'<details class="acc rv"{" open" if (i == 0 and open_first) else ""}><summary>{q}<span class="sign" aria-hidden="true"></span></summary><p>{a}</p></details>'
        for i, (q, a) in enumerate(items)) + "</div>"


def waitlist_section():
    pills = "".join(f'<label><input type="checkbox" name="courses" value="{c["id"]}"><span>{c["name"].replace("AMÈ ", "")}</span></label>' for c in COURSES)
    return f'''<section id="lista" class="sec dark grain" aria-labelledby="h-lista">
<div class="wrap split" style="align-items:start">
<div class="txt rv" style="position:sticky;top:130px">
<p class="kicker">Lista d'attesa</p>
<h2 id="h-lista">Ricevi le date <em>prima degli altri.</em></h2>
<p class="lead" style="color:#E6DBC6">Lasciaci i tuoi dati: ti scriveremo appena apriranno le prenotazioni, con date, programmi e quote.</p>
<div class="perks"><div><i>✓</i>Nessun pagamento richiesto</div><div><i>✓</i>Accesso prioritario alle date e ai posti</div><div><i>✓</i>Disiscrizione in qualsiasi momento</div></div>
</div>
<form class="form rv rv-d1" data-form="waitlist" novalidate>
<div class="grid2"><label class="fl">Nome<input type="text" name="first_name" autocomplete="given-name" required></label><label class="fl">Cognome<input type="text" name="last_name" autocomplete="family-name" required></label></div>
<label class="fl">Email<input type="email" name="email" autocomplete="email" required></label>
<div class="grid2"><label class="fl">Professione<input type="text" name="profession" placeholder="Es. medico chirurgo"></label><label class="fl">N. iscrizione Ordine (facoltativo)<input type="text" name="ordine_number"></label></div>
<fieldset style="border:0;padding:0;margin:0"><legend class="fl" style="margin-bottom:12px">Corsi di interesse</legend><div class="pills">{pills}</div></fieldset>
<label class="hp" aria-hidden="true">Sito web<input type="text" name="website" tabindex="-1" autocomplete="off"></label>
<label class="check"><input type="checkbox" name="privacy" required><span>Ho letto l'<a href="privacy.html">informativa privacy</a> e acconsento al trattamento dei dati per la lista d'attesa. (obbligatorio)</span></label>
<label class="check"><input type="checkbox" name="marketing"><span>Acconsento a ricevere comunicazioni promozionali su corsi e novità AMÈ TRAINING. (facoltativo)</span></label>
<button type="submit" class="btn block">Entra nella lista d'attesa {ARR}</button>
<p class="small" style="text-align:center;color:var(--label)">Riceverai un'email per confermare l'iscrizione (double opt-in).</p>
</form>
</div>
</section>'''


def next_dates(limit=3, title="Prossime date"):
    return f'''<section class="sec" aria-labelledby="h-date">
<div class="wrap">
<div class="head"><div><p class="kicker rv">Calendario</p><h2 id="h-date" class="rv rv-d1">{title}</h2></div><a href="calendario.html" class="link rv">Calendario completo {ARR}</a></div>
<div class="dates" data-dates data-limit="{limit}"></div>
<p class="muted small" style="margin-top:22px">Le date delle edizioni successive saranno pubblicate qui. Iscriviti alla lista d'attesa per riceverle prima degli altri.</p>
</div>
</section>'''


def cta_band():
    return f'''<section class="sec" style="padding-top:0"><div class="wrap"><div class="cta grain rv">
<div class="stack"><p class="kicker">Il prossimo passo</p><h2>Impara la medicina estetica <em>con le mani.</em></h2><p style="color:#E6DBC6;max-width:520px">Piccoli gruppi, pazienti reali, docenti accanto a te. Iscriviti alla lista d'attesa per la prima edizione di febbraio 2027.</p></div>
<div class="acts">{cta_main("btn sand", "Entra nella lista d’attesa")}<a href="corsi.html" class="btn glass">Scopri i corsi</a></div>
</div></div></section>'''

STATS = f'''<section class="wrap" aria-label="Il corso in numeri"><div class="stats">
<div class="stat rv"><b><span data-count="30">30</span>′</b><span>di teoria online, da seguire prima del corso</span></div>
<div class="stat rv rv-d1"><b>3–<span data-count="4">4</span></b><span>pazienti trattati da ogni partecipante</span></div>
<div class="stat rv rv-d2"><b>½</b><span>giornata di pratica guidata in ambulatorio</span></div>
<div class="stat rv rv-d3"><b><span data-count="5">5</span></b><span>corsi, dai fondamenti alle tecniche avanzate</span></div>
</div></section>'''

METHOD = f'''<div class="steps">
<div class="stp rv"><span class="n" aria-hidden="true">01</span><span class="medal">{ic("play", 28)}</span><h3>Teoria online</h3><p>Circa 30 minuti di lezione registrata e il Course Book, nella tua area riservata. Li segui quando vuoi, prima del corso.</p></div>
<div class="stp rv rv-d1"><span class="n" aria-hidden="true">02</span><span class="medal">{ic("hand", 28)}</span><h3>Pratica guidata</h3><p>In ambulatorio a Vicenza, su pazienti reali: ogni partecipante tratta 3–4 pazienti, affiancato dalle docenti in ogni passaggio.</p></div>
<div class="stp rv rv-d2"><span class="n" aria-hidden="true">03</span><span class="medal">{ic("cert", 28)}</span><h3>Attestato</h3><p>A fine giornata, confronto sui casi trattati e attestato privato di partecipazione, non ECM, firmato dalle docenti.</p></div>
</div>'''

TEAM = '''<div class="team">
<div class="prof rv"><div class="frame"><div class="ph"><img src="assets/img/adele.jpg" alt="Ritratto della Dott.ssa Adele Di Costanzo (foto provvisoria)" loading="lazy"></div></div><div class="stack" style="gap:10px"><p class="kicker">Co-fondatrice e docente</p><h3>Dott.ssa Adele Di Costanzo</h3><p>[Breve biografia: formazione, specializzazione ed esperienza clinica in medicina estetica.]</p></div></div>
<div class="prof rv rv-d1"><div class="frame"><div class="ph"><img src="assets/img/marta.jpg" alt="Ritratto della Dott.ssa Marta Pasqualato (foto provvisoria)" loading="lazy"></div></div><div class="stack" style="gap:10px"><p class="kicker">Co-fondatrice e docente</p><h3>Dott.ssa Marta Pasqualato</h3><p>[Breve biografia: formazione, specializzazione ed esperienza clinica in medicina estetica.]</p></div></div>
</div>'''

REQ = '''<div class="req">
<div class="rv"><span class="ix">i.</span><b>Laurea in Medicina</b><p>I corsi sono riservati ai medici.</p></div>
<div class="rv rv-d1"><span class="ix">ii.</span><b>Iscrizione all'Ordine</b><p>Il numero di iscrizione viene richiesto al momento della prenotazione.</p></div>
<div class="rv rv-d2"><span class="ix">iii.</span><b>Assicurazione</b><p>[Requisiti assicurativi in definizione.]</p></div>
<div class="rv rv-d3"><span class="ix">iv.</span><b>Prerequisiti di corso</b><p>Per i livelli avanzati, il corso base corrispondente o esperienza equivalente.</p></div>
</div>'''

SEAL = '''<svg viewBox="0 0 120 120" aria-hidden="true"><defs><path id="c" d="M60 60m-44 0a44 44 0 1 1 88 0a44 44 0 1 1-88 0"/></defs><text font-family="Jost" font-size="9.5" letter-spacing="3.2" fill="#C9B896"><textPath href="#c">PRATICA SU PAZIENTI REALI · VICENZA · </textPath></text></svg><b>A·M</b>'''

# ================================================================ PAGINE
def build_home():
    marquee_words = ["Pratica su pazienti reali", "Piccoli gruppi", "Teoria online", "Ambulatorio a Vicenza", "Docenti accanto a te", "Attestato privato, non ECM"]
    mq = "".join(f"<span>{w}</span>" for w in marquee_words)
    body = f'''
<section class="hero" aria-labelledby="h1">
<div class="hero-bg parallax" data-speed="0.25"><img src="assets/img/hero.jpg" alt="Una docente AMÈ segna i punti di trattamento su una paziente davanti a un piccolo gruppo di medici in divisa espresso" fetchpriority="high"></div>
<div class="wrap">
<div class="hero-t">
<p class="kicker">Academy di medicina estetica · per medici</p>
<h1 id="h1"><span class="ln"><span>La medicina estetica</span></span><span class="ln"><span>si impara</span></span><span class="ln"><span><em>con le mani.</em></span></span></h1>
<p class="lead">Teoria online, poi pratica guidata su pazienti reali in ambulatorio a Vicenza, in piccoli gruppi e con la supervisione diretta delle docenti.</p>
<div class="hero-a">{cta_main("btn sand", "Entra nella lista d’attesa")}<a href="corsi.html" class="btn glass">Scopri i corsi</a></div>
<div class="hero-m"><span>{ic("steth", 22, "#C9B896")}Riservato ai medici</span><span>{ic("group", 22, "#C9B896")}Piccoli gruppi</span><span>{ic("cert", 22, "#C9B896")}Attestato privato, non ECM</span></div>
</div>
<aside class="float" data-tilt aria-label="Prossima edizione">
<p class="kicker">Prossima edizione</p>
<div class="row"><div class="cal"><small>Metà</small><b>FEB</b><small>2027</small></div><div><h3>AMÈ ESSENTIALS</h3><p>Edizione pilota · Vicenza</p></div></div>
<p>Data esatta e quota in definizione. Gli iscritti alla lista d'attesa le ricevono per primi.</p>
<a href="#lista" class="link" style="color:var(--ivory);align-self:flex-start">Avvisami {ARR}</a>
</aside>
</div>
<span class="scroll-cue" aria-hidden="true"></span>
</section>

<div class="marquee" aria-hidden="true"><div>{mq}{mq}</div></div>

<div class="alt" style="padding-top:calc(var(--sec)*0.35)">{STATS}</div>

<section id="academy" class="sec alt">
<div class="wrap split">
<div class="collage rv">
<div class="ph a parallax" data-speed="-0.06"><img src="assets/img/docente-pratica.jpg" alt="Una docente AMÈ durante la pratica guidata" style="object-position:50% 20%"></div>
<div class="ph b"><img src="assets/img/docenti.jpg" alt="Le docenti di AMÈ TRAINING in divisa espresso" style="object-position:50% 25%" loading="lazy"></div>
<div class="seal">{SEAL}</div>
</div>
<div class="txt">
<p class="kicker rv">L'Academy</p>
<h2 class="rv rv-d1">Formazione fatta in ambulatorio, <em>non in aula.</em></h2>
<p class="lead rv rv-d2">AMÈ TRAINING nasce dall'esperienza clinica della Dott.ssa Adele Di Costanzo e della Dott.ssa Marta Pasqualato. Il nome unisce i loro: <em>A</em>dele e <em>M</em>arta.</p>
<p class="rv rv-d2">Crediamo che una tecnica si consolidi solo praticandola. Per questo ogni corso è costruito attorno alla pratica guidata su pazienti reali: la teoria si studia prima, online, e il tempo in presenza è tutto dedicato al lavoro clinico.</p>
<div class="sig rv rv-d3"><b>Adele &amp; Marta</b><span>Fondatrici e docenti</span></div>
<div class="rv rv-d3"><a href="academy.html" class="btn ghost">La nostra storia {ARR}</a></div>
</div>
</div>
</section>

<section id="metodo" class="sec">
<div class="wrap">
<div class="head"><div><p class="kicker rv">Il metodo</p><h2 class="rv rv-d1">Tre passaggi, <em>un solo obiettivo.</em></h2></div><p class="rv rv-d2">Arrivi in ambulatorio con la teoria già fatta, così la giornata è dedicata a valutare, pianificare e trattare.</p></div>
{METHOD}
</div>
</section>

<section id="corsi" class="sec alt">
<div class="wrap">
<div class="head"><div><p class="kicker rv">I corsi</p><h2 class="rv rv-d1">I nostri percorsi <em>formativi</em></h2></div><p class="rv rv-d2">Cinque corsi, dalle basi alle tecniche avanzate. Ogni modulo si prenota anche singolarmente.</p></div>
{course_grid()}
</div>
</section>

<section class="sec" aria-labelledby="h-why">
<div class="wrap">
<div class="head"><div><p class="kicker rv">Perché AMÈ</p><h2 id="h-why" class="rv rv-d1">Il tempo in presenza <em>è tutto pratica.</em></h2></div><p class="rv rv-d2">Abbiamo costruito i corsi attorno a una domanda: quanti pazienti tratti davvero, e con chi accanto?</p></div>
<div class="compare rv"><table>
<thead><tr><th scope="col">&nbsp;</th><th scope="col" class="us">AMÈ TRAINING</th><th scope="col">Corso in aula tradizionale</th></tr></thead>
<tbody>
<tr><td>Teoria</td><td class="us"><span class="tick">✓</span>Online, prima del corso (~30′)</td><td>In aula, durante la giornata</td></tr>
<tr><td>Pratica</td><td class="us"><span class="tick">✓</span>3–4 pazienti reali a testa</td><td>Spesso dimostrativa o su pochi pazienti</td></tr>
<tr><td>Gruppo</td><td class="us"><span class="tick">✓</span>Piccolo, posti limitati</td><td>Anche decine di partecipanti</td></tr>
<tr><td>Supervisione</td><td class="us"><span class="tick">✓</span>Le fondatrici, paziente per paziente</td><td>Variabile</td></tr>
<tr><td>Dopo il corso</td><td class="us"><span class="tick">✓</span>Lezioni e Course Book sempre disponibili</td><td>Slide o dispense</td></tr>
</tbody></table></div>
</div>
</section>

<section id="docenti" class="sec alt">
<div class="wrap">
<div class="head"><div><p class="kicker rv">Le docenti</p><h2 class="rv rv-d1">Chi ti guida <em>in ambulatorio</em></h2></div><a href="docenti.html" class="link rv">Biografie complete {ARR}</a></div>
{TEAM}
</div>
</section>

<section class="sec deep grain" aria-labelledby="h-video">
<div class="wrap split">
<div class="txt">
<p class="kicker rv">Area riservata</p>
<h2 id="h-video" class="rv rv-d1">La teoria, <em>quando vuoi tu.</em></h2>
<p class="lead rv rv-d2" style="color:#E6DBC6">Dopo l'iscrizione si sblocca la tua area personale: le lezioni registrate del corso, il Course Book da scaricare e lo stato di avanzamento. Ci arrivi preparato, e le ritrovi quando ti servono.</p>
<div class="perks rv rv-d3"><div><i>{ic("play", 14, sw=1.8)}</i>Circa 30 minuti di video per corso</div><div><i>{ic("book", 14, sw=1.8)}</i>Course Book in PDF</div><div><i>{ic("lock", 14, sw=1.8)}</i>Accesso protetto con la tua email</div></div>
<div class="rv rv-d3"><a href="area-riservata.html" class="btn ivory">Accedi all'area riservata {ARR}</a></div>
</div>
<div class="player rv rv-d1" aria-hidden="true">
<div class="scr"><span class="play">{ic("play", 26, "#3C2415", 1.6)}</span><span class="bar"><i></i></span></div>
<ol><li class="done"><span>✓</span>Introduzione e obiettivi</li><li class="on"><span>2</span>Anatomia di riferimento</li><li><span>3</span>Valutazione e pianificazione</li><li><span>4</span>Tecnica e sicurezza</li></ol>
</div>
</div>
</section>

<section class="sec" aria-labelledby="h-req">
<div class="wrap">
<div class="head"><div><p class="kicker rv">Requisiti di ammissione</p><h2 id="h-req" class="rv rv-d1">Chi può partecipare</h2></div></div>
{REQ}
</div>
</section>

<div class="alt">{next_dates()}</div>

{waitlist_section()}

<section id="faq" class="sec alt" aria-labelledby="h-faq">
<div class="wrap">
<div class="head center"><div class="center"><p class="kicker rv">Domande frequenti</p><h2 id="h-faq" class="rv rv-d1">Prima di iscriverti</h2></div></div>
{faq_block(FAQ)}
</div>
</section>
<div class="alt" style="padding-top:var(--sec)">{cta_band()}</div>'''
    ld = {"@context": "https://schema.org", "@type": "EducationalOrganization", "name": "AMÈ TRAINING",
          "description": DESC, "address": {"@type": "PostalAddress", "addressLocality": "Vicenza", "addressCountry": "IT"}}
    extra = f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>\n'
    page("index.html", SITE, body, body_cls="over-hero", extra=extra)


def build_academy():
    body = page_head("L'Academy", "Formazione fatta in ambulatorio, <em>non in aula.</em>",
                     "AMÈ nasce da due nomi, Adele e Marta, e da un'idea semplice: la medicina estetica si impara praticandola, con qualcuno accanto.",
                     "docenti.jpg", [("Home", "index.html"), ("Academy", None)]) + f'''
<section class="sec">
<div class="wrap split">
<div class="txt">
<p class="kicker rv">La nostra storia</p>
<h2 class="rv rv-d1">AMÈ, da <em>Adele e Marta.</em></h2>
<p class="lead rv rv-d2">[Storia dell'Academy: come si sono incontrate le fondatrici, perché hanno deciso di insegnare, cosa le distingue.]</p>
<p class="rv rv-d2">Ogni corso è costruito attorno alla pratica guidata su pazienti reali. La teoria si studia prima, online; il tempo in presenza è dedicato al lavoro clinico, in gruppi piccoli e con la supervisione costante delle docenti.</p>
<div class="sig rv rv-d3"><b>Adele &amp; Marta</b><span>Fondatrici e docenti</span></div>
</div>
<div class="frame rv"><div class="ph" style="aspect-ratio:4/5"><img src="assets/img/docenti.jpg" alt="Le docenti di AMÈ TRAINING" style="object-position:50% 25%"></div></div>
</div>
</section>
<section id="metodo" class="sec alt">
<div class="wrap">
<div class="head"><div><p class="kicker rv">Il metodo</p><h2 class="rv rv-d1">Tre passaggi, <em>un solo obiettivo.</em></h2></div><p class="rv rv-d2">Teoria online, pratica guidata, attestato. Ogni passaggio prepara il successivo.</p></div>
{METHOD}
</div>
</section>
<section class="sec">
<div class="wrap">
<div class="head"><div><p class="kicker rv">La nostra filosofia</p><h2 class="rv rv-d1">Quello in cui <em>crediamo</em></h2></div></div>
<div class="req">
<div class="rv"><span class="ix">i.</span><b>Pazienti reali</b><p>La pratica si fa su pazienti selezionati, non su modelli o simulazioni.</p></div>
<div class="rv rv-d1"><span class="ix">ii.</span><b>Piccoli gruppi</b><p>Pochi partecipanti, così ognuno tratta 3–4 pazienti con il tempo necessario.</p></div>
<div class="rv rv-d2"><span class="ix">iii.</span><b>Sicurezza prima di tutto</b><p>Valutazione, consenso, gestione degli eventi avversi: parte integrante di ogni corso.</p></div>
<div class="rv rv-d3"><span class="ix">iv.</span><b>Trasparenza</b><p>Competenze e metodo, nessuna promessa di risultati. Attestato privato, non ECM.</p></div>
</div>
</div>
</section>
<section id="sede" class="sec alt">
<div class="wrap split">
<div class="frame rv"><div class="ph" style="aspect-ratio:16/11"><img src="assets/img/pratica-guidata.jpg" alt="Pratica guidata in ambulatorio" loading="lazy"></div></div>
<div class="txt">
<p class="kicker rv">La sede</p>
<h2 class="rv rv-d1">Un ambulatorio <em>a Vicenza.</em></h2>
<p class="rv rv-d2">La pratica si svolge in un ambulatorio attrezzato a Vicenza. L'indirizzo preciso viene comunicato con la conferma di iscrizione. [Struttura in definizione.]</p>
<p class="rv rv-d2 muted small">Partner per i materiali: in definizione. Loghi e menzioni saranno pubblicati solo dopo l'accordo con i partner.</p>
<div class="rv rv-d3"><a href="contatti.html" class="btn ghost">Contattaci {ARR}</a></div>
</div>
</div>
</section>
{cta_band().replace('style="padding-top:0"', '')}'''
    page("academy.html", "Academy", body, "academy", img="assets/img/docenti.jpg")


def build_docenti():
    body = page_head("Le docenti", "Chi ti guida, <em>paziente per paziente.</em>",
                     "Sono sempre le fondatrici a seguire la pratica in ambulatorio.", "docenti.jpg",
                     [("Home", "index.html"), ("Docenti", None)]) + f'''
<section class="sec"><div class="wrap">{TEAM}</div></section>
<section class="sec alt"><div class="wrap narrow">
<div class="head center"><div class="center"><p class="kicker rv">Video di presentazione</p><h2 class="rv rv-d1">Conosci Adele e Marta</h2></div></div>
<div class="video rv" style="background:linear-gradient(0deg,rgba(30,15,7,.55),rgba(30,15,7,.25)),url(assets/img/docenti.jpg) 50% 30%/cover"><span style="width:78px;height:78px;border-radius:50%;display:grid;place-items:center;background:var(--ivory);box-shadow:0 6px 0 #B9A47C,0 20px 30px -8px rgba(0,0,0,.6)">{ic("play", 26, "#3C2415", 1.6)}</span></div>
<p class="muted small" style="text-align:center;margin-top:16px">[Video in arrivo]</p>
</div></section>
{cta_band().replace('style="padding-top:0"', '')}'''
    page("docenti.html", "Docenti", body, "docenti", img="assets/img/docenti.jpg")


def build_corsi():
    body = page_head("I corsi", "Cinque percorsi, <em>dalle basi all'avanzato.</em>",
                     "Teoria online e pratica guidata su pazienti reali. Ogni modulo si prenota anche singolarmente.",
                     "pratica-guidata.jpg", [("Home", "index.html"), ("Corsi", None)]) + f'''
<section class="sec"><div class="wrap">{course_grid()}</div></section>
<section class="sec alt" aria-labelledby="h-path">
<div class="wrap">
<div class="head"><div><p class="kicker rv">Trova il tuo percorso</p><h2 id="h-path" class="rv rv-d1">Da dove <em>iniziare</em></h2></div><p class="rv rv-d2">Ogni corso avanzato parte dalle competenze del corso base corrispondente.</p></div>
<div class="paths">
<div class="path start rv"><p class="kicker">Se inizi ora</p><h3>AMÈ ESSENTIALS</h3><p style="font-size:16px">I fondamenti per avvicinarti alla medicina estetica con metodo, prima di scegliere un percorso.</p><a href="corso-essentials.html" class="btn sand" style="align-self:flex-start;margin-top:auto">Scopri {ARR}</a></div>
<div class="tracks">
<div class="track rv rv-d1"><p class="kicker plain">Tossina</p><a href="corso-toxin-1.html"><b>AMÈ TOXIN 1</b><small>Base · mezza giornata</small></a><span class="arr" aria-hidden="true">→</span><a href="corso-toxin-2.html"><b>AMÈ TOXIN 2</b><small>Avanzato · casi complessi</small></a></div>
<div class="track rv rv-d2"><p class="kicker plain">Filler</p><a href="corso-filler-1.html"><b>AMÈ FILLER 1</b><small>Base · fondamenti e sicurezza</small></a><span class="arr" aria-hidden="true">→</span><a href="corso-filler-2.html"><b>AMÈ FILLER 2</b><small>Avanzato · mezza giornata</small></a></div>
</div>
</div>
<div class="path rv" style="margin-top:24px;flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap"><div class="stack" style="gap:6px"><h3>Non sai da quale corso iniziare?</h3><p>Scrivici due righe sulla tua esperienza: ti consigliamo il percorso più adatto.</p></div><a href="contatti.html?tema=percorso" class="btn">Chiedi un consiglio {ARR}</a></div>
</div>
</section>
<section class="sec"><div class="wrap"><div class="head"><div><p class="kicker rv">Requisiti</p><h2 class="rv rv-d1">Chi può partecipare</h2></div></div>{REQ}</div></section>
{cta_band()}'''
    page("corsi.html", "Corsi", body, "corsi", img="assets/img/pratica-guidata.jpg")


def build_course(c):
    prog = [("Prima del corso", "Teoria online", "Lezione registrata di circa 30 minuti e Course Book in PDF, nella tua area riservata."),
            (c["slot"] if c["slot"] != "In definizione" else "In ambulatorio", "Briefing e valutazione", "Ripasso dei punti chiave, valutazione dei pazienti e pianificazione dei trattamenti insieme alle docenti."),
            ("In ambulatorio", "Pratica guidata su pazienti", "Ogni partecipante tratta 3–4 pazienti, con la supervisione diretta delle docenti in ogni passaggio."),
            ("Chiusura", "Confronto e attestato", "Confronto sui casi trattati, domande aperte e consegna dell'attestato privato di partecipazione, non ECM.")]
    acc = "".join(f'<details class="acc"{" open" if i == 0 else ""}><summary><span><span class="when">{w}</span>{t}</span><span class="sign" aria-hidden="true"></span></summary><p>{d}</p></details>' for i, (w, t, d) in enumerate(prog))
    objs = "".join(f"<li>{o}</li>" for o in c["objectives"])
    nxt = BY_ID.get(c["next"]) if c["next"] else None
    next_html = ""
    if nxt:
        next_html = f'''<section class="sec dark grain"><div class="wrap split" style="align-items:center">
<div class="stack"><p class="kicker">Il passo successivo</p><h2>{nxt["name"]}</h2><p style="color:#E6DBC6">{nxt["summary"]}</p></div>
<div style="justify-self:end"><a href="{url(nxt)}" class="btn sand">Scopri {nxt["name"].replace("AMÈ ", "")} {ARR}</a></div></div></section>'''
    cfaq = [("Serve esperienza precedente?", c["audience"]),
            ("Cosa è incluso nella quota?", "Lezione online, Course Book, materiali per la pratica e 3–4 pazienti a partecipante già selezionati. La quota è in definizione."),
            ("Cosa devo portare?", "[Indicazioni pratiche in definizione: documenti, abbigliamento, materiali.]"),
            ("Ricevo un attestato?", "Sì: un attestato privato di partecipazione, non ECM, firmato dalle docenti.")]
    if c["id"] in ("toxin-1", "filler-2"):
        cfaq.append(("Posso prenotare anche l'altro modulo della giornata?", "Sì. TOXIN 1 si svolge al mattino e FILLER 2 al pomeriggio: i due moduli si prenotano anche separatamente."))
    ld = {"@context": "https://schema.org", "@type": "Course", "name": c["name"], "description": c["summary"],
          "provider": {"@type": "EducationalOrganization", "name": "AMÈ TRAINING"}, "inLanguage": "it"}
    body = f'''<section class="page-h grain" style="--img:url(../img/{c["img"]})"><div class="wrap">
<nav class="crumb" aria-label="Percorso"><a href="index.html">Home</a> / <a href="corsi.html">Corsi</a> / {c["name"]}</nav>
<div style="display:flex;gap:8px;flex-wrap:wrap" class="rv"><span class="tag">{c["kicker"]}</span><span class="tag">Livello {c["level"].lower()}</span><span class="tag">{c["duration"]}</span></div>
<h1 class="rv rv-d1">{c["name"]}</h1>
<p class="lead rv rv-d2" style="font-family:var(--serif);font-style:italic;font-size:clamp(22px,2.2vw,30px);color:var(--sand)">{c["claim"]}</p>
</div></section>
<section class="wrap" style="padding-top:clamp(48px,6vw,80px);padding-bottom:var(--sec)">
<div class="course">
<div style="display:flex;flex-direction:column;gap:64px">
<p class="lead rv">{c["intro"]}</p>
<div class="gallery rv">
<div class="ph"><img src="assets/img/{c["img"]}" alt="Dettaglio del corso {c["name"]}"></div>
<div class="ph"><img src="assets/img/fiala.jpg" alt="Fiala e siringa su un vassoio" loading="lazy"></div>
<div class="ph"><img src="assets/img/pratica-guidata.jpg" alt="Pratica guidata in ambulatorio" loading="lazy"></div>
</div>
<div class="stack"><h2 class="rv" style="font-size:clamp(32px,3.2vw,44px)">Obiettivi <em>formativi</em></h2><ul class="obj rv">{objs}</ul></div>
<div class="stack prog"><h2 class="rv" style="font-size:clamp(32px,3.2vw,44px)">Programma</h2><div class="faq" style="margin:0;max-width:none">{acc}</div><p class="muted small">Programma indicativo, in definizione con le docenti.</p></div>
<div class="stack"><h2 class="rv" style="font-size:clamp(32px,3.2vw,44px)">A chi è rivolto</h2><p class="rv">{c["audience"]}</p></div>
</div>
<aside class="book rv" aria-label="Prenotazione" data-course-box="{c["id"]}">
<p class="kicker">Prossima edizione</p>
<p data-next-date style="font:400 28px/1.2 var(--serif);color:var(--esp)">{"Metà febbraio 2027" if c.get("pilot") else "Date in definizione"}</p>
<dl><div><dt>Durata</dt><dd>{c["duration"]}</dd></div><div><dt>Sede</dt><dd>Ambulatorio a Vicenza</dd></div><div><dt>Teoria</dt><dd>Online, ~30 minuti</dd></div><div><dt>Pratica</dt><dd>3–4 pazienti a testa</dd></div><div><dt>Gruppo</dt><dd>Piccolo, posti limitati</dd></div><div><dt>Attestato</dt><dd>Privato, non ECM</dd></div></dl>
<div class="price"><span class="muted small">Quota</span><b data-price>In definizione</b></div>
<div data-book-cta>{cta_main("btn block", "Entra nella lista d’attesa")}</div>
<p class="muted" style="font-size:13px">All'apertura delle prenotazioni questo pulsante porta alla scelta della data e al pagamento online.</p>
</aside>
</div>
</section>
<section class="sec alt" aria-labelledby="h-incl">
<div class="wrap">
<div class="head"><div><p class="kicker rv">Cosa è incluso</p><h2 id="h-incl" class="rv rv-d1">Tutto quello che serve, <em>prima e dopo.</em></h2></div></div>
<div class="req">
<div class="rv"><span class="ix">{ic("play", 26)}</span><b>Lezione online</b><p>Circa 30 minuti di teoria registrata, sempre disponibile nell'area riservata.</p></div>
<div class="rv rv-d1"><span class="ix">{ic("book", 26)}</span><b>Course Book</b><p>Il manuale del corso in PDF, da consultare prima e dopo la pratica.</p></div>
<div class="rv rv-d2"><span class="ix">{ic("hand", 26)}</span><b>Materiali e pazienti</b><p>Materiali per la pratica e 3–4 pazienti a partecipante, già selezionati.</p></div>
<div class="rv rv-d3"><span class="ix">{ic("cert", 26)}</span><b>Attestato</b><p>Attestato privato di partecipazione, non ECM, firmato dalle docenti.</p></div>
</div>
</div>
</section>
<section class="sec"><div class="wrap"><div class="head"><div><p class="kicker rv">Docenti del corso</p><h2 class="rv rv-d1">Adele e Marta</h2></div><a href="docenti.html" class="link rv">Biografie {ARR}</a></div>{TEAM}</div></section>
<section class="sec alt"><div class="wrap"><div class="head center"><div class="center"><p class="kicker rv">Domande sul corso</p><h2 class="rv rv-d1">FAQ di {c["name"].replace("AMÈ ", "")}</h2></div></div>{faq_block(cfaq)}</div></section>
{next_html}'''
    extra = f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>\n'
    page(url(c), c["name"], body, "corsi", desc=c["summary"], img=f"assets/img/{c['img']}", extra=extra)


def build_calendario():
    chips = "".join(f'<button type="button" class="chip" data-cal-filter="{f}" aria-pressed="{str(f == "tutti").lower()}">{l}</button>'
                    for f, l in [("tutti", "Tutti")] + [(c["id"], c["name"].replace("AMÈ ", "")) for c in COURSES])
    body = page_head("Calendario", "Le prossime <em>date.</em>",
                     "Date, fascia oraria, sede e posti rimasti. Prima del lancio: date in definizione, iscriviti alla lista d'attesa.",
                     "aula.jpg", [("Home", "index.html"), ("Calendario", None)]) + f'''
<section class="sec"><div class="wrap">
<div class="filters" role="group" aria-label="Filtra per corso">{chips}</div>
<div class="dates" data-dates data-limit="0" data-group="month"></div>
<p id="cal-empty" class="muted" hidden>Nessuna data in calendario per questo corso. <a href="index.html#lista">Iscriviti alla lista d'attesa</a> per ricevere le nuove date.</p>
</div></section>
{waitlist_section()}'''
    page("calendario.html", "Calendario", body, "calendario", scripts=())


def build_prenotazione():
    methods = "".join(f'<span class="pm">{m}</span>' for m in ("VISA", "Mastercard", "Amex", "Apple Pay", "Google Pay", "PayPal", "Klarna"))
    body = page_head("Iscrizione", "Prenota <em>il tuo posto.</em>", "Tre passaggi: scegli la data, inserisci i tuoi dati, scegli come pagare.",
                     "pratica-guidata.jpg", [("Home", "index.html"), ("Prenotazione", None)]) + f'''
<section class="sec bk-sec"><div class="wrap">
<div class="demo-bar" id="bk-demo" hidden>Anteprima dimostrativa: data e importi di esempio, nessun pagamento reale.</div>
<ol class="stepper" aria-label="Passaggi"><li class="on" data-step="1"><i>1</i>Corso e data</li><li data-step="2"><i>2</i>I tuoi dati</li><li data-step="3"><i>3</i>Pagamento</li></ol>
<div class="split bk-grid">
<form class="stack" id="booking" novalidate>
<div data-panel="1" class="stack">
<h2 class="bk-h">Scegli corso e data</h2>
<div class="stack" id="bk-sessions" style="gap:14px"><p class="muted">Caricamento delle date…</p></div>
</div>

<div data-panel="2" class="stack" hidden>
<h2 class="bk-h">I tuoi dati</h2>
<div class="form bk-card">
<p class="kicker">Partecipante</p>
<div class="grid2"><label class="fl">Nome<input name="first_name" autocomplete="given-name" required></label><label class="fl">Cognome<input name="last_name" autocomplete="family-name" required></label></div>
<div class="grid2"><label class="fl">Email<input type="email" name="email" autocomplete="email" required inputmode="email"></label><label class="fl">Telefono<input type="tel" name="phone" autocomplete="tel" inputmode="tel"></label></div>
<div class="grid2"><label class="fl">Ordine dei Medici di (provincia)<input name="ordine_province" required></label><label class="fl">N. iscrizione all'Ordine<input name="ordine_number" required inputmode="numeric"></label></div>
<label class="fl">Specializzazione (facoltativo)<input name="specialization"></label>
</div>
<div class="form bk-card">
<p class="kicker">Fatturazione</p>
<div class="seg" role="radiogroup" aria-label="Intestazione della fattura">
<label><input type="radio" name="invoice_type" value="privato" checked><span>Privato</span></label>
<label><input type="radio" name="invoice_type" value="professionista"><span>Libero professionista</span></label>
<label><input type="radio" name="invoice_type" value="azienda"><span>Struttura / società</span></label>
</div>
<div data-inv="azienda" hidden><label class="fl">Ragione sociale<input name="company_name" data-req="azienda" autocomplete="organization"></label></div>
<div class="grid2">
<label class="fl">Codice fiscale<input name="tax_code" autocapitalize="characters" maxlength="16"></label>
<label class="fl" data-inv="professionista azienda" hidden>Partita IVA<input name="vat_number" data-req="professionista azienda" inputmode="numeric" maxlength="13"></label>
</div>
<label class="fl">Indirizzo di fatturazione<input name="billing_address" autocomplete="street-address" placeholder="Via, numero, CAP, città"></label>
<div class="grid2" data-inv="professionista azienda" hidden>
<label class="fl">Codice destinatario SDI<input name="sdi_code" maxlength="7" autocapitalize="characters" placeholder="7 caratteri"></label>
<label class="fl">oppure PEC<input type="email" name="pec" inputmode="email"></label>
</div>
<p class="muted small">Ricevi la fattura elettronica dopo il pagamento.</p>
</div>
<div class="form bk-card">
<label class="fl">Note (facoltativo)<textarea name="notes" rows="3" placeholder="Esigenze particolari, domande…"></textarea></label>
<label class="check"><input type="checkbox" name="accept_terms" required><span>Accetto i <a href="termini.html" target="_blank">Termini e le condizioni di iscrizione, cancellazione e rimborso</a> e ho letto l'<a href="privacy.html" target="_blank">informativa privacy</a>. (obbligatorio)</span></label>
<label class="check"><input type="checkbox" name="marketing"><span>Acconsento a ricevere comunicazioni su corsi e novità. (facoltativo)</span></label>
</div>
</div>

<div data-panel="3" class="stack" hidden>
<h2 class="bk-h">Come vuoi pagare?</h2>
<div class="pay-opts" id="bk-pay" role="radiogroup" aria-label="Modalità di pagamento">
<label class="pay"><input type="radio" name="payment_option" value="saldo" checked>
<span class="pay-i">{ic("card", 22)}</span>
<span class="pay-t"><b>Paga l'intera quota</b><small>Carta, Apple Pay, Google Pay, PayPal o Klarna in 3 rate senza interessi. Conferma immediata.</small></span>
<span class="pay-a" data-amt="saldo">—</span><em class="pay-tag">Più scelto</em></label>
<label class="pay" id="bk-pay-acconto"><input type="radio" name="payment_option" value="acconto">
<span class="pay-i">{ic("split", 22)}</span>
<span class="pay-t"><b>Acconto ora, saldo dopo</b><small data-txt="acconto">Blocchi il posto con l'acconto e paghi il resto dall'area riservata prima del corso.</small></span>
<span class="pay-a" data-amt="acconto">—</span></label>
<label class="pay"><input type="radio" name="payment_option" value="bonifico">
<span class="pay-i">{ic("bank", 22)}</span>
<span class="pay-t"><b>Bonifico bancario</b><small>Il posto resta riservato per 3 giorni. Ti inviamo subito le coordinate via email.</small></span>
<span class="pay-a" data-amt="bonifico">—</span></label>
</div>
<div class="pay-trust">
<div class="pms">{methods}</div>
<ul><li>{ic("lock", 16)}<span>Pagamento protetto da Stripe e 3D Secure: i dati della carta non passano dal nostro sito.</span></li>
<li>{ic("receipt", 16)}<span>Fattura elettronica intestata a te o alla tua struttura.</span></li>
<li>{ic("shield", 16)}<span>Condizioni di cancellazione e rimborso chiare, nei <a href="termini.html" target="_blank">Termini</a>.</span></li></ul>
</div>
</div>

<div data-panel="4" class="stack" hidden>
<div class="form bk-card done-card">
<span class="done-ic">{ic("check", 26, sw=2)}</span>
<h2 class="bk-h">Posto riservato per 3 giorni</h2>
<p>Ti abbiamo inviato queste coordinate anche via email. Appena riceviamo il bonifico confermiamo l'iscrizione e si sblocca la tua area riservata.</p>
<div class="iban" id="bk-iban"></div>
<div style="display:flex;gap:12px;flex-wrap:wrap"><a href="area-riservata.html" class="btn">Area riservata {ARR}</a><a href="index.html" class="btn ghost">Torna alla home</a></div>
</div>
</div>

<div id="bk-msg" role="status"></div>
<div class="bk-nav" id="bk-nav"><button type="button" class="btn ghost" id="bk-back" hidden>Indietro</button><button type="button" class="btn" id="bk-next">Continua {ARR}</button></div>
</form>
<aside class="summary" aria-live="polite"><p class="kicker">Riepilogo</p><h3 id="sum-course">Seleziona una data</h3>
<div class="rows"><div><span>Data</span><span id="sum-date">—</span></div><div><span>Fascia</span><span id="sum-slot">—</span></div><div><span>Sede</span><span id="sum-loc">—</span></div><div><span>Quota</span><span id="sum-price">—</span></div>
<div class="sum-today"><span>Da pagare oggi</span><span id="sum-today">—</span></div><div id="sum-rest-row" hidden><span>Residuo</span><span id="sum-rest">—</span></div></div>
<p style="font-size:13.5px;color:#CDBFA6">Include teoria online, Course Book, materiali, pratica su 3–4 pazienti e attestato privato, non ECM.</p></aside>
</div>
</div></section>'''
    page("prenotazione.html", "Prenotazione", body, scripts=("booking",))


def build_area():
    tabs = [("panoramica", "home", "Panoramica"), ("lezioni", "play", "Lezioni"), ("pagamenti", "card", "Pagamenti"), ("attestati", "cert", "Attestati"), ("profilo", "user", "Profilo")]
    tabbar = "".join(f'<button type="button" role="tab" id="tab-{k}" aria-controls="pane-{k}" aria-selected="false" data-tab="{k}">{ic(i, 18)}<span>{l}</span></button>' for k, i, l in tabs)
    body = page_head("Area riservata", "La tua <em>area corsi.</em>", "Lezioni, avanzamento, pagamenti e attestati in un unico posto. Accesso con la tua email, senza password.",
                     "docente-pratica.jpg", [("Home", "index.html"), ("Area riservata", None)]) + f'''
<section class="sec area-sec"><div class="wrap">
<div class="demo-bar" id="area-demo" hidden>Anteprima dimostrativa con dati di esempio. Gli iscritti vedranno qui i propri corsi.</div>

<div id="area-login" class="login-grid">
<form class="form login-card" data-form="login" novalidate>
<span class="done-ic">{ic("lock", 24, sw=1.6)}</span>
<h2 style="font-size:clamp(30px,3vw,38px)">Accedi</h2>
<p>Inserisci l'email usata per l'iscrizione: ti inviamo un link di accesso, senza password da ricordare.</p>
<label class="fl">Email<input type="email" name="email" autocomplete="email" inputmode="email" required></label>
<button type="submit" class="btn block">Inviami il link {ARR}</button>
<p class="muted small">L'area si sblocca appena la prenotazione è confermata.</p>
</form>
<div class="login-side">
<p class="kicker">Cosa trovi</p>
<ul class="perks-list">
<li><i>{ic("play", 18)}</i><span><b>Teoria online</b>Circa 30 minuti di lezioni registrate per corso, da seguire prima della pratica.</span></li>
<li><i>{ic("book", 18)}</i><span><b>Course Book e materiali</b>Il manuale del corso in PDF, da scaricare.</span></li>
<li><i>{ic("card", 18)}</i><span><b>Pagamenti</b>Stato della quota, saldo del residuo e ricevute.</span></li>
<li><i>{ic("cert", 18)}</i><span><b>Attestato</b>Scaricabile dopo la giornata in ambulatorio.</span></li>
</ul>
<a href="area-riservata.html?demo=1" class="btn ghost sm" style="align-self:flex-start">Guarda un'anteprima {ARR}</a>
</div>
</div>

<div id="area-app" class="dash" hidden>
<div class="dash-top">
<div class="who"><span class="avatar" id="area-avatar">·</span><div><small class="who-k">La tua area</small><h2 id="area-hello">Ciao</h2></div></div>
<button type="button" class="btn ghost sm" id="area-logout">{ic("logout", 16)}Esci</button>
</div>
<div class="tabs" role="tablist" aria-label="Sezioni dell'area riservata">{tabbar}</div>

<div class="pane" id="pane-panoramica" role="tabpanel" aria-labelledby="tab-panoramica" hidden>
<div class="dash-grid">
<div class="next-card" id="area-next"></div>
<div class="ring-card"><div class="ring" id="area-ring" style="--p:0"><b id="area-ring-pct">0%</b><small>teoria</small></div><p id="area-ring-txt" class="small"></p><button type="button" class="btn sm" data-go="lezioni">Continua le lezioni {ARR}</button></div>
</div>
<div class="todo"><h3>Prima del corso</h3><ol id="area-todo"></ol></div>
</div>

<div class="pane" id="pane-lezioni" role="tabpanel" aria-labelledby="tab-lezioni" hidden>
<div class="course-switch" id="area-courses"></div>
<div class="learn">
<div class="stack" style="gap:18px;min-width:0">
<div class="video" id="area-video"><p>Seleziona una lezione</p></div>
<div class="learn-head"><h3 id="area-title"></h3><button type="button" class="btn sm" id="area-nextlesson" hidden>Lezione successiva {ARR}</button></div>
<p class="muted" id="area-desc"></p>
</div>
<div class="stack" style="gap:14px;min-width:0">
<div class="prog-line"><span class="small"><b id="area-pct">0%</b> completato</span><div class="progress"><i id="area-bar"></i></div></div>
<div class="lessons" id="area-lessons"></div>
<div id="area-materials" class="stack" style="gap:10px"></div>
</div>
</div>
</div>

<div class="pane" id="pane-pagamenti" role="tabpanel" aria-labelledby="tab-pagamenti" hidden>
<div id="area-pay" class="stack" style="gap:18px"></div>
<p class="muted small" style="margin-top:18px">Per la fattura o per pagare con bonifico scrivi a <a href="contatti.html">AMÈ TRAINING</a>.</p>
</div>

<div class="pane" id="pane-attestati" role="tabpanel" aria-labelledby="tab-attestati" hidden>
<div id="area-certs" class="cert-grid"></div>
</div>

<div class="pane" id="pane-profilo" role="tabpanel" aria-labelledby="tab-profilo" hidden>
<div class="form profile" id="area-profile"></div>
</div>
<div id="area-msg" role="status"></div>
</div>

<div id="area-empty" class="form narrow" style="max-width:640px;margin:0 auto" hidden><h2 style="font-size:32px">Nessun corso attivo</h2><p>Questa email non risulta ancora iscritta a un corso. Se hai appena pagato, attendi qualche minuto e ricarica la pagina.</p><div style="display:flex;gap:12px;flex-wrap:wrap"><a href="corsi.html" class="btn">Scopri i corsi {ARR}</a><button type="button" class="btn ghost" id="area-logout2">Esci</button></div></div>
</div></section>'''
    page("area-riservata.html", "Area riservata", body, scripts=("area",))


def build_certificato():
    body = f'''<main id="main" class="cert-wrap">
<div class="cert-tools"><a href="area-riservata.html#attestati" class="btn ghost sm">← Area riservata</a><button type="button" class="btn sm" onclick="window.print()">{ic("download", 16)}Scarica PDF / Stampa</button></div>
<div class="cert" id="cert"><p class="muted">Caricamento dell'attestato…</p></div>
<p class="muted small cert-note">Nella finestra di stampa scegli «Salva come PDF». Orientamento orizzontale.</p>
</main>'''
    with open(os.path.join(ROOT, "certificato.html"), "w", encoding="utf-8") as f:
        f.write(head("Attestato di partecipazione") + f'<body class="cert-body">{body}' +
                '\n<script src="assets/js/config.js"></script><script src="assets/js/data.js"></script><script src="assets/vendor/supabase.js" defer></script>'
                '<script src="assets/js/site.js" defer></script><script src="assets/js/certificato.js" defer></script></body></html>')


def build_conferma():
    body = page_head("Conferma", "<span id='cf-title'>Un attimo…</span>", "", "seta.jpg") + f'''
<section class="sec"><div class="wrap narrow"><div class="form stack" id="cf-box" style="max-width:720px;margin:0 auto"><p id="cf-text">Verifica in corso.</p>
<div style="display:flex;gap:14px;flex-wrap:wrap"><a href="index.html" class="btn">Torna alla home {ARR}</a><a href="area-riservata.html" class="btn ghost" id="cf-area" hidden>Area riservata</a></div></div></div></section>'''
    page("conferma.html", "Conferma", body, scripts=("conferma",))


def build_contatti():
    body = page_head("Contatti", "Parliamone.", "Domande sui corsi, sul percorso più adatto o sulle date: rispondiamo entro due giorni lavorativi.",
                     "gruppo.jpg", [("Home", "index.html"), ("Contatti", None)]) + f'''
<section class="sec"><div class="wrap split" style="align-items:start">
<div class="stack">
<p class="kicker rv">Scrivici</p><h2 class="rv rv-d1">Siamo qui per <em>aiutarti a scegliere.</em></h2>
<div class="perks rv rv-d2" style="border-color:var(--line)"><div style="border-color:var(--line)"><i>{ic("mail", 14, sw=1.8)}</i>[email@dominio.it]</div><div style="border-color:var(--line)"><i>{ic("pin", 14, sw=1.8)}</i>Ambulatorio a Vicenza</div><div style="border-color:var(--line)"><i>{ic("ig", 14, sw=1.8)}</i>Instagram [@account]</div></div>
</div>
<form class="form rv" data-form="contact" novalidate>
<div class="grid2"><label class="fl">Nome e cognome<input name="name" autocomplete="name" required></label><label class="fl">Email<input type="email" name="email" autocomplete="email" required></label></div>
<div class="grid2"><label class="fl">Telefono (facoltativo)<input type="tel" name="phone" autocomplete="tel"></label>
<label class="fl">Argomento<select name="topic"><option value="info">Informazioni sui corsi</option><option value="percorso">Consiglio sul percorso</option><option value="date">Date e posti</option><option value="altro">Altro</option></select></label></div>
<label class="fl">Messaggio<textarea name="message" required></textarea></label>
<label class="check"><input type="checkbox" name="privacy" required><span>Ho letto l'<a href="privacy.html">informativa privacy</a>. (obbligatorio)</span></label>
<button type="submit" class="btn block">Invia il messaggio {ARR}</button>
</form>
</div></section>'''
    page("contatti.html", "Contatti", body, "contatti")


def build_admin():
    body = page_head("Pannello", "Gestione <em>AMÈ TRAINING.</em>", "Date e posti, prenotazioni, lista d'attesa, messaggi e lezioni.", "seta.jpg") + f'''
<section class="sec"><div class="wrap">
<div id="ad-login" style="max-width:520px;margin:0 auto"><form class="form" data-form="admin-login" novalidate><h2 style="font-size:32px">Accesso amministratori</h2><label class="fl">Email<input type="email" name="email" required></label><button class="btn block" type="submit">Inviami il link {ARR}</button><p class="muted small">Solo gli indirizzi registrati come amministratori vedono i dati.</p></form></div>
<div id="ad-app" hidden>
<div style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:20px"><div class="tabs" role="tablist">
<button class="chip" data-tab="sessions" aria-pressed="true">Date e posti</button><button class="chip" data-tab="bookings" aria-pressed="false">Prenotazioni</button><button class="chip" data-tab="waitlist" aria-pressed="false">Lista d'attesa</button><button class="chip" data-tab="contacts" aria-pressed="false">Messaggi</button><button class="chip" data-tab="lessons" aria-pressed="false">Lezioni</button><button class="chip" data-tab="courses" aria-pressed="false">Corsi e prezzi</button></div>
<div style="display:flex;gap:12px;align-items:center"><span class="small muted" id="ad-user"></span><button class="btn ghost sm" id="ad-logout" type="button">Esci</button></div></div>
<div id="ad-msg" role="status"></div>
<div id="ad-body"></div>
</div>
</div></section>'''
    page("admin.html", "Pannello", body, scripts=("admin",))


def build_legal(name, title, sections):
    body = page_head("Informazioni legali", title, "", "seta.jpg", [("Home", "index.html"), (title, None)])
    body += '<section class="sec"><div class="wrap"><div class="prose"><p class="note">Bozza: il testo definitivo va redatto o verificato da un professionista prima della pubblicazione.</p>'
    for h, p in sections:
        body += f"<h2>{h}</h2><p>{p}</p>"
    body += "</div></div></section>"
    page(name, title, body)


def build_coming_soon():
    pills = "".join(f'<label><input type="checkbox" name="courses" value="{c["id"]}"><span>{c["name"].replace("AMÈ ", "")}</span></label>' for c in COURSES)
    html = head("Presto online", DESC) + f'''
<body style="background:var(--esp-d)">
<main id="main" class="grain" style="min-height:100svh;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);background:var(--esp-d);color:#EDE4D2">
<div style="position:relative;min-height:46vh;overflow:hidden"><img src="assets/img/hero.jpg" alt="Pratica guidata AMÈ TRAINING" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:62% 30%;animation:kb 26s ease-out both"><div style="position:absolute;inset:0;background:linear-gradient(90deg,transparent 40%,var(--esp-d))"></div></div>
<div style="display:flex;flex-direction:column;justify-content:center;gap:26px;padding:clamp(36px,6vw,90px)">
<span class="logo" style="color:var(--ivory);align-self:flex-start"><b style="font-size:46px">AMÈ</b><span style="font-size:10px">TRAINING</span><i></i></span>
<p class="kicker" style="color:var(--sand)">Presto online · febbraio 2027</p>
<h1 style="color:var(--ivory);font-size:clamp(40px,5vw,72px)">La medicina estetica si impara <em style="color:var(--sand)">con le mani.</em></h1>
<p class="lead" style="color:#E6DBC6">Formazione pratica per medici: teoria online e pratica guidata su pazienti reali a Vicenza. Iscriviti per ricevere date e quote prima degli altri.</p>
<form class="form" data-form="waitlist" data-source="coming-soon" novalidate>
<div class="grid2"><label class="fl">Nome<input name="first_name" required autocomplete="given-name"></label><label class="fl">Cognome<input name="last_name" required autocomplete="family-name"></label></div>
<label class="fl">Email<input type="email" name="email" required autocomplete="email"></label>
<input type="hidden" name="profession" value="">
<fieldset style="border:0;padding:0;margin:0"><legend class="fl" style="margin-bottom:12px">Corsi di interesse</legend><div class="pills">{pills}</div></fieldset>
<label class="hp" aria-hidden="true">Sito web<input type="text" name="website" tabindex="-1" autocomplete="off"></label>
<label class="check"><input type="checkbox" name="privacy" required><span>Ho letto l'<a href="privacy.html">informativa privacy</a> e acconsento al trattamento dei dati. (obbligatorio)</span></label>
<label class="check"><input type="checkbox" name="marketing"><span>Acconsento a ricevere comunicazioni promozionali. (facoltativo)</span></label>
<button class="btn block" type="submit">Entra nella lista d'attesa {ARR}</button>
</form>
<p class="small" style="color:#CDBFA6"><a href="privacy.html" style="color:#E6DBC6">Privacy</a> · <a href="cookie.html" style="color:#E6DBC6">Cookie</a> · Attestato privato, non ECM</p>
</div>
</main>
<style>@media (max-width:900px){{main#main{{grid-template-columns:minmax(0,1fr)!important}}}}</style>
<script src="assets/js/config.js"></script>
<script src="assets/js/data.js"></script>
<script src="assets/vendor/supabase.js" defer></script>
<script src="assets/js/site.js" defer></script>
</body></html>'''
    with open(os.path.join(ROOT, "coming-soon.html"), "w", encoding="utf-8") as f:
        f.write(html)
    print("scritto coming-soon.html")


def build_404():
    body = page_head("Pagina non trovata", "Questa pagina <em>non esiste.</em>", "Forse è stata spostata. Riparti dalla home o dai corsi.", "seta.jpg") + \
        f'<section class="sec"><div class="wrap" style="display:flex;gap:16px;flex-wrap:wrap"><a href="index.html" class="btn">Home {ARR}</a><a href="corsi.html" class="btn ghost">I corsi</a></div></section>'
    page("404.html", "Pagina non trovata", body)


def build_data_js():
    data = [{k: c[k] for k in ("id", "name", "family", "level", "duration", "img")} for c in COURSES]
    fallback = [{"id": "pilot", "course_id": "essentials", "starts_at": "2027-02-15T09:00:00+01:00", "slot": "giornata", "location": "Vicenza",
                 "seats_total": 6, "seats_left": 6, "price_cents": None, "booking_open": False, "label": "Edizione pilota", "date_tbc": True}]
    with open(os.path.join(ROOT, "assets/js/data.js"), "w", encoding="utf-8") as f:
        f.write("/* Generato da tools/build.py: dati dei corsi e date di riserva (se il database non risponde) */\n")
        f.write(f"window.AME_COURSES = {json.dumps(data, ensure_ascii=False)};\n")
        f.write(f"window.AME_FALLBACK_SESSIONS = {json.dumps(fallback, ensure_ascii=False)};\n")
    print("scritto assets/js/data.js")


if __name__ == "__main__":
    build_data_js()
    build_home(); build_academy(); build_docenti(); build_corsi()
    for c in COURSES:
        build_course(c)
    build_calendario(); build_prenotazione(); build_area(); build_certificato(); build_conferma(); build_contatti(); build_admin()
    build_coming_soon(); build_404()
    build_legal("privacy.html", "Informativa privacy", [
        ("Titolare del trattamento", "[Ragione sociale, sede, P.IVA, email di contatto per la privacy.]"),
        ("Dati raccolti", "Lista d'attesa: nome, cognome, email, professione, numero di iscrizione all'Ordine (facoltativo), corsi di interesse. Prenotazioni: dati anagrafici, recapiti, numero di iscrizione all'Ordine, dati di fatturazione. Area riservata: email di accesso e avanzamento delle lezioni."),
        ("Finalità e basi giuridiche", "Gestione della lista d'attesa (consenso), esecuzione del contratto di iscrizione, obblighi fiscali, invio di comunicazioni promozionali solo con consenso separato e revocabile."),
        ("Fornitori", "Hosting del database e autenticazione: Supabase (UE, Francoforte). Pagamenti: Stripe. Email transazionali: [fornitore]. Video: [Vimeo]."),
        ("Conservazione", "[Tempi di conservazione per ciascuna categoria di dati.]"),
        ("Diritti", "Accesso, rettifica, cancellazione, limitazione, portabilità, opposizione e reclamo al Garante. Per esercitarli: [email]."),
    ])
    build_legal("cookie.html", "Cookie policy", [
        ("Cosa sono i cookie", "Piccoli file salvati dal browser. Il sito usa solo cookie e archiviazione locale necessari al funzionamento finché non dai il consenso ad altre categorie."),
        ("Cookie necessari", "Preferenze sui cookie e sessione dell'area riservata (archiviazione locale del browser). Non richiedono consenso."),
        ("Statistiche e marketing", "Attivati solo dopo il tuo consenso dal banner. [Elenco strumenti, quando attivati.]"),
        ("Come gestire il consenso", "Puoi modificare le preferenze in qualsiasi momento dal link «Preferenze cookie» in fondo a ogni pagina."),
    ])
    build_legal("termini.html", "Termini e condizioni", [
        ("Iscrizione", "L'iscrizione è riservata ai medici iscritti all'Ordine ed è confermata al ricevimento del pagamento."),
        ("Modalità di pagamento", "Puoi pagare l'intera quota online (carta, Apple Pay, Google Pay e gli altri metodi proposti da Stripe), versare un acconto online e saldare il residuo dall'area riservata entro la scadenza indicata, oppure pagare con bonifico bancario entro 3 giorni dalla prenotazione. Se il residuo o il bonifico non arrivano entro la scadenza, il posto può essere liberato. [Importo dell'acconto, scadenze e trattamento dell'acconto in caso di rinuncia: da confermare.]"),
        ("Fatturazione", "Dopo il pagamento viene emessa fattura elettronica secondo i dati inseriti nella prenotazione (privato, libero professionista o struttura). [Regime IVA e dettagli: da definire con il commercialista.]"),
        ("Cancellazione e rimborso", "[Condizioni di cancellazione, rimborso e sostituzione del partecipante: da definire.]"),
        ("Attestato", "Al termine del corso viene rilasciato un attestato privato di partecipazione, non ECM."),
        ("Area riservata", "L'accesso a video e materiali è personale e non cedibile. È vietato scaricare, registrare o condividere i contenuti."),
    ])
