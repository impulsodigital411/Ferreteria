<?php
// Router del servidor embebido de PHP: sirve archivos publicos y oculta los internos.

$root = realpath(__DIR__);
$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$uri = rawurldecode($uri ?: '/');
$path = realpath($root . $uri);

if ($path === false || (strpos($path, $root . DIRECTORY_SEPARATOR) !== 0 && $path !== $root)) {
    http_response_code(404);
    return true;
}

$rel = str_replace('\\', '/', ltrim(substr($path, strlen($root)), '/'));
$primero = explode('/', $rel)[0];
$bloqueados = array('.git', 'app', 'database', 'docs', 'scripts', 'tests');
$oculto = preg_match('/(^|\/)\.[^\/]+/', $rel) === 1;
$contextoLocal = $rel === 'contexto-nueva-app.md';

if ($rel !== '' && ($oculto || $contextoLocal || in_array($primero, $bloqueados, true))) {
    http_response_code(404);
    return true;
}

if (is_dir($path) || is_file($path)) {
    return false;
}

http_response_code(404);
return true;
