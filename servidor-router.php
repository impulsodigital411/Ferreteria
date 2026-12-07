<?php
// Puente temporal del servicio PHP. Solo permite las rutas públicas previstas.
$ruta = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
if ($ruta === '/' || $ruta === '/index.php') {
    require __DIR__ . '/index.php';
    return true;
}
if ($ruta === '/api/health.php') {
    require __DIR__ . '/api/health.php';
    return true;
}
if ($ruta === '/VERSION') {
    header('Content-Type: text/plain; charset=utf-8');
    readfile(__DIR__ . '/VERSION');
    return true;
}
http_response_code(404);
return true;
