<?php
// Contrato existente: comprobación de conexión real, sin modificar datos.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
require_once dirname(__DIR__) . '/infraestructura/conexion_base.php';
try {
    $pdo = conectar_base();
    $fila = $pdo->query('SELECT DATABASE() AS base')->fetch(PDO::FETCH_ASSOC);
    if (($fila['base'] ?? '') !== 'ferreteria_mya') {
        throw new RuntimeException('Base no autorizada');
    }
    $archivoVersion = dirname(__DIR__) . '/VERSION';
    $version = is_file($archivoVersion) ? trim(file_get_contents($archivoVersion)) : '0.0.00';
    echo json_encode(array('ok' => true, 'base' => $fila['base'], 'version' => $version));
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(array('ok' => false, 'error' => 'No se pudo conectar a la base del proyecto'));
}
