/* AMÈ TRAINING · area riservata: accesso con link via email, lezioni, avanzamento, Course Book */
(function () {
  var AME = window.AME, $ = AME.$, $$ = AME.$$, sb = AME.sb();
  var login = $('#area-login'), app = $('#area-app'), empty = $('#area-empty');
  if (!sb) { AME.msg($('form', login), 'Area riservata non disponibile al momento.', 'err'); return; }
  var state = { course: null, lessons: [], done: {}, current: null, user: null };

  $('form', login).addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target; if (!AME.validate(f)) return;
    var btn = $('button', f); AME.busy(btn, true);
    sb.auth.signInWithOtp({ email: f.email.value.trim().toLowerCase(), options: { emailRedirectTo: location.href.split('#')[0].split('?')[0] } })
      .then(function (r) { if (r.error) throw r.error; AME.msg(f, 'Controlla la tua casella: ti abbiamo inviato il link di accesso.', 'ok'); })
      .catch(function (err) { AME.msg(f, err.message || 'Invio non riuscito.', 'err'); })
      .then(function () { AME.busy(btn, false); });
  });
  $('#area-logout').addEventListener('click', function () { sb.auth.signOut().then(function () { location.reload(); }); });

  function embed(l) {
    if (!l.video_ref) return '<p>Video in caricamento: sarà disponibile a breve.</p>';
    var src = l.video_provider === 'vimeo' ? 'https://player.vimeo.com/video/' + encodeURIComponent(l.video_ref) + '?dnt=1&title=0&byline=0&portrait=0'
      : l.video_provider === 'youtube' ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(l.video_ref) + '?rel=0'
      : l.video_ref;
    if (l.video_provider === 'url') return '<video src="' + AME.esc(src) + '" controls controlslist="nodownload" style="position:absolute;inset:0;width:100%;height:100%"></video>';
    return '<iframe src="' + AME.esc(src) + '" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="' + AME.esc(l.title) + '"></iframe>';
  }
  function paint() {
    var box = $('#area-lessons');
    box.innerHTML = state.lessons.map(function (l, i) {
      var d = state.done[l.id];
      return '<button type="button" class="lesson' + (state.current === l ? ' active' : '') + (d ? ' done' : '') + '" data-i="' + i + '"><span class="ldot">' + (d ? '✓' : i + 1) + '</span>' +
        '<span><b style="font:400 19px/1.3 var(--serif);color:var(--esp)">' + AME.esc(l.title) + '</b><br><span class="small muted">' + (l.duration_min ? l.duration_min + ' min' : '') + (d ? ' · completata' : '') + '</span></span>' +
        '<span class="small">' + (d ? '' : 'Guarda →') + '</span></button>';
    }).join('');
    var n = state.lessons.filter(function (l) { return state.done[l.id]; }).length, pct = state.lessons.length ? Math.round(n / state.lessons.length * 100) : 0;
    $('#area-pct').textContent = pct + '%'; $('#area-bar').style.width = pct + '%';
  }
  function open(l) {
    state.current = l;
    $('#area-video').innerHTML = embed(l);
    $('#area-title').textContent = l.title;
    if (!state.done[l.id]) {
      state.done[l.id] = true;
      sb.from('lesson_progress').upsert({ lesson_id: l.id }, { onConflict: 'user_id,lesson_id' }).then(function () {});
    }
    paint();
  }
  $('#area-lessons').addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (b) open(state.lessons[+b.dataset.i]); });

  function loadCourse(id) {
    state.course = id;
    $$('#area-courses button').forEach(function (b) { b.setAttribute('aria-current', String(b.dataset.c === id)); });
    Promise.all([
      sb.from('lessons').select('id,title,description,video_provider,video_ref,duration_min,sort').eq('course_id', id).order('sort'),
      sb.from('lesson_progress').select('lesson_id'),
      sb.from('course_materials').select('id,title,storage_path').eq('course_id', id).order('sort')
    ]).then(function (r) {
      state.lessons = r[0].data || []; state.done = {};
      (r[1].data || []).forEach(function (p) { state.done[p.lesson_id] = true; });
      state.current = null; $('#area-title').textContent = AME.course(id).name;
      $('#area-video').innerHTML = '<p>Seleziona una lezione per iniziare.</p>';
      paint();
      var mats = r[2].data || [], mb = $('#area-materials');
      mb.innerHTML = mats.length ? '<h3>Materiali</h3>' + mats.map(function (m) { return '<button type="button" class="btn ghost sm" data-path="' + AME.esc(m.storage_path) + '" style="align-self:flex-start">Scarica · ' + AME.esc(m.title) + '</button>'; }).join('') : '';
    });
  }
  $('#area-materials').addEventListener('click', function (e) {
    var b = e.target.closest('[data-path]'); if (!b) return;
    sb.storage.from('materiali').createSignedUrl(b.dataset.path, 120).then(function (r) { if (r.data) window.open(r.data.signedUrl, '_blank', 'noopener'); });
  });

  function start(session) {
    if (!session) { login.hidden = false; app.hidden = true; return; }
    state.user = session.user; login.hidden = true;
    $('#area-user').textContent = session.user.email;
    sb.from('enrollments').select('course_id').then(function (r) {
      var ids = (r.data || []).map(function (e) { return e.course_id; });
      if (!ids.length) { empty.hidden = false; app.hidden = true; return; }
      app.hidden = false;
      $('#area-courses').innerHTML = ids.map(function (id) { return '<button type="button" data-c="' + AME.esc(id) + '">' + AME.esc(AME.course(id).name) + '<span>→</span></button>'; }).join('');
      $$('#area-courses button').forEach(function (b) { b.addEventListener('click', function () { loadCourse(b.dataset.c); }); });
      loadCourse(ids[0]);
    });
  }
  sb.auth.getSession().then(function (r) { start(r.data.session); });
  sb.auth.onAuthStateChange(function (ev, session) { if (ev === 'SIGNED_IN' && !state.user) start(session); });
})();
