/* AMÈ TRAINING · pannello di gestione (solo amministratori: i permessi sono applicati dal database) */
(function () {
  var AME = window.AME, $ = AME.$, $$ = AME.$$, esc = AME.esc, sb = AME.sb();
  var loginBox = $('#ad-login'), app = $('#ad-app'), body = $('#ad-body'), tab = 'sessions';
  var say = function (t, k) { $('#ad-msg').innerHTML = t ? '<p class="form-msg ' + (k || '') + '" style="margin-bottom:18px">' + esc(t) + '</p>' : ''; if (t && k === 'ok') setTimeout(function () { say(''); }, 3000); };
  if (!sb) return;
  var COURSES = window.AME_COURSES || [];
  var courseOpts = function (sel) { return COURSES.map(function (c) { return '<option value="' + c.id + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join(''); };
  var dt = function (iso) { return iso ? new Date(iso).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Rome' }) : ''; };
  var localInput = function (iso) { if (!iso) return ''; var d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
  var euro = function (c) { return c == null ? '' : (c / 100).toFixed(2); };
  var cents = function (v) { v = String(v).replace(',', '.').trim(); return v === '' ? null : Math.round(parseFloat(v) * 100); };

  $('form', loginBox).addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target; if (!AME.validate(f)) return;
    sb.auth.signInWithOtp({ email: f.email.value.trim().toLowerCase(), options: { emailRedirectTo: location.href.split('#')[0], shouldCreateUser: true } })
      .then(function (r) { AME.msg(f, r.error ? r.error.message : 'Ti abbiamo inviato il link di accesso.', r.error ? 'err' : 'ok'); });
  });
  $('#ad-logout').addEventListener('click', function () { sb.auth.signOut().then(function () { location.reload(); }); });
  $$('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { tab = b.dataset.tab; $$('[data-tab]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); render(); }); });

  function csv(rows, name) {
    if (!rows.length) return;
    var keys = Object.keys(rows[0]);
    var txt = '\ufeff' + [keys.join(';')].concat(rows.map(function (r) { return keys.map(function (k) { var v = r[k]; if (Array.isArray(v)) v = v.join(', '); return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(';'); })).join('\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = name + '-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
  }
  function fail(r) { if (r.error) { say(r.error.message, 'err'); throw r.error; } return r; }

  var views = {
    sessions: function () {
      return Promise.all([sb.from('sessions').select('*').order('starts_at'), sb.rpc('session_seats')]).then(function (r) {
        fail(r[0]); var left = {}; (r[1].data || []).forEach(function (a) { left[a.session_id] = a.seats_left; });
        var rows = r[0].data.map(function (s) {
          return '<tr data-id="' + s.id + '"><td><select data-k="course_id">' + courseOpts(s.course_id) + '</select></td>' +
            '<td><input type="datetime-local" data-k="starts_at" value="' + localInput(s.starts_at) + '"><label class="small"><input type="checkbox" data-k="date_tbc"' + (s.date_tbc ? ' checked' : '') + ' style="width:auto"> data da definire</label></td>' +
            '<td><select data-k="slot">' + ['mattina', 'pomeriggio', 'giornata'].map(function (x) { return '<option' + (x === s.slot ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></td>' +
            '<td><input data-k="location" value="' + esc(s.location) + '"></td>' +
            '<td><input type="number" min="1" data-k="seats_total" value="' + s.seats_total + '" style="width:70px"><span class="small muted">' + (left[s.id] != null ? left[s.id] : s.seats_total) + ' liberi</span></td>' +
            '<td><input data-k="price_cents" placeholder="in definizione" value="' + euro(s.price_cents) + '" style="width:100px"></td>' +
            '<td><input data-k="deposit_cents" placeholder="nessuno" value="' + euro(s.deposit_cents) + '" style="width:90px"><span class="small muted">saldo ' + '<input type="number" min="0" max="120" data-k="balance_days" value="' + (s.balance_days == null ? 21 : s.balance_days) + '" style="width:56px"> gg prima</span></td>' +
            '<td><input data-k="label" value="' + esc(s.label || '') + '" placeholder="es. Edizione pilota"></td>' +
            '<td><label class="small"><input type="checkbox" data-k="booking_open"' + (s.booking_open ? ' checked' : '') + ' style="width:auto"> aperte</label></td>' +
            '<td><select data-k="status">' + ['programmata', 'annullata', 'conclusa'].map(function (x) { return '<option' + (x === s.status ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></td>' +
            '<td><button class="btn sm" data-save>Salva</button></td></tr>';
        }).join('');
        return '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px"><p class="muted small">Prezzo e acconto in euro (prezzo vuoto = in definizione, acconto vuoto = solo saldo o bonifico). Le prenotazioni online si attivano solo con prezzo e “aperte”.</p><button class="btn sm" data-new>+ Nuova data</button></div>' +
          '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Corso</th><th>Inizio</th><th>Fascia</th><th>Sede</th><th>Posti</th><th>Prezzo €</th><th>Acconto €</th><th>Etichetta</th><th>Prenotazioni</th><th>Stato</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>';
      });
    },
    bookings: function () {
      return sb.from('bookings').select('id,created_at,status,first_name,last_name,email,phone,ordine_province,ordine_number,specialization,tax_code,billing_address,invoice_type,company_name,vat_number,sdi_code,pec,payment_option,amount_cents,paid_cents,balance_due_at,paid_at,attended,certificate_code,notes,sessions(starts_at,slot,course_id)').order('created_at', { ascending: false }).then(function (r) {
        fail(r); views._b = r.data;
        var LBL = { saldo: 'Saldo online', acconto: 'Acconto + saldo', bonifico: 'Bonifico' };
        var tot = r.data.filter(function (b) { return ['pagata', 'acconto_versato'].indexOf(b.status) >= 0; });
        var cash = tot.reduce(function (a, b) { return a + (b.paid_cents || 0); }, 0);
        return '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;align-items:center"><p><b>' + tot.length + '</b> iscrizioni confermate · incassati <b>' + AME.money(cash) + '</b></p><button class="btn ghost sm" data-csv="bookings">Esporta CSV</button></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Richiesta</th><th>Partecipante</th><th>Corso</th><th>Pagamento</th><th>Fattura</th><th>Stato</th><th>Presenza</th></tr></thead><tbody>' +
          (r.data.map(function (b) {
            var rest = (b.amount_cents || 0) - (b.paid_cents || 0);
            var inv = b.invoice_type === 'privato' ? 'Privato' + (b.tax_code ? '<br>CF ' + esc(b.tax_code) : '') : esc(b.company_name || (b.first_name + ' ' + b.last_name)) + '<br>P.IVA ' + esc(b.vat_number || '') + '<br>' + esc(b.sdi_code || b.pec || '');
            return '<tr data-id="' + b.id + '"><td>' + dt(b.created_at) + '</td><td><b>' + esc(b.first_name + ' ' + b.last_name) + '</b><br><span class="small">' + esc(b.email) + ' ' + esc(b.phone || '') + '<br>Ordine ' + esc(b.ordine_province) + ' n. ' + esc(b.ordine_number) + '</span></td>' +
              '<td>' + esc(AME.course(b.sessions && b.sessions.course_id).name) + '<br><span class="small">' + dt(b.sessions && b.sessions.starts_at) + '</span></td>' +
              '<td><span class="small">' + (LBL[b.payment_option] || '') + '</span><br><b>' + AME.money(b.paid_cents || 0) + '</b> / ' + AME.money(b.amount_cents) +
              (rest > 0 && ['annullata', 'scaduta', 'rimborsata'].indexOf(b.status) < 0 ? '<br><button class="btn ghost sm" data-transfer style="margin-top:6px">Bonifico ricevuto · ' + AME.money(rest) + '</button>' : '') + '</td>' +
              '<td class="small">' + inv + '</td>' +
              '<td><select data-status>' + ['in_attesa_pagamento', 'in_attesa_bonifico', 'acconto_versato', 'pagata', 'annullata', 'rimborsata', 'scaduta'].map(function (x) { return '<option' + (x === b.status ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></td>' +
              '<td><label class="small"><input type="checkbox" data-attended' + (b.attended ? ' checked' : '') + ' style="width:auto"> presente</label>' + (b.certificate_code ? '<br><span class="small muted">' + esc(b.certificate_code) + '</span>' : '') + '</td></tr>';
          }).join('') || '<tr><td colspan="7" class="muted">Nessuna prenotazione.</td></tr>') + '</tbody></table></div>' +
          '<p class="muted small" style="margin-top:12px">“Bonifico ricevuto” registra l’importo mancante, conferma l’iscrizione e sblocca l’area riservata. “Presente” rende disponibile l’attestato nell’area riservata del partecipante.</p>';
      });
    },
    waitlist: function () {
      return sb.from('waitlist').select('created_at,first_name,last_name,email,profession,ordine_number,courses,confirmed_at,marketing_consent,unsubscribed_at,source').order('created_at', { ascending: false }).then(function (r) {
        fail(r); views._w = r.data;
        var conf = r.data.filter(function (x) { return x.confirmed_at && !x.unsubscribed_at; }).length;
        return '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px"><p><b>' + r.data.length + '</b> iscritti · <b>' + conf + '</b> confermati</p><button class="btn ghost sm" data-csv="waitlist">Esporta CSV</button></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Data</th><th>Nome</th><th>Email</th><th>Professione</th><th>Corsi</th><th>Conferma</th><th>Marketing</th></tr></thead><tbody>' +
          (r.data.map(function (w) {
            return '<tr><td>' + dt(w.created_at) + '</td><td>' + esc(w.first_name + ' ' + w.last_name) + '</td><td>' + esc(w.email) + '</td><td>' + esc(w.profession || '') + '</td><td>' + esc((w.courses || []).join(', ')) + '</td>' +
              '<td><span class="badge' + (w.confirmed_at ? ' ok' : '') + '">' + (w.unsubscribed_at ? 'disiscritto' : w.confirmed_at ? 'confermato' : 'da confermare') + '</span></td><td>' + (w.marketing_consent ? 'sì' : 'no') + '</td></tr>';
          }).join('') || '<tr><td colspan="7" class="muted">Ancora nessun iscritto.</td></tr>') + '</tbody></table></div>';
      });
    },
    contacts: function () {
      return sb.from('contact_requests').select('*').order('created_at', { ascending: false }).then(function (r) {
        fail(r);
        return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Data</th><th>Da</th><th>Argomento</th><th>Messaggio</th><th>Gestito</th></tr></thead><tbody>' +
          (r.data.map(function (c) {
            return '<tr data-id="' + c.id + '"><td>' + dt(c.created_at) + '</td><td>' + esc(c.name) + '<br><a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a><br>' + esc(c.phone || '') + '</td><td>' + esc(c.topic || '') + '</td><td style="max-width:420px;white-space:pre-wrap">' + esc(c.message) + '</td>' +
              '<td><input type="checkbox" data-handled' + (c.handled ? ' checked' : '') + ' style="width:auto"></td></tr>';
          }).join('') || '<tr><td colspan="5" class="muted">Nessun messaggio.</td></tr>') + '</tbody></table></div>';
      });
    },
    lessons: function () {
      return sb.from('lessons').select('*').order('course_id').order('sort').then(function (r) {
        fail(r);
        return '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px"><p class="muted small">Video: carica su Vimeo con privacy “Nascondi da Vimeo” e dominio consentito, poi incolla qui l’ID numerico. Course Book: caricalo in Supabase → Storage → materiali/&lt;id-corso&gt;/.</p><button class="btn sm" data-new-lesson>+ Nuova lezione</button></div>' +
          '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Corso</th><th>Ordine</th><th>Titolo</th><th>Video</th><th>ID / URL video</th><th>Minuti</th><th>Pubblicata</th><th></th></tr></thead><tbody>' +
          r.data.map(function (l) {
            return '<tr data-id="' + l.id + '"><td><select data-k="course_id">' + courseOpts(l.course_id) + '</select></td><td><input type="number" data-k="sort" value="' + l.sort + '" style="width:64px"></td><td><input data-k="title" value="' + esc(l.title) + '"></td>' +
              '<td><select data-k="video_provider">' + ['vimeo', 'youtube', 'bunny', 'url'].map(function (x) { return '<option' + (x === l.video_provider ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></td>' +
              '<td><input data-k="video_ref" value="' + esc(l.video_ref || '') + '"></td><td><input type="number" data-k="duration_min" value="' + (l.duration_min || '') + '" style="width:70px"></td>' +
              '<td><input type="checkbox" data-k="published"' + (l.published ? ' checked' : '') + ' style="width:auto"></td><td><button class="btn sm" data-save-lesson>Salva</button></td></tr>';
          }).join('') + '</tbody></table></div>';
      });
    },
    courses: function () {
      return sb.from('courses').select('*').order('sort').then(function (r) {
        fail(r);
        return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Corso</th><th>Durata</th><th>Descrizione breve</th><th>Prezzo base €</th><th>Pubblicato</th><th></th></tr></thead><tbody>' +
          r.data.map(function (c) {
            return '<tr data-id="' + c.id + '"><td><b>' + esc(c.name) + '</b><br><span class="small muted">' + esc(c.family + ' · ' + c.level) + '</span></td><td><input data-k="duration" value="' + esc(c.duration || '') + '"></td><td><input data-k="summary" value="' + esc(c.summary || '') + '"></td>' +
              '<td><input data-k="default_price_cents" value="' + euro(c.default_price_cents) + '" placeholder="in definizione" style="width:110px"></td><td><input type="checkbox" data-k="published"' + (c.published ? ' checked' : '') + ' style="width:auto"></td><td><button class="btn sm" data-save-course>Salva</button></td></tr>';
          }).join('') + '</tbody></table></div><p class="muted small" style="margin-top:12px">Testi lunghi delle schede corso (obiettivi, programma): si modificano nel file tools/content.py del repository.</p>';
      });
    }
  };
  function read(tr) {
    var o = {};
    $$('[data-k]', tr).forEach(function (el) {
      var k = el.dataset.k, v = el.type === 'checkbox' ? el.checked : el.value;
      if (/_cents$/.test(k)) v = cents(v);
      else if (k === 'starts_at') v = v ? new Date(v).toISOString() : null;
      else if (k === 'seats_total' || k === 'sort' || k === 'duration_min' || k === 'balance_days') v = v === '' ? null : +v;
      else if (typeof v === 'string' && v === '' && k !== 'title') v = null;
      o[k] = v;
    });
    return o;
  }
  body.addEventListener('click', function (e) {
    var t = e.target, tr = t.closest('tr');
    var save = function (table, key) { return sb.from(table).update(read(tr)).eq(key || 'id', tr.dataset.id).then(fail).then(function () { say('Salvato.', 'ok'); }); };
    if (t.matches('[data-save]')) save('sessions');
    if (t.matches('[data-save-lesson]')) save('lessons');
    if (t.matches('[data-save-course]')) save('courses');
    if (t.matches('[data-new]')) sb.from('sessions').insert({ course_id: COURSES[1] ? COURSES[1].id : 'toxin-1', starts_at: new Date(Date.now() + 30 * 864e5).toISOString(), slot: 'mattina', seats_total: 6 }).then(fail).then(render);
    if (t.matches('[data-new-lesson]')) sb.from('lessons').insert({ course_id: COURSES[0].id, title: 'Nuova lezione', sort: 99 }).then(fail).then(render);
    if (t.matches('[data-transfer]')) {
      if (!confirm('Confermi di aver ricevuto il bonifico? L’iscrizione risulterà pagata.')) return;
      sb.rpc('admin_register_transfer', { p_booking: tr.dataset.id }).then(fail).then(function () { say('Pagamento registrato, iscrizione confermata.', 'ok'); render(); });
    }
    if (t.matches('[data-csv]')) csv(t.dataset.csv === 'bookings' ? (views._b || []).map(function (b) { var s = b.sessions || {}; delete b.sessions; b.corso = AME.course(s.course_id).name; b.data_corso = dt(s.starts_at); b.importo = euro(b.amount_cents); b.versato = euro(b.paid_cents); delete b.amount_cents; delete b.paid_cents; return b; }) : (views._w || []), t.dataset.csv);
  });
  body.addEventListener('change', function (e) {
    var t = e.target, tr = t.closest('tr');
    if (t.matches('[data-status]')) sb.from('bookings').update({ status: t.value }).eq('id', tr.dataset.id).then(fail).then(function () { say('Stato aggiornato.', 'ok'); });
    if (t.matches('[data-attended]')) sb.rpc('admin_set_attended', { p_booking: tr.dataset.id, p_attended: t.checked }).then(fail).then(function () { say(t.checked ? 'Presenza registrata: attestato disponibile.' : 'Presenza tolta.', 'ok'); render(); });
    if (t.matches('[data-handled]')) sb.from('contact_requests').update({ handled: t.checked }).eq('id', tr.dataset.id).then(fail);
  });
  function render() { body.innerHTML = '<p class="muted">Caricamento…</p>'; views[tab]().then(function (h) { body.innerHTML = h; }).catch(function () { body.innerHTML = ''; }); }

  function start(session) {
    if (!session) { loginBox.hidden = false; app.hidden = true; return; }
    sb.rpc('is_admin').then(function (r) {
      if (!r.data) { loginBox.hidden = false; app.hidden = true; AME.msg($('form', loginBox), 'L’indirizzo ' + session.user.email + ' non è registrato come amministratore.', 'err'); return; }
      loginBox.hidden = true; app.hidden = false; $('#ad-user').textContent = session.user.email; render();
    });
  }
  sb.auth.getSession().then(function (r) { start(r.data.session); });
  sb.auth.onAuthStateChange(function (ev, s) { if (ev === 'SIGNED_IN') start(s); });
})();
