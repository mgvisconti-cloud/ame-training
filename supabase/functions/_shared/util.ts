// AMÈ TRAINING · funzioni condivise delle Edge Functions
import { createClient } from "npm:@supabase/supabase-js@2";

export const SITE_URL = (Deno.env.get("SITE_URL") ?? "https://mgvisconti-cloud.github.io/ame-training").replace(/\/$/, "");
const ALLOWED = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);

export function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const ok = ALLOWED.length === 0 || ALLOWED.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin || "*" : ALLOWED[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
}

export function admin() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
}

export const isEmail = (s: unknown) => typeof s === "string" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s) && s.length < 200;
export const clean = (s: unknown, max = 200) => (typeof s === "string" ? s.trim().slice(0, max) : "");
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

// Email transazionali via Resend (https://resend.com). Senza RESEND_API_KEY non invia e restituisce false.
export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("EMAIL_FROM") ?? "AMÈ TRAINING <onboarding@resend.dev>";
  if (!key) { console.warn("RESEND_API_KEY mancante: email non inviata a", to); return false; }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, html, reply_to: Deno.env.get("EMAIL_REPLY_TO") || undefined }),
  });
  if (!r.ok) console.error("Resend", r.status, await r.text());
  return r.ok;
}

// Layout email coerente con la palette ESPRESSO
export function emailLayout(title: string, body: string, cta?: { href: string; label: string }) {
  const button = cta
    ? `<p style="margin:32px 0"><a href="${cta.href}" style="background:#3C2415;color:#F7F1E3;text-decoration:none;padding:16px 28px;border-radius:6px;font:500 12px/1 Arial,sans-serif;letter-spacing:.18em;text-transform:uppercase;display:inline-block;box-shadow:0 4px 0 #1E0F07">${cta.label}</a></p>`
    : "";
  return `<!doctype html><html lang="it"><body style="margin:0;background:#F7F1E3;padding:40px 16px;font:16px/1.6 Georgia,serif;color:#2A1810">
  <table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#FBF7EE;border:1px solid #E4D9C3">
  <tr><td style="padding:36px 40px 8px;text-align:center"><div style="font:400 34px/1 Georgia,serif;color:#3C2415">AMÈ</div>
  <div style="font:400 9px/1 Arial,sans-serif;letter-spacing:.5em;color:#3C2415;margin-top:8px">TRAINING</div>
  <div style="width:32px;height:1px;background:#C9B896;margin:10px auto 0"></div></td></tr>
  <tr><td style="padding:24px 40px 40px"><h1 style="font:400 26px/1.2 Georgia,serif;color:#3C2415;margin:0 0 16px">${title}</h1>${body}${button}
  <p style="font:13px/1.6 Arial,sans-serif;color:#6E5A40;margin-top:32px;border-top:1px solid #E4D9C3;padding-top:16px">AMÈ TRAINING · Formazione pratica in medicina estetica per medici · Vicenza<br>Attestato privato, non ECM.</p>
  </td></tr></table></body></html>`;
}

export const euro = (c: number) => (c / 100).toLocaleString("it-IT", { style: "currency", currency: "EUR" });

// Coordinate per il bonifico (segreti della funzione: BANK_HOLDER, BANK_IBAN, BANK_NAME)
export function bank() {
  return {
    holder: Deno.env.get("BANK_HOLDER") ?? "[Intestatario del conto]",
    iban: Deno.env.get("BANK_IBAN") ?? "[IBAN da inserire]",
    bank: Deno.env.get("BANK_NAME") ?? "",
  };
}

// Sessione Stripe Checkout. Nessun payment_method_types: Stripe mostra i metodi attivi nella dashboard
// (carta, Apple Pay, Google Pay, PayPal, Klarna, Satispay…) in base al dispositivo del cliente.
export async function stripeCheckout(o: {
  email: string; amount: number; name: string; description: string; bookingId: string; paymentId: string;
  successUrl: string; cancelUrl: string;
}): Promise<{ ok: boolean; id?: string; url?: string; error?: unknown }> {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) return { ok: false, error: "STRIPE_SECRET_KEY mancante" };
  const p = new URLSearchParams();
  p.set("mode", "payment");
  p.set("customer_email", o.email);
  p.set("client_reference_id", o.bookingId);
  p.set("success_url", o.successUrl);
  p.set("cancel_url", o.cancelUrl);
  p.set("expires_at", String(Math.floor(Date.now() / 1000) + 31 * 60));
  p.set("allow_promotion_codes", "true");
  p.set("billing_address_collection", "auto");
  p.set("locale", "it");
  p.set("line_items[0][quantity]", "1");
  p.set("line_items[0][price_data][currency]", "eur");
  p.set("line_items[0][price_data][unit_amount]", String(o.amount));
  p.set("line_items[0][price_data][product_data][name]", o.name);
  p.set("line_items[0][price_data][product_data][description]", o.description);
  p.set("metadata[booking_id]", o.bookingId);
  p.set("metadata[payment_id]", o.paymentId);
  p.set("payment_intent_data[metadata][booking_id]", o.bookingId);
  p.set("payment_intent_data[metadata][payment_id]", o.paymentId);
  p.set("payment_intent_data[description]", o.name);
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" }, body: p,
  });
  const cs = await r.json();
  if (!r.ok) return { ok: false, error: cs };
  return { ok: true, id: cs.id, url: cs.url };
}

export async function sessionInfo(db: ReturnType<typeof admin>, sessionId: string) {
  const { data: s } = await db.from("sessions").select("starts_at, date_tbc, slot, location, courses(name)").eq("id", sessionId).single();
  // deno-lint-ignore no-explicit-any
  const name: string = (s as any)?.courses?.name ?? "Corso AMÈ";
  const when = s ? new Date(s.starts_at).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" }) : "";
  return { name, when: s?.date_tbc ? "data in definizione" : when, slot: s?.slot ?? "", location: s?.location ?? "Vicenza" };
}
