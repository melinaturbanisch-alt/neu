// SANISA – Website-Inhalte aus dem Mitarbeiter-Bereich
// Geänderte Texte und Bilder/Video der Startseite liegen in data/site.json
// ({ texte: {...}, medien: {...} }) und werden hier für alle Besucher eingesetzt.
window.SanisaSite = (function () {
  // Was im Mitarbeiter-Bereich änderbar ist: Feld -> Stelle auf der Startseite
  const FIELDS = {
    kicker:   { label: "Zeile über der Überschrift", sel: ".stage-text .kicker" },
    h1a:      { label: "Überschrift, Zeile 1", sel: ".stage-text h1 span:nth-child(1)" },
    h1b:      { label: "Überschrift, Zeile 2", sel: ".stage-text h1 span:nth-child(2)" },
    facts:    { label: "Leistungen unter der Überschrift", sel: ".stage-text .facts .strong" },
    zeiten:   { label: "Öffnungszeiten (Box „Sie erreichen uns“)", sel: ".hb-time" },
    fzIntro:  { label: "Text unter „Neueste Fahrzeuge“", sel: "#fahrzeuge .intro", html: true },
  };
  const MEDIA = {
    heroVideo: { label: "Startvideo", accept: "video/mp4,video/webm,video/quicktime", sel: ".stage-video" },
    heroPoster:{ label: "Startbild (wird gezeigt, bis das Video lädt)", accept: "image/*", sel: ".stage-video", attr: "poster" },
    aboutImg:  { label: "Über uns: Bild", accept: "image/*", sel: "#ueber-uns .about-media img" },
  };
  const escHtml = (s) => String(s).replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));

  function apply(site) {
    const t = (site && site.texte) || {}, m = (site && site.medien) || {};
    for (const [k, f] of Object.entries(FIELDS)) {
      if (t[k] == null || t[k] === "") continue;
      const el = document.querySelector(f.sel);
      if (el) { if (f.html) el.innerHTML = escHtml(t[k]).replace(/\n/g, "<br>"); else el.textContent = t[k]; }
    }
    const video = document.querySelector(".stage-video");
    if (video && m.heroPoster) video.poster = m.heroPoster;
    if (video && m.heroVideo) {
      const s = video.querySelector("source");
      if (s) { s.src = m.heroVideo; s.removeAttribute("type"); } else video.src = m.heroVideo;
      video.load(); video.play().catch(() => {});
    }
    const img = document.querySelector(MEDIA.aboutImg.sel);
    if (img && m.aboutImg) { img.src = m.aboutImg; img.removeAttribute("srcset"); }
  }

  if (document.querySelector(".stage")) {
    fetch("data/site.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => d && apply(d)).catch(() => {});
  }
  return { FIELDS, MEDIA, apply };
})();
