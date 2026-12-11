<?php
/*
 * SANISA Website – Formular-Versand (Ankauf, Kontakt, Fahrzeug-Anfrage)
 * Wird von der Website unter /api/anfrage aufgerufen und verschickt die Anfrage als E-Mail.
 * Optional: SMTP-Zugang in mail-zugang.php (siehe mail-zugang-vorlage.php), sonst PHP mail().
 */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

const ABSENDER = 'info@sanisa.de';
const ABSENDER_NAME = 'SANISA Website';
const ZIELE = [
    'ankauf'   => ['to' => ['sarah.hematyar@sanisa.de'], 'bcc' => ['turbanisch@sanisa.de'], 'titel' => 'Ankauf-Anfrage'],
    'kontakt'  => ['to' => ['info@sanisa.de'], 'bcc' => [], 'titel' => 'Kontaktanfrage'],
    'fahrzeug' => ['to' => ['info@sanisa.de'], 'bcc' => [], 'titel' => 'Fahrzeug-Anfrage'],
];
const BESCHRIFTUNG = [
    'art' => 'Maschinenart', 'hersteller' => 'Hersteller', 'modell' => 'Modell', 'baujahr' => 'Baujahr / EZ',
    'stunden' => 'Kilometer / Betriebsstunden', 'zustand' => 'Zustand / Hinweise', 'preis' => 'Preisvorstellung',
    'standort' => 'Standort', 'anliegen' => 'Anliegen', 'name' => 'Name', 'firma' => 'Firma', 'telefon' => 'Telefon',
    'email' => 'E-Mail', 'kontaktweg' => 'Bevorzugter Kontaktweg', 'wunsch' => 'Interesse an', 'fahrzeug' => 'Fahrzeug',
    'fahrzeug_link' => 'Link zum Fahrzeug', 'nachricht' => 'Nachricht', 'sprache' => 'Sprache der Website',
];
const AUSLASSEN = ['formular', 'website', 't', 'dsgvo', 'seite', 'fahrzeug_id'];

function antwort($code, $daten) { http_response_code($code); echo json_encode($daten); exit; }

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') antwort(405, ['ok' => false]);
$ziel = ZIELE[$_POST['formular'] ?? ''] ?? null;
if (!$ziel) antwort(400, ['ok' => false, 'error' => 'ungueltig']);

// Spam-Schutz: verstecktes Feld muss leer sein, Formular nicht in unter 3 Sekunden ausgefüllt
if (trim((string)($_POST['website'] ?? '')) !== '' || (int)($_POST['t'] ?? 0) < 3000) antwort(200, ['ok' => true]);

$wert = function ($k) {
    $v = $_POST[$k] ?? '';
    $liste = is_array($v) ? $v : [$v];
    $liste = array_filter(array_map(function ($x) { return mb_substr(trim((string)$x), 0, 5000); }, $liste), 'strlen');
    return implode(', ', $liste);
};
$tel = $wert('telefon');
$mail = str_replace(["\r", "\n"], '', $wert('email'));
if ($tel === '' && $mail === '') antwort(400, ['ok' => false, 'error' => 'kontakt_fehlt']);
if ($mail !== '' && !filter_var($mail, FILTER_VALIDATE_EMAIL)) antwort(400, ['ok' => false, 'error' => 'email']);

// Text der E-Mail
$schluessel = array_values(array_diff(array_keys($_POST), AUSLASSEN));
$reihenfolge = array_keys(BESCHRIFTUNG);
usort($schluessel, function ($a, $b) use ($reihenfolge) {
    $ia = array_search($a, $reihenfolge); $ib = array_search($b, $reihenfolge);
    return ($ia === false ? 99 : $ia) <=> ($ib === false ? 99 : $ib);
});
$zeilen = [];
// Fahrzeug-Anfrage: interne Nummer aus dem Mitarbeiter-Bereich dazuschreiben (steht nicht öffentlich auf der Website)
$interneNr = '';
if (($_POST['formular'] ?? '') === 'fahrzeug' && ($fid = (string)($_POST['fahrzeug_id'] ?? '')) !== '') {
    $intern = json_decode(@file_get_contents(__DIR__ . '/intern/fahrzeuge-intern.json'), true) ?: [];
    $interneNr = str_replace(["\r", "\n"], ' ', trim((string)($intern[$fid]['interne_nr'] ?? '')));
    if ($interneNr !== '') $zeilen[] = "Interne Nummer: $interneNr";
}
foreach ($schluessel as $k) {
    $v = $wert($k);
    if ($v === '') continue;
    $label = BESCHRIFTUNG[$k] ?? preg_replace('/[^a-z0-9_]/i', '', $k);
    $zeilen[] = strpos($v, "\n") !== false ? "$label:\n$v\n" : "$label: $v";
}

// Fotos (nur Ankauf)
$anhaenge = [];
if (!empty($_FILES['fotos']) && is_array($_FILES['fotos']['tmp_name'])) {
    $gesamt = 0;
    foreach ($_FILES['fotos']['tmp_name'] as $i => $tmp) {
        if (count($anhaenge) >= 10 || ($_FILES['fotos']['error'][$i] ?? 1) !== UPLOAD_ERR_OK || !is_uploaded_file($tmp)) continue;
        $typ = function_exists('mime_content_type') ? mime_content_type($tmp) : ($_FILES['fotos']['type'][$i] ?? '');
        if (!preg_match('#^image/(jpeg|png|webp|gif|heic|heif)$#', $typ)) continue;
        $gesamt += filesize($tmp);
        if ($gesamt > 20 * 1024 * 1024) break;
        $endung = str_replace('jpeg', 'jpg', explode('/', $typ)[1]);
        $anhaenge[] = ['name' => 'foto-' . (count($anhaenge) + 1) . '.' . $endung, 'typ' => $typ, 'inhalt' => file_get_contents($tmp)];
    }
}
if ($anhaenge) { $zeilen[] = ''; $zeilen[] = 'Fotos: ' . count($anhaenge) . ' im Anhang'; }

$jetzt = (new DateTime('now', new DateTimeZone('Europe/Berlin')))->format('d.m.Y, H:i');
$strich = str_repeat('-', 40);
$text = "Neue {$ziel['titel']} über die Website\n$strich\n\n" . implode("\n", $zeilen) . "\n\n$strich\nGesendet am $jetzt Uhr"
    . ($wert('seite') !== '' ? "\nSeite: " . $wert('seite') : '') . "\n"
    . ($mail !== '' ? "Mit „Antworten“ geht die E-Mail direkt an $mail.\n" : '');

$betreff = $ziel['titel'];
$name = str_replace(["\r", "\n"], ' ', $wert('name'));
if ($_POST['formular'] === 'ankauf') {
    $was = trim(implode(' ', array_filter([$wert('art'), $wert('hersteller'), $wert('modell')], 'strlen')));
    if ($was !== '') $betreff .= ": $was";
} elseif ($_POST['formular'] === 'fahrzeug') {
    if ($wert('fahrzeug') !== '') $betreff .= ': ' . ($interneNr !== '' ? "[$interneNr] " : '') . $wert('fahrzeug');
} elseif ($wert('anliegen') !== '') {
    $betreff .= ': ' . $wert('anliegen');
}
if ($name !== '') $betreff .= " – $name";
$betreff = mb_substr(str_replace(["\r", "\n"], ' ', $betreff), 0, 200);

// E-Mail zusammenbauen
$kopf = function ($s) { return preg_match('/^[\x20-\x7e]*$/', $s) ? $s : '=?UTF-8?B?' . base64_encode($s) . '?='; };
$grenze = 'sanisa-' . bin2hex(random_bytes(12));
$kopfzeilen = [
    'From: ' . $kopf(ABSENDER_NAME) . ' <' . ABSENDER . '>',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="' . $grenze . '"',
];
if ($mail !== '') $kopfzeilen[] = 'Reply-To: <' . $mail . '>';
$body = "--$grenze\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode(str_replace("\n", "\r\n", $text)));
foreach ($anhaenge as $a) {
    $body .= "--$grenze\r\nContent-Type: {$a['typ']}; name=\"{$a['name']}\"\r\nContent-Disposition: attachment; filename=\"{$a['name']}\"\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($a['inhalt']));
}
$body .= "--$grenze--\r\n";

$zugang = __DIR__ . '/mail-zugang.php';
if (is_file($zugang)) {
    $cfg = include $zugang;
    $fehler = smtp_senden($cfg, ABSENDER, array_merge($ziel['to'], $ziel['bcc']), $ziel['to'], $kopf($betreff), $kopfzeilen, $body);
    if ($fehler) { error_log("SANISA Formular SMTP: $fehler"); antwort(502, ['ok' => false, 'error' => 'versand']); }
} else {
    $h = $kopfzeilen;
    if ($ziel['bcc']) $h[] = 'Bcc: ' . implode(', ', $ziel['bcc']);
    if (!mail(implode(', ', $ziel['to']), $kopf($betreff), $body, implode("\r\n", $h), '-f' . ABSENDER)) {
        error_log('SANISA Formular: mail() fehlgeschlagen');
        antwort(502, ['ok' => false, 'error' => 'versand']);
    }
}
antwort(200, ['ok' => true]);

/* Versand über SMTP (z. B. smtp.ionos.de, Port 465) – gibt bei Erfolg null zurück, sonst den Fehler */
function smtp_senden($cfg, $von, $empfaenger, $an, $betreff, $kopfzeilen, $body) {
    $host = $cfg['host'] ?? 'smtp.ionos.de';
    $port = (int)($cfg['port'] ?? 465);
    $s = @stream_socket_client(($port === 465 ? 'ssl://' : 'tcp://') . "$host:$port", $errno, $errstr, 20);
    if (!$s) return "Verbindung: $errstr";
    stream_set_timeout($s, 20);
    $lesen = function () use ($s) {
        $antwort = '';
        while (($zeile = fgets($s, 1024)) !== false) { $antwort .= $zeile; if (preg_match('/^\d{3} /', $zeile)) break; }
        return $antwort;
    };
    $befehl = function ($cmd, $ok) use ($s, $lesen) {
        if ($cmd !== null) fwrite($s, $cmd . "\r\n");
        $a = $lesen();
        return in_array((int)substr($a, 0, 3), $ok, true) ? null : trim($a);
    };
    $schritte = [[null, [220]], ['EHLO sanisa.de', [250]]];
    foreach ($schritte as [$c, $ok]) if ($e = $befehl($c, $ok)) { fclose($s); return $e; }
    if ($port !== 465) {
        if ($e = $befehl('STARTTLS', [220])) { fclose($s); return $e; }
        stream_socket_enable_crypto($s, true, STREAM_CRYPTO_METHOD_TLS_CLIENT);
        if ($e = $befehl('EHLO sanisa.de', [250])) { fclose($s); return $e; }
    }
    $schritte = [['AUTH LOGIN', [334]], [base64_encode($cfg['benutzer']), [334]], [base64_encode($cfg['passwort']), [235]], ["MAIL FROM:<$von>", [250]]];
    foreach ($empfaenger as $r) $schritte[] = ["RCPT TO:<$r>", [250, 251]];
    $schritte[] = ['DATA', [354]];
    foreach ($schritte as [$c, $ok]) if ($e = $befehl($c, $ok)) { fclose($s); return $e; }
    $nachricht = implode("\r\n", $kopfzeilen) . "\r\nTo: " . implode(', ', $an) . "\r\nSubject: $betreff\r\nDate: " . date('r') . "\r\n\r\n" . $body;
    $nachricht = preg_replace('/^\./m', '..', $nachricht);
    fwrite($s, $nachricht . "\r\n.\r\n");
    $e = $befehl(null, [250]);
    fwrite($s, "QUIT\r\n");
    fclose($s);
    return $e;
}
