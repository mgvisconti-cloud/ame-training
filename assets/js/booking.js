/* AMÈ TRAINING · prenotazione: scelta data → dati → pagamento Stripe */
(function () {
  var AME = window.AME, $ = AME.$, $$ = AME.$$;
  var form = $('#booking'); if (!form) return;
  var step = 1, chosen = null, list = [];
  var qs = new URLSearchParams(location.search);
  var next = $('#bk-next'), back = $('#bk-back'), msg = $('#bk-msg');
  var say = function (t, k) { msg.innerHTML = t ? '<p class="form-msg ' + (k || '') + '">' + AME.esc(t) + '</p>' : ''; };
  if (qs.get('annullato')) say('Pagamento annullato: il posto è stato liberato. Puoi riprovare quando vuoi.');

  function summary() {
    var c = chosen ? AME.course(chosen.course_id) : null;
    $('#sum-course').textContent = c ? c.name : 'Seleziona una data';
    $('#sum-date').textContent = chosen ? AME.dateParts(chosen.starts_at, chosen.date_tbc).long.replace(' · data esatta in definizione', '') : '—';
    $('#sum-slot').textContent = chosen ? AME.slot(chosen.slot) : '—';
    $('#sum-loc').textContent = chosen ? chosen.location : '—';
    $('#sum-price').textContent = chosen ? AME.money(chosen.price_cents) : '—';
  }
  function show() {
    $$('[data-panel]', form).forEach(function (p) { p.hidden = +p.dataset.panel !== step; });
    $$('.stepper li').forEach(function (li) {
      li.classList.toggle('on', +li.dataset.step <= step);
      if (+li.dataset.step === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    back.hidden = step === 1;
    next.innerHTML = step === 3 ? 'Vai al pagamento sicuro <span class="arr">→</span>' : 'Continua <span class="arr">→</span>';
    next.disabled = step === 1 && !chosen;
  }
  AME.sessions().then(function (all) {
    list = all;
    var box = $('#bk-sessions');
    if (!all.length) { box.innerHTML = '<p>Nessuna data in calendario. <a href="index.html#lista">Iscriviti alla lista d\'attesa</a>.</p>'; return; }
    box.innerHTML = all.map(function (s) {
      var c = AME.course(s.course_id), p = AME.dateParts(s.starts_at, s.date_tbc);
      var ok = s.booking_open && s.seats_left > 0 && s.price_cents != null;
      var why = !s.booking_open ? 'Prenotazioni non ancora aperte' : s.seats_left <= 0 ? 'Completo' : s.price_cents == null ? 'Quota in definizione' : s.seats_left + ' posti rimasti';
      return '<label class="opt' + (ok ? '' : ' off') + '"><input type="radio" name="session_id" value="' + s.id + '"' + (ok ? '' : ' disabled') + (qs.get('s') === s.id && ok ? ' checked' : '') + '>' +
        '<span><b>' + AME.esc(c.name) + '</b><span class="muted small">' + AME.esc(p.long) + ' · ' + AME.esc(AME.slot(s.slot)) + ' · ' + AME.esc(s.location) + '</span></span>' +
        '<span class="small" style="text-align:right">' + AME.esc(why) + '<br><b style="font:400 19px var(--serif)">' + AME.money(s.price_cents) + '</b></span></label>';
    }).join('') + (all.some(function (s) { return s.booking_open; }) ? '' : '<p class="note">Le prenotazioni apriranno al lancio. Nel frattempo puoi <a href="index.html#lista">entrare nella lista d\'attesa</a>.</p>');
    var pre = $('input[name=session_id]:checked', box);
    if (pre) chosen = list.filter(function (s) { return s.id === pre.value; })[0];
    box.addEventListener('change', function (e) { chosen = list.filter(function (s) { return s.id === e.target.value; })[0]; summary(); show(); });
    summary(); show();
  });
  back.addEventListener('click', function () { step = Math.max(1, step - 1); say(''); show(); });
  next.addEventListener('click', function () {
    say('');
    if (step === 1) { if (!chosen) return say('Seleziona una data.', 'err'); step = 2; show(); return; }
    if (step === 2) { if (!AME.validate($('[data-panel="2"]', form))) return; step = 3; show(); return; }
    var o = AME.formData($('[data-panel="2"]', form)); o.session_id = chosen.id;
    AME.busy(next, true);
    AME.fn('checkout', o).then(function (r) { location.href = r.url; })
      .catch(function (err) { say(err.message, 'err'); AME.busy(next, false); });
  });
  show();
})();
