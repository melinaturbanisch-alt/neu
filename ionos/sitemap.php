<?php
// Sitemap für Google: feste Seiten + aktuelle Fahrzeuge (ohne Beispiele und verkaufte)
header('Content-Type: application/xml; charset=utf-8');
$basis = 'https://sanisa-baumaschinen.de';
$urls = ['/', '/fahrzeuge', '/leistungen', '/ueber-uns', '/kontakt'];
$daten = json_decode(@file_get_contents(__DIR__ . '/data/fahrzeuge.json'), true) ?: [];
if (isset($daten['fahrzeuge'])) $daten = $daten['fahrzeuge'];
foreach ($daten as $v) {
    if (empty($v['id']) || !empty($v['beispiel']) || ($v['status'] ?? '') === 'verkauft') continue;
    $urls[] = '/fahrzeug?id=' . rawurlencode($v['id']);
}
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
foreach ($urls as $u) echo '  <url><loc>' . htmlspecialchars($basis . $u, ENT_XML1) . "</loc></url>\n";
echo "</urlset>\n";
