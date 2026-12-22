/* AMÈ TRAINING · interazioni comuni e collegamento al database (nessuna libreria oltre a supabase-js) */
(function () {
  'use strict';
  var d = document, w = window;
  var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = w.matchMedia && w.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, r) { return (r || d).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };

  /* ---------------------------------------------------------- API condivisa */
  var cfg = w.AME_CONFIG || {};
  var client = null;
  var AME = w.AME = {
    $: $, $$: $$,
    esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
    sb: function () {
      if (client) return client;
      if (!cfg.supabaseUrl || !cfg.supabaseKey || !w.supabase) return null;
      client = w.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'implicit' } });
      return client;
    },
    fn: function (name, body, token) {
      var hd = { 'Content-Type': 'application/json', apikey: cfg.supabaseKey };
      if (token) hd.Authorization = 'Bearer ' + token;
      return fetch(cfg.supabaseUrl + '/functions/v1/' + name, {
        method: 'POST', headers: hd,
        body: JSON.stringify(body)
      }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'Errore ' + r.status); return j; }); });
    },
    course: function (id) { return (w.AME_COURSES || []).filter(function (c) { return c.id === id; })[0] || { name: id, id: id }; },
    money: function (c) { return c == null ? 'In definizione' : (c / 100).toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: c % 100 ? 2 : 0 }); },
    slot: function (s) { return { mattina: 'Mattina', pomeriggio: 'Pomeriggio', giornata: 'Giornata intera' }[s] || s; },
    dateParts: function (iso, tbc) {
      var dt = new Date(iso);
      var m = dt.toLocaleDateString('it-IT', { month: 'short', timeZone: 'Europe/Rome' }).replace('.', '').toUpperCase();
      return { day: tbc ? 'Metà' : dt.toLocaleDateString('it-IT', { day: 'numeric', timeZone: 'Europe/Rome' }), mon: m, year: dt.getFullYear(),
        long: tbc ? 'Metà ' + dt.toLocaleDateString('it-IT', { month: 'long', year: 'numeric', timeZone: 'Europe/Rome' }) + ' · data esatta in definizione'
          : dt.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Rome' }),
        monthKey: dt.toLocaleDateString('it-IT', { month: 'long', year: 'numeric', timeZone: 'Europe/Rome' }) };
    },
    /* date dei corsi con posti rimasti; se il database non risponde usa i dati di riserva */
    sessions: function () {
      if (AME._sess) return AME._sess;
      var sb = AME.sb();
      var fallback = function () { return (w.AME_FALLBACK_SESSIONS || []).slice(); };
      if (!sb) return (AME._sess = Promise.resolve(fallback()));
      var since = new Date(Date.now() - 864e5).toISOString();
      var timeout = new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, 6000); });
      AME._sess = Promise.race([timeout, Promise.all([
        sb.from('sessions').select('id,course_id,starts_at,slot,location,seats_total,price_cents,booking_open,label,date_tbc,status,deposit_cents,balance_days').eq('status', 'programmata').gte('starts_at', since).order('starts_at'),
        sb.rpc('session_seats')
      ])]).then(function (res) {
        if (res[0].error) throw res[0].error;
        var left = {}; (res[1].data || []).forEach(function (a) { left[a.session_id] = a.seats_left; });
        return res[0].data.map(function (s) { s.seats_left = left[s.id] != null ? left[s.id] : s.seats_total; return s; });
      }).catch(function (e) { console.warn('Date dal database non disponibili, uso i dati di riserva', e); return fallback(); });
      return AME._sess;
    },
    busy: function (btn, on) { if (!btn) return; btn.classList.toggle('is-busy', on); btn.disabled = on; },
    msg: function (el, text, kind) {
      if (!el) return;
      var p = el.querySelector('.form-msg');
      if (!p) { p = d.createElement('p'); p.className = 'form-msg'; p.setAttribute('role', 'status'); el.appendChild(p); }
      p.className = 'form-msg ' + (kind || ''); p.textContent = text;
    },
    reveal: function (root) { observe(root); }
  };

  /* ---------------------------------------------------------- header, menu, drawer */
  var h = $('.site-h'), notice = $('#notice');
  if (notice) d.documentElement.style.setProperty('--notice-h', notice.offsetHeight + 'px');
  var onScroll = function () {
    var y = w.scrollY;
    if (h) h.classList.toggle('scrolled', y > (d.body.classList.contains('over-hero') ? (notice ? notice.offsetHeight : 0) + 10 : 4));
    var bt = $('.back-top'); if (bt) bt.classList.toggle('show', y > 900);
    if (!reduce) $$('.parallax').forEach(function (el) {
      var r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      el.style.transform = 'translate3d(0,' + ((r.top + r.height / 2 - innerHeight / 2) * -(+el.dataset.speed || .1)).toFixed(1) + 'px,0)';
    });
  };
  w.addEventListener('scroll', function () { w.requestAnimationFrame(onScroll); }, { passive: true });
  onScroll();
  var bt = $('.back-top'); if (bt) bt.addEventListener('click', function () { w.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); });

  /* menu a tendina: si apre con clic (o passando sopra col mouse), si chiude con un nuovo clic, fuori, Esc o uscendo */
  var dds = $$('.dd');
  function setDD(dd, on) {
    dd.classList.toggle('on', on); $('button', dd).setAttribute('aria-expanded', String(on));
  }
  function closeAll(except) { dds.forEach(function (x) { if (x !== except) setDD(x, false); }); }
  dds.forEach(function (dd) {
    var b = $('button', dd), t;
    b.addEventListener('click', function (e) { e.stopPropagation(); var on = !dd.classList.contains('on'); closeAll(dd); setDD(dd, on); });
    if (fine) {
      dd.addEventListener('mouseenter', function () { clearTimeout(t); t = setTimeout(function () { closeAll(dd); setDD(dd, true); }, 120); });
      dd.addEventListener('mouseleave', function () { clearTimeout(t); t = setTimeout(function () { setDD(dd, false); }, 220); });
    }
    $$('.mega a', dd).forEach(function (a) { a.addEventListener('click', function () { setDD(dd, false); }); });
    dd.addEventListener('focusout', function (e) { if (!dd.contains(e.relatedTarget)) setDD(dd, false); });
  });
  d.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    dds.forEach(function (x) { if (x.classList.contains('on')) { setDD(x, false); $('button', x).focus(); } });
    if (d.documentElement.classList.contains('menu-open')) toggleDrawer(false);
  });
  d.addEventListener('click', function (e) { if (!e.target.closest('.dd')) closeAll(); });
  var burger = $('.burger'), drawer = $('#drawer'), root = d.documentElement, lastFocus = null;
  function toggleDrawer(on) {
    if (!drawer) return;
    if (on) { lastFocus = d.activeElement; drawer.hidden = false; void drawer.offsetWidth; }
    root.classList.toggle('menu-open', on); d.body.classList.toggle('lock', on);
    if (burger) { burger.setAttribute('aria-expanded', String(on)); burger.setAttribute('aria-label', on ? 'Chiudi il menu' : 'Apri il menu'); }
    if (on) { var x = $('.drawer-x', drawer); if (x) x.focus({ preventScroll: true }); }
    else { setTimeout(function () { if (!root.classList.contains('menu-open')) drawer.hidden = true; }, 400); if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); }
  }
  if (burger && drawer) {
    burger.addEventListener('click', function () { toggleDrawer(!root.classList.contains('menu-open')); });
    $('.drawer-x', drawer).addEventListener('click', function () { toggleDrawer(false); });
    $$('a', drawer).forEach(function (a) { a.addEventListener('click', function () { toggleDrawer(false); }); });
    var tog = $('.dw-tog', drawer);
    if (tog) tog.addEventListener('click', function () {
      var g = tog.closest('.dw-group'), on = !g.classList.contains('on');
      g.classList.toggle('on', on); tog.setAttribute('aria-expanded', String(on)); tog.setAttribute('aria-label', on ? 'Nascondi i corsi' : 'Mostra i corsi');
    });
    w.addEventListener('resize', function () { if (w.innerWidth > 1120 && root.classList.contains('menu-open')) toggleDrawer(false); });
  }

  /* ---------------------------------------------------------- comparsa allo scorrimento + contatori */
  var io = ('IntersectionObserver' in w && !reduce) ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('in'); io.unobserve(e.target);
      $$('[data-count]', e.target).forEach(count);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: .05 }) : null;
  function observe(root) { $$('.rv:not(.in)', root).forEach(function (el) { if (io) io.observe(el); else el.classList.add('in'); }); }
  observe();
  function count(el) {
    var to = +el.dataset.count, t0 = null;
    var step = function (t) { if (!t0) t0 = t; var p = Math.min(1, (t - t0) / 1400); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /* ---------------------------------------------------------- inclinazione 3D di schede e riquadri */
  if (fine && !reduce) {
    d.addEventListener('pointermove', function (e) {
      var c = e.target.closest && e.target.closest('[data-tilt]');
      $$('[data-tilt].tilting').forEach(function (x) { if (x !== c) { x.classList.remove('tilting'); x.style.removeProperty('--rx'); x.style.removeProperty('--ry'); x.style.transform = ''; } });
      if (!c) return;
      var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      c.classList.add('tilting');
      if (c.classList.contains('card')) { c.style.setProperty('--rx', (-y * 8).toFixed(2) + 'deg'); c.style.setProperty('--ry', (x * 10).toFixed(2) + 'deg'); }
      else c.style.transform = 'perspective(900px) rotateX(' + (-y * 8).toFixed(2) + 'deg) rotateY(' + (x * 10).toFixed(2) + 'deg)';
    });
  }

  /* ---------------------------------------------------------- filtro corsi */
  $$('.chip[data-filter]').forEach(function (chip, _, all) {
    chip.addEventListener('click', function () {
      var f = chip.dataset.filter;
      all.forEach(function (x) { x.setAttribute('aria-pressed', String(x === chip)); });
      $$('#course-grid > .card').forEach(function (card) {
        var show = f === 'Tutti' || (card.dataset.family || '').indexOf(f) > -1;
        card.hidden = !show; card.classList.remove('pop', 'rv'); card.classList.add('in');
        if (show && !reduce) { void card.offsetWidth; card.classList.add('pop'); }
      });
    });
  });

  /* ---------------------------------------------------------- date (home, calendario, schede corso) */
  function dateRow(s) {
    var c = AME.course(s.course_id), p = AME.dateParts(s.starts_at, s.date_tbc);
    var pct = s.seats_total ? Math.round(s.seats_left / s.seats_total * 100) : 0, low = s.seats_left <= 2;
    var seats = s.date_tbc ? '<span>Posti limitati</span>' : (s.seats_left > 0
      ? '<span class="seats' + (low ? ' low' : '') + '"><span class="meter"><i style="width:' + pct + '%"></i></span>' + s.seats_left + (s.seats_left === 1 ? ' posto rimasto' : ' posti rimasti') + '</span>'
      : '<span class="seats low">Completo</span>');
    var open = s.booking_open && s.seats_left > 0 && s.price_cents != null;
    var btn = open ? '<a href="prenotazione.html?s=' + s.id + '" class="btn sm">Prenota <span class="arr">→</span></a>'
      : '<a href="index.html#lista" class="btn ghost sm">Avvisami</a>';
    return '<div class="date rv" data-course="' + AME.esc(s.course_id) + '"><div class="dbox"><small>' + (s.date_tbc ? 'Metà' : AME.esc(p.mon)) + '</small><b>' + (s.date_tbc ? AME.esc(p.mon) : AME.esc(p.day)) + '</b><span>' + p.year + '</span></div>' +
      '<div class="dmain">' + (s.label ? '<span class="kicker plain">' + AME.esc(s.label) + '</span>' : '') + '<b>' + AME.esc(c.name) + '</b><span class="muted small">' + AME.esc(s.location) + ' · ' + AME.esc(AME.slot(s.slot)) + (s.date_tbc ? ' · data esatta in definizione' : '') + '</span></div>' +
      '<div class="dcol">' + seats + '<span class="muted">' + (s.price_cents == null ? 'Quota in definizione' : AME.money(s.price_cents)) + '</span></div>' + btn + '</div>';
  }
  var dateBoxes = $$('[data-dates]');
  function paintDates(list) {
    dateBoxes.forEach(function (box) {
      var limit = +box.dataset.limit, items = limit ? list.slice(0, limit) : list, html = '', last = '';
      items.forEach(function (s) {
        if (box.dataset.group === 'month') { var k = AME.dateParts(s.starts_at).monthKey; if (k !== last) { html += '<p class="month">' + k + '</p>'; last = k; } }
        html += dateRow(s);
      });
      box.innerHTML = html || '<p class="muted">Date in definizione: iscriviti alla lista d\'attesa per riceverle per primo.</p>';
      observe(box);
    });
  }
  /* subito le date di riserva (nessun vuoto mentre il database risponde), poi quelle reali */
  if (dateBoxes.length && w.AME_FALLBACK_SESSIONS) paintDates(w.AME_FALLBACK_SESSIONS.slice());
  if (dateBoxes.length || $('[data-course-box]')) AME.sessions().then(function (list) {
    if (dateBoxes.length) paintDates(list);
    var calChips = $$('[data-cal-filter]'), empty = $('#cal-empty');
    calChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var f = chip.dataset.calFilter, n = 0;
        calChips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === chip)); });
        $$('[data-dates] .date').forEach(function (r) { var ok = f === 'tutti' || r.dataset.course === f; r.hidden = !ok; if (ok) n++; });
        $$('[data-dates] .month').forEach(function (m) { var el = m.nextElementSibling, vis = false; while (el && !el.classList.contains('month')) { if (!el.hidden) vis = true; el = el.nextElementSibling; } m.hidden = !vis; });
        if (empty) empty.hidden = n > 0;
      });
    });
    // riquadro di prenotazione nella scheda corso
    var box = $('[data-course-box]');
    if (box) {
      var next = list.filter(function (s) { return s.course_id === box.dataset.courseBox; })[0];
      if (next) {
        $('[data-next-date]', box).textContent = AME.dateParts(next.starts_at, next.date_tbc).long.replace(' · data esatta in definizione', '');
        if (next.price_cents != null) $('[data-price]', box).textContent = AME.money(next.price_cents);
        if (next.booking_open && next.seats_left > 0 && next.price_cents != null)
          $('[data-book-cta]', box).innerHTML = '<a href="prenotazione.html?s=' + next.id + '" class="btn block">Prenota il tuo posto <span class="arr">→</span></a>';
      }
    }
  });

  /* ---------------------------------------------------------- moduli: lista d'attesa e contatti */
  function formData(f) {
    var o = {};
    $$('input,select,textarea', f).forEach(function (el) {
      if (!el.name) return;
      if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; return; }
      if (el.type === 'checkbox') { if (el.name === 'courses') { (o.courses = o.courses || []); if (el.checked) o.courses.push(el.value); } else o[el.name] = el.checked; }
      else o[el.name] = el.value.trim();
    });
    return o;
  }
  AME.formData = formData;
  function validate(f) {
    var bad = $$('[required]', f).filter(function (el) { return !el.closest('[hidden]') && el.offsetParent !== null; }).filter(function (el) { return el.type === 'checkbox' ? !el.checked : !el.value.trim() || (el.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(el.value)); });
    $$('[aria-invalid]', f).forEach(function (el) { el.removeAttribute('aria-invalid'); });
    bad.forEach(function (el) { el.setAttribute('aria-invalid', 'true'); });
    if (bad.length) { bad[0].focus(); AME.msg(f, 'Controlla i campi obbligatori evidenziati.', 'err'); }
    return !bad.length;
  }
  AME.validate = validate;
  $$('form[data-form="waitlist"]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validate(f)) return;
      var o = formData(f), btn = $('button[type="submit"]', f);
      o.source = f.dataset.source || location.pathname.split('/').pop() || 'home';
      AME.busy(btn, true);
      AME.fn('waitlist', o).then(function (r) {
        f.reset();
        AME.msg(f, r.already_confirmed ? 'Sei già nella lista d\'attesa: abbiamo aggiornato le tue preferenze.' :
          'Grazie! Ti abbiamo inviato un\'email: clicca il link per confermare l\'iscrizione.', 'ok');
      }).catch(function (err) { AME.msg(f, err.message || 'Invio non riuscito, riprova tra poco.', 'err'); })
        .then(function () { AME.busy(btn, false); });
    });
  });
  $$('form[data-form="contact"]').forEach(function (f) {
    var t = new URLSearchParams(location.search).get('tema'); if (t && f.topic) f.topic.value = t;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validate(f)) return;
      var o = formData(f), btn = $('button[type="submit"]', f), sb = AME.sb();
      if (!sb) return AME.msg(f, 'Servizio non disponibile, scrivici via email.', 'err');
      AME.busy(btn, true);
      sb.rpc('submit_contact', { p_name: o.name, p_email: o.email, p_phone: o.phone || null, p_topic: o.topic, p_message: o.message, p_privacy: !!o.privacy })
        .then(function (r) { if (r.error) throw r.error; f.reset(); AME.msg(f, 'Messaggio inviato. Ti rispondiamo entro due giorni lavorativi.', 'ok'); })
        .catch(function (err) { AME.msg(f, (err && err.message) || 'Invio non riuscito, riprova.', 'err'); })
        .then(function () { AME.busy(btn, false); });
    });
  });

  /* ---------------------------------------------------------- banner cookie (solo necessari finché non c'è consenso) */
  var KEY = 'ame-consent-v1';
  function consent() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function saveConsent(c) { c.date = new Date().toISOString(); localStorage.setItem(KEY, JSON.stringify(c)); w.dispatchEvent(new CustomEvent('ame:consent', { detail: c })); }
  AME.consent = consent;
  function banner(force) {
    if ((consent() && !force) || $('.cookie')) return;
    var el = d.createElement('div'); el.className = 'cookie'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Preferenze cookie');
    var c = consent() || {};
    el.innerHTML = '<h4>Cookie e privacy</h4><p>Usiamo solo strumenti necessari al funzionamento del sito. Con il tuo consenso potremo attivare statistiche anonime e strumenti di marketing. <a href="cookie.html">Cookie policy</a></p>' +
      '<div class="cookie-opts" hidden><label class="check"><input type="checkbox" checked disabled><span><b>Necessari</b> · sempre attivi</span></label>' +
      '<label class="check"><input type="checkbox" data-c="stats"' + (c.stats ? ' checked' : '') + '><span><b>Statistiche</b> · misurano le visite in forma aggregata</span></label>' +
      '<label class="check"><input type="checkbox" data-c="marketing"' + (c.marketing ? ' checked' : '') + '><span><b>Marketing</b> · misurano le campagne sui social</span></label></div>' +
      '<div class="acts"><button type="button" class="btn ghost sm" data-a="custom">Personalizza</button><button type="button" class="btn ghost sm" data-a="no">Solo necessari</button><button type="button" class="btn sm" data-a="yes">Accetta tutti</button></div>';
    d.body.appendChild(el);
    el.addEventListener('click', function (e) {
      var a = e.target.closest('[data-a]'); if (!a) return;
      var opts = $('.cookie-opts', el);
      if (a.dataset.a === 'custom') {
        if (opts.hidden) { opts.hidden = false; a.textContent = 'Salva scelte'; return; }
        saveConsent({ stats: $('[data-c=stats]', el).checked, marketing: $('[data-c=marketing]', el).checked });
      } else saveConsent({ stats: a.dataset.a === 'yes', marketing: a.dataset.a === 'yes' });
      el.remove();
    });
  }
  $$('[data-cookie-open]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); banner(true); }); });
  if (!/admin\.html$/.test(location.pathname)) setTimeout(banner, 900);
})();
