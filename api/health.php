<?php
// Prueba minima de comunicacion entre la app y la DB del proyecto.
header('Content-Type: application/json; charset=utf-8');

$host = getenv('FERRETERIA_DB_HOST') ?: '127.0.0.1';
$port = getenv('FERRETERIA_DB_PORT') ?: '3306';
$name = getenv('FERRETERIA_DB_NAME') ?: 'ferreteria_mya';
$user = getenv('FERRETERIA_DB_USER') ?: '';
$pass = getenv('FERRETERIA_DB_PASS') ?: '';

try {
    $pdo = new PDO(
        "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4",
        $user,
        $pass,
        array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION)
    );
    $fila = $pdo->query('SELECT DATABASE() AS base')->fetch(PDO::FETCH_ASSOC);
    $archivoVersion = dirname(__DIR__) . '/VERSION';
    $version = is_file($archivoVersion) ? trim(file_get_contents($archivoVersion)) : '0.0.00';
    echo json_encode(array('ok' => true, 'base' => $fila['base'], 'version' => $version));
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(array('ok' => false, 'error' => 'No se pudo conectar a la base del proyecto'));
}
