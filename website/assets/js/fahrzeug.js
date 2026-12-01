/* Fahrzeug-Detailseite (fahrzeug.html?id=…)
   Nutzt card(), esc(), fmt, vTitle(), ezText(), LABEL, ICONS und SPRITE aus main.js. */
(function () {
  const root = document.getElementById("vd-root");
  if (!root) return;
  const t = (s) => (window.SanisaI18n ? window.SanisaI18n.t(s) : s);
  const lang = () => (window.SanisaI18n ? window.SanisaI18n.lang : "de");
  const id = new URLSearchParams(location.search).get("id");
  const WA = "4960339285448";
  let pics = [], cur = 0, veh = null, all = [];

  const ytId = (s) => {
    if (!s) return "";
    const m = String(s).match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/) || String(s).match(/^([\w-]{11})$/);
    return m ? m[1] : "";
  };
  // Einfache Formatierung: "## " Überschrift, "- " Aufzählung, Leerzeile = Absatz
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

  /* Galerie */
  const stage = $("#vd-stage"), thumbs = $("#vd-thumbs"), count = $("#vd-count");
  function show(i) {
    if (!pics.length) return;
    cur = (i + pics.length) % pics.length;
    stage.innerHTML = `<img src="${esc(pics[cur])}" alt="${esc(vTitle(veh))} – ${cur + 1}">`;
    count.textContent = pics.length > 1 ? `${cur + 1} / ${pics.length}` : "";
    $$(".vd-thumb", thumbs).forEach((b, k) => b.classList.toggle("is-active", k === cur));
    if (!$("#lb").hidden) $("#lb-img").src = pics[cur];
  }
  $(".vd-nav.prev").addEventListener("click", () => show(cur - 1));
  $(".vd-nav.next").addEventListener("click", () => show(cur + 1));
  let x0 = null;
  stage.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
  stage.addEventListener("touchend", (e) => {
    if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1));
  });
  const lb = $("#lb");
  const openLb = () => { if (!pics.length) return; lb.hidden = false; $("#lb-img").src = pics[cur]; document.body.classList.add("no-scroll"); };
  const closeLb = () => { lb.hidden = true; document.body.classList.remove("no-scroll"); };
  stage.addEventListener("click", openLb);
  $(".vd-zoom").addEventListener("click", openLb);
  $(".lb-x").addEventListener("click", closeLb);
  lb.addEventListener("click", (e) => { if (e.target === lb) closeLb(); });
  $(".lb-nav.prev").addEventListener("click", () => show(cur - 1));
  $(".lb-nav.next").addEventListener("click", () => show(cur + 1));
  document.addEventListener("keydown", (e) => {
    if (!lb.hidden) { if (e.key === "Escape") closeLb(); if (e.key === "ArrowLeft") show(cur - 1); if (e.key === "ArrowRight") show(cur + 1); }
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
  const fillMsg = () => { if (veh) form.nachricht.value = `${t("Ich interessiere mich für")}: ${vTitle(veh)}`; };
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!form.telefon.value.trim() && !form.email.value.trim()) {
      msg.className = "form-msg err";
      msg.textContent = t("Bitte geben Sie eine Telefonnummer oder E-Mail-Adresse an, damit wir Sie erreichen können.");
      form.telefon.focus(); return;
    }
    if (form.email.value && !form.email.checkValidity()) { msg.className = "form-msg err"; msg.textContent = t("Bitte prüfen Sie die E-Mail-Adresse."); form.email.focus(); return; }
    msg.textContent = "";
    // TODO: an den Server senden, sobald der Versand eingerichtet ist (Fahrzeug-ID: veh.id)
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

    // Kurz-Fakten neben den Fotos
    $("#vd-facts").innerHTML = [
      veh.ez && [t("Erstzulassung"), ezText(veh.ez)], kmT && [t("Kilometer"), kmT], bhT && [t("Betriebsstunden"), bhT], veh.ps && [t("Leistung"), `${veh.ps} PS`],
    ].filter(Boolean).slice(0, 3).map(([l, v]) => `<li><span>${esc(l)}</span><b>${esc(v)}</b></li>`).join("");

    // Auf einen Blick (Kacheln)
    const tiles = [
      veh.ez && ["i-calendar", t("Erstzulassung"), ezText(veh.ez)],
      kmT && ["i-gauge", t("Kilometer"), kmT], bhT && ["i-gauge", t("Betriebsstunden"), bhT],
      leistung && ["i-truck", t("Leistung"), leistung],
      veh.getriebe && ["i-wrench", t("Getriebe"), t(veh.getriebe)],
      veh.kraftstoff && ["i-flag", t("Kraftstoff"), t(veh.kraftstoff)],
      veh.euronorm && ["i-globe", t("Schadstoffklasse"), veh.euronorm],
      (veh.achsen || veh.radformel) && ["i-truck", t("Achsen"), [veh.achsen, veh.radformel && `(${veh.radformel})`].filter(Boolean).join(" ")],
      (veh.zgg_kg || veh.gewicht) && ["i-doc", t("Zul. Gesamtgewicht"), veh.zgg_kg ? kg(veh.zgg_kg) : `${fmt.format(veh.gewicht)} t`],
    ].filter(Boolean).slice(0, 8);
    $("#vd-tiles").innerHTML = tiles.map(([ic, l, v]) => `<div class="vd-tile"><svg><use href="${SPRITE}#${ic}"/></svg><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("");

    // Ausstattung
    const aus = (veh.ausstattung || []).filter(Boolean).map((a) => t(a));
    $("#vd-aus").innerHTML = aus.map((a) => `<li><svg><use href="${SPRITE}#i-check"/></svg>${esc(a)}</li>`).join("");
    $("#vd-aus-wrap").hidden = !aus.length;

    // Beschreibung in der passenden Sprache
    const text = lang() === "en"
      ? (veh.beschreibung_en || t("Please contact us for a detailed description of this vehicle. We are happy to help in English."))
      : (veh.beschreibung || veh.text || "Weitere Informationen zu diesem Fahrzeug erhalten Sie gern auf Anfrage.");
    $("#vd-text").innerHTML = richText(text);

    // Alle technischen Daten
    const rows = [
      [t("Kategorie"), t(LABEL[veh.kategorie] || veh.kategorie)], [t("Aufbau / Art"), t(veh.typ || "")], [t("Hersteller"), veh.hersteller], [t("Modell"), veh.modell],
      [t("Erstzulassung"), ezText(veh.ez)], [t("Baujahr"), veh.baujahr], [t("Kilometerstand"), kmT], [t("Betriebsstunden"), bhT], [t("Leistung"), leistung],
      [t("Getriebe"), veh.getriebe && t(veh.getriebe)], [t("Kraftstoff"), veh.kraftstoff && t(veh.kraftstoff)], [t("Schadstoffklasse"), veh.euronorm],
      [t("Achsen"), veh.achsen], [t("Radformel"), veh.radformel], [t("Federung"), veh.federung], [t("Fahrerhaus"), veh.fahrerhaus && t(veh.fahrerhaus)],
      [t("Radstand"), veh.radstand], [t("Laderaum (L × B × H)"), veh.laderaum],
      [t("Zul. Gesamtgewicht"), veh.zgg_kg ? kg(veh.zgg_kg) : veh.gewicht ? `${fmt.format(veh.gewicht)} t` : ""],
      [t("Leergewicht"), kg(veh.leergewicht_kg)], [t("Nutzlast"), kg(veh.nutzlast_kg)], [t("Standort"), "35510 Butzbach"],
    ].filter(([, v]) => v !== undefined && v !== null && v !== "");
    $("#vd-specs").innerHTML = rows.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>`).join("");

    // Google: Titel und Beschreibung
    document.title = lang() === "en" ? `${title} used for sale | SANISA Germany` : `${title} gebraucht kaufen | SANISA Butzbach`;
    const facts = [t(veh.typ || ""), veh.ez && `EZ ${ezText(veh.ez)}`, kmT, bhT, leistung, veh.euronorm].filter(Boolean).join(", ");
    let md = document.querySelector('meta[name="description"]');
    if (!md) { md = document.createElement("meta"); md.name = "description"; document.head.appendChild(md); }
    md.content = lang() === "en"
      ? `${title}: ${facts}. View and inquire at SANISA in Butzbach, Germany. Export possible.`
      : `${title}: ${facts}. Jetzt bei SANISA in Butzbach ansehen und anfragen. Export möglich.`;

    const waText = `${t("Hallo SANISA, ich interessiere mich für")}: ${title}\n${location.href}`;
    $$(".js-wa").forEach((a) => (a.href = `https://wa.me/${WA}?text=${encodeURIComponent(waText)}`));
    fillMsg();
  }

  function render() {
    veh = all.find((v) => String(v.id) === String(id));
    if (!veh) {
      root.querySelector(".vd-top .wrap").innerHTML = `<div class="vd-missing"><h1 class="title serif">${t("Fahrzeug nicht gefunden")}</h1><p>${t("Dieses Fahrzeug ist leider nicht mehr verfügbar.")}</p><a class="btn btn-dark" href="fahrzeuge.html">${t("Alle Fahrzeuge ansehen")}</a></div>`;
      $$(".vd-body, .vd-sticky").forEach((el) => el.remove());
      return;
    }
    const title = vTitle(veh);
    // Kopf: Marke groß, Modell darunter
    $("#vd-brand").textContent = veh.hersteller || title;
    $("#vd-model").textContent = veh.hersteller && title.startsWith(veh.hersteller) ? title.slice(veh.hersteller.length).trim() : (veh.modell || "");
    $("#vd-tag").textContent = veh.typ || LABEL[veh.kategorie] || veh.kategorie || "";
    $("#ask-title").textContent = title;

    pics = (veh.bilder && veh.bilder.length ? veh.bilder : veh.bild ? [veh.bild] : []).filter(Boolean);
    root.classList.toggle("one-pic", pics.length < 2);
    if (pics.length) {
      thumbs.innerHTML = pics.length > 1 ? pics.map((p, i) => `<button type="button" class="vd-thumb" aria-label="${i + 1}"><img src="${esc(p)}" alt="" loading="lazy"></button>`).join("") : "";
      $$(".vd-thumb", thumbs).forEach((b, i) => b.addEventListener("click", () => show(i)));
      $("#ask-img").innerHTML = `<img src="${esc(pics[0])}" alt="">`;
      show(0);
    } else {
      stage.innerHTML = `<div class="vd-nopic"><svg><use href="${SPRITE}#${ICONS[veh.kategorie] || "i-lkw"}"/></svg><span>${t("Fotos folgen")}</span></div>`;
    }
    if (veh.beispiel) stage.insertAdjacentHTML("afterend", `<span class="vd-demo">${t("Beispiel")}</span>`);

    // Video: erst nach Klick laden (vorher keine Verbindung zu YouTube)
    const vid = ytId(veh.youtube);
    const vbox = $("#vd-video");
    if (vid) {
      vbox.innerHTML = `<button type="button" class="vd-yt" style="${pics[0] ? `background-image:url('${esc(pics[0])}')` : ""}">
          <span class="vd-yt-play"><svg><use href="${SPRITE}#i-youtube"/></svg></span>
          <b>${t("Video abspielen")}</b>
          <small>${t("Beim Abspielen wird eine Verbindung zu YouTube hergestellt.")} <a href="datenschutz.html" target="_blank">${t("Datenschutz")}</a></small>
        </button>`;
      $(".vd-yt", vbox).addEventListener("click", (e) => {
        if (e.target.closest("a")) return;
        vbox.innerHTML = `<div class="vd-frame"><iframe src="https://www.youtube-nocookie.com/embed/${vid}?autoplay=1&rel=0" title="${esc(title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
      });
    } else {
      vbox.innerHTML = `<a class="stock-yt" href="https://www.youtube.com/@sanisagmbh/videos" target="_blank" rel="noopener"><svg><use href="${SPRITE}#i-youtube"/></svg><span>${t("Viele unserer Fahrzeuge gibt es auch im Video auf unserem")} <b>${t("YouTube-Kanal")}</b></span><i aria-hidden="true">→</i></a>`;
    }

    // Strukturierte Daten für Google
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

    renderLang();

    const sim = all.filter((v) => v.id !== veh.id && v.kategorie === veh.kategorie).concat(all.filter((v) => v.id !== veh.id && v.kategorie !== veh.kategorie)).slice(0, 4);
    if (sim.length) { $("#vd-similar").innerHTML = sim.map(card).join(""); $("#vd-similar-wrap").hidden = false; }
  }

  document.addEventListener("sanisa:lang", renderLang);
  fetch("data/fahrzeuge.json", { cache: "no-store" })
    .then((r) => r.json())
    .then((d) => { all = d.filter((v) => v.status !== "verkauft"); render(); })
    .catch(() => render());
})();
