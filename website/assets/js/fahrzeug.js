/* Fahrzeug-Detailseite (fahrzeug.html?id=…)
   Nutzt card(), esc(), fmt, vTitle(), ezText() und LABEL aus main.js. */
(function () {
  const root = document.getElementById("vd-root");
  if (!root) return;
  const t = (s) => (window.SanisaI18n ? window.SanisaI18n.t(s) : s);
  const id = new URLSearchParams(location.search).get("id");
  const WA = "4960339285448";
  let pics = [], cur = 0, veh = null;

  // YouTube-ID aus Link oder ID holen
  const ytId = (s) => {
    if (!s) return "";
    const m = String(s).match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/) || String(s).match(/^([\w-]{11})$/);
    return m ? m[1] : "";
  };

  /* Galerie */
  const stage = $("#vd-stage"), thumbs = $("#vd-thumbs"), count = $("#vd-count");
  function show(i) {
    if (!pics.length) return;
    cur = (i + pics.length) % pics.length;
    stage.innerHTML = `<img src="${esc(pics[cur])}" alt="${esc(vTitle(veh))} – Bild ${cur + 1}">`;
    count.textContent = pics.length > 1 ? `${cur + 1} / ${pics.length}` : "";
    $$(".vd-thumb", thumbs).forEach((b, k) => b.classList.toggle("is-active", k === cur));
    const lbImg = $("#lb-img"); if (!$("#lb").hidden) lbImg.src = pics[cur];
  }
  $(".vd-nav.prev").addEventListener("click", () => show(cur - 1));
  $(".vd-nav.next").addEventListener("click", () => show(cur + 1));
  // Wischen am Handy
  let x0 = null;
  stage.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
  stage.addEventListener("touchend", (e) => {
    if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1));
  });
  // Vollbild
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

  /* Daten anzeigen */
  function render(all) {
    veh = all.find((v) => String(v.id) === String(id));
    if (!veh) {
      root.querySelector(".vd-top .wrap").innerHTML = `<div class="vd-missing"><h1 class="title serif">${t("Fahrzeug nicht gefunden")}</h1><p>${t("Dieses Fahrzeug ist leider nicht mehr verfügbar.")}</p><a class="btn btn-dark" href="fahrzeuge.html">${t("Alle Fahrzeuge ansehen")}</a></div>`;
      $$(".vd-details, .vd-sticky").forEach((el) => el.remove());
      return;
    }
    const title = vTitle(veh);
    document.title = `${title} | SANISA`;
    $("#vd-title").textContent = title;
    $("#vd-tag").textContent = veh.typ || LABEL[veh.kategorie] || veh.kategorie || "";
    $("#ask-title").textContent = title;

    pics = (veh.bilder && veh.bilder.length ? veh.bilder : veh.bild ? [veh.bild] : []).filter(Boolean);
    root.classList.toggle("one-pic", pics.length < 2);
    if (pics.length) {
      thumbs.innerHTML = pics.length > 1 ? pics.map((p, i) => `<button type="button" class="vd-thumb" aria-label="Bild ${i + 1}"><img src="${esc(p)}" alt="" loading="lazy"></button>`).join("") : "";
      $$(".vd-thumb", thumbs).forEach((b, i) => b.addEventListener("click", () => show(i)));
      $("#ask-img").innerHTML = `<img src="${esc(pics[0])}" alt="">`;
      show(0);
    } else {
      stage.innerHTML = `<div class="vd-nopic"><svg><use href="${SPRITE}#${ICONS[veh.kategorie] || "i-lkw"}"/></svg><span>${t("Fotos folgen")}</span></div>`;
    }
    if (veh.beispiel) stage.insertAdjacentHTML("afterend", `<span class="demo vd-demo">${t("Beispiel")}</span>`);

    // Eckdaten oben
    const keys = [
      veh.ez && [t("Erstzulassung"), ezText(veh.ez), "i-calendar"],
      veh.km != null && [t("Kilometer"), `${fmt.format(veh.km)} km`, "i-gauge"],
      veh.stunden != null && [t("Betriebsstunden"), `${fmt.format(veh.stunden)} Bh`, "i-gauge"],
      veh.ps && [t("Leistung"), `${veh.ps} PS`, "i-truck"],
    ].filter(Boolean);
    $("#vd-keys").innerHTML = keys.map(([l, v, ic]) => `<div><svg><use href="${SPRITE}#${ic}"/></svg><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("");

    // Technische Daten
    const rows = [
      [t("Kategorie"), LABEL[veh.kategorie] || veh.kategorie], [t("Aufbau / Art"), veh.typ], [t("Hersteller"), veh.hersteller], [t("Modell"), veh.modell],
      [t("Erstzulassung"), ezText(veh.ez)], [t("Kilometerstand"), veh.km != null ? `${fmt.format(veh.km)} km` : ""],
      [t("Betriebsstunden"), veh.stunden != null ? `${fmt.format(veh.stunden)} Bh` : ""], [t("Leistung"), veh.ps ? `${veh.ps} PS` : ""],
      [t("Getriebe"), veh.getriebe], [t("Kraftstoff"), veh.kraftstoff], [t("Schadstoffklasse"), veh.euronorm],
      [t("Achsen"), veh.achsen], [t("Gewicht"), veh.gewicht ? `${fmt.format(veh.gewicht)} t` : ""], [t("Standort"), "35510 Butzbach"],
    ].filter(([, v]) => v !== undefined && v !== null && v !== "");
    $("#vd-specs").innerHTML = rows.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>`).join("");
    $("#vd-text").innerHTML = (veh.beschreibung || veh.text || t("Weitere Informationen zu diesem Fahrzeug erhalten Sie gern auf Anfrage."))
      .split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join("");

    // Video: erst nach Klick laden (keine Verbindung zu YouTube vorher)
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

    // WhatsApp mit vorbereitetem Text
    const waText = `${t("Hallo SANISA, ich interessiere mich für")}: ${title}\n${location.href}`;
    $$(".js-wa").forEach((a) => (a.href = `https://wa.me/${WA}?text=${encodeURIComponent(waText)}`));
    fillMsg();

    // Ähnliche Fahrzeuge
    const sim = all.filter((v) => v.id !== veh.id && v.kategorie === veh.kategorie).concat(all.filter((v) => v.id !== veh.id && v.kategorie !== veh.kategorie)).slice(0, 4);
    if (sim.length) { $("#vd-similar").innerHTML = sim.map(card).join(""); $("#vd-similar-wrap").hidden = false; }
  }

  fetch("data/fahrzeuge.json", { cache: "no-store" })
    .then((r) => r.json())
    .then((d) => render(d.filter((v) => v.status !== "verkauft")))
    .catch(() => render([]));
})();
