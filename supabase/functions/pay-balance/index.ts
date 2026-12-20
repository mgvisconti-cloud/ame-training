// POST /functions/v1/pay-balance · paga il residuo dopo l'acconto, dall'area riservata
// Richiede l'utente collegato (token nell'intestazione Authorization): la prenotazione deve essere della sua email.
import { admin, clean, cors, euro, json, sessionInfo, SITE_URL, stripeCheckout } from "../_shared/util.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Metodo non consentito" }, 405);
  if (!Deno.env.get("STRIPE_SECRET_KEY")) return json(req, { error: "Il pagamento online non è ancora attivo. Scrivici per saldare con bonifico." }, 503);

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const db = admin();
  const { data: u } = await db.auth.getUser(token);
  const email = u?.user?.email?.toLowerCase();
  if (!email) return json(req, { error: "Accedi di nuovo all'area riservata." }, 401);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json(req, { error: "Richiesta non valida" }, 400); }
  const { data: rows, error } = await db.rpc("create_balance_payment", { p_booking: clean(b.booking_id, 40), p_email: email });
  if (error) return json(req, { error: error.message }, 409);
  const p = Array.isArray(rows) ? rows[0] : rows;
  const info = await sessionInfo(db, p.session_id);

  const cs = await stripeCheckout({
    email, amount: p.amount_due, name: `${info.name} · saldo`, description: `${info.when} · ${info.slot} · ${info.location} · residuo ${euro(p.amount_due)}`,
    bookingId: clean(b.booking_id, 40), paymentId: p.payment_id,
    successUrl: `${SITE_URL}/area-riservata.html?pagato=1#pagamenti`, cancelUrl: `${SITE_URL}/area-riservata.html#pagamenti`,
  });
  if (!cs.ok) { console.error("Stripe", cs.error); return json(req, { error: "Non è stato possibile avviare il pagamento. Riprova." }, 502); }
  await db.from("payments").update({ stripe_session_id: cs.id }).eq("id", p.payment_id);
  return json(req, { url: cs.url });
});
