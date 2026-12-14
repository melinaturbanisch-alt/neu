<?php
// Nur nötig, falls der Versand über PHP mail() nicht klappt:
// Datei in "mail-zugang.php" umbenennen und das Passwort des Postfachs info@sanisa.de eintragen.
return [
    'host' => 'smtp.ionos.de',
    'port' => 465,
    'benutzer' => 'info@sanisa.de',
    'passwort' => 'HIER-PASSWORT-EINTRAGEN',
];
