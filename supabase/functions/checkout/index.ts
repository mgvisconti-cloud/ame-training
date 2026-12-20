// POST /functions/v1/checkout · crea la prenotazione e avvia il pagamento
// Modalità: "saldo" (intero importo con Stripe), "acconto" (acconto con Stripe, residuo dall'area riservata),
//           "bonifico" (posto bloccato 3 giorni, coordinate via email, conferma dal pannello)
import { admin, bank, clean, cors, emailLayout, esc, euro, isEmail, json, sendEmail, sessionInfo, SITE_URL, stripeCheckout } from "../_shared/util.ts";

const OPTIONS = ["saldo", "acconto", "bonifico"];
const INVOICE = ["privato", "professionista", "azienda"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Metodo non consentito" }, 405);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json(req, { error: "Richiesta non valida" }, 400); }
  const option = OPTIONS.includes(String(b.payment_option)) ? String(b.payment_option) : "saldo";
  if (option !== "bonifico" && !Deno.env.get("STRIPE_SECRET_KEY")) {
    return json(req, { error: "Il pagamento online non è ancora attivo. Scegli il bonifico o scrivici per prenotare." }, 503);
  }
  const email = clean(b.email).toLowerCase();
  if (!isEmail(email)) return json(req, { error: "Email non valida." }, 400);
  for (const k of ["first_name", "last_name", "ordine_number", "ordine_province"]) {
    if (!clean(b[k])) return json(req, { error: "Compila tutti i campi obbligatori." }, 400);
  }
  const invoice = INVOICE.includes(String(b.invoice_type)) ? String(b.invoice_type) : "privato";
  if (invoice !== "privato" && !clean(b.vat_number)) return json(req, { error: "Inserisci la Partita IVA per la fattura." }, 400);
  if (invoice === "azienda" && !clean(b.company_name)) return json(req, { error: "Inserisci la ragione sociale per la fattura." }, 400);

  const db = admin();
  const { data: rows, error } = await db.rpc("create_booking", {
    p_session_id: clean(b.session_id, 40), p_first_name: clean(b.first_name, 80), p_last_name: clean(b.last_name, 80),
    p_email: email, p_phone: clean(b.phone, 40) || null, p_ordine_number: clean(b.ordine_number, 40),
    p_ordine_province: clean(b.ordine_province, 60), p_specialization: clean(b.specialization, 120) || null,
    p_tax_code: clean(b.tax_code, 40) || null, p_billing_address: clean(b.billing_address, 300) || null,
    p_notes: clean(b.notes, 1000) || null, p_accept_terms: b.accept_terms === true, p_marketing: b.marketing === true,
    p_payment_option: option, p_invoice_type: invoice, p_company_name: clean(b.company_name, 160) || null,
    p_vat_number: clean(b.vat_number, 20) || null, p_sdi_code: clean(b.sdi_code, 7) || null, p_pec: clean(b.pec, 120) || null,
  });
  if (error) return json(req, { error: error.message }, 409);
  const bk = Array.isArray(rows) ? rows[0] : rows;
  const info = await sessionInfo(db, bk.session_id);

  if (option === "bonifico") {
    const k = bank();
    const causale = `AME ${String(bk.booking_id).slice(0, 8).toUpperCase()} ${clean(b.last_name, 40)}`;
    await sendEmail(email, `Prenotazione in attesa di bonifico · ${info.name}`, emailLayout(
      `Il tuo posto è riservato per 3 giorni.`,
      `<p>Gentile ${esc(clean(b.first_name, 80))}, abbiamo riservato il tuo posto a <b>${esc(info.name)}</b> (${esc(info.when)}, ${esc(info.slot)}, ${esc(info.location)}).</p>
       <p>Per confermare l'iscrizione effettua il bonifico entro 3 giorni:</p>
       <p style="background:#F2E9D8;padding:16px 18px;border-radius:6px;font:14px/1.7 Arial,sans-serif">
       <b>Importo:</b> ${euro(bk.amount_due)}<br><b>Intestatario:</b> ${esc(k.holder)}<br><b>IBAN:</b> ${esc(k.iban)}${k.bank ? `<br><b>Banca:</b> ${esc(k.bank)}` : ""}<br><b>Causale:</b> ${esc(causale)}</p>
       <p>Appena riceviamo l'accredito ti confermiamo l'iscrizione e si sblocca la tua area riservata.</p>`,
      { href: `${SITE_URL}/conferma.html?b=${bk.booking_id}`, label: "Vedi la prenotazione" },
    ));
    const notify = Deno.env.get("ADMIN_NOTIFY_EMAIL");
    if (notify) await sendEmail(notify, `Bonifico in arrivo · ${info.name}`, emailLayout("Nuova prenotazione con bonifico",
      `<p>${esc(clean(b.first_name, 80))} ${esc(clean(b.last_name, 80))} (${esc(email)}) · ${euro(bk.amount_due)} · causale ${esc(causale)}</p>`,
      { href: `${SITE_URL}/admin.html`, label: "Apri il pannello" }));
    return json(req, { booking_id: bk.booking_id, bonifico: { ...k, amount_cents: bk.amount_due, causale } });
  }

  const label = option === "acconto" ? `${info.name} · acconto` : info.name;
  const cs = await stripeCheckout({
    email, amount: bk.amount_due, name: label,
    description: `${info.when} · ${info.slot} · ${info.location}${option === "acconto" ? ` · quota totale ${euro(bk.total)}` : ""}`,
    bookingId: bk.booking_id, paymentId: bk.payment_id,
    successUrl: `${SITE_URL}/conferma.html?b=${bk.booking_id}`,
    cancelUrl: `${SITE_URL}/prenotazione.html?annullato=1&s=${bk.session_id}`,
  });
  if (!cs.ok) {
    await db.from("bookings").update({ status: "annullata" }).eq("id", bk.booking_id);
    await db.from("payments").update({ status: "scaduto" }).eq("id", bk.payment_id);
    console.error("Stripe", cs.error);
    return json(req, { error: "Non è stato possibile avviare il pagamento. Riprova." }, 502);
  }
  await db.from("payments").update({ stripe_session_id: cs.id }).eq("id", bk.payment_id);
  await db.from("bookings").update({ stripe_session_id: cs.id }).eq("id", bk.booking_id);
  return json(req, { url: cs.url, booking_id: bk.booking_id });
});
