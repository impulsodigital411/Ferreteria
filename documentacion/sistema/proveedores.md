# Proveedores e historial de ingresos

`aplicacion/servidor/src/modulos/proveedores/` implementa la ficha de proveedores y la consulta de sus ingresos usando las tablas `proveedores`, `compras` y `detalle_compra`, el motor de [permisos](permisos.md) y la [auditoría transaccional](auditoria.md). Las rutas requieren cookie vigente y la [protección CSRF](autenticacion.md#protección-de-acceso). Los identificadores son cadenas decimales positivas.

## Administración de proveedores

| Ruta | Permiso | Entrada | Respuesta |
|---|---|---|---|
| `GET /api/v1/proveedores` | `proveedores.editar` | `busqueda` por nombre, identificador comercial o contacto; `activo` como `true` o `false`; `pagina`; `limite` | 200 con `proveedores`, `pagina`, `limite` y `total`. |
| `POST /api/v1/proveedores` | `proveedores.editar` | `nombre` obligatorio; `identificadorComercial` y `contacto` opcionales | 201 con el proveedor creado y cabecera `Location`. |
| `GET /api/v1/proveedores/:id` | `proveedores.editar` | ID de proveedor | 200 con sus datos. |
| `PATCH /api/v1/proveedores/:id` | `proveedores.editar` | Al menos uno de `nombre`, `identificadorComercial`, `contacto` o `activo` | 200 con los datos actualizados. |
| `DELETE /api/v1/proveedores/:id` | `proveedores.editar` | ID de proveedor | 204. Desactiva el proveedor y conserva su fila. |

La representación incluye `id`, `nombre`, `identificadorComercial`, `contacto` y `activo`. Los textos se recortan y admiten hasta 160 caracteres para el nombre, 64 para el identificador comercial y 190 para el contacto. Para quitar un dato opcional se envía `null`. El listado usa página 1, 20 filas por defecto y 100 como máximo, y se ordena por nombre e ID.

El identificador comercial es único cuando está presente, incluso entre proveedores inactivos. La base aplica la unicidad y la API responde 409 ante duplicados. Varios proveedores pueden no tener identificador comercial. La baja es lógica y conserva los ingresos y vínculos históricos. Las altas, ediciones y desactivaciones registran un evento `proveedores.editar` de entidad `proveedor` con los nombres de los campos modificados, sin guardar valores libres ni contactos.

## Historial de ingresos

| Ruta | Permiso | Entrada | Respuesta |
|---|---|---|---|
| `GET /api/v1/proveedores/:id/ingresos` | `compras.consultar` | `desde` y `hasta` opcionales; `pagina`; `limite` | 200 con `sucursalId`, `ingresos`, `pagina`, `limite` y `total`. |

El historial usa la sucursal activa de la sesión y exige acceso vigente a ella según `compras.consultar`. Un proveedor inexistente devuelve 404. Un proveedor inactivo conserva su historial consultable. Los ingresos se ordenan por fecha de recepción y ID descendentes.

Cada ingreso incluye `id`, `sucursalId`, `origen` (`compra` o `carga_inicial`), `referencia`, `recibidaEn`, `registradaEn`, el `usuario` que lo registró y `cantidadLineas`. Cuando la cuenta también tiene `costos.consultar`, cada ingreso agrega `importeTotal` como suma de los importes de `detalle_compra`; sin esa concesión el campo se omite. El permiso de costos conserva la precedencia individual y del perfil.

Las fechas se interpretan en UTC. `desde` y `hasta` admiten una fecha `AAAA-MM-DD`, que abarca el día completo, o un instante ISO UTC `AAAA-MM-DDTHH:mm:ssZ` con hasta seis decimales. Ambos extremos son inclusivos, el rango invertido devuelve 400 y la respuesta usa el formato UTC con microsegundos. El historial no implementa deuda, vencimientos ni pagos a proveedores.

## Interfaz

`aplicacion/interfaz/src/modulos/proveedores/Proveedores.tsx` muestra el listado con búsqueda, filtro de estado y paginación; permite alta, edición, desactivación y reactivación con confirmación, y abre el historial de ingresos filtrado por fechas con paginación. El alta y la edición envían cadenas vacías como `null` para los campos opcionales y los conflictos de identificador comercial se presentan con mensaje específico. El historial solo muestra la columna de importes cuando la respuesta incluye `importeTotal`. La sección y las acciones de administración se muestran con la capacidad `proveedores`; el historial requiere `compras`. Una ruta directa sin capacidad presenta acceso restringido y la API revalida con 403. La dependencia pendiente es la API de productos, que afecta a la selección asistida de artículos en compras, no a esta ficha.

## Errores y pruebas

La API devuelve 400 por parámetros, fechas, paginación o campos inválidos; 401 por sesión inválida; 403 por falta de permiso de proveedores o compras; 404 por proveedor inexistente; y 409 por identificador comercial duplicado. [Formato de errores](api.md#rutas-de-salud).

En MariaDB 10.4.32 aislada aprobaron tres pruebas del módulo. Cubren permisos, alta, consulta, edición, baja lógica, unicidad, búsqueda, filtros, paginación, auditoría transaccional y reversión ante fallo de auditoría. El historial se verificó por proveedor, sucursal activa, rango de fechas, paginación y ocultamiento o inclusión de importes según `costos.consultar`. El 21/12/2026 `npm run compilar:servidor` compiló sin errores y `npm run pruebas:servidor` aprobó las 83 pruebas del servidor, incluidas las de compras y lotes. El 23/12/2026 `npm run compilar` de la interfaz compiló y Playwright aprobó el alta, edición, baja lógica, reactivación e historial de ingresos de la ficha. El 25/12/2026 Playwright aprobó el recorrido limitado de proveedores: verificó la ocultación del historial sin `compras.consultar`, la ausencia de importes sin `costos.consultar` y la restricción de Compras a sus permisos; la suite completa aprobó 9 recorridos. [Evidencia en proveedores.test.ts](../../aplicacion/servidor/src/modulos/proveedores/proveedores.test.ts) y [recorrido de interfaz](../../aplicacion/interfaz/pruebas-extremo-a-extremo/administracion.spec.ts).
