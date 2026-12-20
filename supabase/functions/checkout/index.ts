// POST /functions/v1/checkout · crea la prenotazione e la sessione di pagamento Stripe Checkout
import { admin, clean, cors, isEmail, json, SITE_URL } from "../_shared/util.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Metodo non consentito" }, 405);
  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  if (!stripeKey) return json(req, { error: "Il pagamento online non è ancora attivo. Scrivici per prenotare." }, 503);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json(req, { error: "Richiesta non valida" }, 400); }
  const email = clean(b.email).toLowerCase();
  if (!isEmail(email)) return json(req, { error: "Email non valida." }, 400);
  for (const k of ["first_name", "last_name", "ordine_number", "ordine_province"]) {
    if (!clean(b[k])) return json(req, { error: "Compila tutti i campi obbligatori." }, 400);
  }

  const db = admin();
  const { data: booking, error } = await db.rpc("create_booking", {
    p_session_id: clean(b.session_id, 40), p_first_name: clean(b.first_name, 80), p_last_name: clean(b.last_name, 80),
    p_email: email, p_phone: clean(b.phone, 40) || null, p_ordine_number: clean(b.ordine_number, 40),
    p_ordine_province: clean(b.ordine_province, 60), p_specialization: clean(b.specialization, 120) || null,
    p_tax_code: clean(b.tax_code, 40) || null, p_billing_address: clean(b.billing_address, 300) || null,
    p_notes: clean(b.notes, 1000) || null, p_accept_terms: b.accept_terms === true, p_marketing: b.marketing === true,
  });
  if (error) return json(req, { error: error.message }, 409);

  const { data: s } = await db.from("sessions").select("starts_at, slot, location, courses(name)").eq("id", booking.session_id).single();
  const when = new Date(s!.starts_at).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" });
  // deno-lint-ignore no-explicit-any
  const courseName = (s as any).courses?.name ?? "Corso AMÈ";

  const p = new URLSearchParams();
  p.set("mode", "payment");
  p.set("customer_email", email);
  p.set("client_reference_id", booking.id);
  p.set("success_url", `${SITE_URL}/conferma.html?b=${booking.id}`);
  p.set("cancel_url", `${SITE_URL}/prenotazione.html?annullato=1&s=${booking.session_id}`);
  p.set("expires_at", String(Math.floor(Date.now() / 1000) + 31 * 60));
  p.set("allow_promotion_codes", "true"); // codici sconto (es. tariffa di lancio) gestiti nella dashboard Stripe
  p.set("locale", "it");
  p.set("line_items[0][quantity]", "1");
  p.set("line_items[0][price_data][currency]", "eur");
  p.set("line_items[0][price_data][unit_amount]", String(booking.amount_cents));
  p.set("line_items[0][price_data][product_data][name]", courseName);
  p.set("line_items[0][price_data][product_data][description]", `${when} · ${s!.slot} · ${s!.location}`);
  p.set("metadata[booking_id]", booking.id);
  p.set("payment_intent_data[metadata][booking_id]", booking.id);

  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST", headers: { Authorization: `Bearer ${stripeKey}`, "Content-Type": "application/x-www-form-urlencoded" }, body: p,
  });
  const cs = await r.json();
  if (!r.ok) {
    await db.from("bookings").update({ status: "annullata" }).eq("id", booking.id);
    console.error("Stripe", cs);
    return json(req, { error: "Non è stato possibile avviare il pagamento. Riprova." }, 502);
  }
  await db.from("bookings").update({ stripe_session_id: cs.id }).eq("id", booking.id);
  return json(req, { url: cs.url, booking_id: booking.id });
});
