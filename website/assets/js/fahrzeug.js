/* Fahrzeug-Detailseite (fahrzeug.html?id=…)
   Nutzt card(), esc(), fmt, vTitle(), ezText(), LABEL, ICONS und SPRITE aus main.js.
   Vorschau aus dem Mitarbeiterbereich: fahrzeug.html?vorschau=1 (Daten kommen per postMessage). */
(function () {
  const root = document.getElementById("vd-root");
  if (!root) return;
  const t = (s) => (window.SanisaI18n ? window.SanisaI18n.t(s) : s);
  const lang = () => (window.SanisaI18n ? window.SanisaI18n.lang : "de");
  const params = new URLSearchParams(location.search);
  const PREVIEW = params.get("vorschau") === "1";
  let id = params.get("id");
  const WA = "4960339285448";
  const DELAY = 4500;
  let slides = [], cur = 0, veh = null, all = [], vid = "";

  const ytId = (s) => {
    if (!s) return "";
    const m = String(s).match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/) || String(s).match(/^([\w-]{11})$/);
    return m ? m[1] : "";
  };
  function richText(src) {
    const out = []; let list = [];
    const flush = () => { if (list.length) { out.push(`<ul>${list.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`); list = []; } };
    String(src).split(/\n/).map((l) => l.trim()).forEach((l) => {
      if (!l) return flush();
      if (/^##\s+/.test(l)) { flush(); out.push(`<h3>${esc(l.replace(/^##\s+/, ""))}</h3>`); }
      else if (/^[-•*]\s+/.test(l)) list.push(l.replace(/^[-•*]\s+/, ""));
      else { flush(); out.push(`<p>${esc(l)}</p>`); }
    });
    flush();
    return out.join("");
  }
  // Video-Kachel (lädt YouTube erst nach Klick)
  const ytButton = (poster, small) => `<button type="button" class="vd-yt${small ? " is-small" : ""}" style="${poster ? `background-image:url('${esc(poster)}')` : ""}">
      <span class="vd-yt-play"><svg><use href="${SPRITE}#i-youtube"/></svg></span>
      <b>${t("Video abspielen")}</b>
      <small>${t("Beim Abspielen wird eine Verbindung zu YouTube hergestellt.")} <a href="datenschutz.html" target="_blank">${t("Datenschutz")}</a></small>
    </button>`;
  const ytFrame = () => `<div class="vd-frame"><iframe src="https://www.youtube-nocookie.com/embed/${vid}?autoplay=1&rel=0" title="${esc(vTitle(veh))}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
  function wireYt(box) {
    const b = $(".vd-yt", box); if (!b) return;
    b.addEventListener("click", (e) => { if (e.target.closest("a")) return; stopAuto(); box.innerHTML = ytFrame(); });
  }

  /* Galerie mit Diashow (Fotos + Video als letzte Folie) */
  const main = $(".vd-main"), stage = $("#vd-stage"), thumbs = $("#vd-thumbs"), count = $("#vd-count");
  let timer = null, auto = !matchMedia("(prefers-reduced-motion: reduce)").matches, hover = false;
  const imgCount = () => slides.filter((s) => s.type === "img").length;
  function show(i, fromAuto) {
    if (!slides.length) return;
    cur = (i + slides.length) % slides.length;
    const s = slides[cur];
    if (s.type === "img") stage.innerHTML = `<img src="${esc(s.src)}" alt="${esc(vTitle(veh))} – ${cur + 1}">`;
    else { stage.innerHTML = ytButton(slides[0] && slides[0].src); wireYt(stage); }
    main.classList.toggle("is-video", s.type === "video");
    count.textContent = slides.length > 1 ? `${cur + 1} / ${slides.length}` : "";
    $$(".vd-thumb", thumbs).forEach((b, k) => b.classList.toggle("is-active", k === cur));
    const at = $(".vd-thumb.is-active", thumbs);
    if (at && !fromAuto) at.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    if (!$("#lb").hidden && s.type === "img") $("#lb-img").src = s.src;
    restartBar();
  }
  // Nächstes Foto (Diashow läuft nur über die Fotos)
  const nextImg = () => { let n = cur; do { n = (n + 1) % slides.length; } while (slides[n].type !== "img" && n !== cur); show(n, true); };
  function restartBar() {
    main.classList.remove("is-running"); void main.offsetWidth;
    if (auto && imgCount() > 1 && slides[cur] && slides[cur].type === "img") main.classList.add("is-running");
  }
  function tick() { if (auto && !hover && !document.hidden && $("#lb").hidden && !$("#ask").classList.contains("is-open")) nextImg(); }
  function startAuto() { clearInterval(timer); if (auto && imgCount() > 1) timer = setInterval(tick, DELAY); restartBar(); }
  function stopAuto() { auto = false; clearInterval(timer); main.classList.remove("is-running"); }
  main.addEventListener("mouseenter", () => { hover = true; main.classList.add("is-paused"); });
  main.addEventListener("mouseleave", () => { hover = false; main.classList.remove("is-paused"); });
  $(".vd-nav.prev").addEventListener("click", () => { stopAuto(); show(cur - 1); });
  $(".vd-nav.next").addEventListener("click", () => { stopAuto(); show(cur + 1); });
  let x0 = null;
  stage.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
  stage.addEventListener("touchend", (e) => {
    if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) { stopAuto(); show(cur + (dx < 0 ? 1 : -1)); }
  });
  const lb = $("#lb");
  const openLb = () => { const s = slides[cur]; if (!s || s.type !== "img") return; lb.hidden = false; $("#lb-img").src = s.src; document.body.classList.add("no-scroll"); };
  const closeLb = () => { lb.hidden = true; document.body.classList.remove("no-scroll"); };
  stage.addEventListener("click", (e) => { if (e.target.tagName === "IMG") { stopAuto(); openLb(); } });
  $(".vd-zoom").addEventListener("click", () => { stopAuto(); openLb(); });
  $(".lb-x").addEventListener("click", closeLb);
  lb.addEventListener("click", (e) => { if (e.target === lb) closeLb(); });
  const lbStep = (d) => { let n = cur; do { n = (n + d + slides.length) % slides.length; } while (slides[n].type !== "img" && n !== cur); show(n); };
  $(".lb-nav.prev").addEventListener("click", () => lbStep(-1));
  $(".lb-nav.next").addEventListener("click", () => lbStep(1));
  document.addEventListener("keydown", (e) => {
    if (!lb.hidden) { if (e.key === "Escape") closeLb(); if (e.key === "ArrowLeft") lbStep(-1); if (e.key === "ArrowRight") lbStep(1); }
    else if (e.key === "Escape") closeAsk();
  });

  /* Anfrage-Panel */
  const ask = $("#ask"), form = $("#ask-form"), done = $(".ask-done"), msg = $(".form-msg", form);
  function openAsk() {
    ask.classList.add("is-open"); ask.setAttribute("aria-hidden", "false"); document.body.classList.add("no-scroll");
    setTimeout(() => form.querySelector("[name=name]").focus({ preventScroll: true }), 350);
  }
  function closeAsk() {
    ask.classList.remove("is-open"); ask.setAttribute("aria-hidden", "true"); document.body.classList.remove("no-scroll");
    if (!done.hidden) setTimeout(() => { done.hidden = true; form.hidden = false; form.reset(); fillMsg(); }, 400);
  }
  $$(".js-ask").forEach((b) => b.addEventListener("click", openAsk));
  $$(".js-ask-close").forEach((b) => b.addEventListener("click", closeAsk));
  const fillMsg = () => { if (veh) form.nachricht.value = veh.status === "verkauft" ? `${t("Ich suche ein ähnliches Fahrzeug wie")}: ${vTitle(veh)}` : `${t("Ich interessiere mich für")}: ${vTitle(veh)}`; };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.telefon.value.trim() && !form.email.value.trim()) {
      msg.className = "form-msg err";
      msg.textContent = t("Bitte geben Sie eine Telefonnummer oder E-Mail-Adresse an, damit wir Sie erreichen können.");
      form.telefon.focus(); return;
    }
    if (form.email.value && !form.email.checkValidity()) { msg.className = "form-msg err"; msg.textContent = t("Bitte prüfen Sie die E-Mail-Adresse."); form.email.focus(); return; }
    msg.textContent = "";
    try {
      await window.SanisaSend.sendForm("fahrzeug", form, veh ? {
        fahrzeug: `${vTitle(veh)} (Nr. ${veh.id})`,
        fahrzeug_id: veh.id,
        fahrzeug_link: `${location.origin}/fahrzeug?id=${encodeURIComponent(veh.id)}`,
      } : {});
    } catch {
      msg.className = "form-msg err";
      msg.textContent = window.SanisaSend.sendError("+49 177 3214225");
      return;
    }
    form.hidden = true; done.hidden = false;
  });

  /* Sprachabhängige Teile (bei Sprachwechsel neu) */
  function renderLang() {
    if (!veh) return;
    const title = vTitle(veh);
    const kmT = veh.km != null ? `${fmt.format(veh.km)} km` : "";
    const bhT = veh.stunden != null ? `${fmt.format(veh.stunden)} Bh` : "";
    const leistung = veh.ps ? (veh.kw ? `${veh.kw} kW (${veh.ps} PS)` : `${veh.ps} PS`) : "";
    const kg = (n) => (n ? `${fmt.format(n)} kg` : "");

    // TÜV/HU: eigenes Feld; ältere Einträge „HU/TÜV“ aus den weiteren Daten werden genauso angezeigt
    const HU_RE = /^\s*(HU|TÜV)(\s*\/\s*(HU|TÜV))?\s*$/i;
    const huAlt = (veh.extra || []).find((x) => x && HU_RE.test(x[0]) && x[1]);
    const extra = (veh.extra || []).filter((x) => x && x[0] && x[1] && x !== huAlt);
    const lkw = veh.kategorie === "LKW" || veh.kategorie === "Anhänger";
    const huT = veh.hu ? ezText(veh.hu) : huAlt ? String(huAlt[1]).trim() : "";
    const gewLabel = lkw ? t("Zul. Gesamtgewicht") : t("Einsatzgewicht");
    const gewVal = veh.zgg_kg ? kg(veh.zgg_kg) : veh.einsatzgewicht_kg ? kg(veh.einsatzgewicht_kg) : veh.gewicht ? `${fmt.format(veh.gewicht)} t` : "";
    $("#vd-facts").innerHTML = [
      veh.ez ? [t("Erstzulassung"), ezText(veh.ez)] : veh.baujahr && [t("Baujahr"), veh.baujahr],
      kmT && [t("Kilometer"), kmT], bhT && [t("Betriebsstunden"), bhT], veh.ps && [t("Leistung"), `${veh.ps} PS`],
      extra[0] && [t(extra[0][0]), extra[0][1]], gewVal && [gewLabel, gewVal],
    ].filter(Boolean).slice(0, 3).map(([l, v]) => `<li><span>${esc(l)}</span><b>${esc(v)}</b></li>`).join("");

    const tiles = [
      veh.ez ? ["i-calendar", t("Erstzulassung"), ezText(veh.ez)] : veh.baujahr && ["i-calendar", t("Baujahr"), veh.baujahr],
      kmT && ["i-gauge", t("Kilometer"), kmT], bhT && ["i-gauge", t("Betriebsstunden"), bhT],
      leistung && ["i-truck", t("Leistung"), leistung],
      veh.getriebe && ["i-wrench", t("Getriebe"), t(veh.getriebe)],
      veh.kraftstoff && ["i-flag", t("Kraftstoff"), t(veh.kraftstoff)],
      veh.euronorm && ["i-globe", t("Schadstoffklasse"), veh.euronorm],
      huT && ["i-calendar", t("TÜV / HU gültig bis"), huT],
      veh.ladeflaeche && ["i-doc", t("Ladefläche"), veh.ladeflaeche],
      (veh.achsen || veh.radformel) && ["i-truck", t("Achsen"), [veh.achsen, veh.radformel && `(${veh.radformel})`].filter(Boolean).join(" ")],
      gewVal && ["i-doc", gewLabel, gewVal],
      ...extra.map((x) => ["i-check", t(x[0]), x[1]]),
    ].filter(Boolean).slice(0, 8);
    $("#vd-tiles").innerHTML = tiles.map(([ic, l, v]) => `<div class="vd-tile"><svg><use href="${SPRITE}#${ic}"/></svg><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("");

    $$(".vd-damage").forEach((el) => el.remove());
    if (veh.beschaedigt) {
      const sch = veh.schaden ? (lang() === "en" && window.SanisaI18n && window.SanisaI18n.v ? window.SanisaI18n.v(veh.schaden, true) : veh.schaden) : "";
      $(".vd-card").insertAdjacentHTML("afterbegin", `<div class="vd-damage" data-vtr-off><b>${esc(t("Beschädigtes Fahrzeug"))}</b><p>${sch ? esc(sch) + "<br>" : ""}${esc(t("Details zum Schaden erhalten Sie gern auf Anfrage."))}</p></div>`);
    }
    const aus = (veh.ausstattung || []).filter(Boolean).map((a) => t(a));
    $("#vd-aus").innerHTML = aus.map((a) => `<li><svg><use href="${SPRITE}#i-check"/></svg>${esc(a)}</li>`).join("");
    $("#vd-aus-wrap").hidden = !aus.length;

    const text = lang() === "en"
      ? (veh.beschreibung_en || t("Please contact us for a detailed description of this vehicle. We are happy to help in English."))
      : (veh.beschreibung || veh.text || "Weitere Informationen zu diesem Fahrzeug erhalten Sie gern auf Anfrage.");
    const vtx = (x, noNum) => (lang() === "en" && window.SanisaI18n && window.SanisaI18n.v ? window.SanisaI18n.v(x, noNum) : x);
    $("#vd-text").innerHTML = richText(lang() === "en" ? text.split("\n").map((l) => vtx(l, true)).join("\n") : text);
    { const tt = vTitle(veh), tl = vtx(tt);
      $("#vd-model").textContent = veh.hersteller && tl.startsWith(veh.hersteller) ? tl.slice(veh.hersteller.length).trim() : vtx(veh.modell || "");
      $("#ask-title").textContent = tl; }

    const rows = [
      [t("Kategorie"), LABEL[veh.kategorie] ? t(LABEL[veh.kategorie]) : (lang() === "en" && veh.kategorie_en) || veh.kategorie], [t("Aufbau / Art"), t(veh.typ || "")], [t("Hersteller"), veh.hersteller], [t("Modell"), veh.modell],
      [t("Erstzulassung"), ezText(veh.ez)], [t("Baujahr"), veh.baujahr], [t("Kilometerstand"), kmT], [t("Betriebsstunden"), bhT], [t("Leistung"), leistung],
      [t("Getriebe"), veh.getriebe && t(veh.getriebe)], [t("Kraftstoff"), veh.kraftstoff && t(veh.kraftstoff)], [t("Schadstoffklasse"), veh.euronorm],
      [t("Achsen"), veh.achsen], [t("Radformel"), veh.radformel], [t("Federung"), veh.federung], [t("Fahrerhaus"), veh.fahrerhaus && t(veh.fahrerhaus)],
      [t("TÜV / HU gültig bis"), huT], [t("Radstand"), veh.radstand], [t("Laderaum (L × B × H)"), veh.laderaum], [t("Ladefläche (L × B)"), veh.ladeflaeche],
      [t("Zustand"), veh.beschaedigt ? t("Beschädigt") : ""],
      [gewLabel, gewVal],
      [t("Leergewicht"), kg(veh.leergewicht_kg)], [t("Nutzlast"), kg(veh.nutzlast_kg)],
      ...extra.map((x) => [t(x[0]), x[1]]), [t("Standort"), "35510 Butzbach"],
    ].filter(([, v]) => v !== undefined && v !== null && v !== "");
    $("#vd-specs").innerHTML = rows.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>`).join("");

    if (!PREVIEW) {
      const en = lang() === "en", vt = (x) => (en && window.SanisaI18n && window.SanisaI18n.v ? window.SanisaI18n.v(x) : x);
      const titleL = vt(title);
      document.title = en ? `${titleL} used for sale | SANISA Germany` : `${title} gebraucht kaufen | SANISA Butzbach`;
      const facts = [vt(veh.typ || ""), veh.ez && (en ? `first reg. ${ezText(veh.ez)}` : `EZ ${ezText(veh.ez)}`), vt(kmT), vt(bhT), vt(leistung), veh.euronorm].filter(Boolean).join(", ");
      let md = document.querySelector('meta[name="description"]');
      if (!md) { md = document.createElement("meta"); md.name = "description"; document.head.appendChild(md); }
      md.content = lang() === "en"
        ? `${titleL}: ${facts}. View and inquire at SANISA in Butzbach, Germany. Export possible.`
        : `${title}: ${facts}. Jetzt bei SANISA in Butzbach ansehen und anfragen. Export möglich.`;
    }
    const waText = `${t("Hallo SANISA, ich interessiere mich für")}: ${title}\n${location.href}`;
    $$(".js-wa").forEach((a) => (a.href = `https://wa.me/${WA}?text=${encodeURIComponent(waText)}`));
    fillMsg();
  }

  function render() {
    veh = all.find((v) => String(v.id) === String(id));
    if (!veh) {
      if (PREVIEW) return;
      root.querySelector(".vd-top .wrap").innerHTML = `<div class="vd-missing"><h1 class="title serif">${t("Fahrzeug nicht gefunden")}</h1><p>${t("Dieses Fahrzeug ist leider nicht mehr verfügbar.")}</p><a class="btn btn-dark" href="fahrzeuge.html">${t("Alle Fahrzeuge ansehen")}</a></div>`;
      $$(".vd-body, .vd-sticky").forEach((el) => el.remove());
      return;
    }
    const title = vTitle(veh);
    $("#vd-brand").textContent = veh.hersteller || title;
    $("#vd-model").textContent = veh.hersteller && title.startsWith(veh.hersteller) ? title.slice(veh.hersteller.length).trim() : (veh.modell || "");
    $("#vd-tag").textContent = veh.typ || LABEL[veh.kategorie] || veh.kategorie || "";
    $("#ask-title").textContent = title;

    // Folien: Fotos + Video
    const pics = (veh.bilder && veh.bilder.length ? veh.bilder : veh.bild ? [veh.bild] : []).filter(Boolean);
    vid = ytId(veh.youtube);
    slides = pics.map((src) => ({ type: "img", src }));
    if (vid) slides.push({ type: "video" });
    root.classList.toggle("one-pic", slides.length < 2);
    root.classList.toggle("no-pic", !slides.length);
    $$(".vd-demo", root).forEach((el) => el.remove());
    if (slides.length) {
      thumbs.innerHTML = slides.length > 1 ? slides.map((s, i) => s.type === "img"
        ? `<button type="button" class="vd-thumb" aria-label="${i + 1}"><img src="${esc(s.src)}" alt="" loading="lazy"></button>`
        : `<button type="button" class="vd-thumb is-vid" aria-label="Video" style="${pics[0] ? `background-image:url('${esc(pics[0])}')` : ""}"><svg><use href="${SPRITE}#i-youtube"/></svg></button>`).join("") : "";
      $$(".vd-thumb", thumbs).forEach((b, i) => b.addEventListener("click", () => { stopAuto(); show(i); }));
      $("#ask-img").innerHTML = pics[0] ? `<img src="${esc(pics[0])}" alt="">` : "";
      show(0, true);
      startAuto();
    } else {
      thumbs.innerHTML = "";
      stage.innerHTML = `<div class="vd-nopic"><svg><use href="${SPRITE}#${ICONS[veh.kategorie] || "i-lkw"}"/></svg><span>${t("Fotos folgen")}</span></div>`;
    }
    if (veh.beispiel) stage.insertAdjacentHTML("afterend", `<span class="vd-demo">${t("Beispiel")}</span>`);


    // Status: reserviert / verkauft
    $$(".vd-status, .vd-sold, .vd-stamp", root).forEach((el) => el.remove());
    root.classList.toggle("is-sold", veh.status === "verkauft");
    if (veh.status === "reserviert") {
      $("#vd-tag").insertAdjacentHTML("afterend", `<span class="vd-dot">·</span><span class="vd-status">${t("Reserviert")}</span>`);
      $(".vd-card").insertAdjacentHTML("afterbegin", `<div class="vd-sold is-res"><b>${t("Reserviert")}</b><p>${t("Dieses Fahrzeug ist zurzeit reserviert. Fragen Sie gern nach, ob es noch verfügbar ist.")}</p></div>`);
    }
    if (veh.status === "verkauft") {
      stopAuto();
      $(".vd-main").insertAdjacentHTML("beforeend", `<span class="vd-stamp">${t("Verkauft")}</span>`);
      $(".vd-card").insertAdjacentHTML("afterbegin", `<div class="vd-sold"><b>${t("Leider schon verkauft")}</b><p>${t("Dieses Fahrzeug ist bereits verkauft. Gern finden wir ein ähnliches Fahrzeug für Sie.")}</p><a href="#vd-similar-wrap" class="btn btn-dark">${t("Ähnliche Fahrzeuge ansehen")}</a></div>`);
      $$(".vd-ask").forEach((b) => (b.lastChild.textContent = t("Ähnliches Fahrzeug anfragen")));
      if (!document.querySelector('meta[name="robots"]')) document.head.insertAdjacentHTML("beforeend", '<meta name="robots" content="noindex">');
    }
    // Video unten neben der Beschreibung (klein) oder Hinweis auf den Kanal
    const vbox = $("#vd-video");
    if (vid) { vbox.innerHTML = ytButton(pics[1] || pics[0], true); wireYt(vbox); }
    else vbox.innerHTML = `<a class="stock-yt" href="https://www.youtube.com/@sanisagmbh/videos" target="_blank" rel="noopener"><svg><use href="${SPRITE}#i-youtube"/></svg><span>${t("Viele unserer Fahrzeuge gibt es auch im Video auf unserem")} <b>${t("YouTube-Kanal")}</b></span><i aria-hidden="true">→</i></a>`;

    if (!PREVIEW) {
      const abs = (u) => new URL(u, location.href).href;
      const ld = {
        "@context": "https://schema.org", "@type": ["Product", "Vehicle"], name: title,
        brand: veh.hersteller ? { "@type": "Brand", name: veh.hersteller } : undefined, model: veh.modell || undefined,
        image: pics.map(abs), vehicleConfiguration: veh.typ || undefined,
        dateVehicleFirstRegistered: veh.ez || undefined, productionDate: veh.baujahr ? String(veh.baujahr) : undefined,
        mileageFromOdometer: veh.km != null ? { "@type": "QuantitativeValue", value: veh.km, unitCode: "KMT" } : undefined,
        vehicleTransmission: veh.getriebe || undefined, fuelType: veh.kraftstoff || undefined, numberOfAxles: veh.achsen || undefined,
        vehicleEngine: veh.ps ? { "@type": "EngineSpecification", enginePower: { "@type": "QuantitativeValue", value: veh.ps, unitCode: "BHP" } } : undefined,
        itemCondition: "https://schema.org/UsedCondition",
        offers: { "@type": "Offer", availability: "https://schema.org/InStock", url: location.href,
          seller: { "@type": "AutoDealer", name: "SANISA GmbH", telephone: "+49 6033 9285448",
            address: { "@type": "PostalAddress", streetAddress: "Otto-Hahn-Straße 13", postalCode: "35510", addressLocality: "Butzbach", addressCountry: "DE" } } },
      };
      const sc = document.createElement("script"); sc.type = "application/ld+json"; sc.textContent = JSON.stringify(ld); document.head.appendChild(sc);
    }

    renderLang();

    const avail = all.filter((v) => v.status !== "verkauft" && v.id !== veh.id);
    const sim = avail.filter((v) => v.kategorie === veh.kategorie).concat(avail.filter((v) => v.kategorie !== veh.kategorie)).slice(0, 4);
    $("#vd-similar").innerHTML = sim.map(card).join(""); $("#vd-similar-wrap").hidden = !sim.length;
  }

  document.addEventListener("sanisa:lang", renderLang);

  if (PREVIEW) {
    // Vorschau: Fahrzeugdaten kommen vom Mitarbeiterbereich
    document.documentElement.classList.add("is-preview");
    auto = false;
    window.addEventListener("message", (e) => {
      if (e.origin !== location.origin || !e.data || e.data.type !== "sanisa-vorschau") return;
      const v = { ...e.data.vehicle, id: e.data.vehicle.id || "vorschau" };
      id = v.id; all = [v];
      const y = scrollY; render(); scrollTo(0, y);
    });
    if (window.parent !== window) window.parent.postMessage({ type: "sanisa-vorschau-bereit" }, location.origin);
    return;
  }
  fetch("data/fahrzeuge.json", { cache: "no-store" })
    .then((r) => r.json())
    .then((d) => { all = d; render(); })
    .catch(() => render());
})();
