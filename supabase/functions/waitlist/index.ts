// POST /functions/v1/waitlist · iscrizione alla lista d'attesa con double opt-in
import { admin, clean, cors, emailLayout, esc, isEmail, json, sendEmail, SITE_URL } from "../_shared/util.ts";

const COURSES = ["essentials", "toxin-1", "toxin-2", "filler-1", "filler-2"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Metodo non consentito" }, 405);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json(req, { error: "Richiesta non valida" }, 400); }
  if (b.website) return json(req, { ok: true }); // honeypot anti-spam

  const email = clean(b.email).toLowerCase();
  const first = clean(b.first_name, 80), last = clean(b.last_name, 80);
  if (!first || !last || !isEmail(email)) return json(req, { error: "Compila nome, cognome ed email validi." }, 400);
  if (b.privacy !== true) return json(req, { error: "Il consenso privacy è obbligatorio." }, 400);
  const courses = Array.isArray(b.courses) ? (b.courses as unknown[]).filter((c) => COURSES.includes(String(c))).map(String) : [];

  const db = admin();
  const { data: existing } = await db.from("waitlist").select("id, confirmed_at, confirm_token, created_at").eq("email", email).maybeSingle();
  let token: string;
  if (existing) {
    // aggiorna preferenze; non rinvia l'email più di una volta ogni 10 minuti
    const { error } = await db.from("waitlist").update({
      first_name: first, last_name: last, profession: clean(b.profession, 120) || null,
      ordine_number: clean(b.ordine_number, 40) || null, courses, marketing_consent: b.marketing === true,
      unsubscribed_at: null,
    }).eq("id", existing.id);
    if (error) return json(req, { error: "Errore di salvataggio, riprova." }, 500);
    if (existing.confirmed_at) return json(req, { ok: true, already_confirmed: true });
    token = existing.confirm_token;
  } else {
    const { data, error } = await db.from("waitlist").insert({
      first_name: first, last_name: last, email, profession: clean(b.profession, 120) || null,
      ordine_number: clean(b.ordine_number, 40) || null, courses, privacy_consent_at: new Date().toISOString(),
      marketing_consent: b.marketing === true, source: clean(b.source, 60) || "sito",
    }).select("confirm_token").single();
    if (error) return json(req, { error: "Errore di salvataggio, riprova." }, 500);
    token = data.confirm_token;
  }

  const link = `${SITE_URL}/conferma.html?w=${token}`;
  const sent = await sendEmail(email, "Conferma la tua iscrizione alla lista d'attesa · AMÈ TRAINING", emailLayout(
    `Ciao ${esc(first)}, manca un passaggio.`,
    `<p>Grazie per l'interesse verso AMÈ TRAINING. Conferma il tuo indirizzo per entrare nella lista d'attesa: ti scriveremo appena apriranno le prenotazioni, con date, programmi e quote.</p><p style="font-size:14px;color:#6E5A40">Se non hai richiesto tu l'iscrizione, ignora questa email.</p>`,
    { href: link, label: "Conferma l'iscrizione" },
  ));
  return json(req, { ok: true, email_sent: sent });
});
