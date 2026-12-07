# User Story Mapping — mapa de historias

Lectura horizontal: recorrido de trabajo. Lectura vertical: incrementos. Fase 0 documenta y valida, las siguientes construyen. Historias y criterios: [historias_usuario.md](historias_usuario.md). IDs son de trazabilidad, nunca nombres de archivos.

| Corte | Acceder y configurar | Preparar catálogo | Recibir y controlar | Atender y vender | Cobrar y cerrar | Supervisar y operar |
|---|---|---|---|---|---|---|
| Base segura (fase 1) | HU-01, HU-02 | Modelo de datos | Ámbito de sucursal | — | — | HU-15, HU-16: seguridad y respaldo inicial |
| Catálogo e inventario (fase 2) | HU-02 | HU-03, HU-04 | HU-05, HU-06 | HU-07 consulta | — | Alertas de stock |
| Venta y caja (fase 3) | Permisos aprobados | Búsqueda | Descuento transaccional | HU-08, HU-09, HU-12 | HU-10, HU-11 | HU-13, HU-14 |
| Validación (fase 4) | Pruebas de roles | Inventario inicial piloto | Concurrencia | Circuito completo | Conciliación | HU-15/16, HU-17 preparación fiscal si se aprueba |
| Después de MVP | Configuraciones ampliadas | Excel si se aprueba | HU-18 traslados | Devoluciones parciales | HU-19 cuentas corrientes | HU-20 offline; HU-21 fiscal real tras autorización |

El MVP no es cada módulo aislado: es el corte integrado de fases 2–5, con alcance ratificado. Carga manual por tipo/variante y código de barras; no exigir registro de cada unidad. Lotes, roles configurables y precios por sucursal se deciden antes del diseño de datos, aunque se posponga su interfaz. Ver [decisiones](alcance_preliminar.md).
