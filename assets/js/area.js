/* AMÈ TRAINING · area riservata: accesso con link via email, panoramica, lezioni, pagamenti, attestati, profilo
   ?demo=1 mostra l'area con dati di esempio (anteprima, nessun dato reale). */
(function () {
  var AME = window.AME, $ = AME.$, $$ = AME.$$;
  var qs = new URLSearchParams(location.search), demo = qs.get('demo') === '1';
  var sb = demo ? null : AME.sb();
  var login = $('#area-login'), app = $('#area-app'), empty = $('#area-empty');
  var st = { user: null, bookings: [], courses: [], course: null, lessons: [], done: {}, current: null, mats: [] };
  var STATUS = {
    pagata: ['Saldata', 'ok'], acconto_versato: ['Acconto versato', 'warn'], in_attesa_bonifico: ['In attesa di bonifico', 'warn'],
    in_attesa_pagamento: ['Pagamento in corso', 'warn'], annullata: ['Annullata', 'off'], rimborsata: ['Rimborsata', 'off'], scaduta: ['Scaduta', 'off']
  };
  var say = function (t, k) { var m = $('#area-msg'); m.innerHTML = t ? '<p class="form-msg ' + (k || '') + '">' + AME.esc(t) + '</p>' : ''; };
  var fmtDate = function (iso, opt) { return new Date(iso).toLocaleDateString('it-IT', opt || { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Rome' }); };

  /* ------------------------------------------------ dati di esempio */
  var DEMO = (function () {
    var d1 = new Date(); d1.setDate(d1.getDate() + 38); d1.setHours(9, 0, 0, 0);
    var d0 = new Date(); d0.setDate(d0.getDate() - 30); d0.setHours(9, 0, 0, 0);
    var due = new Date(d1); due.setDate(due.getDate() - 21);
    return {
      email: 'giulia.verdi@esempio.it',
      bookings: [
        { id: 'demo-b1', course_id: 'toxin-1', course_name: 'AMÈ TOXIN 1', starts_at: d1.toISOString(), date_tbc: false, slot: 'mattina', location: 'Vicenza', status: 'acconto_versato', payment_option: 'acconto', amount_cents: 75000, paid_cents: 25000, balance_due_at: due.toISOString(), first_name: 'Giulia', last_name: 'Verdi', ordine_province: 'Vicenza', ordine_number: '1234', attended: false, certificate_code: null },
        { id: 'demo-b0', course_id: 'essentials', course_name: 'AMÈ ESSENTIALS', starts_at: d0.toISOString(), date_tbc: false, slot: 'giornata', location: 'Vicenza', status: 'pagata', payment_option: 'saldo', amount_cents: 95000, paid_cents: 95000, balance_due_at: null, first_name: 'Giulia', last_name: 'Verdi', ordine_province: 'Vicenza', ordine_number: '1234', attended: true, certificate_code: 'AME-2027-4F2A9C' }
      ],
      lessons: {
        'toxin-1': [['Introduzione e obiettivi', 4], ['Anatomia di riferimento', 9], ['Valutazione e pianificazione', 8], ['Tecnica e sicurezza', 9]],
        essentials: [['Benvenuto in AMÈ', 3], ['Valutazione del paziente', 10], ['Anatomia di base', 9], ['Sicurezza e organizzazione', 8]]
      },
      done: { 'toxin-1': 2, essentials: 4 }
    };
  })();

  /* ------------------------------------------------ accesso */
  $('form', login).addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target; if (!AME.validate(f)) return;
    if (!sb) return AME.msg(f, 'Area riservata non disponibile al momento. Riprova tra poco.', 'err');
    var btn = $('button', f); AME.busy(btn, true);
    sb.auth.signInWithOtp({ email: f.email.value.trim().toLowerCase(), options: { emailRedirectTo: location.href.split('#')[0].split('?')[0], shouldCreateUser: true } })
      .then(function (r) { if (r.error) throw r.error; AME.msg(f, 'Controlla la tua casella: ti abbiamo inviato il link di accesso.', 'ok'); })
      .catch(function (err) { AME.msg(f, /rate|security/i.test(err.message || '') ? 'Hai già richiesto un link: attendi un minuto e riprova.' : (err.message || 'Invio non riuscito.'), 'err'); })
      .then(function () { AME.busy(btn, false); });
  });
  function logout() { if (demo) { location.href = 'area-riservata.html'; return; } sb.auth.signOut().then(function () { location.reload(); }); }
  $('#area-logout').addEventListener('click', logout);
  $('#area-logout2').addEventListener('click', logout);

  /* ------------------------------------------------ schede */
  function tab(k, push) {
    $$('.tabs [data-tab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === k)); b.tabIndex = b.dataset.tab === k ? 0 : -1; });
    $$('.pane', app).forEach(function (p) { p.hidden = p.id !== 'pane-' + k; });
    if (push !== false) history.replaceState(null, '', '#' + k);
    say('');
  }
  $('.tabs').addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (b) tab(b.dataset.tab); });
  $('.tabs').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    var bs = $$('.tabs [data-tab]'), i = bs.indexOf(d.activeElement); if (i < 0) return;
    var n = bs[(i + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length]; n.focus(); tab(n.dataset.tab);
  });
  var d = document;
  app.addEventListener('click', function (e) { var g = e.target.closest('[data-go]'); if (g) { tab(g.dataset.go); app.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });

  /* ------------------------------------------------ panoramica */
  function active() { return st.bookings.filter(function (b) { return ['pagata', 'acconto_versato', 'in_attesa_bonifico'].indexOf(b.status) >= 0; }); }
  function upcoming() { var now = Date.now(); return active().filter(function (b) { return new Date(b.starts_at).getTime() > now - 864e5; }); }
  function badge(s) { var x = STATUS[s] || [s, 'off']; return '<span class="badge ' + x[1] + '">' + x[0] + '</span>'; }
  function overview() {
    var nx = upcoming()[0], box = $('#area-next');
    if (!nx) {
      box.innerHTML = '<p class="kicker">Prossimo corso</p><h3>Nessun corso in programma</h3><p class="muted">Scopri le prossime date e prenota il tuo posto.</p><a href="calendario.html" class="btn sm" style="align-self:flex-start">Calendario ' + '<span class="arr">→</span></a>';
    } else {
      var c = AME.course(nx.course_id), days = Math.max(0, Math.ceil((new Date(nx.starts_at) - Date.now()) / 864e5));
      box.innerHTML = '<div class="next-img" style="background-image:url(assets/img/' + (c.img || 'hero.jpg') + ')"></div><div class="next-body">' +
        '<p class="kicker">Prossimo corso</p><h3>' + AME.esc(nx.course_name) + '</h3>' + badge(nx.status) +
        '<div class="next-meta"><span>' + (nx.date_tbc ? 'Data in definizione' : AME.esc(fmtDate(nx.starts_at))) + '</span><span>' + AME.esc(AME.slot(nx.slot)) + ' · ' + AME.esc(nx.location) + '</span></div>' +
        (nx.date_tbc ? '' : '<div class="count"><b>' + days + '</b><span>' + (days === 1 ? 'giorno' : 'giorni') + ' al corso</span></div>') + '</div>';
    }
    var todo = [];
    st.courses.forEach(function (id) {
      var all = demo ? DEMO.lessons[id].length : null;
      todo.push({ ok: id === st.course && st.lessons.length && st.lessons.every(function (l) { return st.done[l.id]; }), t: 'Guarda la teoria di ' + AME.course(id).name, go: 'lezioni' });
    });
    upcoming().forEach(function (b) {
      if (b.status === 'acconto_versato') todo.push({ ok: false, t: 'Salda il residuo di ' + AME.money(b.amount_cents - b.paid_cents) + (b.balance_due_at ? ' entro il ' + fmtDate(b.balance_due_at, { day: 'numeric', month: 'long', timeZone: 'Europe/Rome' }) : ''), go: 'pagamenti' });
      if (b.status === 'in_attesa_bonifico') todo.push({ ok: false, t: 'Completa il bonifico per confermare il posto', go: 'pagamenti' });
    });
    todo.push({ ok: false, t: 'Porta con te un documento e il tesserino dell\'Ordine il giorno del corso' });
    $('#area-todo').innerHTML = todo.map(function (x) {
      return '<li class="' + (x.ok ? 'ok' : '') + '"><i>' + (x.ok ? '✓' : '') + '</i><span>' + AME.esc(x.t) + '</span>' + (x.go && !x.ok ? '<button type="button" class="link" data-go="' + x.go + '">Vai</button>' : '') + '</li>';
    }).join('');
  }
  function ring() {
    var n = st.lessons.filter(function (l) { return st.done[l.id]; }).length, pct = st.lessons.length ? Math.round(n / st.lessons.length * 100) : 0;
    $('#area-ring').style.setProperty('--p', pct); $('#area-ring-pct').textContent = pct + '%';
    $('#area-ring-txt').textContent = st.lessons.length ? n + ' di ' + st.lessons.length + ' lezioni di ' + AME.course(st.course).name : 'Le lezioni saranno disponibili a breve.';
    $('#area-pct').textContent = pct + '%'; $('#area-bar').style.width = pct + '%';
  }

  /* ------------------------------------------------ lezioni */
  function embed(l) {
    if (demo || !l.video_ref) return '<div class="video-ph"><span class="play-b">▶</span><p>' + (demo ? 'Qui parte il video della lezione' : 'Video in caricamento: sarà disponibile a breve.') + '</p></div>';
    var src = l.video_provider === 'vimeo' ? 'https://player.vimeo.com/video/' + encodeURIComponent(l.video_ref) + '?dnt=1&title=0&byline=0&portrait=0'
      : l.video_provider === 'youtube' ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(l.video_ref) + '?rel=0'
      : l.video_ref;
    if (l.video_provider === 'url') return '<video src="' + AME.esc(src) + '" controls controlslist="nodownload" playsinline style="position:absolute;inset:0;width:100%;height:100%"></video>';
    return '<iframe src="' + AME.esc(src) + '" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="' + AME.esc(l.title) + '"></iframe>';
  }
  function paintLessons() {
    $('#area-lessons').innerHTML = st.lessons.map(function (l, i) {
      var dn = st.done[l.id];
      return '<button type="button" class="lesson' + (st.current === l ? ' active' : '') + (dn ? ' done' : '') + '" data-i="' + i + '"><span class="ldot">' + (dn ? '✓' : i + 1) + '</span>' +
        '<span><b>' + AME.esc(l.title) + '</b><small>' + (l.duration_min ? l.duration_min + ' min' : '') + (dn ? ' · completata' : '') + '</small></span><span class="lgo">' + (st.current === l ? 'In corso' : dn ? 'Rivedi' : 'Guarda') + '</span></button>';
    }).join('') || '<p class="muted">Le lezioni di questo corso saranno pubblicate a breve.</p>';
    ring();
  }
  function open(l) {
    st.current = l;
    $('#area-video').innerHTML = embed(l);
    $('#area-title').textContent = l.title;
    $('#area-desc').textContent = l.description || '';
    var i = st.lessons.indexOf(l); $('#area-nextlesson').hidden = i < 0 || i >= st.lessons.length - 1;
    if (!st.done[l.id]) {
      st.done[l.id] = true;
      if (sb) sb.from('lesson_progress').upsert({ lesson_id: l.id }, { onConflict: 'user_id,lesson_id' }).then(function () {});
    }
    paintLessons(); overview();
  }
  $('#area-lessons').addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (b) open(st.lessons[+b.dataset.i]); });
  $('#area-nextlesson').addEventListener('click', function () { var i = st.lessons.indexOf(st.current); if (st.lessons[i + 1]) open(st.lessons[i + 1]); });
  function loadCourse(id) {
    st.course = id;
    $$('#area-courses button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.c === id)); });
    var got = demo ? Promise.resolve([
      DEMO.lessons[id].map(function (x, i) { return { id: id + i, title: x[0], duration_min: x[1], description: 'Lezione registrata dalle docenti. Contenuto di esempio.' }; }),
      DEMO.lessons[id].slice(0, DEMO.done[id]).map(function (x, i) { return { lesson_id: id + i }; }),
      [{ title: 'Course Book ' + AME.course(id).name + ' (PDF)', storage_path: 'demo' }]
    ]) : Promise.all([
      sb.from('lessons').select('id,title,description,video_provider,video_ref,duration_min,sort').eq('course_id', id).order('sort'),
      sb.from('lesson_progress').select('lesson_id'),
      sb.from('course_materials').select('id,title,storage_path').eq('course_id', id).order('sort')
    ]).then(function (r) { return [r[0].data || [], r[1].data || [], r[2].data || []]; });
    return got.then(function (r) {
      st.lessons = r[0]; st.done = {};
      r[1].forEach(function (p) { st.done[p.lesson_id] = true; });
      st.current = null; $('#area-title').textContent = AME.course(id).name; $('#area-desc').textContent = '';
      $('#area-nextlesson').hidden = true;
      $('#area-video').innerHTML = '<div class="video-ph"><span class="play-b">▶</span><p>Seleziona una lezione per iniziare.</p></div>';
      paintLessons();
      st.mats = r[2];
      $('#area-materials').innerHTML = r[2].length ? '<h4>Materiali</h4>' + r[2].map(function (m, i) { return '<button type="button" class="mat" data-m="' + i + '">' + '<span>' + AME.esc(m.title) + '</span><b>Scarica</b></button>'; }).join('') : '';
      overview();
    });
  }
  $('#area-materials').addEventListener('click', function (e) {
    var b = e.target.closest('[data-m]'); if (!b) return;
    if (demo) return say('Anteprima: qui si scarica il Course Book in PDF.', 'ok');
    sb.storage.from('materiali').createSignedUrl(st.mats[+b.dataset.m].storage_path, 120).then(function (r) { if (r.data) window.open(r.data.signedUrl, '_blank', 'noopener'); else say('Download non riuscito. Riprova.', 'err'); });
  });

  /* ------------------------------------------------ pagamenti */
  function payments() {
    var list = st.bookings;
    $('#area-pay').innerHTML = list.length ? list.map(function (b) {
      var rest = b.amount_cents - b.paid_cents, pct = b.amount_cents ? Math.round(b.paid_cents / b.amount_cents * 100) : 0;
      return '<article class="pay-card"><div class="pay-h"><div><p class="kicker" style="margin:0">' + (b.date_tbc ? 'Data in definizione' : AME.esc(fmtDate(b.starts_at, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Rome' }))) + '</p><h3>' + AME.esc(b.course_name) + '</h3></div>' + badge(b.status) + '</div>' +
        '<div class="pay-rows"><div><span>Quota</span><b>' + AME.money(b.amount_cents) + '</b></div><div><span>Versato</span><b>' + AME.money(b.paid_cents) + '</b></div><div><span>Residuo</span><b>' + AME.money(Math.max(0, rest)) + '</b></div></div>' +
        '<div class="progress"><i style="width:' + pct + '%"></i></div>' +
        (b.status === 'acconto_versato' ? '<div class="pay-due"><p>Residuo da pagare' + (b.balance_due_at ? ' entro il <b>' + AME.esc(fmtDate(b.balance_due_at, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Rome' })) + '</b>' : '') + '.</p><button type="button" class="btn sand" data-balance="' + b.id + '">Paga il saldo · ' + AME.money(rest) + ' <span class="arr">→</span></button></div>' : '') +
        (b.status === 'in_attesa_bonifico' ? '<div class="pay-due"><p>Abbiamo inviato le coordinate per il bonifico alla tua email. L\'iscrizione si conferma all\'accredito.</p></div>' : '') +
        '</article>';
    }).join('') : '<p class="muted">Nessun pagamento registrato.</p>';
  }
  $('#area-pay').addEventListener('click', function (e) {
    var b = e.target.closest('[data-balance]'); if (!b) return;
    if (demo) return say('Anteprima: qui si apre il pagamento sicuro Stripe per il residuo.', 'ok');
    AME.busy(b, true);
    sb.auth.getSession().then(function (r) { return AME.fn('pay-balance', { booking_id: b.dataset.balance }, r.data.session && r.data.session.access_token); })
      .then(function (r) { location.href = r.url; })
      .catch(function (err) { say(err.message, 'err'); AME.busy(b, false); });
  });

  /* ------------------------------------------------ attestati */
  function certs() {
    var list = active();
    $('#area-certs').innerHTML = list.length ? list.map(function (b) {
      var ok = b.attended && b.certificate_code;
      return '<article class="cert-card' + (ok ? ' ready' : '') + '"><span class="cert-ic">' + (ok ? '✓' : '🔒') + '</span><h3>' + AME.esc(b.course_name) + '</h3>' +
        '<p class="small muted">' + (ok ? 'Attestato n. ' + AME.esc(b.certificate_code) : 'Disponibile dopo la giornata in ambulatorio.') + '</p>' +
        (ok ? '<a class="btn sm" href="certificato.html?b=' + encodeURIComponent(b.id) + (demo ? '&demo=1' : '') + '">Scarica attestato <span class="arr">→</span></a>' : '') + '</article>';
    }).join('') : '<p class="muted">Gli attestati compariranno qui dopo i corsi.</p>';
  }

  /* ------------------------------------------------ profilo */
  function profile() {
    var b = st.bookings[0] || {};
    var row = function (l, v) { return '<div><span>' + l + '</span><b>' + AME.esc(v || '—') + '</b></div>'; };
    $('#area-profile').innerHTML = '<h3>I tuoi dati</h3><div class="pay-rows prof">' + row('Nome', (b.first_name || '') + ' ' + (b.last_name || '')) + row('Email', st.user.email) +
      row('Ordine dei Medici', b.ordine_province ? b.ordine_province + ' · n. ' + b.ordine_number : '') + '</div>' +
      '<p class="muted small">Per correggere i dati o la fatturazione <a href="contatti.html">scrivici</a>: aggiorniamo noi la tua scheda.</p>';
  }

  /* ------------------------------------------------ avvio */
  function render(user, bookings, courseIds) {
    st.user = user; st.bookings = bookings; st.courses = courseIds;
    login.hidden = true;
    if (!courseIds.length && !bookings.length) { empty.hidden = false; app.hidden = true; return; }
    app.hidden = false; empty.hidden = true;
    var first = (bookings[0] && bookings[0].first_name) || '';
    $('#area-hello').textContent = first ? 'Ciao, ' + first : 'Benvenuta/o';
    $('#area-avatar').textContent = ((bookings[0] && (bookings[0].first_name || '')[0] || '') + (bookings[0] && (bookings[0].last_name || '')[0] || '')).toUpperCase() || user.email[0].toUpperCase();
    $('#area-courses').innerHTML = courseIds.map(function (id) { return '<button type="button" data-c="' + AME.esc(id) + '">' + AME.esc(AME.course(id).name) + '</button>'; }).join('');
    $('#area-courses').hidden = courseIds.length < 2;
    $$('#area-courses button').forEach(function (b) { b.addEventListener('click', function () { loadCourse(b.dataset.c); }); });
    payments(); certs(); profile(); overview();
    var h = location.hash.slice(1);
    tab(['panoramica', 'lezioni', 'pagamenti', 'attestati', 'profilo'].indexOf(h) >= 0 ? h : 'panoramica', false);
    if (qs.get('pagato')) say('Pagamento ricevuto, grazie! Lo stato si aggiorna entro pochi secondi.', 'ok');
    if (courseIds.length) loadCourse(courseIds[0]); else ring();
  }
  function start(session) {
    if (!session) { login.hidden = false; app.hidden = true; return; }
    Promise.all([sb.rpc('my_bookings'), sb.from('enrollments').select('course_id')]).then(function (r) {
      var ids = (r[1].data || []).map(function (e) { return e.course_id; });
      render(session.user, r[0].data || [], ids);
    });
  }
  if (demo) {
    $('#area-demo').hidden = false;
    render({ email: DEMO.email }, DEMO.bookings, ['toxin-1', 'essentials']);
    return;
  }
  if (!sb) { login.hidden = false; AME.msg($('form', login), 'Area riservata non disponibile al momento.', 'err'); return; }
  sb.auth.getSession().then(function (r) { start(r.data.session); });
  sb.auth.onAuthStateChange(function (ev, session) { if (ev === 'SIGNED_IN' && !st.user) start(session); });
})();
