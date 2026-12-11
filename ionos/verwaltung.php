<?php
/*
 * SANISA Website – Schnittstelle für den Mitarbeiter-Bereich (admin.html)
 * Aufruf über /api/verwaltung?a=<aktion>
 *
 * Ein gemeinsamer Zugang für alle. Das Passwort wird beim ersten Mal mit dem Einrichtungscode
 * selbst festgelegt und nur als Hash gespeichert (intern/zugang.php).
 */
const INTERN = __DIR__ . '/intern';
const DATEN = __DIR__ . '/data';
const UPLOADS = __DIR__ . '/assets/uploads';
const MAX_VERSUCHE = 6;
const SPERRE_MIN = 15;
// Felder, die nur im Mitarbeiter-Bereich sichtbar sind (werden getrennt in intern/ gespeichert)
const INTERNE_FELDER = ['preis_netto', 'interne_nr'];

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

session_name('sanisa_intern');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => !empty($_SERVER['HTTPS']) || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https', 'httponly' => true, 'samesite' => 'Strict']);
session_start();

function antwort($code, $daten = []) { http_response_code($code); echo json_encode($daten + ['ok' => $code < 300], JSON_UNESCAPED_UNICODE); exit; }
function json_body() { $d = json_decode(file_get_contents('php://input'), true); return is_array($d) ? $d : []; }
function schreiben($datei, $inhalt) {
    $tmp = $datei . '.tmp-' . bin2hex(random_bytes(4));
    if (file_put_contents($tmp, $inhalt, LOCK_EX) === false || !rename($tmp, $datei)) { @unlink($tmp); antwort(500, ['error' => 'schreiben']); }
}
function fz_intern_lesen() { $f = INTERN . '/fahrzeuge-intern.json'; return is_file($f) ? (json_decode(file_get_contents($f), true) ?: []) : []; }
// Fahrzeugliste in öffentlichen und internen Teil trennen
function fz_trennen($liste) {
    $intern = [];
    foreach ($liste as $i => $v) {
        if (!is_array($v)) continue;
        $id = (string)($v['id'] ?? '');
        foreach (INTERNE_FELDER as $k) {
            if (!array_key_exists($k, $v)) continue;
            if ($id !== '' && $v[$k] !== null && $v[$k] !== '') $intern[$id][$k] = $v[$k];
            unset($liste[$i][$k]);
        }
    }
    return [array_values($liste), $intern];
}
function zugang() { $f = INTERN . '/zugang.php'; return is_file($f) ? (include $f) : null; }
function eingerichtet() { $z = zugang(); return is_array($z) && !empty($z['hash']); }
function angemeldet() { return !empty($_SESSION['ok']) && ($_SESSION['zeit'] ?? 0) > time() - 12 * 3600; }
function token() { if (empty($_SESSION['token'])) $_SESSION['token'] = bin2hex(random_bytes(16)); return $_SESSION['token']; }
function pruefen() {
    if (!angemeldet()) antwort(401, ['error' => 'login']);
    if (!hash_equals(token(), $_SERVER['HTTP_X_SANISA_TOKEN'] ?? '')) antwort(403, ['error' => 'token']);
    $_SESSION['zeit'] = time();
}
function passwort_speichern($pw) {
    if (mb_strlen($pw) < 10) antwort(400, ['error' => 'kurz']);
    schreiben(INTERN . '/zugang.php', "<?php\nreturn " . var_export(['hash' => password_hash($pw, PASSWORD_DEFAULT), 'geaendert' => date('c')], true) . ";\n");
}
// Schutz gegen Durchprobieren von Passwörtern
function versuche($neu = null) {
    $f = INTERN . '/versuche.json';
    $d = is_file($f) ? (json_decode(file_get_contents($f), true) ?: []) : [];
    $d = array_filter($d, function ($t) { return $t > time() - SPERRE_MIN * 60; });
    if ($neu === true) { $d[] = time(); schreiben($f, json_encode(array_values($d))); }
    if ($neu === false) { @unlink($f); $d = []; }
    return count($d);
}

$a = $_GET['a'] ?? '';
$post = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST';
if ($post && isset($_SERVER['HTTP_ORIGIN']) && strtolower(preg_replace('#^https?://#i', '', $_SERVER['HTTP_ORIGIN'])) !== strtolower($_SERVER['HTTP_HOST'] ?? '')) antwort(403, ['error' => 'herkunft']);

switch ($a) {
    case 'status':
        antwort(200, ['eingerichtet' => eingerichtet(), 'angemeldet' => angemeldet(), 'token' => angemeldet() ? token() : null]);

    case 'einrichten':
        if (!$post) antwort(405);
        if (eingerichtet()) antwort(409, ['error' => 'schon_eingerichtet']);
        $d = json_body();
        $codeDatei = INTERN . '/einrichtungscode.txt';
        $code = is_file($codeDatei) ? trim(file_get_contents($codeDatei)) : '';
        if (versuche() >= MAX_VERSUCHE) antwort(429, ['error' => 'gesperrt']);
        if ($code === '' || !hash_equals($code, trim((string)($d['code'] ?? '')))) { versuche(true); sleep(1); antwort(403, ['error' => 'code']); }
        passwort_speichern((string)($d['passwort'] ?? ''));
        @unlink($codeDatei);
        versuche(false);
        session_regenerate_id(true);
        $_SESSION['ok'] = true; $_SESSION['zeit'] = time();
        antwort(200, ['token' => token()]);

    case 'anmelden':
        if (!$post) antwort(405);
        if (versuche() >= MAX_VERSUCHE) antwort(429, ['error' => 'gesperrt']);
        $z = zugang();
        $d = json_body();
        if (!$z || !password_verify((string)($d['passwort'] ?? ''), $z['hash'])) { versuche(true); sleep(1); antwort(403, ['error' => 'falsch']); }
        versuche(false);
        session_regenerate_id(true);
        $_SESSION['ok'] = true; $_SESSION['zeit'] = time();
        antwort(200, ['token' => token()]);

    case 'abmelden':
        $_SESSION = []; session_destroy();
        antwort(200);

    case 'passwort':
        if (!$post) antwort(405);
        pruefen();
        $d = json_body();
        $z = zugang();
        if (!$z || !password_verify((string)($d['alt'] ?? ''), $z['hash'])) { sleep(1); antwort(403, ['error' => 'falsch']); }
        passwort_speichern((string)($d['neu'] ?? ''));
        antwort(200);

    case 'daten':
        pruefen();
        $lies = function ($n, $leer) { $f = DATEN . "/$n.json"; return is_file($f) ? (json_decode(file_get_contents($f), true) ?? $leer) : $leer; };
        $fz = $lies('fahrzeuge', []);
        $in = fz_intern_lesen();
        // Umstellung: interne Felder, die noch in der öffentlichen Datei stehen, nach intern/ verschieben
        $alt = false;
        foreach ($fz as $x) if (is_array($x) && array_intersect(INTERNE_FELDER, array_keys($x))) { $alt = true; break; }
        if ($alt) {
            [$pub, $neu] = fz_trennen($fz);
            foreach ($neu as $id => $werte) $in[$id] = ($in[$id] ?? []) + $werte;
            if (!is_dir(INTERN . '/sicherung')) @mkdir(INTERN . '/sicherung', 0755, true);
            @copy(DATEN . '/fahrzeuge.json', INTERN . '/sicherung/fahrzeuge-' . date('Ymd-His') . '.json');
            schreiben(INTERN . '/fahrzeuge-intern.json', json_encode($in ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) . "\n");
            schreiben(DATEN . '/fahrzeuge.json', json_encode($pub, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) . "\n");
            $fz = $pub;
        }
        foreach ($fz as $i => $x) if (is_array($x) && isset($in[(string)($x['id'] ?? '')])) $fz[$i] = $x + $in[(string)$x['id']];
        antwort(200, ['fahrzeuge' => $fz, 'team' => $lies('team', []), 'site' => $lies('site', new stdClass())]);

    case 'speichern':
        if (!$post) antwort(405);
        pruefen();
        $d = json_body();
        $sicher = !is_dir(INTERN . '/sicherung') ? @mkdir(INTERN . '/sicherung', 0755, true) : true;
        foreach (['fahrzeuge' => 'array', 'team' => 'array', 'site' => 'object'] as $n => $typ) {
            if (!array_key_exists($n, $d)) continue;
            if (!is_array($d[$n])) antwort(400, ['error' => "format_$n"]);
            if ($n === 'fahrzeuge') {
                [$d[$n], $intern] = fz_trennen($d[$n]);
                $fi = INTERN . '/fahrzeuge-intern.json';
                if ($sicher && is_file($fi)) @copy($fi, INTERN . '/sicherung/intern-' . date('Ymd-His') . '.json');
                schreiben($fi, json_encode($intern ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) . "\n");
            }
            $json = json_encode($typ === 'object' && !$d[$n] ? new stdClass() : $d[$n], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
            if ($json === false || strlen($json) > 5 * 1024 * 1024) antwort(400, ['error' => "groesse_$n"]);
            $datei = DATEN . "/$n.json";
            if ($sicher && is_file($datei)) @copy($datei, INTERN . "/sicherung/$n-" . date('Ymd-His') . '.json');
            schreiben($datei, $json . "\n");
        }
        // alte Sicherungen aufräumen (die letzten 30 je Datei bleiben)
        foreach (['fahrzeuge', 'team', 'site', 'intern'] as $n) {
            $alt = glob(INTERN . "/sicherung/$n-*.json") ?: [];
            sort($alt);
            foreach (array_slice($alt, 0, max(0, count($alt) - 30)) as $f) @unlink($f);
        }
        aufraeumen();
        antwort(200);

    case 'hochladen':
        if (!$post) antwort(405);
        pruefen();
        $f = $_FILES['datei'] ?? null;
        if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) {
            antwort(400, ['error' => ($f['error'] ?? 0) === UPLOAD_ERR_INI_SIZE || ($f['error'] ?? 0) === UPLOAD_ERR_FORM_SIZE ? 'zu_gross' : 'upload']);
        }
        $typ = function_exists('mime_content_type') ? mime_content_type($f['tmp_name']) : '';
        $erlaubt = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'video/mp4' => 'mp4', 'video/webm' => 'webm', 'video/quicktime' => 'mov'];
        if (!isset($erlaubt[$typ])) antwort(400, ['error' => 'typ']);
        if (strpos($typ, 'image/') === 0 && !@getimagesize($f['tmp_name'])) antwort(400, ['error' => 'bild']);
        $ordner = UPLOADS . '/' . date('Y-m');
        if (!is_dir($ordner) && !mkdir($ordner, 0755, true)) antwort(500, ['error' => 'ordner']);
        $bereich = preg_replace('/[^a-z]/', '', (string)($_POST['bereich'] ?? 'bild')) ?: 'bild';
        $name = $bereich . '-' . date('d-His') . '-' . bin2hex(random_bytes(3)) . '.' . $erlaubt[$typ];
        if (!move_uploaded_file($f['tmp_name'], "$ordner/$name")) antwort(500, ['error' => 'verschieben']);
        @chmod("$ordner/$name", 0644);
        antwort(200, ['pfad' => 'assets/uploads/' . date('Y-m') . '/' . $name]);

    case 'holen':
        // Bild von einer Internet-Adresse laden (für „Bild kopieren“ aus anderen Seiten)
        if (!$post) antwort(405);
        pruefen();
        $url = (string)(json_body()['url'] ?? '');
        $teile = parse_url($url);
        if (!$teile || !in_array(strtolower($teile['scheme'] ?? ''), ['http', 'https'], true) || empty($teile['host'])) antwort(400, ['error' => 'adresse']);
        $ip = gethostbyname($teile['host']);
        if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) antwort(400, ['error' => 'adresse']);
        $ctx = stream_context_create(['http' => ['timeout' => 15, 'follow_location' => 0, 'header' => "User-Agent: Mozilla/5.0\r\nAccept: image/*\r\n"]]);
        $daten = @file_get_contents($url, false, $ctx, 0, 25 * 1024 * 1024);
        if ($daten === false || $daten === '') antwort(400, ['error' => 'laden']);
        $info = @getimagesizefromstring($daten);
        if (!$info || !in_array($info['mime'], ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], true)) antwort(400, ['error' => 'typ']);
        header('Content-Type: ' . $info['mime']);
        header('Cache-Control: no-store');
        echo $daten;
        exit;

    default:
        antwort(404, ['error' => 'aktion']);
}

// Hochgeladene Dateien löschen, die nirgends mehr verwendet werden (älter als 1 Tag)
function aufraeumen() {
    if (!is_dir(UPLOADS)) return;
    $text = '';
    foreach (['fahrzeuge', 'team', 'site'] as $n) $text .= @file_get_contents(DATEN . "/$n.json");
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(UPLOADS, FilesystemIterator::SKIP_DOTS));
    foreach ($it as $datei) {
        if (!$datei->isFile() || $datei->getMTime() > time() - 86400) continue;
        $rel = 'assets/uploads/' . str_replace('\\', '/', substr($datei->getPathname(), strlen(UPLOADS) + 1));
        if (strpos($text, $rel) === false) @unlink($datei->getPathname());
    }
}
