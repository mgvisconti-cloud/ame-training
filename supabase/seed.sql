-- AMÈ TRAINING · dati iniziali
-- Corsi dal Project Book (1 dicembre 2026). Prezzi NON inseriti: l'ipotesi €400–500 non è definitiva.
insert into public.courses (id, name, family, level, duration, summary, sort) values
  ('essentials', 'AMÈ ESSENTIALS', 'Introduttivo', 'Introduttivo', 'Formato in definizione',
   'Percorso introduttivo: i fondamenti per avvicinarsi alla medicina estetica con metodo.', 1),
  ('toxin-1', 'AMÈ TOXIN 1', 'Tossina', 'Base', 'Mezza giornata',
   'Tossina botulinica di base: indicazioni, valutazione, pianificazione e pratica guidata.', 2),
  ('toxin-2', 'AMÈ TOXIN 2', 'Tossina', 'Avanzato', 'Mezza giornata (da confermare)',
   'Tecniche avanzate di tossina botulinica e casi più complessi.', 3),
  ('filler-1', 'AMÈ FILLER 1', 'Filler', 'Base', 'Mezza giornata (da confermare)',
   'Fondamenti dei filler: anatomia, selezione del paziente, sicurezza e tecniche di base.', 4),
  ('filler-2', 'AMÈ FILLER 2', 'Filler', 'Avanzato', 'Mezza giornata',
   'Tecniche avanzate di filler, pianificazione e casi più articolati.', 5)
on conflict (id) do nothing;

-- Edizione pilota: metà febbraio 2027 a Vicenza, data esatta da definire (prenotazioni chiuse)
insert into public.sessions (course_id, starts_at, slot, location, seats_total, booking_open, label, date_tbc)
select 'essentials', '2027-02-15 09:00:00+01', 'giornata', 'Vicenza', 6, false, 'Edizione pilota', true
where not exists (select 1 from public.sessions where course_id = 'essentials');

-- Lezioni segnaposto (video da caricare su Vimeo e collegare dal pannello admin)
insert into public.lessons (course_id, title, duration_min, sort)
select c.id, l.title, l.dur, l.sort
from public.courses c
cross join (values ('Introduzione e obiettivi del corso', 4, 1),
                   ('Anatomia di riferimento', 9, 2),
                   ('Valutazione del paziente e pianificazione', 8, 3),
                   ('Tecnica, sicurezza e gestione degli eventi avversi', 9, 4)) as l(title, dur, sort)
where not exists (select 1 from public.lessons x where x.course_id = c.id);
