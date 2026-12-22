/* AMÈ TRAINING · prenotazione: data → dati e fatturazione → modalità di pagamento (Stripe o bonifico) */
(function () {
  var AME = window.AME, $ = AME.$, $$ = AME.$$;
  var form = $('#booking'); if (!form) return;
  var step = 1, chosen = null, list = [];
  var qs = new URLSearchParams(location.search);
  var demo = qs.get('demo') === '1';
  var next = $('#bk-next'), back = $('#bk-back'), msg = $('#bk-msg');
  var say = function (t, k) { msg.innerHTML = t ? '<p class="form-msg ' + (k || '') + '">' + AME.esc(t) + '</p>' : ''; };
  if (qs.get('annullato')) say('Pagamento annullato: il posto è stato liberato. Puoi riprovare quando vuoi.');

  /* date di esempio per l'anteprima (?demo=1) */
  function demoSessions() {
    var d = new Date(); d.setMonth(d.getMonth() + 2); d.setDate(15); d.setHours(9, 0, 0, 0);
    var d2 = new Date(d); d2.setHours(14);
    return [
      { id: 'demo-1', course_id: 'toxin-1', starts_at: d.toISOString(), slot: 'mattina', location: 'Vicenza', seats_total: 6, seats_left: 4, price_cents: 75000, deposit_cents: 25000, balance_days: 21, booking_open: true, date_tbc: false },
      { id: 'demo-2', course_id: 'filler-2', starts_at: d2.toISOString(), slot: 'pomeriggio', location: 'Vicenza', seats_total: 6, seats_left: 2, price_cents: 85000, deposit_cents: 25000, balance_days: 21, booking_open: true, date_tbc: false },
      { id: 'demo-3', course_id: 'essentials', starts_at: d.toISOString(), slot: 'giornata', location: 'Vicenza', seats_total: 6, seats_left: 0, price_cents: 95000, deposit_cents: null, balance_days: 21, booking_open: true, date_tbc: false }
    ];
  }
  if (demo) $('#bk-demo').hidden = false;

  function option() { var r = $('input[name=payment_option]:checked', form); return r ? r.value : 'saldo'; }
  function hasDeposit(s) { return s && s.deposit_cents && s.deposit_cents < s.price_cents; }
  function dueDate(s) {
    var d = new Date(s.starts_at); d.setDate(d.getDate() - (s.balance_days || 21));
    return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', timeZone: 'Europe/Rome' });
  }
  function payBox() {
    if (!chosen) return;
    var dep = hasDeposit(chosen);
    $('#bk-pay-acconto').hidden = !dep;
    if (!dep && option() === 'acconto') $('input[value=saldo]', form).checked = true;
    $('[data-amt=saldo]').textContent = AME.money(chosen.price_cents);
    $('[data-amt=bonifico]').textContent = AME.money(chosen.price_cents);
    if (dep) {
      $('[data-amt=acconto]').innerHTML = AME.money(chosen.deposit_cents) + '<small>oggi</small>';
      $('[data-txt=acconto]').textContent = 'Blocchi il posto con ' + AME.money(chosen.deposit_cents) + ' e paghi i restanti ' + AME.money(chosen.price_cents - chosen.deposit_cents) +
        ' entro il ' + dueDate(chosen) + ', dall\'area riservata.';
    }
  }
  function summary() {
    var c = chosen ? AME.course(chosen.course_id) : null, o = option();
    $('#sum-course').textContent = c ? c.name : 'Seleziona una data';
    $('#sum-date').textContent = chosen ? AME.dateParts(chosen.starts_at, chosen.date_tbc).long.replace(' · data esatta in definizione', '') : '—';
    $('#sum-slot').textContent = chosen ? AME.slot(chosen.slot) : '—';
    $('#sum-loc').textContent = chosen ? chosen.location : '—';
    $('#sum-price').textContent = chosen ? AME.money(chosen.price_cents) : '—';
    var today = !chosen ? null : o === 'acconto' && hasDeposit(chosen) ? chosen.deposit_cents : o === 'bonifico' ? 0 : chosen.price_cents;
    $('#sum-today').textContent = today == null ? '—' : o === 'bonifico' && step === 3 ? 'Bonifico entro 3 giorni' : AME.money(today);
    var rest = chosen && o === 'acconto' && hasDeposit(chosen);
    $('#sum-rest-row').hidden = !rest;
    if (rest) $('#sum-rest').textContent = AME.money(chosen.price_cents - chosen.deposit_cents) + ' entro il ' + dueDate(chosen);
  }
  function show() {
    $$('[data-panel]', form).forEach(function (p) { p.hidden = +p.dataset.panel !== step; });
    $$('.stepper li').forEach(function (li) {
      li.classList.toggle('on', +li.dataset.step <= step);
      li.classList.toggle('done', +li.dataset.step < step);
      if (+li.dataset.step === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    $('#bk-nav').hidden = step === 4;
    back.hidden = step === 1;
    var o = option();
    next.innerHTML = step < 3 ? 'Continua <span class="arr">→</span>'
      : o === 'bonifico' ? 'Riserva il posto <span class="arr">→</span>'
      : o === 'acconto' ? 'Paga l\'acconto in sicurezza <span class="arr">→</span>'
      : 'Vai al pagamento sicuro <span class="arr">→</span>';
    next.disabled = step === 1 && !chosen;
    payBox(); summary();
  }
  function top() { var el = $('.stepper'); if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  /* fatturazione: mostra i campi giusti */
  function invoice() {
    var t = ($('input[name=invoice_type]:checked', form) || {}).value || 'privato';
    $$('[data-inv]', form).forEach(function (el) { el.hidden = el.dataset.inv.split(' ').indexOf(t) < 0; });
    $$('[data-req]', form).forEach(function (el) { el.required = el.dataset.req.split(' ').indexOf(t) >= 0; });
  }
  $$('input[name=invoice_type]', form).forEach(function (r) { r.addEventListener('change', invoice); });
  $$('input[name=payment_option]', form).forEach(function (r) { r.addEventListener('change', show); });
  invoice();

  var bound = false;
  function renderSessions(all) {
    list = all;
    var box = $('#bk-sessions');
    if (!all.length) { box.innerHTML = '<p>Nessuna data in calendario. <a href="index.html#lista">Iscriviti alla lista d\'attesa</a>.</p>'; return; }
    box.innerHTML = all.map(function (s) {
      var c = AME.course(s.course_id), p = AME.dateParts(s.starts_at, s.date_tbc);
      var ok = s.booking_open && s.seats_left > 0 && s.price_cents != null;
      var why = !s.booking_open ? 'Prenotazioni non ancora aperte' : s.seats_left <= 0 ? 'Completo' : s.price_cents == null ? 'Quota in definizione' : s.seats_left === 1 ? 'Ultimo posto' : s.seats_left + ' posti rimasti';
      return '<label class="opt' + (ok ? '' : ' off') + '"><input type="radio" name="session_id" value="' + s.id + '"' + (ok ? '' : ' disabled') + (qs.get('s') === s.id && ok ? ' checked' : '') + '>' +
        '<span><b>' + AME.esc(c.name) + '</b><span class="muted small">' + AME.esc(p.long) + ' · ' + AME.esc(AME.slot(s.slot)) + ' · ' + AME.esc(s.location) + '</span></span>' +
        '<span class="small opt-r"><span class="seats' + (ok && s.seats_left <= 2 ? ' low' : '') + '">' + AME.esc(why) + '</span><b>' + AME.money(s.price_cents) + '</b>' +
        (ok && hasDeposit(s) ? '<span class="muted">o acconto ' + AME.money(s.deposit_cents) + '</span>' : '') + '</span></label>';
    }).join('') + (all.some(function (s) { return s.booking_open; }) ? '' : '<p class="note">Le prenotazioni apriranno al lancio. Nel frattempo puoi <a href="index.html#lista">entrare nella lista d\'attesa</a> oppure <a href="prenotazione.html?demo=1">provare la prenotazione con una data di esempio</a>.</p>');
    var pre = $('input[name=session_id]:checked', box);
    if (pre) chosen = list.filter(function (s) { return s.id === pre.value; })[0];
    if (!bound) { bound = true; box.addEventListener('change', function (e) { if (e.target.name !== 'session_id') return; chosen = list.filter(function (s) { return s.id === e.target.value; })[0]; show(); }); }
    show();
  }
  /* prima le date di riserva (subito), poi quelle del database */
  if (demo) renderSessions(demoSessions());
  else {
    if (window.AME_FALLBACK_SESSIONS) renderSessions(window.AME_FALLBACK_SESSIONS.slice());
    AME.sessions().then(renderSessions);
  }

  back.addEventListener('click', function () { step = Math.max(1, step - 1); say(''); show(); top(); });
  next.addEventListener('click', function () {
    say('');
    if (step === 1) { if (!chosen) return say('Seleziona una data.', 'err'); step = 2; show(); top(); return; }
    if (step === 2) {
      var p2 = $('[data-panel="2"]', form);
      if (!AME.validate(p2)) return;
      var inv = $('input[name=invoice_type]:checked', form).value;
      if (inv !== 'privato' && !$('[name=sdi_code]', form).value.trim() && !$('[name=pec]', form).value.trim()) {
        var sdi = $('[name=sdi_code]', form); sdi.setAttribute('aria-invalid', 'true'); sdi.focus();
        return say('Per la fattura elettronica inserisci il codice SDI oppure la PEC.', 'err');
      }
      step = 3; show(); top(); return;
    }
    var o = AME.formData($('[data-panel="2"]', form)); o.session_id = chosen.id; o.payment_option = option();
    if (demo) {
      if (o.payment_option === 'bonifico') return done({ holder: '[Intestatario del conto]', iban: '[IBAN da inserire]', amount_cents: chosen.price_cents, causale: 'AME DEMO ' + (o.last_name || '').toUpperCase() });
      return say('Anteprima: qui si aprirebbe la pagina di pagamento sicura di Stripe con ' + AME.money(o.payment_option === 'acconto' ? chosen.deposit_cents : chosen.price_cents) + '.', 'ok');
    }
    AME.busy(next, true);
    AME.fn('checkout', o).then(function (r) {
      if (r.bonifico) { AME.busy(next, false); return done(r.bonifico); }
      location.href = r.url;
    }).catch(function (err) { say(err.message, 'err'); AME.busy(next, false); });
  });

  /* bonifico: coordinate con pulsanti copia */
  function done(k) {
    var row = function (l, v, copy) {
      return '<div><span>' + l + '</span><b>' + AME.esc(v) + '</b>' + (copy ? '<button type="button" class="cp" data-copy="' + AME.esc(v) + '" aria-label="Copia ' + l + '">Copia</button>' : '') + '</div>';
    };
    $('#bk-iban').innerHTML = row('Importo', AME.money(k.amount_cents), false) + row('Intestatario', k.holder, true) + row('IBAN', k.iban, true) + (k.bank ? row('Banca', k.bank, false) : '') + row('Causale', k.causale, true);
    step = 4; show(); top();
  }
  $('#bk-iban').addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]'); if (!b) return;
    (navigator.clipboard ? navigator.clipboard.writeText(b.dataset.copy) : Promise.reject()).then(function () { b.textContent = 'Copiato'; setTimeout(function () { b.textContent = 'Copia'; }, 1600); }, function () {});
  });
  show();
})();
