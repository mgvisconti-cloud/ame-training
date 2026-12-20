// POST /functions/v1/stripe-webhook · riceve gli eventi Stripe (firma verificata)
// checkout.session.completed / async_payment_succeeded → pagamento registrato, area riservata sbloccata, email
// checkout.session.expired / async_payment_failed     → movimento scaduto, posto liberato se non c'era nulla di pagato
import { admin, emailLayout, esc, euro, sendEmail, sessionInfo, SITE_URL } from "../_shared/util.ts";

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
  const paymentId: string | undefined = cs?.metadata?.payment_id;

  const paid = (event.type === "checkout.session.completed" && cs?.payment_status === "paid") || event.type === "checkout.session.async_payment_succeeded";
  if (paid && paymentId) {
    const { data: b, error } = await db.rpc("apply_payment", { p_payment: paymentId, p_payment_intent: cs.payment_intent ?? null });
    if (error) { console.error(error); return new Response("errore", { status: 500 }); }
    if (b?.id) {
      const info = await sessionInfo(db, b.session_id);
      const full = b.status === "pagata";
      const rest = b.amount_cents - b.paid_cents;
      const due = b.balance_due_at ? new Date(b.balance_due_at).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" }) : "";
      await sendEmail(b.email, full ? `Iscrizione confermata · ${info.name}` : `Acconto ricevuto · ${info.name}`, emailLayout(
        full ? `Benvenuta/o, ${esc(b.first_name)}.` : `Acconto ricevuto, ${esc(b.first_name)}.`,
        `<p>${full ? "La tua iscrizione a" : "Il tuo posto a"} <b>${esc(info.name)}</b> è ${full ? "confermata" : "garantito"}.</p>
         <p><b>Quando:</b> ${esc(info.when)}, ${esc(info.slot)}<br><b>Dove:</b> ${esc(info.location)} (l'indirizzo esatto ti sarà comunicato nei giorni precedenti)<br>
         <b>Versato:</b> ${euro(b.paid_cents)}${full ? "" : `<br><b>Residuo:</b> ${euro(rest)}${due ? ` entro il ${due}` : ""}, da pagare dall'area riservata`}</p>
         <p>La teoria del corso e il Course Book sono già disponibili nella tua area riservata: accedi con questa email, riceverai un link di accesso senza password.</p>`,
        { href: `${SITE_URL}/area-riservata.html`, label: "Vai all'area riservata" },
      ));
      const notify = Deno.env.get("ADMIN_NOTIFY_EMAIL");
      if (notify) await sendEmail(notify, `${full ? "Iscrizione saldata" : "Acconto ricevuto"} · ${info.name}`, emailLayout(full ? "Iscrizione saldata" : "Acconto ricevuto",
        `<p>${esc(b.first_name)} ${esc(b.last_name)} (${esc(b.email)}) · Ordine ${esc(b.ordine_province)} n. ${esc(b.ordine_number)}</p><p>${esc(info.when)}, ${esc(info.slot)} · versato ${euro(b.paid_cents)} su ${euro(b.amount_cents)}</p>`,
        { href: `${SITE_URL}/admin.html`, label: "Apri il pannello" }));
    }
  } else if ((event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") && paymentId) {
    const { data: p } = await db.from("payments").update({ status: "scaduto" }).eq("id", paymentId).eq("status", "in_attesa").select("booking_id, kind").maybeSingle();
    if (p && p.kind !== "residuo") {
      await db.from("bookings").update({ status: "scaduta" }).eq("id", p.booking_id).eq("status", "in_attesa_pagamento").eq("paid_cents", 0);
    }
  }
  return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
});
