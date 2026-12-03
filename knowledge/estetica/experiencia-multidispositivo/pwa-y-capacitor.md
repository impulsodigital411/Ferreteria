# PWA y preparación para APK

Estado: `objetivo` / `pendiente` de implementación. No se genera un APK en esta
etapa.

## 1. Objetivo

Que el ERP se comporte como una aplicación en el celular:

- Se pueda instalar desde el navegador.
- Tenga ícono en la pantalla de inicio.
- Se abra sin la barra del navegador cuando el sistema lo permita.
- funcione en pantalla completa.
- Mantenga una experiencia aceptable con conexión lenta.

Y que la arquitectura permita, más adelante, empaquetar el mismo frontend con
Capacitor sin reescribirlo.

## 2. PWA

### Manifest

```json
{
  "name": "Ferretería MyA",
  "short_name": "Ferretería",
  "description": "Gestión de ventas, stock y caja",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#FFFFFF",
  "theme_color": "#131311",
  "lang": "es",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

Reglas:

- `theme_color` es el negro de marca `#131311`.
- `background_color` es blanco `#FFFFFF`.
- Los íconos usan el logo sobre fondo sólido, con margen de seguridad del 20 %
  para el maskable.
- Se incluyen 192 y 512 px como mínimo.
- El manifest se enlaza desde el HTML.
- No se usan íconos con transparencia para el maskable.

### Service worker

- Estrategia inicial: cachear el shell de la app (HTML, JS, CSS, fuentes,
  íconos).
- Los datos de la API usan red primero y caché solo como respaldo de lectura.
- No se cachean respuestas autenticadas sensibles.
- Al publicar una versión nueva, se invalida el caché anterior.
- Se muestra un aviso "Nueva versión disponible" con acción "Actualizar".
- El service worker no se registra en desarrollo local para no confundir
  pruebas.

### Instalación

- Se escucha `beforeinstallprompt` y se muestra un botón "Instalar app" cuando
  está disponible.
- No se muestra el prompt automáticamente al entrar.
- En iOS se muestra una instrucción: "Compartir > Agregar a pantalla de inicio".
- La instalación es opcional; la app funciona igual en el navegador.

### Pantalla completa y safe areas

- `display: standalone`.
- Se respetan `env(safe-area-inset-top)` y `env(safe-area-inset-bottom)`.
- La barra inferior de navegación no queda debajo de la barra de gestos.
- El fondo del área segura coincide con el de la barra superior o inferior.

### Metadatos iOS

```html
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Ferretería">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
```

## 3. Compatibilidad

| Plataforma | Navegador | Instalación | Pantalla completa |
|---|---|---|---|
| Android | Chrome | Sí | Sí |
| Android | Samsung Internet | Sí | Sí |
| iOS | Safari | Sí, desde Compartir | Sí con limitaciones |
| iOS | Chrome/Firefox | No | Limitada |
| Escritorio | Chrome/Edge | Sí | Ventana propia |

Se prueba en Android y en iOS reales antes de declarar la PWA terminada.

## 4. Preparación para Capacitor

No se implementa todavía. La arquitectura debe quedar lista.

### Reglas de arquitectura

1. **Frontend desacoplado del backend.** Todo pasa por una API HTTP con URL base
   configurable (`VITE_API_URL`). No se usan rutas relativas rígidas ni
   `window.location.origin` para la API.
2. **Sin dependencia del DOM del navegador para funciones críticas.** Evitar APIs
   que no existan en un WebView; encapsularlas en un módulo (`platform/`).
3. **Sin secretos en el cliente.** La autenticación usa tokens/cookies gestionados
   por la API.
4. **Build estático.** `npm run build` genera archivos que Capacitor puede
   empaquetar en `dist/`.
5. **Navegación compatible.** Rutas con hash o historial manejado por el router;
   el botón físico de Android debe mapear a "atrás".
6. **Permisos encapsulados.** Cámara, archivos y notificaciones se acceden por una
   capa que en web usa la API del navegador y en Capacitor usa el plugin.
7. **Sin iframes ni popups** para flujos críticos.
8. **Tamaño de bundle controlado.** La app móvil no debe cargar librerías de
   escritorio innecesarias.

### Pasos futuros, cuando se autorice

1. Crear el proyecto React con build de producción.
2. Instalar Capacitor y agregar la plataforma Android.
3. Configurar `server.url` solo para desarrollo; en producción usar archivos
   locales.
4. Reemplazar la capa `platform/` por plugins de Capacitor.
5. Generar el APK/AAB y firmarlo.
6. Probar en dispositivos reales.

### Lo que no se hace ahora

- No se genera APK.
- No se agrega Capacitor como dependencia.
- No se modifica el acceso por Cloudflare.
- No se duplica la app en dos proyectos.

## 5. Criterios de aceptación

- [ ] El manifest y los íconos están definidos.
- [ ] El service worker no cachea datos sensibles.
- [ ] La app se instala en Android y se abre en modo standalone.
- [ ] Las safe areas se respetan.
- [ ] La URL de la API es configurable.
- [ ] La lógica de plataforma está encapsulada.
- [ ] No hay dependencias de navegador que impidan Capacitor.
