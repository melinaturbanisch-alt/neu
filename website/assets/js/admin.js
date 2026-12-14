// SANISA – Mitarbeiter-Bereich
// Daten liegen auf dem Webspace (data/*.json), Fotos in assets/uploads. Schnittstelle: verwaltung.php
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nf = new Intl.NumberFormat("de-DE");

  let token = null;
  async function api(a, body, isForm) {
    const opt = { headers: {} };
    if (token) opt.headers["x-sanisa-token"] = token;
    if (body) {
      opt.method = "POST";
      if (isForm) opt.body = body;
      else { opt.headers["content-type"] = "application/json"; opt.body = JSON.stringify(body); }
    }
    const r = await fetch("verwaltung.php?a=" + a, opt);
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) { location.replace("login.html"); throw new Error("login"); }
    if (!r.ok || d.ok === false) throw new Error(d.error || String(r.status));
    return d;
  }

  let vehicles = [], team = [], site = { texte: {}, medien: {} };

  async function load() {
    const st = await fetch("api/verwaltung?a=status").then((r) => r.json()).catch(() => ({}));
    if (!st.angemeldet) { location.replace("login.html"); throw new Error("login"); }
    token = st.token;
    const d = await api("daten");
    vehicles = (d.fahrzeuge || []).map((v) => ({ status: "aktiv", ...v }));
    team = d.team || [];
    site = { texte: {}, medien: {}, ...(d.site || {}) };
  }
  /* Kategorien: feste + selbst angelegte (stehen in site.kategorien) */
  const KAT_FEST = [["LKW", "LKW"], ["Baumaschine", "Baumaschine"], ["Anhänger", "Anhänger / Auflieger"], ["Industrie", "Industrieanlage"]];
  const katName = (k) => (KAT_FEST.find((x) => x[0] === k) || [k, k])[1];
  const katEigene = () => {
    const list = (site.kategorien || []).filter((x) => x && x.name);
    vehicles.forEach((v) => { if (v.kategorie && !KAT_FEST.some((x) => x[0] === v.kategorie) && !list.some((x) => x.name === v.kategorie)) list.push({ name: v.kategorie, en: v.kategorie_en || "" }); });
    return list;
  };
  const katEn = (k) => ((site.kategorien || []).find((x) => x.name === k) || {}).en || "";
  function katSelects() {
    const all = [...KAT_FEST, ...katEigene().map((x) => [x.name, x.name])];
    const fsel = $("#v-filter"), fv = fsel.value;
    fsel.innerHTML = `<option value="">Alle Kategorien</option>` + all.map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join("");
    fsel.value = all.some((x) => x[0] === fv) ? fv : "";
    const s = vForm.kategorie, cur = s.value;
    s.innerHTML = all.map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join("") + `<option value="__neu">+ Neue Kategorie …</option>`;
    if (all.some((x) => x[0] === cur)) s.value = cur;
  }
  // Speichert Fahrzeuge und Team (und optional die Startseiten-Inhalte) auf dem Server
  async function save(withSite) {
    try {
      await api("speichern", withSite ? { fahrzeuge: vehicles, team, site } : { fahrzeuge: vehicles, team });
      return true;
    } catch (e) {
      if (e.message !== "login") toast("Speichern hat nicht geklappt. Bitte Internetverbindung prüfen und erneut versuchen.");
      return false;
    }
  }

  function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove("show"), 2600); }

  /* Navigation */
  $$(".adm-nav button").forEach((b) => b.addEventListener("click", () => {
    $$(".adm-nav button").forEach((x) => x.classList.toggle("is-active", x === b));
    $$(".adm-view").forEach((v) => v.classList.toggle("is-active", v.id === "view-" + b.dataset.view));
  }));
  $("#logout").addEventListener("click", async () => { try { await api("abmelden"); } catch {} location.href = "login.html"; });
  // Passwort ändern
  $("#pw-change").addEventListener("click", () => { $("#pw-form").reset(); $("#pw-msg").textContent = ""; $("#pw-dialog").showModal(); });
  $("#pw-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, m = $("#pw-msg");
    m.className = "form-msg err";
    if (f.neu.value.length < 10) { m.textContent = "Das neue Passwort muss mindestens 10 Zeichen lang sein."; return; }
    if (f.neu.value !== f.neu2.value) { m.textContent = "Die beiden neuen Passwörter sind nicht gleich."; return; }
    try { await api("passwort", { alt: f.alt.value, neu: f.neu.value }); $("#pw-dialog").close(); toast("Passwort geändert. Bitte allen im Team das neue Passwort mitteilen."); }
    catch (err) { m.textContent = err.message === "falsch" ? "Das bisherige Passwort ist falsch." : "Das hat nicht geklappt."; }
  });
  $$("dialog .js-close").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));

  /* Bilder verkleinern und hochladen */
  function shrink(file, max = 1600) {
    return new Promise((res) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); c.toBlob((b) => res(b), "image/jpeg", 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); res(null); };
      img.src = url;
    });
  }
  async function upload(blob, bereich, name = "bild.jpg") {
    const fd = new FormData();
    fd.append("bereich", bereich);
    fd.append("datei", blob, name);
    return (await api("hochladen", fd, true)).pfad;
  }
  const upErr = (e) => toast(e.message === "zu_gross" ? "Die Datei ist zu groß für den Webspace." : e.message === "typ" ? "Dieses Dateiformat wird nicht unterstützt." : "Hochladen hat nicht geklappt. Bitte erneut versuchen.");

  /* ---------- Fahrzeuge ---------- */
  const title = (v) => v.titel || [v.hersteller, v.modell].filter(Boolean).join(" ") || "Ohne Titel";
  const ezTxt = (ez) => { if (!ez) return "–"; const [y, m] = String(ez).split("-"); return m ? `${m}/${y}` : y; };
  const STATUS = { aktiv: "Aktiv", reserviert: "Reserviert", verkauft: "Verkauft" };

  let stFilter = "bestand";
  const stOk = (v, f) => { const st = v.status || "aktiv"; return f === "alle" || (f === "bestand" ? st !== "verkauft" : st === f); };
  const dmy = (d) => (d ? d.split("-").reverse().join(".") : "");
  function renderVehicles() {
    const q = $("#v-search").value.trim().toLowerCase(), k = $("#v-filter").value;
    const list = vehicles.filter((v) => stOk(v, stFilter) && (!k || v.kategorie === k) && (!q || (title(v) + " " + (v.typ || "") + " " + (v.interne_nr || "")).toLowerCase().includes(q)));
    $("#v-count").textContent = vehicles.filter((v) => v.status !== "verkauft").length;
    $$("#v-status button").forEach((b) => { $("em", b).textContent = vehicles.filter((v) => stOk(v, b.dataset.st)).length; });
    $("#arch-note").hidden = stFilter !== "verkauft";
    $("#v-rows").innerHTML = list.map((v) => {
      const sold = v.status === "verkauft";
      return `
      <tr data-id="${esc(v.id)}" class="${sold ? "is-sold" : ""}">
        <td class="order"><button class="js-top" title="Ganz nach oben">⤒</button><button class="js-up" title="Eins nach oben">▲</button><button class="js-down" title="Eins nach unten">▼</button></td>
        <td><div class="v-thumb">${(v.bilder && v.bilder[0]) || v.bild ? `<img src="${esc((v.bilder && v.bilder[0]) || v.bild)}" alt="">` : ""}</div></td>
        <td><b>${esc(title(v))}</b>${v.interne_nr ? `<span class="int-nr" title="Interne Nummer">Nr. ${esc(v.interne_nr)}</span>` : ""}<small>${esc(v.typ || "")}</small></td>
        <td>${esc(katName(v.kategorie))}</td>
        <td>${esc(ezTxt(v.ez))}</td>
        <td>${v.km != null ? nf.format(v.km) + " km" : v.stunden != null ? nf.format(v.stunden) + " Bh" : "–"}</td>
        <td>${v.preis_netto ? nf.format(v.preis_netto) + " €" : "<span class='muted'>auf Anfrage</span>"}</td>
        <td><span class="pill pill-${esc(v.status || "aktiv")}">${STATUS[v.status || "aktiv"]}</span>${v.beschaedigt ? '<span class="pill pill-schaden">Beschädigt</span>' : ""}${sold && v.verkauft_am ? `<span class="sold-date">am ${esc(dmy(v.verkauft_am))}</span>` : ""}</td>
        <td class="acts"><button class="js-edit">Bearbeiten</button><button class="js-copy" title="Neues Fahrzeug mit diesen Daten anlegen">Als Vorlage kopieren</button>${sold
          ? '<button class="js-back" title="Wieder auf der Website zeigen">Wieder online</button>'
          : '<button class="js-sell" title="Von der Website nehmen und ins Archiv legen">Verkauft</button>'}<button class="js-del" title="Endgültig löschen">Löschen</button></td>
      </tr>`; }).join("") || `<tr><td colspan="9" class="empty">Keine Fahrzeuge gefunden.</td></tr>`;
    renderKat();
  }
  $$("#v-status button").forEach((b) => b.addEventListener("click", () => {
    stFilter = b.dataset.st; $$("#v-status button").forEach((x) => x.classList.toggle("is-active", x === b)); renderVehicles();
  }));
  // Archiv-Regel: nach 12 Monaten "verkauft" nur noch das Titelbild behalten
  function tidyArchive() {
    const limit = Date.now() - 365 * 864e5; let n = 0;
    vehicles.forEach((v) => {
      if (v.status === "verkauft" && v.verkauft_am && Date.parse(v.verkauft_am) < limit && v.bilder && v.bilder.length > 1) {
        v.bilder = v.bilder.slice(0, 1); v.youtube = ""; n++;
      }
    });
    if (n) save();
  }
  $("#v-search").addEventListener("input", renderVehicles);
  $("#v-filter").addEventListener("change", renderVehicles);

  let editId = null, photos = [];
  const vForm = $("#v-form");
  function drawThumbs() {
    $("#v-thumbs").innerHTML = photos.map((p, i) => `<div class="thumb"><img src="${p}" alt="">${i === 0 ? '<span class="cover">Titelbild</span>' : ""}<button type="button" data-i="${i}" aria-label="Foto entfernen">×</button></div>`).join("");
  }
  $("#v-thumbs").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) { photos.splice(+b.dataset.i, 1); drawThumbs(); return; }
    const t = e.target.closest(".thumb"); if (!t) return;
    const i = [...t.parentNode.children].indexOf(t);
    if (i > 0) { photos.unshift(photos.splice(i, 1)[0]); drawThumbs(); toast("Als Titelbild gesetzt."); }
  });
  $("#v-photos").addEventListener("change", (e) => { const f = [...e.target.files]; e.target.value = ""; addPhotos(f); });
  // Fotos einfügen (nach „Bild kopieren“): Tastatur ⌘+V / Strg+V, Rechtsklick ins Einfüge-Feld oder Knopf
  const isImg = (x) => x && x.type && x.type.startsWith("image/");
  async function holen(url) {
    const r = await fetch("verwaltung.php?a=holen", { method: "POST", headers: { "content-type": "application/json", "x-sanisa-token": token || "" }, body: JSON.stringify({ url }) });
    if (r.status === 401) { location.replace("login.html"); throw new Error("login"); }
    if (!r.ok) throw new Error("holen");
    const b = await r.blob(); return new File([b], "bild", { type: b.type });
  }
  const bildAdressen = (html, txt) => {
    const u = [...String(html || "").matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1].replace(/&amp;/g, "&")).filter((x) => /^https?:/i.test(x));
    if (!u.length && /^https?:\/\/\S+$/i.test(String(txt || "").trim())) u.push(String(txt).trim());
    return [...new Set(u)];
  };
  async function einfuegen(files, html, txt) {
    files = files.filter(isImg);
    if (!files.length) {
      const urls = bildAdressen(html, txt);
      if (!urls.length) { toast("In der Zwischenablage ist kein Bild. Bitte das Bild mit Rechtsklick → „Bild kopieren“ kopieren."); return; }
      toast("Bild wird geladen …");
      for (const u of urls.slice(0, 20)) { try { files.push(await holen(u)); } catch (e) { /* nächstes */ } }
      if (!files.length) { toast("Das Bild konnte nicht geladen werden. Bitte speichern und über „auswählen“ hochladen."); return; }
    }
    await addPhotos(files); setTimeout(pvSend, 300);
  }
  document.addEventListener("paste", (e) => {
    if (!$("#v-dialog").open) return;
    const dt = e.clipboardData; if (!dt) return;
    const t = e.target, inField = t && t.matches && t.matches("input, textarea, select") && !t.closest("#v-paste");
    let files = [...(dt.files || [])].filter(isImg);
    if (!files.length) files = [...(dt.items || [])].filter((i) => i.kind === "file" && i.type.startsWith("image/")).map((i) => i.getAsFile()).filter(Boolean);
    const html = dt.getData("text/html"), txt = dt.getData("text/plain");
    if (inField && !files.length) return; // normaler Text in ein Feld
    if (!files.length && !bildAdressen(html, "").length && !t.closest?.("#v-paste")) return;
    e.preventDefault(); einfuegen(files, html, txt);
  });
  $("#v-paste-btn").addEventListener("click", async () => {
    if (!navigator.clipboard || !navigator.clipboard.read) { toast("Bitte ins Feld klicken und ⌘+V (Windows: Strg+V) drücken."); return; }
    try {
      const items = await navigator.clipboard.read(), files = []; let html = "", txt = "";
      for (const it of items) {
        const typ = it.types.find((x) => x.startsWith("image/"));
        if (typ) files.push(new File([await it.getType(typ)], "bild", { type: typ }));
        else if (it.types.includes("text/html")) html += await (await it.getType("text/html")).text();
        else if (it.types.includes("text/plain")) txt += await (await it.getType("text/plain")).text();
      }
      einfuegen(files, html, txt);
    } catch (e) { toast("Zugriff auf die Zwischenablage nicht erlaubt. Bitte ins Feld klicken und ⌘+V (Windows: Strg+V) drücken."); }
  });
  async function addPhotos(all) {
    const files = all.filter(isImg).slice(0, 20 - photos.length);
    if (!files.length) return;
    const sBtn = vForm.querySelector('[type="submit"]');
    if (sBtn) sBtn.disabled = true;
    let n = 0;
    for (const f of files) {
      toast(`Fotos werden hochgeladen … (${++n} von ${files.length})`);
      try { const b = await shrink(f); if (b) { photos.push(await upload(b, "fahrzeug")); drawThumbs(); pvLater(); } else { toast("Dieses Bild kann nicht gelesen werden. Bitte als JPG oder PNG speichern und hochladen."); await new Promise((r) => setTimeout(r, 2500)); } }
      catch (err) { upErr(err); break; }
    }
    if (sBtn) sBtn.disabled = false;
    toast("Fotos hochgeladen. Zum Übernehmen auf „Speichern“ klicken.");
  }

  const dmgToggle = () => vForm.querySelector(".damage-box").classList.toggle("is-on", vForm.beschaedigt.checked);
  vForm.beschaedigt.addEventListener("change", () => { dmgToggle(); if (vForm.beschaedigt.checked) vForm.schaden.focus(); });
  let katPrev = "LKW";
  vForm.kategorie.addEventListener("change", () => {
    if (vForm.kategorie.value === "__neu") {
      vForm.kategorie.value = katPrev;
      $("#kat-new").hidden = false; $("#kat-name").value = ""; $("#kat-en").value = ""; $("#kat-name").focus();
    } else katPrev = vForm.kategorie.value;
  });
  $("#kat-cancel").addEventListener("click", () => { $("#kat-new").hidden = true; });
  $("#kat-name").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("#kat-add").click(); } });
  $("#kat-en").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("#kat-add").click(); } });
  $("#kat-add").addEventListener("click", async () => {
    const name = $("#kat-name").value.trim().replace(/\s+/g, " "), en = $("#kat-en").value.trim();
    if (!name) { $("#kat-name").focus(); return; }
    const vorhanden = [...KAT_FEST.map((x) => x[0]), ...KAT_FEST.map((x) => x[1]), ...katEigene().map((x) => x.name)]
      .find((x) => x.toLowerCase() === name.toLowerCase());
    if (vorhanden) {
      const k = (KAT_FEST.find((x) => x[0] === vorhanden || x[1] === vorhanden) || [vorhanden])[0];
      vForm.kategorie.value = k; katPrev = k; $("#kat-new").hidden = true;
      toast("Diese Kategorie gibt es schon. Sie ist jetzt ausgewählt."); return;
    }
    site.kategorien = [...(site.kategorien || []), { name, en }];
    katSelects(); vForm.kategorie.value = name; katPrev = name; $("#kat-new").hidden = true;
    renderKat();
    if (await save(true)) toast(`Kategorie „${name}“ angelegt. Sie erscheint auf der Website, sobald ein Fahrzeug darin ist.`);
    pvSend();
  });
  const HU_RE = /^\s*(HU|TÜV)(\s*\/\s*(HU|TÜV))?\s*$/i;
  function openVehicle(v) {
    editId = v ? v.id : null;
    $("#v-title").textContent = v ? "Fahrzeug bearbeiten" : "Fahrzeug anlegen";
    vForm.reset();
    katSelects(); $("#kat-new").hidden = true; katPrev = "LKW";
    const d = v || { kategorie: "LKW", status: "aktiv" };
    ["kategorie", "typ", "hersteller", "modell", "titel", "ez", "ps", "kw", "baujahr", "km", "stunden", "getriebe", "kraftstoff", "euronorm", "achsen", "radformel", "federung", "fahrerhaus", "radstand", "laderaum", "ladeflaeche", "zgg_kg", "leergewicht_kg", "nutzlast_kg", "einsatzgewicht_kg", "preis_netto", "interne_nr", "hu", "schaden", "text", "beschreibung", "beschreibung_en", "youtube", "status"].forEach((n) => { if (vForm[n]) vForm[n].value = d[n] ?? ""; });
    vForm.beschaedigt.checked = !!d.beschaedigt; dmgToggle();
    if (d.kategorie && ![...vForm.kategorie.options].some((o) => o.value === d.kategorie)) vForm.kategorie.add(new Option(d.kategorie, d.kategorie), vForm.kategorie.options.length - 1);
    vForm.kategorie.value = d.kategorie || "LKW"; katPrev = vForm.kategorie.value;
    vForm.ausstattung.value = (d.ausstattung || []).join("\n");
    // Alte Einträge „HU/TÜV: 10/2027“ aus „Weitere Daten“ in das eigene TÜV/HU-Feld übernehmen
    let ext = d.extra || [];
    const huAlt = ext.find((x) => HU_RE.test(x[0]) && /^\d{1,2}\/\d{4}$/.test(String(x[1]).trim()));
    if (huAlt) {
      const [m, y] = String(huAlt[1]).trim().split("/");
      if (!vForm.hu.value) vForm.hu.value = `${y}-${m.padStart(2, "0")}`;
      ext = ext.filter((x) => x !== huAlt);
    }
    vForm.extra.value = ext.map((x) => `${x[0]}: ${x[1]}`).join("\n");
    if (!vForm.beschreibung.value && d.text) vForm.beschreibung.value = d.text;
    photos = v ? (v.bilder ? [...v.bilder] : v.bild ? [v.bild] : []) : [];
    drawThumbs();
    $("#v-dialog").showModal();
    if (vDlg.classList.contains("with-preview")) setTimeout(() => { pvSize(); pvSend(); }, 50);
  }

  /* Anzeigentext aus Vorlage – kurz, einfache Sätze, Deutsch + Englisch */
  const EN = { Automatik: "an automatic gearbox", Schaltgetriebe: "a manual gearbox", Fernverkehr: "long-haul", Nahverkehr: "short-haul",
    Sattelzugmaschine: "tractor unit", Viehtransporter: "livestock truck", Kipper: "tipper", Abrollkipper: "hook lift truck", Koffer: "box truck",
    Pritsche: "flatbed truck", Silo: "silo truck", Tankwagen: "tanker", Betonmischer: "concrete mixer", Kühlkoffer: "refrigerated truck",
    Radlader: "wheel loader", Bagger: "excavator", Kettenbagger: "crawler excavator", Mobilbagger: "wheeled excavator", Minibagger: "mini excavator",
    Dumper: "dumper", Planierraupe: "bulldozer", Siebanlage: "screening plant", Schredder: "shredder", Brecher: "crusher", Stapler: "forklift" };
  const enFed = (x) => x.replace(/Luft/g, "air").replace(/Blatt/g, "leaf").replace(/Feder/g, "spring");
  function buildText() {
    const f = (k) => (vForm[k] ? vForm[k].value.trim() : "");
    const n = (k) => (f(k) === "" ? null : +f(k));
    const name = [f("hersteller"), f("modell")].filter(Boolean).join(" ") || "Fahrzeug";
    const typ = f("typ"), ez = f("ez"), jahr = n("baujahr") || (ez ? +ez.slice(0, 4) : null);
    const ezT = ez ? `${ez.slice(5, 7)}/${ez.slice(0, 4)}` : "";
    const ps = n("ps"), kw = n("kw"), km = n("km"), bh = n("stunden"), gt = f("getriebe");
    const kat = vForm.kategorie.value, lkw = kat === "LKW", anh = kat === "Anhänger";
    const derDe = lkw ? "Der LKW" : anh ? "Der Anhänger" : "Die Maschine", derEn = lkw ? "truck" : anh ? "trailer" : "machine";
    const enNum = (x) => new Intl.NumberFormat("en-GB").format(x);
    const aus = f("ausstattung").split("\n").map((x) => x.trim()).filter(Boolean);
    const de = [], en = [];
    // 1 Was ist es
    de.push(`${name}${typ ? ` als ${typ}` : ""}.${jahr ? ` Baujahr ${jahr}` : ""}${ezT ? `, Erstzulassung ${ezT}` : ""}${jahr || ezT ? "." : ""}`);
    en.push(`${name}${typ ? ` ${EN[typ] || typ}` : ""}.${jahr ? ` Year ${jahr}` : ""}${ezT ? `, first registration ${ezT}` : ""}${jahr || ezT ? "." : ""}`);
    // 2 Technik
    const d2 = [], e2 = [];
    if (ps) { d2.push(`${derDe} hat ${ps} PS${kw ? ` (${kw} kW)` : ""}${gt ? ` und ${gt === "Automatik" ? "ein Automatikgetriebe" : "ein Schaltgetriebe"}` : ""}.`);
              e2.push(`It has ${ps} hp${kw ? ` (${kw} kW)` : ""}${gt ? ` and ${EN[gt] || gt}` : ""}.`); }
    if (km != null) { d2.push(`Laufleistung: ${nf.format(km)} km.`); e2.push(`Mileage: ${enNum(km)} km.`); }
    if (bh != null) { d2.push(`Betriebsstunden: ${nf.format(bh)}.`); e2.push(`Operating hours: ${enNum(bh)}.`); }
    if (f("federung")) { d2.push(`Federung: ${f("federung")}.`); e2.push(`Suspension: ${enFed(f("federung"))}.`); }
    if (f("laderaum")) { d2.push(`Laderaum: ${f("laderaum")} (L × B × H).`); e2.push(`Load space: ${f("laderaum").replace(/,/g, ".")} (L × W × H).`); }
    if (f("ladeflaeche")) { d2.push(`Ladefläche: ${f("ladeflaeche")} (L × B).`); e2.push(`Loading area: ${f("ladeflaeche").replace(/,/g, ".")} (L × W).`); }
    if (f("hu")) { const h = f("hu"); d2.push(`HU gültig bis ${h.slice(5, 7)}/${h.slice(0, 4)}.`); e2.push(`German roadworthiness test (HU) valid until ${h.slice(5, 7)}/${h.slice(0, 4)}.`); }
    if (f("fahrerhaus")) { d2.push(`Fahrerhaus: ${f("fahrerhaus")}.`); e2.push(`Cab: ${EN[f("fahrerhaus")] || f("fahrerhaus")}.`); }
    if (n("zgg_kg")) { d2.push(`Zulässiges Gesamtgewicht: ${nf.format(n("zgg_kg"))} kg.`); e2.push(`Gross vehicle weight: ${enNum(n("zgg_kg"))} kg.`); }
    if (d2.length) { de.push(d2.join(" ")); en.push(e2.join(" ")); }
    if (vForm.beschaedigt.checked) {
      de.push(`Achtung: Das Fahrzeug ist beschädigt.${f("schaden") ? ` ${f("schaden").replace(/\.?$/, ".")}` : ""}`);
      en.push("Please note: this vehicle is damaged. Details on request.");
    }
    // 3 Ausstattung + Zielgruppe
    de.push(`${aus.length ? `Ausstattung: ${aus.join(", ")}. ` : ""}Gut geeignet für [bitte ergänzen, z. B. Bauunternehmen, Landwirte, Speditionen].`);
    en.push(`${aus.length ? "Equipment: see list above. " : ""}Well suited for [please add, e.g. construction companies, farmers, hauliers].`);
    // 4 Standort + Export
    de.push(`${derDe} steht bei uns in Butzbach und kann besichtigt werden. Export ist möglich: Wir helfen bei Ausfuhrerklärung, Zoll und Kennzeichen.`);
    en.push(`The ${derEn} is at our yard in Butzbach, Germany, and can be viewed. Export is possible: we help with the export declaration, customs and number plates.`);
    return { de: de.join("\n\n"), en: en.join("\n\n") };
  }
  $("#v-tpl").addEventListener("click", () => {
    if ((vForm.beschreibung.value.trim() || vForm.beschreibung_en.value.trim()) && !confirm("Die vorhandenen Texte durch die Vorlage ersetzen?")) return;
    const r = buildText();
    vForm.beschreibung.value = r.de; vForm.beschreibung_en.value = r.en;
    vForm.beschreibung.focus();
    const i = r.de.indexOf("[bitte ergänzen");
    if (i > -1) vForm.beschreibung.setSelectionRange(i, r.de.indexOf("]", i) + 1);
    toast("Texte erstellt. Bitte die markierte Stelle ergänzen.");
    pvSend();
  });
  // Formular → Fahrzeugdaten (für Speichern und Vorschau)
  function collect() {
    const num = (n) => (vForm[n].value === "" ? null : +vForm[n].value);
    return {
      kategorie: vForm.kategorie.value, kategorie_en: katEn(vForm.kategorie.value), typ: vForm.typ.value.trim(), hersteller: vForm.hersteller.value.trim(), modell: vForm.modell.value.trim(),
      titel: vForm.titel.value.trim(), ez: vForm.ez.value, ps: num("ps"), km: num("km"), stunden: num("stunden"),
      getriebe: vForm.getriebe.value || null, kraftstoff: vForm.kraftstoff.value || null, euronorm: vForm.euronorm.value.trim() || null, achsen: num("achsen"),
      kw: num("kw"), baujahr: num("baujahr"), radformel: vForm.radformel.value.trim(), federung: vForm.federung.value.trim(), fahrerhaus: vForm.fahrerhaus.value.trim(),
      radstand: vForm.radstand.value.trim(), laderaum: vForm.laderaum.value.trim(), ladeflaeche: vForm.ladeflaeche.value.trim(), zgg_kg: num("zgg_kg"), leergewicht_kg: num("leergewicht_kg"), nutzlast_kg: num("nutzlast_kg"),
      einsatzgewicht_kg: num("einsatzgewicht_kg"), interne_nr: vForm.interne_nr.value.trim(), hu: vForm.hu.value,
      beschaedigt: vForm.beschaedigt.checked, schaden: vForm.beschaedigt.checked ? vForm.schaden.value.trim() : "",
      gewicht: (num("zgg_kg") || num("einsatzgewicht_kg")) ? Math.round((num("zgg_kg") || num("einsatzgewicht_kg")) / 100) / 10 : null,
      extra: vForm.extra.value.split("\n").map((l) => { const i = l.indexOf(":"); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : null; }).filter((x) => x && x[0] && x[1]),
      ausstattung: vForm.ausstattung.value.split("\n").map((x) => x.trim()).filter(Boolean),
      preis_netto: num("preis_netto"), beschreibung: vForm.beschreibung.value.trim(), beschreibung_en: vForm.beschreibung_en.value.trim(), text: vForm.text.value.trim(), youtube: vForm.youtube.value.trim(), status: vForm.status.value,
      bilder: photos, bild: photos[0] || "", beispiel: false,
    };
  }

  /* Live-Vorschau */
  const vDlg = $("#v-dialog"), pvWrap = $("#pv-wrap"), pvFrame = $("#pv-frame");
  let pvDev = "phone", pvTimer = null;
  function pvSize() {
    if (!vDlg.classList.contains("with-preview")) return;
    const W = pvDev === "phone" ? 390 : 1280, pad = 32;
    const avail = pvWrap.clientWidth - pad, availH = pvWrap.clientHeight - pad;
    const sc = Math.min(1, avail / W);
    pvFrame.style.width = W + "px";
    pvFrame.style.height = (pvDev === "phone" ? Math.min(844, availH / sc) : availH / sc) + "px";
    pvFrame.style.transform = `scale(${sc})`;
    pvFrame.style.left = Math.max(16, (pvWrap.clientWidth - W * sc) / 2) + "px";
    pvWrap.classList.toggle("is-phone", pvDev === "phone");
  }
  function pvSend() {
    if (!vDlg.classList.contains("with-preview") || !pvFrame.contentWindow) return;
    const d = collect();
    if (!d.hersteller) d.hersteller = "Hersteller";
    pvFrame.contentWindow.postMessage({ type: "sanisa-vorschau", vehicle: { id: editId || "neu", ...d } }, location.origin);
  }
  const pvLater = () => { clearTimeout(pvTimer); pvTimer = setTimeout(pvSend, 250); };
  const narrow = () => matchMedia("(max-width: 1100px)").matches;
  function pvOpen(on) {
    vDlg.classList.toggle("with-preview", on);
    $("#v-preview").hidden = !on;
    if (narrow()) { const b = $("#pv-big"); b.setAttribute("aria-pressed", on); $("span", b).textContent = on ? "Schließen" : "Groß ansehen"; }
    if (on) {
      if (!pvFrame.src.includes("fahrzeug.html")) pvFrame.src = "fahrzeug.html?vorschau=1";
      requestAnimationFrame(() => { pvSize(); pvSend(); });
    }
  }
  $("#v-prev-toggle").addEventListener("click", () => pvOpen(!vDlg.classList.contains("with-preview")));
  $$(".pv-seg button").forEach((b) => b.addEventListener("click", () => {
    pvDev = b.dataset.dev; $$(".pv-seg button").forEach((x) => x.classList.toggle("is-active", x === b)); pvSize();
  }));
  window.addEventListener("message", (e) => { if (e.origin === location.origin && e.data && e.data.type === "sanisa-vorschau-bereit") pvSend(); });
  // Vorschau groß über den ganzen Bildschirm
  function pvBig(on) {
    const pane = $("#v-preview"), b = $("#pv-big");
    pane.classList.toggle("is-big", on);
    b.setAttribute("aria-pressed", on);
    $("span", b).textContent = on ? "Schließen" : "Groß ansehen";
    requestAnimationFrame(pvSize);
  }
  $("#pv-big").addEventListener("click", () => { if (narrow()) pvOpen(false); else pvBig(!$("#v-preview").classList.contains("is-big")); });
  vDlg.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (narrow() && vDlg.classList.contains("with-preview")) { e.preventDefault(); pvOpen(false); }
    else if ($("#v-preview").classList.contains("is-big")) { e.preventDefault(); pvBig(false); }
  });
  vDlg.addEventListener("close", () => pvBig(false));
  window.addEventListener("resize", pvSize);
  vForm.addEventListener("input", pvLater);
  vForm.addEventListener("change", pvLater);
  $("#v-photos").addEventListener("change", () => setTimeout(pvSend, 600));
  $("#v-thumbs").addEventListener("click", () => setTimeout(pvSend, 50));
  const today = () => new Date().toISOString().slice(0, 10);
  // Lesbare Adresse für neue Fahrzeuge, z. B. man-tgs-26-440-kipper-k3f9
  const newId = (d) => {
    const base = [d.hersteller, d.modell, d.typ].filter(Boolean).join(" ").toLowerCase()
      .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "fahrzeug";
    let id;
    do { id = base + "-" + Math.random().toString(36).slice(2, 6); } while (vehicles.some((v) => v.id === id));
    return id;
  };
  // Als Vorlage kopieren: Daten und Text übernehmen, Fahrzeug-Eigenes leeren
  function copyVehicle(v) {
    const d = { ...v };
    ["id", "datum", "verkauft_am", "bilder", "bild", "youtube", "km", "stunden", "ez", "baujahr", "preis_netto", "interne_nr", "hu", "beschaedigt", "schaden"].forEach((k) => delete d[k]);
    d.status = "aktiv"; d.beispiel = false;
    openVehicle(null);
    ["kategorie", "typ", "hersteller", "modell", "titel", "ps", "kw", "getriebe", "kraftstoff", "euronorm", "achsen", "radformel", "federung", "fahrerhaus",
      "radstand", "laderaum", "ladeflaeche", "zgg_kg", "leergewicht_kg", "nutzlast_kg", "einsatzgewicht_kg", "text", "beschreibung", "beschreibung_en", "status"]
      .forEach((n) => { if (vForm[n]) vForm[n].value = d[n] ?? ""; });
    vForm.ausstattung.value = (d.ausstattung || []).join("\n");
    vForm.extra.value = (d.extra || []).map((x) => `${x[0]}: ${x[1]}`).join("\n");
    $("#v-title").textContent = "Kopie anlegen";
    toast("Kopie erstellt. Bitte Fotos, interne Nummer, Erstzulassung, HU und Kilometer/Stunden neu eintragen und den Text anpassen.");
    if (typeof pvSend === "function") setTimeout(pvSend, 100);
  }
  $("#add-vehicle").addEventListener("click", () => openVehicle(null));
  $("#v-rows").addEventListener("click", (e) => {
    const tr = e.target.closest("tr[data-id]"); if (!tr) return;
    const v = vehicles.find((x) => x.id === tr.dataset.id);
    const mv = e.target.closest(".js-top, .js-up, .js-down");
    if (mv) {
      const shown = $$("#v-rows tr[data-id]").map((r) => vehicles.find((x) => x.id === r.dataset.id));
      const i = shown.indexOf(v), top = mv.classList.contains("js-top"), down = mv.classList.contains("js-down");
      const target = top ? shown[0] : shown[i + (down ? 1 : -1)];
      if (!target || target === v) return;
      vehicles.splice(vehicles.indexOf(v), 1);
      const j = vehicles.indexOf(target);
      vehicles.splice(down ? j + 1 : j, 0, v);
      renderVehicles(); save().then((ok) => ok && toast("Reihenfolge gespeichert. So erscheinen die Fahrzeuge auf der Website."));
      return;
    }
    if (e.target.closest(".js-edit")) openVehicle(v);
    if (e.target.closest(".js-copy")) copyVehicle(v);
    if (e.target.closest(".js-sell")) { v.status = "verkauft"; v.verkauft_am = today(); renderVehicles(); save().then((ok) => ok && toast("Als verkauft markiert. Das Fahrzeug ist nicht mehr auf der Website und liegt im Archiv.")); }
    if (e.target.closest(".js-back")) { v.status = "aktiv"; delete v.verkauft_am; renderVehicles(); save().then((ok) => ok && toast("Das Fahrzeug ist wieder auf der Website.")); }
    if (e.target.closest(".js-del") && confirm(`„${title(v)}“ endgültig löschen?\n\nTipp: Mit „Verkauft“ bleibt das Fahrzeug im Archiv und kann später als Vorlage dienen.`)) {
      vehicles = vehicles.filter((x) => x !== v); renderVehicles(); save().then((ok) => ok && toast("Fahrzeug gelöscht."));
    }
  });
  vForm.addEventListener("submit", (e) => {
    if (!vForm.hersteller.value.trim()) { e.preventDefault(); vForm.hersteller.focus(); return; }
    const data = collect();
    const prev = editId ? vehicles.find((x) => x.id === editId) : null;
    if (data.status === "verkauft") data.verkauft_am = (prev && prev.verkauft_am) || today();
    else if (prev) delete prev.verkauft_am;
    if (editId) Object.assign(prev, data);
    else vehicles.unshift({ id: newId(data), datum: new Date().toISOString().slice(0, 10), ...data });
    renderVehicles();
    const was = editId;
    save().then((ok) => ok && toast(was ? "Änderungen gespeichert. Die Website ist aktuell." : "Fahrzeug angelegt. Es ist jetzt auf der Website."));
  });

  /* ---------- Team ---------- */
  let tEdit = null, tPhoto = "";
  const tForm = $("#t-form");
  function renderTeam() {
    const groups = [...new Set(team.map((m) => m.gruppe || ""))];
    $("#t-groups").innerHTML = groups.map((g) => `<option value="${esc(g)}">`).join("");
    $("#t-list").innerHTML = groups.map((g) => `
      <h3 class="ta-group">${esc(g || "Ohne Bereich")}</h3>
      <div class="ta-grid">${team.map((m, i) => ({ m, i })).filter(({ m }) => (m.gruppe || "") === g).map(({ m, i }) => `
        <div class="ta-card" data-i="${i}">
          <div class="ta-photo">${m.bild ? `<img src="${esc(m.bild)}" alt="">` : `<span>${esc((m.name || "?").split(" ").map((w) => w[0]).join("").slice(0, 2))}</span>`}</div>
          <div class="ta-info"><b>${esc(m.name)}</b><small>${esc(m.rolle || "")}</small></div>
          <div class="ta-acts"><button class="js-up" title="Nach oben">↑</button><button class="js-tedit">Bearbeiten</button><button class="js-tdel" title="Entfernen">×</button></div>
        </div>`).join("")}</div>`).join("");
  }
  function openMember(i) {
    tEdit = i; const m = i == null ? { gruppe: "" } : team[i];
    $("#t-title").textContent = i == null ? "Person hinzufügen" : "Person bearbeiten";
    tForm.reset(); ["name", "rolle", "gruppe", "email", "telefon"].forEach((n) => (tForm[n].value = m[n] || ""));
    tPhoto = m.bild || ""; $("#t-thumb").innerHTML = tPhoto ? `<div class="thumb"><img src="${tPhoto}" alt=""></div>` : "";
    $("#t-dialog").showModal();
  }
  $("#t-photo").addEventListener("change", async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    toast("Foto wird hochgeladen …");
    try { const b = await shrink(f, 900); tPhoto = await upload(b, "team"); $("#t-thumb").innerHTML = `<div class="thumb"><img src="${esc(tPhoto)}" alt=""></div>`; toast("Foto hochgeladen."); }
    catch (err) { upErr(err); }
  });
  $("#add-member").addEventListener("click", () => openMember(null));
  $("#t-list").addEventListener("click", (e) => {
    const c = e.target.closest(".ta-card"); if (!c) return; const i = +c.dataset.i;
    if (e.target.closest(".js-tedit")) openMember(i);
    if (e.target.closest(".js-tdel") && confirm(`${team[i].name} entfernen?`)) { team.splice(i, 1); renderTeam(); save().then((ok) => ok && toast("Gespeichert.")); }
    if (e.target.closest(".js-up")) {
      const g = team[i].gruppe; const prev = team.slice(0, i).map((m, j) => ({ m, j })).filter(({ m }) => m.gruppe === g).pop();
      if (prev) { [team[prev.j], team[i]] = [team[i], team[prev.j]]; renderTeam(); save(); }
    }
  });
  tForm.addEventListener("submit", (e) => {
    if (!tForm.name.value.trim()) { e.preventDefault(); tForm.name.focus(); return; }
    const d = { name: tForm.name.value.trim(), rolle: tForm.rolle.value.trim(), gruppe: tForm.gruppe.value.trim(), email: tForm.email.value.trim(), telefon: tForm.telefon.value.trim(), bild: tPhoto };
    if (tEdit == null) team.push(d); else Object.assign(team[tEdit], d);
    renderTeam();
    save().then((ok) => ok && toast("Team gespeichert. Die Website ist aktuell."));
  });


  /* ---------- Kategorien verwalten ---------- */
  function renderKat() {
    const box = $("#kat-list"); if (!box) return;
    const n = (k) => vehicles.filter((v) => v.kategorie === k).length;
    const fest = KAT_FEST.map(([k, name]) => `<div class="kat-row"><b>${esc(name)}</b><small>${n(k)} Fahrzeug(e)</small><span class="fix">fest</span></div>`).join("");
    const eigene = katEigene().map((x) => `<div class="kat-row" data-k="${esc(x.name)}"><b>${esc(x.name)}</b><small>${x.en ? `Englisch: ${esc(x.en)} · ` : ""}${n(x.name)} Fahrzeug(e)</small><button type="button" class="js-kren">Umbenennen</button><button type="button" class="js-kdel">Löschen</button></div>`).join("");
    box.innerHTML = fest + eigene;
  }
  $("#kat-list").addEventListener("click", async (e) => {
    const row = e.target.closest(".kat-row[data-k]"); if (!row) return;
    const k = row.dataset.k, list = katEigene(), it = list.find((x) => x.name === k);
    if (e.target.closest(".js-kdel")) {
      const n = vehicles.filter((v) => v.kategorie === k).length;
      if (n) { toast(`Noch ${n} Fahrzeug(e) in „${k}“. Bitte diese erst einer anderen Kategorie zuordnen.`); return; }
      if (!confirm(`Kategorie „${k}“ löschen?`)) return;
      site.kategorien = list.filter((x) => x.name !== k);
    }
    if (e.target.closest(".js-kren")) {
      const neu = (prompt("Neuer Name der Kategorie:", k) || "").trim().replace(/\s+/g, " ");
      if (!neu) return;
      const en = (prompt("Name auf Englisch (optional):", it.en || "") ?? it.en ?? "").trim();
      if (neu !== k && [...KAT_FEST.flat(), ...list.map((x) => x.name)].some((x) => x.toLowerCase() === neu.toLowerCase())) { toast("Diesen Namen gibt es schon."); return; }
      site.kategorien = list.map((x) => (x.name === k ? { name: neu, en } : x));
      vehicles.forEach((v) => { if (v.kategorie === k) { v.kategorie = neu; v.kategorie_en = en; } });
    }
    renderKat(); katSelects(); renderVehicles();
    if (await save(true)) toast("Kategorien gespeichert. Die Website ist aktuell.");
  });

  /* ---------- Website (Bilder, Video, Texte) ---------- */
  const S = window.SanisaSite;
  let siteDefaults = {}, origMedia = {};
  async function loadSiteDefaults() {
    const html = await (await fetch("index.html", { cache: "no-store" })).text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    for (const [k, f] of Object.entries(S.FIELDS)) {
      const el = doc.querySelector(f.sel);
      siteDefaults[k] = el ? (f.html ? el.innerHTML.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim() : el.textContent.trim()) : "";
    }
    const v = doc.querySelector(".stage-video");
    origMedia = {
      heroVideo: v && v.querySelector("source") ? v.querySelector("source").getAttribute("src") : "",
      heroPoster: v ? v.getAttribute("poster") : "",
      aboutImg: (doc.querySelector(S.MEDIA.aboutImg.sel) || {}).getAttribute ? doc.querySelector(S.MEDIA.aboutImg.sel).getAttribute("src") : "",
    };
  }
  function renderSiteFields() {
    const t = site.texte || {};
    $("#site-fields").innerHTML = Object.entries(S.FIELDS).map(([k, f]) => {
      const val = esc(t[k] != null && t[k] !== "" ? t[k] : siteDefaults[k] || "");
      const changed = t[k] != null && t[k] !== "" && t[k] !== siteDefaults[k];
      return `<label><span>${esc(f.label)} ${changed ? '<em class="changed">geändert</em>' : ""}</span>${f.html || (siteDefaults[k] || "").length > 70 ? `<textarea name="${k}" rows="3">${val}</textarea>` : `<input name="${k}" value="${val}">`}</label>`;
    }).join("");
  }
  function renderSiteMedia() {
    const m = site.medien || {};
    $("#site-media").innerHTML = Object.entries(S.MEDIA).map(([k, d]) => {
      const own = m[k], src = own || origMedia[k];
      const isVideo = k === "heroVideo";
      return `
        <div class="media-row" data-k="${k}">
          <div class="media-prev">${src ? (isVideo ? `<video src="${esc(src)}" muted playsinline loop autoplay></video>` : `<img src="${esc(src)}" alt="">`) : ""}</div>
          <div class="media-info">
            <b>${esc(d.label)}</b>
            <small>${own ? "Eigene Datei" : "Original"}</small>
            <div class="media-acts">
              <label class="btn btn-dark media-btn">${isVideo ? "Video" : "Bild"} austauschen<input type="file" accept="${d.accept}" hidden></label>
              ${own ? '<button type="button" class="js-media-reset">Original</button>' : ""}
            </div>
          </div>
        </div>`;
    }).join("") + '<p class="media-tip">Tipp: Videos am besten im Querformat, kurz (5–10 Sekunden) und unter 20 MB. Bilder im Querformat, mindestens 1600 Pixel breit.</p>';
  }
  $("#site-media").addEventListener("change", async (e) => {
    const inp = e.target.closest("input[type=file]"); if (!inp || !inp.files[0]) return;
    const k = inp.closest(".media-row").dataset.k, file = inp.files[0];
    inp.value = "";
    if (k === "heroVideo" && file.size > 60 * 1048576) { toast("Das Video ist zu groß (max. 60 MB)."); return; }
    toast(k === "heroVideo" ? "Video wird hochgeladen … das kann etwas dauern." : "Bild wird hochgeladen …");
    try {
      const blob = k === "heroVideo" ? file : await shrink(file, 2400);
      const path = await upload(blob, k === "heroVideo" ? "video" : "seite", k === "heroVideo" ? file.name : "bild.jpg");
      site.medien = { ...(site.medien || {}), [k]: path };
      if (await save(true)) toast("Gespeichert. Die Startseite ist aktuell.");
    } catch (err) { upErr(err); }
    renderSiteMedia();
  });
  $("#site-media").addEventListener("click", async (e) => {
    if (!e.target.closest(".js-media-reset")) return;
    const m = { ...(site.medien || {}) }; delete m[e.target.closest(".media-row").dataset.k]; site.medien = m;
    if (await save(true)) toast("Original wiederhergestellt.");
    renderSiteMedia();
  });
  $("#site-texts").addEventListener("submit", async (e) => {
    e.preventDefault();
    const t = {};
    for (const k of Object.keys(S.FIELDS)) { const v = e.target[k].value.trim(); if (v && v !== siteDefaults[k]) t[k] = v; }
    site.texte = t;
    if (await save(true)) toast("Texte gespeichert. Die Startseite ist aktuell.");
    renderSiteFields();
  });
  $("#site-reset").addEventListener("click", async () => {
    if (!confirm("Alle Text-Änderungen verwerfen?")) return;
    site.texte = {};
    if (await save(true)) toast("Original-Texte wiederhergestellt.");
    renderSiteFields();
  });
  if (location.hash === "#website") $('.adm-nav [data-view="website"]').click();

  function renderAll() { tidyArchive(); katSelects(); renderVehicles(); renderTeam(); renderSiteFields(); renderSiteMedia(); }
  Promise.all([load(), loadSiteDefaults()]).then(renderAll).catch((e) => { if (e.message !== "login") toast("Daten konnten nicht geladen werden. Bitte Seite neu laden."); });
})();
