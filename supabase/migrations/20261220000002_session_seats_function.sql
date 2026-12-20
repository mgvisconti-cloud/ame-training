-- Sostituisce la vista session_availability (segnalata dal linter come SECURITY DEFINER view)
-- con una funzione che espone solo i conteggi dei posti.
create or replace function public.session_seats()
returns table (session_id uuid, seats_total int, seats_left int)
language sql stable security definer set search_path = public
as $$
  select s.id, s.seats_total,
         greatest(0, s.seats_total - count(b.id) filter (
           where b.status = 'pagata' or (b.status = 'in_attesa_pagamento' and b.expires_at > now())
         ))::int
  from public.sessions s
  left join public.bookings b on b.session_id = s.id
  where s.status <> 'annullata'
  group by s.id;
$$;
grant execute on function public.session_seats() to anon, authenticated;

-- create_booking ora usa session_seats()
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
  select * into s from public.sessions where id = p_session_id for update;
  if not found or s.status <> 'programmata' then raise exception 'Data non disponibile'; end if;
  if not s.booking_open then raise exception 'Le prenotazioni per questa data non sono ancora aperte'; end if;
  if s.price_cents is null then raise exception 'Prezzo non ancora definito'; end if;
  select x.seats_left into v_left from public.session_seats() x where x.session_id = s.id;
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

drop view if exists public.session_availability;
