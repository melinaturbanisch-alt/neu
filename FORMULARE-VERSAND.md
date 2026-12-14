# Formular-Versand (für die Einrichtung beim Livegang)

Die Formulare schicken ihre Angaben an /api/anfrage (Cloudflare, cloudflare/worker.js). Von dort gehen die Angaben an das Versandscript sanisa-formular.php auf dem IONOS-Webspace, das die E-Mail über IONOS verschickt (Absender info@sanisa.de, Antworten gehen direkt an den Kunden). IONOS lässt keine direkte Mail-Verbindung von Cloudflare zu, deshalb der Umweg. Fahrzeug-Anfragen von der Detailseite gehen an info@sanisa.de.

Einstellungen in Cloudflare (Projekt sanisa-website → Einstellungen → Variablen und Geheimnisse): MAIL_RELAY_URL (Adresse des Scripts), MAIL_RELAY_KEY (Geheimnis, muss mit dem Schlüssel im Script übereinstimmen).



| Formular | Seite | Empfänger (An) | BCC |
|---|---|---|---|
| Fahrzeugbewertung / Ankauf | Startseite, Abschnitt „Ankauf“ | sarah.hematyar@sanisa.de | turbanisch@sanisa.de |
| Kontaktformular | kontakt.html | info@sanisa.de | – |

Telefon Ankauf (auf der Website hinterlegt): 0170 8866771
Allgemein Anruf: 0177 3214225 · WhatsApp: 06033 9285448
