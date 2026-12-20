# Autenticación y sesiones

El módulo `aplicacion/servidor/src/modulos/acceso/` implementa el inicio y cierre de sesión de HU-01. `rutas-acceso.ts` valida las solicitudes y gestiona la cookie, `sesiones.ts` comprueba identidad y sucursal y opera sobre MariaDB, y `contrasenas.ts` deriva y verifica las huellas de contraseña. El módulo reutiliza el pool, las transacciones y el formato de errores de la [API](api.md#acceso).

## Contrato HTTP

| Método y ruta | Entrada | Resultado |
|---|---|---|
| `POST /api/v1/acceso/login` | JSON con `nombreUsuario`, `contrasena` y `sucursalId` opcional. Los identificadores de sucursal son cadenas decimales. | HTTP 200 con la identidad y la cookie de sesión. Si hay una sola asignación activa, se usa esa sucursal al omitir `sucursalId`. Con varias, la omisión produce 409 con las sucursales elegibles. Una sede ajena, inactiva o revocada produce 403. Una credencial incorrecta o una cuenta o perfil inactivos producen 401 genérico. |
| `GET /api/v1/acceso/sesion` | Cookie de sesión. | HTTP 200 con la identidad actual y renovación de la vigencia por actividad. HTTP 401 si falta una sesión válida. |
| `GET /api/v1/acceso/contexto` | Cookie de sesión. | HTTP 200 con los mismos campos que `/sesion` y `capacidades` calculadas para esa identidad y su sede activa. HTTP 401 si falta una sesión válida. |
| `POST /api/v1/acceso/logout` | Cookie de sesión cuando existe. | HTTP 204 después de revocar el token presentado y borrar la cookie. Repetir el cierre con un token ya revocado devuelve el mismo estado. |

El cuerpo de éxito incluye `ok`, `usuario` (`id`, `nombreUsuario`, `nombre`), `perfil` (`id`, `codigo`, `nombre`) y `sucursalActiva` (`id`, `codigo`, `nombre`). Los IDs se devuelven como cadenas para conservar el rango de `BIGINT UNSIGNED`. Las respuestas de acceso incluyen `Cache-Control: no-store`.

El 409 de inicio de sesión agrega `sucursales` al cuerpo de error, con `id`, `codigo` y `nombre` por sede. La API las devuelve después de comprobar las credenciales y solo incluye asignaciones vigentes a sedes activas. En ese paso la API todavía no emite una cookie. El cliente repite el POST con las credenciales y la sede elegida, y el servidor revalida la asignación al crear la sesión.

## Protección de acceso

- Las contraseñas se verifican con `scrypt` asíncrono de Node.js. El formato versionado `scrypt$1` usa una sal aleatoria de 16 bytes, una huella de 32 bytes y parámetros `N=32768`, `r=8`, `p=3`. Se ejecuta la derivación también para cuentas desconocidas y se comparan huellas de longitud fija con `timingSafeEqual`. [Almacenamiento de contraseñas en OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
- Cada inicio genera un token aleatorio de 32 bytes. La cookie `ferreteria_sesion` usa `HttpOnly`, `SameSite=Strict`, `Path=/api/v1` y el host de la API. Se agrega `Secure` en HTTPS o cuando la configuración indica una terminación HTTPS mediante proxy. Solo se guarda la huella binaria SHA-256 del token en MariaDB. Los registros HTTP contienen el ID de la solicitud, método y estado. [Gestión de sesiones en OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
- Enviar `X-Proteccion-CSRF: 1` en las rutas de acceso. Los POST exigen que `Origin` coincida con `ORIGEN_INTERFAZ`. Los GET también aceptan peticiones que carecen de `Origin`, como las del mismo origen, y exigen la cabecera de protección en todos los casos. CORS con credenciales autoriza exclusivamente el origen configurado. Un cliente web de otro origen autorizado usa `credentials: 'include'`. La cabecera es un marcador de protección y su valor es público. [Protección CSRF para API en OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html#employing-custom-request-headers-for-ajaxapi).
- El login admite hasta 10 intentos por IP en cada ventana de cinco minutos del proceso y dos verificaciones simultáneas. Cuando se alcanza un límite, devuelve 429 con `Retry-After`. Se usa la IP observada por Fastify. Un proxy que comparta la IP de varios clientes agrupa sus intentos hasta que se acuerde la configuración de confianza del proxy.

## Persistencia y vigencia

Cada token corresponde a una fila independiente de `sesiones`. Un nuevo ingreso con una cookie anterior revoca esa fila en la misma transacción que crea la nueva. El cierre revoca la sesión presentada y conserva el historial. Para reconocer una sesión se verifica su vigencia, revocación, usuario activo, perfil activo, sucursal activa y asignación actual. La asignación debe remontarse a `sucursal_activa_desde`, o a `creada_en` cuando la sesión sigue en su sede inicial. El [cambio de sede](sucursales.md#asignaciones-y-sucursal-activa) conserva la cookie y el plazo absoluto. Las desactivaciones, cambios de credenciales y retiros de asignaciones revocan las sesiones afectadas.

`creada_en` fija el inicio del límite absoluto. `expira_en` fija el plazo de inactividad y se actualiza bajo bloqueo de fila al valor menor entre el límite absoluto y el nuevo plazo por actividad. Los vencimientos y la revocación usan el reloj UTC de MariaDB. [Tablas de acceso](base_datos.md#asignaciones-y-sesiones).

| Variable | Valor inicial propuesto | Aplicación |
|---|---:|---|
| `ACCESO_DURACION_MAXIMA_MINUTOS` | 720 | Duración máxima desde el ingreso. Admite de 1 a 720 minutos. |
| `ACCESO_INACTIVIDAD_MINUTOS` | 30 | Ventana de actividad. Admite de 1 a 30 minutos y queda acotada por la duración absoluta. |
| `ACCESO_COOKIE_SEGURA` | `false` | Usar `true` si un proxy autorizado termina HTTPS. También se activa para un `ORIGEN_INTERFAZ` HTTPS o una conexión HTTPS directa. |

Definir los ajustes en el entorno o en el `.env` del workspace del servidor. Las credenciales de MariaDB se cargan con la [configuración de la API](api.md#conexión-y-configuración). El alta de cuentas y la carga de huellas en una base compartida pertenecen a una intervención autorizada aparte.

## Pruebas locales

La suite levanta una MariaDB temporal en `127.0.0.1` con puerto y directorio de datos propios, carga el esquema versionado, crea datos ficticios y usa una cuenta de aplicación con escritura limitada a `sesiones`. Al finalizar, detiene esa instancia y retira su directorio temporal. En Windows con MariaDB de XAMPP, indicar la carpeta de binarios para habilitar las pruebas de integración.

```powershell
$env:FERRETERIA_PRUEBAS_MARIADB_BIN = 'F:\xampp\mysql\bin'
npm.cmd run pruebas
npm.cmd run compilar
```

El 15/12/2026 la compilación y las pruebas aprobaron en Node.js 24.12.0 y MariaDB local 10.4.32. Se ejecutaron 42 casos del servidor, incluidos 22 del módulo de acceso, y una prueba de la interfaz. La suite de acceso verificó credenciales válidas e inválidas, perfiles y sucursales inactivos, asignaciones, independencia entre dispositivos, revocación, rotación, vencimiento por inactividad y absoluto, renovación concurrente con el cierre, controles CSRF y CORS y el límite de intentos. La prueba con MariaDB indisponible comprobó HTTP 503 en el ingreso.
