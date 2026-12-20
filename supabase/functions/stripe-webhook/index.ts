// POST /functions/v1/stripe-webhook · riceve gli eventi Stripe (firma verificata)
// Eventi: checkout.session.completed → prenotazione pagata, area video sbloccata, email di conferma
//         checkout.session.expired   → posto liberato
import { admin, emailLayout, esc, sendEmail, SITE_URL } from "../_shared/util.ts";

async function verify(payload: string, header: string, secret: string): Promise<boolean> {
  const parts = Object.fromEntries(header.split(",").map((kv) => kv.split("=") as [string, string]));
  const t = parts["t"]; const sigs = header.split(",").filter((x) => x.startsWith("v1=")).map((x) => x.slice(3));
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${payload}`));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return sigs.includes(hex);
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!secret) return new Response("webhook non configurato", { status: 503 });
  const payload = await req.text();
  if (!(await verify(payload, req.headers.get("stripe-signature") ?? "", secret))) return new Response("firma non valida", { status: 400 });

  const event = JSON.parse(payload);
  const cs = event.data?.object;
  const db = admin();

  if (event.type === "checkout.session.completed" && cs?.payment_status === "paid") {
    const { data: b, error } = await db.rpc("mark_booking_paid", { p_stripe_session: cs.id, p_payment_intent: cs.payment_intent ?? null });
    if (error) { console.error(error); return new Response("errore", { status: 500 }); }
    if (b?.id) {
      const { data: s } = await db.from("sessions").select("starts_at, slot, location, courses(name)").eq("id", b.session_id).single();
      const when = new Date(s!.starts_at).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" });
      // deno-lint-ignore no-explicit-any
      const name = (s as any).courses?.name ?? "il corso";
      await sendEmail(b.email, `Iscrizione confermata · ${name}`, emailLayout(
        `Benvenuta/o, ${esc(b.first_name)}.`,
        `<p>La tua iscrizione a <b>${esc(name)}</b> è confermata.</p>
         <p><b>Quando:</b> ${when}, ${esc(s!.slot)}<br><b>Dove:</b> ${esc(s!.location)} (l'indirizzo esatto ti sarà comunicato nei giorni precedenti)</p>
         <p>La teoria del corso (circa 30 minuti) e il Course Book sono già disponibili nella tua area riservata: accedi con questa email, riceverai un link di accesso senza password.</p>`,
        { href: `${SITE_URL}/area-riservata.html`, label: "Vai all'area riservata" },
      ));
      const notify = Deno.env.get("ADMIN_NOTIFY_EMAIL");
      if (notify) await sendEmail(notify, `Nuova iscrizione · ${name}`, emailLayout("Nuova iscrizione",
        `<p>${esc(b.first_name)} ${esc(b.last_name)} (${esc(b.email)}) · Ordine ${esc(b.ordine_province)} n. ${esc(b.ordine_number)}</p><p>${when}, ${esc(s!.slot)}</p>`,
        { href: `${SITE_URL}/admin.html`, label: "Apri il pannello" }));
    }
  } else if (event.type === "checkout.session.expired") {
    await db.from("bookings").update({ status: "scaduta" }).eq("stripe_session_id", cs.id).eq("status", "in_attesa_pagamento");
  }
  return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
});
