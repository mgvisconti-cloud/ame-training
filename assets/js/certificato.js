/* AMÈ TRAINING · attestato di partecipazione stampabile (dati dalla funzione my_bookings, solo per l'iscritto) */
(function () {
  var AME = window.AME, box = document.getElementById('cert');
  var qs = new URLSearchParams(location.search), id = qs.get('b'), demo = qs.get('demo') === '1';
  function fail(t) { box.innerHTML = '<p>' + AME.esc(t) + '</p><a class="btn sm" href="area-riservata.html">Area riservata</a>'; }
  function draw(b) {
    var day = new Date(b.starts_at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Rome' });
    box.innerHTML =
      '<div class="cert-frame"><div class="cert-logo"><b>AMÈ</b><span>TRAINING</span><i></i></div>' +
      '<p class="cert-k">Attestato di partecipazione</p>' +
      '<p class="cert-s">Si attesta che la Dott.ssa / il Dott.</p>' +
      '<h1 class="cert-n">' + AME.esc(b.first_name + ' ' + b.last_name) + '</h1>' +
      '<p class="cert-s">iscritta/o all\'Ordine dei Medici di ' + AME.esc(b.ordine_province) + ', n. ' + AME.esc(b.ordine_number) + ',<br>ha partecipato al corso</p>' +
      '<h2 class="cert-c">' + AME.esc(b.course_name) + '</h2>' +
      '<p class="cert-s">' + AME.esc(AME.slot(b.slot)) + ' del ' + AME.esc(day) + ' · ' + AME.esc(b.location) + '<br>teoria online e pratica guidata su pazienti reali</p>' +
      '<div class="cert-sign"><div><span class="sig">Adele Di Costanzo</span><small>Dott.ssa Adele Di Costanzo<br>Docente</small></div>' +
      '<div class="cert-seal">A·M</div>' +
      '<div><span class="sig">Marta Pasqualato</span><small>Dott.ssa Marta Pasqualato<br>Docente</small></div></div>' +
      '<p class="cert-f">Attestato n. ' + AME.esc(b.certificate_code) + ' · Attestato privato di partecipazione, non ECM</p></div>';
    document.title = 'Attestato ' + b.course_name + ' · ' + b.last_name;
  }
  if (demo) {
    var d = new Date(); d.setDate(d.getDate() - 30);
    return draw({ first_name: 'Giulia', last_name: 'Verdi', ordine_province: 'Vicenza', ordine_number: '1234', course_name: 'AMÈ ESSENTIALS', slot: 'giornata', starts_at: d.toISOString(), location: 'Vicenza', certificate_code: 'AME-2027-4F2A9C' });
  }
  var sb = AME.sb();
  if (!sb || !id) return fail('Attestato non disponibile.');
  sb.auth.getSession().then(function (r) {
    if (!r.data.session) return fail('Accedi all\'area riservata per scaricare l\'attestato.');
    return sb.rpc('my_bookings').then(function (x) {
      var b = (x.data || []).filter(function (y) { return y.id === id; })[0];
      if (!b || !b.attended || !b.certificate_code) return fail('L\'attestato sarà disponibile dopo la giornata in ambulatorio.');
      draw(b);
    });
  });
})();
