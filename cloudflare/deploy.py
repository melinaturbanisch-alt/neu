#!/usr/bin/env python3
"""Veröffentlicht die Website auf Cloudflare Pages (Projekt sanisa-website).

Bilder & andere Binärdateien müssen bereits per ZIP hochgeladen sein (Liste in hochgeladen.json).
Geänderte Textdateien (HTML/JS/CSS/JSON/SVG) werden in den Worker eingebettet.

  python3 cloudflare/deploy.py            -> Vorschau (preview-test.sanisa-website.pages.dev)
  python3 cloudflare/deploy.py --live     -> Live-Seite
  python3 cloudflare/deploy.py --check    -> nur anzeigen, was neu hochgeladen werden müsste
"""
import base64, json, os, subprocess, sys, tempfile
import blake3

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(HERE, "..", "website")
ACCOUNT = "1c51d2058f9ddaee528bbc97d1fef76b"
PROJECT = "sanisa-website"
EXCLUDE = {"/verkaufen.html"}
TEXT = {"html", "js", "css", "json", "svg", "txt", "xml"}


def file_hash(data, name):
    ext = os.path.splitext(name)[1][1:]
    return blake3.blake3((base64.b64encode(data).decode() + ext).encode()).hexdigest()[:32]


def main():
    live = "--live" in sys.argv
    known = json.load(open(os.path.join(HERE, "hochgeladen.json")))
    known_hashes = set(known.values())
    manifest, overrides, missing = {}, {}, []
    for root, dirs, files in os.walk(SITE):
        dirs[:] = [d for d in dirs if not d.startswith(".")]
        for f in files:
            if f.startswith("."):
                continue
            p = os.path.join(root, f)
            rel = "/" + os.path.relpath(p, SITE).replace(os.sep, "/")
            if rel in EXCLUDE:
                continue
            data = open(p, "rb").read()
            h = file_hash(data, f)
            if h in known_hashes:
                manifest[rel] = h
                continue
            ext = os.path.splitext(f)[1][1:].lower()
            if ext in TEXT:
                overrides[rel] = data.decode("utf-8")
                if rel in known:
                    manifest[rel] = known[rel]
            else:
                missing.append(rel)
    print(f"{len(manifest)} Dateien aus dem Upload, {len(overrides)} eingebettet: {sorted(overrides)}")
    if missing:
        print("FEHLT (bitte neue ZIP hochladen lassen):", missing)
        sys.exit(1)
    if "--check" in sys.argv:
        return
    size = sum(len(v.encode()) for v in overrides.values())
    if size > 2_500_000:
        print(f"Eingebettete Dateien zu groß ({size} Bytes) – bitte neue ZIP hochladen lassen.")
        sys.exit(1)
    src = open(os.path.join(HERE, "worker.js"), encoding="utf-8").read()
    worker = src.replace("/*__OVERRIDES__*/ {}", json.dumps(overrides, ensure_ascii=False), 1)
    tmp = tempfile.mkdtemp()
    wpath, mpath = os.path.join(tmp, "_worker.js"), os.path.join(tmp, "manifest.json")
    open(wpath, "w", encoding="utf-8").write(worker)
    json.dump(manifest, open(mpath, "w"))
    branch = "main" if live else "preview-test"
    r = subprocess.run(["curl", "-s", "-X", "POST",
                        f"https://api.cloudflare.com/client/v4/accounts/{ACCOUNT}/pages/projects/{PROJECT}/deployments",
                        "-F", f"manifest=<{mpath}", "-F", f"branch={branch}",
                        "-F", f"_worker.js=@{wpath};filename=_worker.js;type=application/javascript+module"],
                       capture_output=True, text=True)
    d = json.loads(r.stdout)
    res = d.get("result") or {}
    print("OK" if d.get("success") else "FEHLER", d.get("errors"), res.get("url"), res.get("environment"))


if __name__ == "__main__":
    main()
