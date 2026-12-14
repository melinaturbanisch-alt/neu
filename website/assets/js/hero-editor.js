// SANISA – Startseite: Textblock mit der Maus verschieben (nur für angemeldete Mitarbeiter)
// Aufruf: index.html?position=1
(async function () {
  const $ = (s) => document.querySelector(s);
  const stage = $(".stage"), box = $(".stage-text"), brand = $(".site-header .brand");
  if (!stage || !box) return;

  const css = document.createElement("style");
  css.textContent = `
    .he-bar { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 9999; background: #1f1f24; color: #fff; border-radius: 14px; padding: 12px 14px; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; box-shadow: 0 14px 40px rgba(0,0,0,.35); font: 500 14px/1.4 Roboto, system-ui, sans-serif; max-width: calc(100vw - 32px); }
    .he-bar b { font-weight: 700; }
    .he-bar button, .he-bar a { border: 0; border-radius: 999px; padding: 9px 16px; font: 600 13px Roboto, system-ui, sans-serif; cursor: pointer; text-decoration: none; }
    .he-save { background: #facc38; color: #1f1f24; } .he-reset, .he-close { background: #3a3a42; color: #fff; }
    .he-state { min-width: 230px; } .he-ok { color: #4ade80; } .he-no { color: #fbbf24; }
    .he-edit .stage-text { cursor: grab; outline: 2px dashed rgba(250,204,56,.9); outline-offset: 10px; border-radius: 6px; user-select: none; }
    .he-edit .stage-text * { pointer-events: none; }
    .he-edit.he-drag .stage-text { cursor: grabbing; }
    .he-line { position: absolute; z-index: 5; pointer-events: none; }
    .he-v { top: 0; bottom: 0; width: 0; border-left: 2px dashed rgba(255,255,255,.75); }
    .he-h { left: 0; right: 0; height: 0; border-top: 2px dashed rgba(255,255,255,.75); }
    .he-line.on { border-color: #4ade80; border-style: solid; }
    .he-toast { position: fixed; top: 20px; left: 50%; transform: translateX(-50%); z-index: 10000; background: #16a34a; color: #fff; padding: 10px 18px; border-radius: 999px; font: 600 14px Roboto, system-ui, sans-serif; }
  `;
  document.head.appendChild(css);
  const bar = document.createElement("div");
  bar.className = "he-bar";
  document.body.appendChild(bar);
  const msg = (html) => { bar.innerHTML = html; };
  const toast = (t, err) => { const el = document.createElement("div"); el.className = "he-toast"; if (err) el.style.background = "#b91c1c"; el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), 3200); };

  if (!stage.classList.contains("has-photo") || innerWidth < 1000) {
    msg('Das Verschieben geht nur am Computer mit großem Fenster. <a class="he-close" href="index.html">Schließen</a>'); return;
  }
  const st = await fetch("verwaltung.php?a=status", { cache: "no-store" }).then((r) => r.json()).catch(() => ({}));
  if (!st.angemeldet) {
    msg('Bitte zuerst im Mitarbeiter-Bereich anmelden, dann diese Seite neu laden. <a class="he-save" href="login.html" target="_blank">Zum Login</a>'); return;
  }
  const token = st.token;
  const api = async (a, body) => {
    const opt = { headers: { "x-sanisa-token": token } };
    if (body) { opt.method = "POST"; opt.headers["content-type"] = "application/json"; opt.body = JSON.stringify(body); }
    const r = await fetch("verwaltung.php?a=" + a, opt);
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) throw new Error(d.error || r.status);
    return d;
  };

  window.SANISA_HERO_EDIT = true;
  document.documentElement.classList.add("he-edit");
  const vLine = Object.assign(document.createElement("div"), { className: "he-line he-v" });
  const hLine = Object.assign(document.createElement("div"), { className: "he-line he-h" });
  stage.append(vLine, hLine);

  const SNAP = 8;
  let top = parseFloat(getComputedStyle(box).paddingTop), left = parseFloat(getComputedStyle(box).paddingLeft);
  const logoX = () => brand.getBoundingClientRect().left - stage.getBoundingClientRect().left;
  // Textblock-Mitte (Höhe) im Verhältnis zur Bildmitte
  const blockMid = () => { const s = stage.getBoundingClientRect(), b = box.getBoundingClientRect(); return b.top - s.top + top + (b.height - top) / 2; };

  function draw() {
    box.style.paddingTop = Math.round(top) + "px";
    box.style.paddingLeft = Math.round(left) + "px";
    const lx = logoX(), straight = Math.abs(left - lx) < 1;
    vLine.style.left = (lx - 2) + "px";
    vLine.classList.toggle("on", straight);
    const mid = stage.clientHeight / 2, centred = Math.abs(blockMid() - mid) < 1;
    hLine.style.top = mid + "px";
    hLine.classList.toggle("on", centred);
    msg(`<span class="he-state"><b>Textblock mit der Maus ziehen</b> (oder Pfeiltasten)<br>
      ${straight ? '<span class="he-ok">✓ Gerade unter dem Logo</span>' : '<span class="he-no">Nicht gerade unter dem Logo</span>'}
      · ${centred ? '<span class="he-ok">✓ Genau in der Mitte</span>' : '<span class="he-no">Höhe frei</span>'}</span>
      <button class="he-save">Speichern</button><button class="he-reset">Zurück auf Standard</button><a class="he-close" href="index.html">Fertig</a>`);
  }
  // Einrasten: links an der Logo-Kante, Höhe in der Bildmitte
  function snap() {
    const lx = logoX();
    if (Math.abs(left - lx) < SNAP) left = lx;
    box.style.paddingTop = top + "px";
    const d = stage.clientHeight / 2 - blockMid();
    if (Math.abs(d) < SNAP) top += d;
    const maxTop = stage.clientHeight - (box.getBoundingClientRect().height - top) - 10;
    top = Math.max(70, Math.min(top, maxTop));
    left = Math.max(0, Math.min(left, stage.clientWidth - 300));
  }

  let drag = null;
  box.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    drag = { x: e.clientX, y: e.clientY, top, left };
    box.setPointerCapture(e.pointerId);
    document.documentElement.classList.add("he-drag");
  });
  box.addEventListener("pointermove", (e) => {
    if (!drag) return;
    top = drag.top + (e.clientY - drag.y); left = drag.left + (e.clientX - drag.x);
    snap(); draw();
  });
  const end = () => { drag = null; document.documentElement.classList.remove("he-drag"); };
  box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
  box.addEventListener("click", (e) => e.preventDefault(), true);
  document.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 10 : 1;
    if (e.key === "ArrowUp") top -= step; else if (e.key === "ArrowDown") top += step;
    else if (e.key === "ArrowLeft") left -= step; else if (e.key === "ArrowRight") left += step; else return;
    e.preventDefault(); draw();
  });

  async function store(layout) {
    try {
      const d = await api("daten");
      const site = { texte: {}, medien: {}, ...(d.site || {}) };
      site.layout = layout;
      await api("speichern", { site });
      return true;
    } catch (err) { toast("Speichern hat nicht geklappt. Bitte neu anmelden und nochmal versuchen.", true); return false; }
  }
  bar.addEventListener("click", async (e) => {
    if (e.target.closest(".he-save")) {
      const layout = { heroTop: +(top / stage.clientHeight * 100).toFixed(2), heroLeft: +(left / stage.clientWidth * 100).toFixed(2), heroLogo: Math.abs(left - logoX()) < 1 };
      if (await store(layout)) toast("Gespeichert. So sehen es jetzt alle Besucher am Computer.");
    }
    if (e.target.closest(".he-reset")) {
      if (await store({})) { toast("Zurück auf Standard."); setTimeout(() => (location.href = "index.html?position=1"), 900); }
    }
  });
  addEventListener("resize", draw);
  draw();
})();
