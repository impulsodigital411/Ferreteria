<?php
// Puente temporal de MariaDB: entorno del servidor o configuración local privada.
function configuracion_base(): array
{
    $claves = ['FERRETERIA_DB_HOST', 'FERRETERIA_DB_PORT', 'FERRETERIA_DB_NAME',
        'FERRETERIA_DB_USER', 'FERRETERIA_DB_PASS'];
    $valores = [];
    foreach ($claves as $clave) {
        $valor = getenv($clave);
        if ($valor !== false) {
            $valores[$clave] = $valor;
        }
    }

    // No mezclar credenciales locales con las del proceso del servidor.
    $local = !array_key_exists('FERRETERIA_DB_USER', $valores)
        && !array_key_exists('FERRETERIA_DB_PASS', $valores);
    $archivo = dirname(__DIR__) . '/.env.local';
    if ($local && is_file($archivo)) {
        $lineas = file($archivo, FILE_IGNORE_NEW_LINES);
        if ($lineas === false) {
            throw new RuntimeException('No se pudo leer .env.local');
        }
        $valores = [];
        foreach ($lineas as $indice => $linea) {
            if ($indice === 0) {
                $linea = preg_replace('/^\xEF\xBB\xBF/', '', $linea);
            }
            if (trim($linea) === '' || strpos(ltrim($linea), '#') === 0) {
                continue;
            }
            $partes = explode('=', $linea, 2);
            $clave = trim($partes[0]);
            if (count($partes) !== 2 || !in_array($clave, $claves, true)
                || array_key_exists($clave, $valores)) {
                throw new RuntimeException('Configuración inválida en .env.local (línea ' . ($indice + 1) . ')');
            }
            // Valor literal: no interpretar comillas, #, $, ; ni otros caracteres.
            $valores[$clave] = $partes[1];
        }
        $puertoPredeterminado = '3307';
    } else {
        $puertoPredeterminado = '3306';
    }

    $host = trim($valores['FERRETERIA_DB_HOST'] ?? '127.0.0.1');
    $puerto = trim($valores['FERRETERIA_DB_PORT'] ?? $puertoPredeterminado);
    $base = trim($valores['FERRETERIA_DB_NAME'] ?? 'ferreteria_mya');
    $usuario = trim($valores['FERRETERIA_DB_USER'] ?? '');
    $contrasena = $valores['FERRETERIA_DB_PASS'] ?? '';
    if ($base !== 'ferreteria_mya') {
        throw new RuntimeException('Base no autorizada: debe ser ferreteria_mya');
    }
    if ($usuario === '' || $contrasena === '') {
        throw new RuntimeException('Faltan FERRETERIA_DB_USER o FERRETERIA_DB_PASS: cargue el entorno privado o .env.local');
    }
    if ($host === '' || preg_match('/[;\x00-\x20]/', $host) || !ctype_digit($puerto)
        || (int) $puerto < 1 || (int) $puerto > 65535) {
        throw new RuntimeException('Host o puerto de MariaDB inválido');
    }
    return [$host, $puerto, $base, $usuario, $contrasena];
}

function conectar_base(): PDO
{
    [$host, $puerto, $base, $usuario, $contrasena] = configuracion_base();
    if (!in_array('mysql', PDO::getAvailableDrivers(), true)) {
        throw new RuntimeException('Falta el controlador PHP pdo_mysql');
    }
    return new PDO(
        "mysql:host={$host};port={$puerto};dbname={$base};charset=utf8mb4",
        $usuario,
        $contrasena,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );
}
