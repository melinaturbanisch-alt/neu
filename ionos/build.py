#!/usr/bin/env python3
"""Baut die ZIP-Datei für den IONOS-Webspace.

  python3 ionos/build.py <ziel.zip>

Inhalt: Website-Dateien (ohne verkaufen.html) + .htaccess, robots.txt, anfrage.php, sitemap.php, mail-zugang-vorlage.php
"""
import os, sys, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(HERE, "..", "website")
EXCLUDE = {"verkaufen.html", "robots.txt"}
EXTRA = {".htaccess": "htaccess", "robots.txt": "robots.txt", "anfrage.php": "anfrage.php",
         "sitemap.php": "sitemap.php", "mail-zugang-vorlage.php": "mail-zugang-vorlage.php"}


def main(out):
    n = 0
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for root, dirs, files in os.walk(SITE):
            dirs[:] = sorted(d for d in dirs if not d.startswith("."))
            for f in sorted(files):
                rel = os.path.relpath(os.path.join(root, f), SITE).replace(os.sep, "/")
                if f.startswith(".") or rel in EXCLUDE:
                    continue
                z.write(os.path.join(root, f), rel)
                n += 1
        for name, src in EXTRA.items():
            z.write(os.path.join(HERE, src), name)
            n += 1
    print(f"{out}: {n} Dateien")


if __name__ == "__main__":
    main(sys.argv[1])
