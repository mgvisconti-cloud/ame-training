-- AMÈ TRAINING · schema del database (Supabase / Postgres)
-- Tabelle: corsi, date (sessions), prenotazioni, iscrizioni ai corsi, lezioni video,
-- materiali, avanzamento, lista d'attesa, richieste di contatto, amministratori.
-- Sicurezza: RLS attiva ovunque. Il pubblico legge solo corsi e date pubblicati;
-- le scritture pubbliche passano da funzioni controllate (RPC o Edge Functions).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- amministratori
create table public.admins (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins a where a.email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

create policy "admins: lettura admin" on public.admins for select to authenticated using (public.is_admin());
create policy "admins: gestione admin" on public.admins for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------- corsi
create table public.courses (
  id text primary key,                         -- slug, es. 'toxin-1'
  name text not null,                          -- 'AMÈ TOXIN 1'
  family text not null,                        -- 'Introduttivo' | 'Tossina' | 'Filler'
  level text not null,                         -- 'Base' | 'Avanzato' | 'Introduttivo'
  duration text,                               -- 'Mezza giornata'
  summary text,
  default_price_cents integer check (default_price_cents is null or default_price_cents >= 0),
  sort integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.courses enable row level security;
create policy "courses: lettura pubblica" on public.courses for select to anon, authenticated using (published or public.is_admin());
create policy "courses: gestione admin" on public.courses for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------- date dei corsi
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses(id) on update cascade on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz,
  slot text not null default 'mattina' check (slot in ('mattina', 'pomeriggio', 'giornata')),
  location text not null default 'Vicenza',
  seats_total integer not null default 6 check (seats_total > 0),
  price_cents integer check (price_cents is null or price_cents >= 0),  -- null = prezzo in definizione
  booking_open boolean not null default false,                         -- false = solo lista d'attesa
  status text not null default 'programmata' check (status in ('programmata', 'annullata', 'conclusa')),
  label text,                                                          -- es. 'Edizione pilota'
  date_tbc boolean not null default false,                             -- true = data esatta da definire
  created_at timestamptz not null default now()
);
create index sessions_course_idx on public.sessions (course_id, starts_at);
alter table public.sessions enable row level security;
create policy "sessions: lettura pubblica" on public.sessions for select to anon, authenticated using (status <> 'annullata' or public.is_admin());
create policy "sessions: gestione admin" on public.sessions for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------- prenotazioni
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete restrict,
  first_name text not null,
  last_name text not null,
  email text not null check (email = lower(email)),
  phone text,
  ordine_number text not null,          -- numero di iscrizione all'Ordine dei Medici
  ordine_province text not null,
  specialization text,
  tax_code text,                        -- codice fiscale / P.IVA per la fattura
  billing_address text,
  notes text,
  status text not null default 'in_attesa_pagamento'
    check (status in ('in_attesa_pagamento', 'pagata', 'annullata', 'rimborsata', 'scaduta')),
  amount_cents integer,
  stripe_session_id text unique,
  stripe_payment_intent text,
  accepted_terms_at timestamptz not null,
  marketing_consent boolean not null default false,
  expires_at timestamptz not null default now() + interval '35 minutes',
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index bookings_session_idx on public.bookings (session_id, status);
create index bookings_email_idx on public.bookings (email);
alter table public.bookings enable row level security;
create policy "bookings: lettura admin" on public.bookings for select to authenticated using (public.is_admin());
create policy "bookings: modifica admin" on public.bookings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- posti rimasti: pagate + in attesa di pagamento non scadute
create or replace view public.session_availability
with (security_invoker = false) as
select s.id as session_id,
       s.seats_total,
       greatest(0, s.seats_total - count(b.id) filter (
         where b.status = 'pagata' or (b.status = 'in_attesa_pagamento' and b.expires_at > now())
       ))::int as seats_left
from public.sessions s
left join public.bookings b on b.session_id = s.id
where s.status <> 'annullata'
group by s.id;
grant select on public.session_availability to anon, authenticated;

-- ---------------------------------------------------------------- iscrizioni (sbloccano l'area video)
create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email)),
  course_id text not null references public.courses(id) on update cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (email, course_id)
);
alter table public.enrollments enable row level security;
create policy "enrollments: lettura propria" on public.enrollments for select to authenticated
  using (email = lower(auth.jwt() ->> 'email') or public.is_admin());
create policy "enrollments: gestione admin" on public.enrollments for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.is_enrolled(p_course text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_admin() or exists (
    select 1 from public.enrollments e
    where e.course_id = p_course and e.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- ---------------------------------------------------------------- lezioni video e materiali
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses(id) on update cascade on delete cascade,
  title text not null,
  description text,
  video_provider text not null default 'vimeo' check (video_provider in ('vimeo', 'youtube', 'bunny', 'url')),
  video_ref text,                -- id Vimeo (privacy "nascondi da vimeo.com" + dominio consentito) o URL
  duration_min integer,
  sort integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.lessons enable row level security;
create policy "lessons: solo iscritti" on public.lessons for select to authenticated using (published and public.is_enrolled(course_id) or public.is_admin());
create policy "lessons: gestione admin" on public.lessons for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table public.course_materials (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses(id) on update cascade on delete cascade,
  title text not null,
  storage_path text not null,    -- percorso nel bucket privato 'materiali', es. 'toxin-1/course-book.pdf'
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.course_materials enable row level security;
create policy "materials: solo iscritti" on public.course_materials for select to authenticated using (public.is_enrolled(course_id));
create policy "materials: gestione admin" on public.course_materials for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table public.lesson_progress (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
alter table public.lesson_progress enable row level security;
create policy "progress: propri" on public.lesson_progress for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------- lista d'attesa
create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  email text not null unique check (email = lower(email)),
  profession text,
  ordine_number text,
  courses text[] not null default '{}',
  privacy_consent_at timestamptz not null,
  marketing_consent boolean not null default false,
  confirm_token uuid not null default gen_random_uuid(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  source text,
  created_at timestamptz not null default now()
);
alter table public.waitlist enable row level security;
create policy "waitlist: lettura admin" on public.waitlist for select to authenticated using (public.is_admin());
create policy "waitlist: gestione admin" on public.waitlist for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- double opt-in: il link nell'email porta a conferma.html?w=<token>
create or replace function public.confirm_waitlist(p_token uuid)
returns text
language plpgsql security definer set search_path = public
as $$
declare v_name text;
begin
  update public.waitlist set confirmed_at = coalesce(confirmed_at, now()), unsubscribed_at = null
   where confirm_token = p_token returning first_name into v_name;
  return v_name;  -- null se il token non esiste
end $$;

create or replace function public.unsubscribe_waitlist(p_token uuid)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  update public.waitlist set unsubscribed_at = now() where confirm_token = p_token;
  return found;
end $$;

-- ---------------------------------------------------------------- contatti
create table public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  topic text,
  message text not null,
  privacy_consent_at timestamptz not null,
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.contact_requests enable row level security;
create policy "contacts: lettura admin" on public.contact_requests for select to authenticated using (public.is_admin());
create policy "contacts: gestione admin" on public.contact_requests for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.submit_contact(p_name text, p_email text, p_phone text, p_topic text, p_message text, p_privacy boolean)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  if not coalesce(p_privacy, false) then raise exception 'Consenso privacy obbligatorio'; end if;
  if p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Email non valida'; end if;
  if length(coalesce(p_message, '')) < 5 or length(p_message) > 4000 then raise exception 'Messaggio non valido'; end if;
  -- limite anti-spam: massimo 3 messaggi all'ora per indirizzo
  if (select count(*) from public.contact_requests where email = lower(p_email) and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'Troppi messaggi, riprova più tardi';
  end if;
  insert into public.contact_requests (name, email, phone, topic, message, privacy_consent_at)
  values (left(trim(p_name), 120), lower(trim(p_email)), left(p_phone, 40), left(p_topic, 80), p_message, now());
  return true;
end $$;

-- ---------------------------------------------------------------- prenotazione (chiamata solo dalla Edge Function "checkout")
create or replace function public.create_booking(
  p_session_id uuid, p_first_name text, p_last_name text, p_email text, p_phone text,
  p_ordine_number text, p_ordine_province text, p_specialization text, p_tax_code text,
  p_billing_address text, p_notes text, p_accept_terms boolean, p_marketing boolean)
returns public.bookings
language plpgsql security definer set search_path = public
as $$
declare s public.sessions; v_left int; b public.bookings;
begin
  if not coalesce(p_accept_terms, false) then raise exception 'Accettazione dei termini obbligatoria'; end if;
  select * into s from public.sessions where id = p_session_id for update;   -- blocca la riga: niente overbooking
  if not found or s.status <> 'programmata' then raise exception 'Data non disponibile'; end if;
  if not s.booking_open then raise exception 'Le prenotazioni per questa data non sono ancora aperte'; end if;
  if s.price_cents is null then raise exception 'Prezzo non ancora definito'; end if;
  select seats_left into v_left from public.session_availability where session_id = s.id;
  if coalesce(v_left, 0) <= 0 then raise exception 'Posti esauriti'; end if;
  if exists (select 1 from public.bookings where session_id = s.id and email = lower(trim(p_email))
             and (status = 'pagata' or (status = 'in_attesa_pagamento' and expires_at > now()))) then
    raise exception 'Esiste già una prenotazione con questa email per questa data';
  end if;
  insert into public.bookings (session_id, first_name, last_name, email, phone, ordine_number, ordine_province,
    specialization, tax_code, billing_address, notes, amount_cents, accepted_terms_at, marketing_consent)
  values (s.id, trim(p_first_name), trim(p_last_name), lower(trim(p_email)), p_phone, trim(p_ordine_number),
    trim(p_ordine_province), p_specialization, p_tax_code, p_billing_address, p_notes, s.price_cents, now(), coalesce(p_marketing, false))
  returning * into b;
  return b;
end $$;
revoke all on function public.create_booking from public, anon, authenticated;

-- stato pubblico di una prenotazione (per la pagina di conferma; l'id è un UUID non indovinabile)
create or replace function public.booking_status(p_id uuid)
returns table (status text, course_name text, course_id text, starts_at timestamptz, slot text, location text, first_name text)
language sql stable security definer set search_path = public
as $$
  select b.status, c.name, c.id, s.starts_at, s.slot, s.location, b.first_name
  from public.bookings b join public.sessions s on s.id = b.session_id join public.courses c on c.id = s.course_id
  where b.id = p_id;
$$;

-- pagamento confermato (chiamata dal webhook Stripe)
create or replace function public.mark_booking_paid(p_stripe_session text, p_payment_intent text)
returns public.bookings
language plpgsql security definer set search_path = public
as $$
declare b public.bookings; v_course text;
begin
  update public.bookings set status = 'pagata', paid_at = coalesce(paid_at, now()), stripe_payment_intent = p_payment_intent
   where stripe_session_id = p_stripe_session returning * into b;
  if not found then return null; end if;
  select course_id into v_course from public.sessions where id = b.session_id;
  insert into public.enrollments (email, course_id, booking_id) values (b.email, v_course, b.id)
  on conflict (email, course_id) do nothing;
  return b;
end $$;
revoke all on function public.mark_booking_paid from public, anon, authenticated;

-- ---------------------------------------------------------------- storage: bucket privato per Course Book e materiali
insert into storage.buckets (id, name, public) values ('materiali', 'materiali', false) on conflict (id) do nothing;
create policy "materiali: lettura iscritti" on storage.objects for select to authenticated
  using (bucket_id = 'materiali' and public.is_enrolled(split_part(name, '/', 1)));
create policy "materiali: gestione admin" on storage.objects for all to authenticated
  using (bucket_id = 'materiali' and public.is_admin()) with check (bucket_id = 'materiali' and public.is_admin());

-- ---------------------------------------------------------------- permessi RPC pubbliche
grant execute on function public.confirm_waitlist(uuid) to anon, authenticated;
grant execute on function public.unsubscribe_waitlist(uuid) to anon, authenticated;
grant execute on function public.submit_contact(text, text, text, text, text, boolean) to anon, authenticated;
grant execute on function public.booking_status(uuid) to anon, authenticated;
grant execute on function public.is_admin() to authenticated;
