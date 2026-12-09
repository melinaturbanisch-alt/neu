// SANISA Website – Cloudflare Pages Worker
// - POST /api/anfrage: Formulare (Ankauf, Kontakt, Fahrzeug-Anfrage) per E-Mail versenden (Versanddienst Brevo, EU)
// - alles andere: statische Dateien (env.ASSETS); OVERRIDES enthält aktualisierte Textdateien

const OVERRIDES = /*__OVERRIDES__*/ {};

const ROUTES = {
  ankauf: { to: ["sarah.hematyar@sanisa.de"], bcc: ["turbanisch@sanisa.de"], title: "Ankauf-Anfrage" },
  kontakt: { to: ["info@sanisa.de"], bcc: [], title: "Kontaktanfrage" },
  fahrzeug: { to: ["info@sanisa.de"], bcc: [], title: "Fahrzeug-Anfrage" },
};

const LABELS = {
  art: "Maschinenart", hersteller: "Hersteller", modell: "Modell", baujahr: "Baujahr / EZ",
  stunden: "Kilometer / Betriebsstunden", zustand: "Zustand / Hinweise", preis: "Preisvorstellung",
  standort: "Standort", anliegen: "Anliegen", name: "Name", firma: "Firma", telefon: "Telefon",
  email: "E-Mail", kontaktweg: "Bevorzugter Kontaktweg", wunsch: "Interesse an", fahrzeug: "Fahrzeug",
  fahrzeug_link: "Link zum Fahrzeug", nachricht: "Nachricht", sprache: "Sprache der Website",
};
const SKIP = new Set(["formular", "website", "t", "dsgvo", "fotos", "seite"]);
const MAX_TOTAL = 20 * 1024 * 1024;

const CT = {
  html: "text/html; charset=utf-8", js: "application/javascript; charset=utf-8", css: "text/css; charset=utf-8",
  json: "application/json; charset=utf-8", svg: "image/svg+xml", txt: "text/plain; charset=utf-8", xml: "application/xml; charset=utf-8",
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/anfrage") {
      if (request.method !== "POST") return json({ ok: false }, 405);
      return handleForm(request, env);
    }
    // aktualisierte Textdateien
    if (request.method === "GET" || request.method === "HEAD") {
      let p = url.pathname;
      if (p.endsWith("/index.html")) return Response.redirect(new URL(p.slice(0, -10) + url.search, url), 308);
      if (p.endsWith(".html") && OVERRIDES[p]) return Response.redirect(new URL(p.slice(0, -5) + url.search, url), 308);
      if (p.endsWith("/")) p += "index.html";
      else if (!/\.[a-z0-9]+$/i.test(p)) p += ".html";
      const body = OVERRIDES[p];
      if (body != null) {
        const ext = p.split(".").pop().toLowerCase();
        return new Response(request.method === "HEAD" ? null : body, {
          headers: { "content-type": CT[ext] || "application/octet-stream", "cache-control": "public, max-age=0, must-revalidate" },
        });
      }
    }
    return env.ASSETS.fetch(request);
  },
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}

async function handleForm(request, env) {
  const len = Number(request.headers.get("content-length") || 0);
  if (len > MAX_TOTAL) return json({ ok: false, error: "zu_gross" }, 413);
  let fd;
  try { fd = await request.formData(); } catch { return json({ ok: false, error: "ungueltig" }, 400); }

  const route = ROUTES[fd.get("formular")];
  if (!route) return json({ ok: false, error: "ungueltig" }, 400);
  // Spam-Schutz: verstecktes Feld muss leer sein, Formular nicht in unter 3 Sekunden ausgefüllt
  if ((fd.get("website") || "").trim() || Number(fd.get("t") || 0) < 3000) return json({ ok: true });

  const val = (k) => fd.getAll(k).filter((v) => typeof v === "string").map((v) => v.trim().slice(0, 5000)).filter(Boolean).join(", ");
  const tel = val("telefon"), mail = val("email");
  if (!tel && !mail) return json({ ok: false, error: "kontakt_fehlt" }, 400);
  if (mail && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(mail)) return json({ ok: false, error: "email" }, 400);

  // Text der E-Mail
  const keys = [];
  for (const k of fd.keys()) if (!SKIP.has(k) && !keys.includes(k)) keys.push(k);
  const order = Object.keys(LABELS);
  keys.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  const lines = [];
  for (const k of keys) {
    const v = val(k);
    if (!v) continue;
    const label = LABELS[k] || k;
    lines.push(v.includes("\n") ? `${label}:\n${v}\n` : `${label}: ${v}`);
  }
  const files = fd.getAll("fotos").filter((f) => typeof f === "object" && f && f.size > 0 && /^image\//.test(f.type)).slice(0, 10);
  if (files.length) lines.push("", `Fotos: ${files.length} im Anhang`);
  const seite = val("seite");
  const now = new Date().toLocaleString("de-DE", { timeZone: "Europe/Berlin" });
  const text = `Neue ${route.title} über die Website\n${"-".repeat(40)}\n\n${lines.join("\n")}\n\n${"-".repeat(40)}\nGesendet am ${now}${seite ? `\nSeite: ${seite}` : ""}\n` +
    (mail ? `Mit „Antworten“ geht die E-Mail direkt an ${mail}.\n` : "");

  let subject = route.title;
  const name = val("name");
  if (fd.get("formular") === "ankauf") {
    const what = [val("art"), val("hersteller"), val("modell")].filter(Boolean).join(" ");
    subject += what ? `: ${what}` : "";
  } else if (fd.get("formular") === "fahrzeug") {
    subject += val("fahrzeug") ? `: ${val("fahrzeug")}` : "";
  } else if (val("anliegen")) subject += `: ${val("anliegen")}`;
  if (name) subject += ` – ${name}`;

  if (!env.BREVO_KEY || !env.MAIL_FROM) return json({ ok: false, error: "nicht_eingerichtet" }, 503);
  const attachment = [];
  for (const [i, f] of files.entries()) {
    const ext = (f.type.split("/")[1] || "jpg").replace("jpeg", "jpg").replace(/[^a-z0-9]/g, "");
    attachment.push({ name: `foto-${i + 1}.${ext}`, content: b64(new Uint8Array(await f.arrayBuffer())) });
  }
  const payload = {
    sender: { name: "SANISA Website", email: env.MAIL_FROM },
    to: route.to.map((email) => ({ email })),
    subject, textContent: text,
  };
  if (route.bcc.length) payload.bcc = route.bcc.map((email) => ({ email }));
  if (mail) payload.replyTo = { email: mail, ...(name ? { name: name.slice(0, 70) } : {}) };
  if (attachment.length) payload.attachment = attachment;
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    console.log("Versandfehler", res.status, detail);
    return json({ ok: false, error: "versand", detail: env.DEBUG ? `${res.status} ${detail}` : undefined }, 502);
  }
  return json({ ok: true });
}

const enc = new TextEncoder();
function b64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
