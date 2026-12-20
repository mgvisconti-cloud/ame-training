/* AMÈ TRAINING · interazioni del sito (nessuna libreria esterna) */
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Comparsa morbida delle sezioni allo scorrimento
  if (!reduce && 'IntersectionObserver' in window) {
    var secs = document.querySelectorAll('main > section:not(.hero) > .wrap, main > section.wrap, body.legacy > div > section:not(:first-of-type), body.legacy main > div');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('shown'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -10% 0px' });
    secs.forEach(function (s) { s.classList.add('reveal'); io.observe(s); });
  }

  // Moduli lista d'attesa: in attesa del collegamento al servizio email (double opt-in)
  var note = function (f) {
    if (f.querySelector('.form-note')) return;
    var p = document.createElement('p');
    p.className = 'form-note'; p.setAttribute('role', 'status');
    p.textContent = 'Anteprima: il modulo non è ancora collegato al servizio di invio email.';
    f.appendChild(p);
  };
  document.querySelectorAll('form').forEach(function (f) {
    if (f.closest('[data-panel]')) return;
    f.addEventListener('submit', function (e) { e.preventDefault(); note(f); });
    var b = f.querySelector('button[type="button"]');
    if (b) b.addEventListener('click', function () { note(f); });
  });

  // Menu mobile: chiudi dopo la scelta
  document.querySelectorAll('.menu a').forEach(function (a) {
    a.addEventListener('click', function () { a.closest('details').removeAttribute('open'); });
  });

  // Calendario: filtro per corso
  var chips = document.querySelectorAll('.chip');
  if (chips.length) {
    var rows = document.querySelectorAll('[data-course]'), empty = document.getElementById('cal-empty');
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        var f = c.dataset.filter, n = 0;
        chips.forEach(function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); });
        rows.forEach(function (r) { var ok = f === 'Tutti' || r.dataset.course === f; r.hidden = !ok; if (ok) n++; });
        if (empty) empty.hidden = n > 0;
      });
    });
  }

  // Prenotazione: passaggi
  var panels = document.querySelectorAll('[data-panel]');
  if (panels.length) {
    var step = 1, next = document.getElementById('bk-next'), back = document.getElementById('bk-back');
    var show = function () {
      panels.forEach(function (p) { p.hidden = +p.dataset.panel !== step; });
      document.querySelectorAll('.step').forEach(function (s) {
        var on = +s.dataset.step <= step; s.classList.toggle('on', on);
        if (+s.dataset.step === step) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current');
      });
      back.hidden = !(step > 1 && step < 4);
      next.hidden = step === 4;
      next.textContent = step === 3 ? 'Paga e conferma' : 'Continua';
    };
    next.addEventListener('click', function () { step = Math.min(4, step + 1); show(); });
    back.addEventListener('click', function () { step = Math.max(1, step - 1); show(); });
    show();
  }

  // Area riservata: lezioni e completamento
  var lessons = document.querySelectorAll('.lesson');
  if (lessons.length) {
    var cur = 1, done = [0];
    var paint = function () {
      lessons.forEach(function (l, i) {
        var d = done.indexOf(i) > -1;
        l.classList.toggle('active', i === cur); l.classList.toggle('done', d);
        l.querySelector('.ldot').textContent = d ? '✓' : String(i + 1);
        l.querySelector('.ld').textContent = l.dataset.dur + (d ? ' · completato' : '');
      });
      var pct = Math.round(done.length / lessons.length * 100);
      document.getElementById('pct').textContent = pct + '%';
      document.getElementById('bar').style.width = pct + '%';
      document.getElementById('cur').textContent = lessons[cur].querySelector('.lt').textContent;
    };
    lessons.forEach(function (l, i) {
      l.addEventListener('click', function () { if (done.indexOf(cur) < 0) done.push(cur); cur = i; paint(); });
    });
    paint();
  }
})();
