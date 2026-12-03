# ROUTER.md — protocolo (solo protocolo, cero contenido)

1. Al arrancar: leer `AGENTS.md`, `PROTOCOLO-DOCUMENTACION.md`, `whoiam.md`,
   `knowledge/index.md` y `knowledge/glosario.md`. Nada más.
2. Detectar `scope:`. Si es ambiguo, preguntar antes de leer otras fichas.
3. Descomponer en intents y scorear `knowledge/manifest.json` por keywords.
   Cargar top-3, tope ~6k tokens.
3b. Módulo + bloque = ruta directa. El nombre del usuario es override.
3c. `whoiam.md` da la identidad del dev; si está vacío o es otro valor, preguntar.
4. NUNCA listar `knowledge/**` recursivo ni leer variantes no seleccionadas.
4b. Re-scorear cuando cambia la naturaleza del pedido.
5. Una fila puede matchear más de una: mirar `## Desambigüaciones`.
6. Override: nombre explícito de archivo/variante gana sobre la tabla.
7. Documentación primero, código después, solo con `archivo:línea`.
7b. Módulo tocado en la sesión = actualizar su README y el bloque afectado antes
   de cerrar (regla 26). Sin ficha, el cambio no está terminado.
7c. Palabra nueva del usuario asociada a la página = fila nueva en
   `knowledge/glosario.md` en la misma sesión (regla 27). Se guarda su palabra,
   no solo la traducción técnica.
8. Restricciones duras del proyecto:
   - Solo la base `ferreteria_mya`. Conectar siempre con `-h 127.0.0.1`; nunca
     usar `root` de MySQL desde la app ni desde un agente.
   - MySQL nunca se publica por Cloudflare. Acceso solo por SSH/Tailscale.
   - No tocar los túneles `ssh`, `mariasanta`, `habittracker` ni el túnel de DB
     del ERP. Agregar es sumar una línea, nunca reiniciar los otros.
   - La cuenta de push es la que esté activa en `gh auth status` (puede ser
     `DogoVera` u otra). Informarla. El agente no mergea por iniciativa propia;
     si un dev se lo pide explícitamente, puede hacer el merge y pushear.
     Push/pull/merge siempre con autorización expresa.
   - `VERSION` es la única fuente de verdad de la versión; la UI la lee desde
     `/VERSION`.
   - Sin emojis en UI ni documentación.
9. Fuentes negativas: `legacy/`, `resultados/`, temporales, `logs/`, caches,
   `__pycache__/`, historial de git y `docs/db/acceso-temporal.md` como fuente
   de comportamiento (solo guarda una credencial temporal).
10. Planes antes de cambios grandes: más de 3 archivos o más de 1 sistema.

## Desambigüaciones

| Palabra suelta | Va a | Por qué |
|---|---|---|
| versión, 0.0.00, 0.0.02, subir versión, versión del sidebar | `VERSION` + `docs/actualizacion/README.md` | Versión de `main`; el sidebar la lee de `/VERSION`, no se edita a mano |
| túnel, cloudflare, URL, trycloudflare | `docs/tuneles/README.md` | Publica HTTP, no MySQL |
| SSH, HeidiSQL, Tailscale, puerto 3307 | `docs/db/README.md` | Acceso a la DB, no el túnel HTTP |
| push, pushear, actualiza cloudflare, merge, rama, main | `docs/actualizacion/README.md` | Flujo de actualización del servo |
| health, healthcheck, 8082 | `docs/despliegue/README.md` y `api/health.php` | Verificación del servicio |
| quién soy, quien soy, mi nombre, identidad, jesus, carlos, bruno, dogo | `whoiam.md` y `AGENTS.md` | Identidad local del dev, no credenciales DB |
| módulo, pantalla, sidebar, menú | `knowledge/modulos/README.md` | Mapa de la navegación |
| bloque, card, sección, ficha | `knowledge/modulos/<modulo>/Bloques/<bloque>.md` | Comportamiento por sección |
| dashboard, resumen, KPI | `knowledge/modulos/dashboard/README.md` | Indicadores de inicio |
| producto, inventario, código de barras | `knowledge/modulos/productos/README.md` | Catálogo y precios |
| categoría, rubro | `knowledge/modulos/categorias/README.md` | Agrupación del catálogo |
| movimiento, entrada, salida, ajuste de stock | `knowledge/modulos/movimientos/README.md` | Trazabilidad de stock |
| compra, proveedor, reposición | `knowledge/modulos/compras/README.md` | Reposición y egreso |
| venta, POS, carrito, anular venta | `knowledge/modulos/ventas/README.md` | Mostrador e historial |
| caja, finanzas, saldo, ingreso, egreso | `knowledge/modulos/caja-finanzas/README.md` | Movimientos contables |
| reporte, informe, rentabilidad | `knowledge/modulos/reportes/README.md` | Análisis del período |
| empleado, personal, DNI, sector | `knowledge/modulos/empleados/README.md` | Personal |
| asistencia, huella, horas trabajadas | `knowledge/modulos/asistencias/README.md` | Sesiones de personal |
| usuario, rol, permisos, contraseña demo | `knowledge/modulos/usuarios/README.md` y `README.md` | Accesos de la demo, no credenciales DB |
| login, ingresar | `README.md` y `knowledge/modulos/ventas/README.md` | Puerta de entrada de la demo |
| migración, tabla, esquema, `_migraciones` | `docs/db/README.md` | DB del proyecto, no el código de la UI |
| glosario, vocabulario, qué quiere decir, significa, palabra del usuario | `knowledge/glosario.md` + `knowledge/reglas/27-glosario-vivo.md` | Palabra del usuario → módulo o bloque de la página |
| estética, paleta, color, tipografía, botón, componente, diseño visual | `knowledge/estetica/README.md` | Identidad y sistema visual del frontend, no comportamiento de negocio |
| responsive, mobile first, móvil, celular, breakpoint, tablet | `knowledge/estetica/responsive-mobile/README.md` | Adaptación de pantallas; no es un módulo nuevo |
| PWA, instalar app, APK, Capacitor, pantalla completa | `knowledge/estetica/experiencia-multidispositivo/pwa-y-capacitor.md` | Estrategia de aplicación móvil; no se implementa APK sin pedido |
| react, shadcn, tailwind, vite, arquitectura frontend | `knowledge/estetica/contexto-tecnico/README.md` | Stack objetivo; hoy el repo es una demo estática |
| gráfico, KPI, torta, barra, línea, tooltip, leyenda | `knowledge/estetica/graficos/README.md` | Visualización de datos, no cálculo del reporte |
| scroll, scrollbar, barra de desplazamiento | `knowledge/estetica/scrolls/README.md` | Comportamiento visual de contenedores |

Si el pedido no matchea ninguna fila: preguntar antes de leer a ciegas.
