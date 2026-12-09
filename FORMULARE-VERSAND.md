# Formular-Versand (für die Einrichtung beim Livegang)

Die Formulare schicken ihre Angaben an /api/anfrage (Cloudflare, cloudflare/worker.js). Von dort geht die E-Mail über den Versanddienst Brevo raus (Absender anfrage@sanisa-baumaschinen.de, Antworten gehen direkt an den Kunden). Fahrzeug-Anfragen von der Detailseite gehen an info@sanisa.de.

Einstellungen in Cloudflare (Projekt sanisa-website → Einstellungen → Variablen und Geheimnisse): BREVO_KEY (Geheimnis), MAIL_FROM.



| Formular | Seite | Empfänger (An) | BCC |
|---|---|---|---|
| Fahrzeugbewertung / Ankauf | Startseite, Abschnitt „Ankauf“ | sarah.hematyar@sanisa.de | turbanisch@sanisa.de |
| Kontaktformular | kontakt.html | info@sanisa.de | – |

Telefon Ankauf (auf der Website hinterlegt): 0170 8866771
Allgemein Anruf: 0177 3214225 · WhatsApp: 06033 9285448
