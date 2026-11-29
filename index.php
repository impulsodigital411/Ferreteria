<?php
// El run del servicio espera index.php; la app en si sigue siendo index.html.
header('Content-Type: text/html; charset=utf-8');
readfile(__DIR__ . '/index.html');
