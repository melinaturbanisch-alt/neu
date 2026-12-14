<?php
/*
 * SANISA Website – Formular-Versand über IONOS
 * Nimmt die Anfragen der Website (Cloudflare) entgegen und verschickt sie als E-Mail.
 * Nur mit gültigem Schlüssel und nur an die unten erlaubten Empfänger.
 */
const SCHLUESSEL = '__KEY__';
const ABSENDER = 'info@sanisa.de';
const ABSENDER_NAME = 'SANISA Website';
const ERLAUBT = ['sarah.hematyar@sanisa.de', 'turbanisch@sanisa.de', 'info@sanisa.de'];

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function antwort($code, $daten) { http_response_code($code); echo json_encode($daten); exit; }

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') antwort(405, ['ok' => false]);
if (!hash_equals(SCHLUESSEL, $_SERVER['HTTP_X_SANISA_KEY'] ?? '')) antwort(403, ['ok' => false]);

$d = json_decode(file_get_contents('php://input'), true);
if (!is_array($d)) antwort(400, ['ok' => false, 'error' => 'json']);

$an = array_values(array_intersect((array)($d['to'] ?? []), ERLAUBT));
$bcc = array_values(array_intersect((array)($d['bcc'] ?? []), ERLAUBT));
if (!$an) antwort(400, ['ok' => false, 'error' => 'empfaenger']);

$kopf = function ($s) { return preg_match('/^[\x20-\x7e]*$/', $s) ? $s : '=?UTF-8?B?' . base64_encode($s) . '?='; };
$sauber = function ($s) { return trim(str_replace(["\r", "\n"], ' ', (string)$s)); };

$betreff = $kopf(mb_substr($sauber($d['subject'] ?? 'Anfrage über die Website'), 0, 200));
$text = (string)($d['text'] ?? '');
$antwortAn = $sauber($d['replyTo'] ?? '');
if ($antwortAn && !filter_var($antwortAn, FILTER_VALIDATE_EMAIL)) $antwortAn = '';

$grenze = 'sanisa-' . bin2hex(random_bytes(12));
$h = [];
$h[] = 'From: ' . $kopf(ABSENDER_NAME) . ' <' . ABSENDER . '>';
if ($antwortAn) $h[] = 'Reply-To: <' . $antwortAn . '>';
if ($bcc) $h[] = 'Bcc: ' . implode(', ', $bcc);
$h[] = 'MIME-Version: 1.0';
$h[] = 'Content-Type: multipart/mixed; boundary="' . $grenze . '"';

$teile = [];
$teile[] = "Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text));
foreach (array_slice((array)($d['attachments'] ?? []), 0, 10) as $a) {
    $name = preg_replace('/[^a-z0-9.\-]/i', '', (string)($a['name'] ?? 'foto.jpg')) ?: 'foto.jpg';
    $typ = preg_match('#^image/(jpeg|png|webp|gif|heic|heif)$#', (string)($a['type'] ?? '')) ? $a['type'] : 'application/octet-stream';
    $inhalt = base64_decode((string)($a['content'] ?? ''), true);
    if ($inhalt === false || $inhalt === '') continue;
    $teile[] = "Content-Type: $typ; name=\"$name\"\r\nContent-Disposition: attachment; filename=\"$name\"\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($inhalt));
}
$body = '';
foreach ($teile as $t) $body .= "--$grenze\r\n$t\r\n";
$body .= "--$grenze--\r\n";

$ok = mail(implode(', ', $an), $betreff, $body, implode("\r\n", $h), '-f' . ABSENDER);
antwort($ok ? 200 : 500, ['ok' => (bool)$ok]);
