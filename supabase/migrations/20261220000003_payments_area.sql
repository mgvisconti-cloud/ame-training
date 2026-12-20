-- Pagamenti: saldo, acconto + residuo, bonifico. Dati di fatturazione. Attestati. Funzioni per l'area riservata.

-- ---------------------------------------------------------------- date: acconto facoltativo
alter table public.sessions
  add column if not exists deposit_cents integer check (deposit_cents is null or deposit_cents > 0),  -- null = niente acconto
  add column if not exists balance_days integer not null default 21 check (balance_days between 0 and 120); -- residuo entro N giorni prima

-- ---------------------------------------------------------------- prenotazioni: modalità di pagamento, fattura, attestato
alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings add constraint bookings_status_check check (status in
  ('in_attesa_pagamento', 'in_attesa_bonifico', 'acconto_versato', 'pagata', 'annullata', 'rimborsata', 'scaduta'));
alter table public.bookings
  add column if not exists payment_option text not null default 'saldo' check (payment_option in ('saldo', 'acconto', 'bonifico')),
  add column if not exists paid_cents integer not null default 0 check (paid_cents >= 0),
  add column if not exists balance_due_at timestamptz,
  add column if not exists invoice_type text not null default 'privato' check (invoice_type in ('privato', 'professionista', 'azienda')),
  add column if not exists company_name text,
  add column if not exists vat_number text,
  add column if not exists sdi_code text,
  add column if not exists pec text,
  add column if not exists attended boolean not null default false,
  add column if not exists certificate_code text unique;

-- ---------------------------------------------------------------- movimenti di pagamento
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  kind text not null check (kind in ('saldo', 'acconto', 'residuo', 'bonifico')),
  amount_cents integer not null check (amount_cents > 0),
  status text not null default 'in_attesa' check (status in ('in_attesa', 'pagato', 'scaduto', 'rimborsato')),
  stripe_session_id text unique,
  stripe_payment_intent text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists payments_booking_idx on public.payments (booking_id);
alter table public.payments enable row level security;
drop policy if exists "payments: lettura admin" on public.payments;
create policy "payments: lettura admin" on public.payments for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------- posti: contano anche acconti e bonifici in attesa
create or replace function public.session_seats()
returns table (session_id uuid, seats_total int, seats_left int)
language sql stable security definer set search_path = public
as $$
  select s.id, s.seats_total,
         greatest(0, s.seats_total - count(b.id) filter (
           where b.status in ('pagata', 'acconto_versato')
              or (b.status in ('in_attesa_pagamento', 'in_attesa_bonifico') and b.expires_at > now())
         ))::int
  from public.sessions s
  left join public.bookings b on b.session_id = s.id
  where s.status <> 'annullata'
  group by s.id;
$$;
grant execute on function public.session_seats() to anon, authenticated;

-- ---------------------------------------------------------------- nuova create_booking (chiamata solo dalla Edge Function checkout)
drop function if exists public.create_booking(uuid, text, text, text, text, text, text, text, text, text, text, boolean, boolean);
create or replace function public.create_booking(
  p_session_id uuid, p_first_name text, p_last_name text, p_email text, p_phone text,
  p_ordine_number text, p_ordine_province text, p_specialization text, p_tax_code text,
  p_billing_address text, p_notes text, p_accept_terms boolean, p_marketing boolean,
  p_payment_option text, p_invoice_type text, p_company_name text, p_vat_number text, p_sdi_code text, p_pec text)
returns table (booking_id uuid, payment_id uuid, amount_due integer, total integer, session_id uuid)
language plpgsql security definer set search_path = public
as $$
declare s public.sessions; v_left int; b public.bookings; v_due int; v_kind text; v_pay uuid; v_opt text := coalesce(p_payment_option, 'saldo');
begin
  if not coalesce(p_accept_terms, false) then raise exception 'Accettazione dei termini obbligatoria'; end if;
  if v_opt not in ('saldo', 'acconto', 'bonifico') then raise exception 'Modalità di pagamento non valida'; end if;
  select * into s from public.sessions where id = p_session_id for update;
  if not found or s.status <> 'programmata' then raise exception 'Data non disponibile'; end if;
  if not s.booking_open then raise exception 'Le prenotazioni per questa data non sono ancora aperte'; end if;
  if s.price_cents is null then raise exception 'Prezzo non ancora definito'; end if;
  if v_opt = 'acconto' and (s.deposit_cents is null or s.deposit_cents >= s.price_cents) then raise exception 'Acconto non disponibile per questa data'; end if;
  select x.seats_left into v_left from public.session_seats() x where x.session_id = s.id;
  if coalesce(v_left, 0) <= 0 then raise exception 'Posti esauriti'; end if;
  if exists (select 1 from public.bookings x where x.session_id = s.id and x.email = lower(trim(p_email))
             and (x.status in ('pagata', 'acconto_versato') or (x.status in ('in_attesa_pagamento', 'in_attesa_bonifico') and x.expires_at > now()))) then
    raise exception 'Esiste già una prenotazione con questa email per questa data';
  end if;
  v_due := case v_opt when 'acconto' then s.deposit_cents else s.price_cents end;
  v_kind := v_opt;
  insert into public.bookings (session_id, first_name, last_name, email, phone, ordine_number, ordine_province,
    specialization, tax_code, billing_address, notes, amount_cents, accepted_terms_at, marketing_consent,
    payment_option, balance_due_at, invoice_type, company_name, vat_number, sdi_code, pec, status, expires_at)
  values (s.id, trim(p_first_name), trim(p_last_name), lower(trim(p_email)), p_phone, trim(p_ordine_number),
    trim(p_ordine_province), p_specialization, p_tax_code, p_billing_address, p_notes, s.price_cents, now(), coalesce(p_marketing, false),
    v_opt, case when v_opt = 'acconto' then s.starts_at - make_interval(days => s.balance_days) end,
    coalesce(p_invoice_type, 'privato'), p_company_name, p_vat_number, upper(p_sdi_code), lower(p_pec),
    case when v_opt = 'bonifico' then 'in_attesa_bonifico' else 'in_attesa_pagamento' end,
    now() + case when v_opt = 'bonifico' then interval '3 days' else interval '35 minutes' end)
  returning * into b;
  insert into public.payments (booking_id, kind, amount_cents) values (b.id, v_kind, v_due) returning id into v_pay;
  return query select b.id, v_pay, v_due, s.price_cents, s.id;
end $$;
revoke all on function public.create_booking(uuid, text, text, text, text, text, text, text, text, text, text, boolean, boolean, text, text, text, text, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- registra un pagamento (webhook Stripe o bonifico dal pannello)
create or replace function public.apply_payment(p_payment uuid, p_payment_intent text)
returns public.bookings
language plpgsql security definer set search_path = public
as $$
declare p public.payments; b public.bookings; v_course text;
begin
  update public.payments set status = 'pagato', paid_at = now(), stripe_payment_intent = coalesce(p_payment_intent, stripe_payment_intent)
   where id = p_payment and status <> 'pagato' returning * into p;
  if not found then return null; end if;               -- già registrato: idempotente
  update public.bookings set
      paid_cents = paid_cents + p.amount_cents,
      status = case when paid_cents + p.amount_cents >= amount_cents then 'pagata' else 'acconto_versato' end,
      paid_at = case when paid_cents + p.amount_cents >= amount_cents then coalesce(paid_at, now()) else paid_at end,
      stripe_payment_intent = coalesce(p_payment_intent, stripe_payment_intent)
   where id = p.booking_id returning * into b;
  select course_id into v_course from public.sessions where id = b.session_id;
  insert into public.enrollments (email, course_id, booking_id) values (b.email, v_course, b.id)
  on conflict (email, course_id) do nothing;
  return b;
end $$;
revoke all on function public.apply_payment(uuid, text) from public, anon, authenticated;

-- pannello: bonifico ricevuto (registra l'importo che manca)
create or replace function public.admin_register_transfer(p_booking uuid)
returns public.bookings
language plpgsql security definer set search_path = public
as $$
declare b public.bookings; v_pay uuid;
begin
  if not public.is_admin() then raise exception 'Non autorizzato'; end if;
  select * into b from public.bookings where id = p_booking;
  if not found then raise exception 'Prenotazione non trovata'; end if;
  if b.amount_cents - b.paid_cents <= 0 then raise exception 'Prenotazione già saldata'; end if;
  select id into v_pay from public.payments where booking_id = b.id and status = 'in_attesa' and kind = 'bonifico' limit 1;
  if v_pay is null then
    insert into public.payments (booking_id, kind, amount_cents) values (b.id, 'bonifico', b.amount_cents - b.paid_cents) returning id into v_pay;
  end if;
  return public.apply_payment(v_pay, null);
end $$;
revoke all on function public.admin_register_transfer(uuid) from public, anon;
grant execute on function public.admin_register_transfer(uuid) to authenticated;

-- pannello: presenza confermata → attestato
create or replace function public.admin_set_attended(p_booking uuid, p_attended boolean)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Non autorizzato'; end if;
  update public.bookings set attended = p_attended,
    certificate_code = case when p_attended then coalesce(certificate_code, 'AME-' || to_char(now(), 'YYYY') || '-' || upper(substr(replace(id::text, '-', ''), 1, 6))) else certificate_code end
  where id = p_booking;
end $$;
revoke all on function public.admin_set_attended(uuid, boolean) from public, anon;
grant execute on function public.admin_set_attended(uuid, boolean) to authenticated;

-- residuo: crea il movimento (chiamata dalla Edge Function pay-balance, dopo il controllo dell'utente)
create or replace function public.create_balance_payment(p_booking uuid, p_email text)
returns table (payment_id uuid, amount_due integer, session_id uuid)
language plpgsql security definer set search_path = public
as $$
declare b public.bookings; v_pay uuid; v_due int;
begin
  select * into b from public.bookings where id = p_booking and email = lower(p_email) for update;
  if not found then raise exception 'Prenotazione non trovata'; end if;
  if b.status <> 'acconto_versato' then raise exception 'Non c''è un residuo da pagare'; end if;
  v_due := b.amount_cents - b.paid_cents;
  update public.payments set status = 'scaduto' where booking_id = b.id and kind = 'residuo' and status = 'in_attesa';
  insert into public.payments (booking_id, kind, amount_cents) values (b.id, 'residuo', v_due) returning id into v_pay;
  return query select v_pay, v_due, b.session_id;
end $$;
revoke all on function public.create_balance_payment(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- area riservata: le mie prenotazioni
create or replace function public.my_bookings()
returns table (id uuid, course_id text, course_name text, starts_at timestamptz, date_tbc boolean, slot text, location text,
               status text, payment_option text, amount_cents int, paid_cents int, balance_due_at timestamptz,
               first_name text, last_name text, ordine_province text, ordine_number text, attended boolean, certificate_code text, created_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select b.id, c.id, c.name, s.starts_at, s.date_tbc, s.slot, s.location, b.status, b.payment_option, b.amount_cents, b.paid_cents,
         b.balance_due_at, b.first_name, b.last_name, b.ordine_province, b.ordine_number, b.attended, b.certificate_code, b.created_at
  from public.bookings b join public.sessions s on s.id = b.session_id join public.courses c on c.id = s.course_id
  where b.email = lower(auth.jwt() ->> 'email') and b.status not in ('scaduta')
  order by s.starts_at;
$$;
revoke all on function public.my_bookings() from public, anon;
grant execute on function public.my_bookings() to authenticated;

-- pagina di conferma: anche importi e modalità
drop function if exists public.booking_status(uuid);
create or replace function public.booking_status(p_id uuid)
returns table (status text, course_name text, course_id text, starts_at timestamptz, slot text, location text, first_name text,
               payment_option text, amount_cents int, paid_cents int, balance_due_at timestamptz, expires_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select b.status, c.name, c.id, s.starts_at, s.slot, s.location, b.first_name, b.payment_option, b.amount_cents, b.paid_cents, b.balance_due_at, b.expires_at
  from public.bookings b join public.sessions s on s.id = b.session_id join public.courses c on c.id = s.course_id
  where b.id = p_id;
$$;
grant execute on function public.booking_status(uuid) to anon, authenticated;

drop function if exists public.mark_booking_paid(text, text);
