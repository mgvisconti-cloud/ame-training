/* AMÈ TRAINING · conferma lista d'attesa (double opt-in), disiscrizione e conferma pagamento */
(function () {
  var AME = window.AME, $ = AME.$, qs = new URLSearchParams(location.search), sb = AME.sb();
  var t = $('#cf-title'), p = $('#cf-text');
  if (!sb) { t.textContent = 'Servizio non disponibile'; p.textContent = 'Riprova più tardi.'; return; }
  if (qs.get('w')) {
    sb.rpc('confirm_waitlist', { p_token: qs.get('w') }).then(function (r) {
      if (r.error || !r.data) { t.textContent = 'Link non valido'; p.textContent = 'Il link di conferma non è valido o è scaduto. Iscriviti di nuovo dalla home.'; return; }
      t.innerHTML = 'Grazie, ' + AME.esc(r.data) + '. <em>Sei in lista.</em>';
      p.textContent = 'La tua iscrizione alla lista d\'attesa è confermata. Ti scriveremo appena apriranno le prenotazioni, con date, programmi e quote.';
    });
  } else if (qs.get('esci')) {
    sb.rpc('unsubscribe_waitlist', { p_token: qs.get('esci') }).then(function () { t.textContent = 'Disiscrizione completata'; p.textContent = 'Non riceverai più email dalla lista d\'attesa.'; });
  } else if (qs.get('b')) {
    var tries = 0;
    (function poll() {
      sb.rpc('booking_status', { p_id: qs.get('b') }).then(function (r) {
        var b = r.data && r.data[0];
        if (!b) { t.textContent = 'Prenotazione non trovata'; p.textContent = 'Se hai completato il pagamento, controlla la tua email o scrivici.'; return; }
        var when = AME.dateParts(b.starts_at).long + ', ' + AME.slot(b.slot) + ', ' + b.location;
        if (b.status === 'pagata') {
          t.innerHTML = 'Iscrizione <em>confermata.</em>';
          p.textContent = 'Grazie ' + b.first_name + ', il tuo posto per ' + b.course_name + ' (' + when + ') è confermato. Ti abbiamo inviato un\'email con i dettagli: la teoria online è già disponibile nella tua area riservata.';
          $('#cf-area').hidden = false;
        } else if (b.status === 'acconto_versato') {
          t.innerHTML = 'Acconto <em>ricevuto.</em>';
          p.textContent = 'Grazie ' + b.first_name + ', il tuo posto per ' + b.course_name + ' (' + when + ') è garantito. Hai versato ' + AME.money(b.paid_cents) + ': il residuo di ' + AME.money(b.amount_cents - b.paid_cents) +
            (b.balance_due_at ? ' va saldato entro il ' + new Date(b.balance_due_at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', timeZone: 'Europe/Rome' }) : '') + ' dall\'area riservata, dove trovi già la teoria online.';
          $('#cf-area').hidden = false;
        } else if (b.status === 'in_attesa_bonifico') {
          t.innerHTML = 'Posto <em>riservato.</em>';
          p.textContent = 'Ti abbiamo inviato via email le coordinate per il bonifico di ' + AME.money(b.amount_cents - b.paid_cents) + '. L\'iscrizione a ' + b.course_name + ' si conferma all\'accredito.';
        } else if (b.status === 'in_attesa_pagamento' && tries++ < 10) {
          t.textContent = 'Stiamo confermando il pagamento…'; setTimeout(poll, 2500);
        } else if (b.status === 'scaduta' || b.status === 'annullata') {
          t.textContent = 'Prenotazione non completata'; p.textContent = 'Il pagamento non è andato a buon fine e il posto è stato liberato. Puoi riprovare dalla pagina di prenotazione.';
        } else { t.textContent = 'Pagamento in verifica'; p.textContent = 'Riceverai un\'email appena il pagamento sarà confermato.'; }
      });
    })();
  } else { t.textContent = 'Nessuna operazione'; p.textContent = ''; }
})();
