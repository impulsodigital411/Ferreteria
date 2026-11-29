# Plan: adoptar el protocolo de documentación modular

Estado: aprobado y ejecutado el 2026-11-28. Ajustado el mismo día a petición del usuario: una carpeta por módulo y un `.md` por bloque dentro de `Bloques/`. Verificado: `node --check app.js` sin errores, `php -l` sin errores, `manifest.json` válido (18 entradas), rutas internas 404, `/VERSION` y `/api/health.php` 200 desde el antiX.

## Alcance

Más de 3 archivos y más de 1 sistema (documentación, router HTTP y frontend). Se documenta primero y se toca código después.

## Pasos

1. Copiar `PROTOCOLO-DOCUMENTACION.md` a la raíz del repo.
2. Crear `ROUTER.md` con protocolo puro y las restricciones duras del proyecto.
3. Crear `knowledge/index.md`, `glosario.md`, `manifest.json`,
   `CHANGELOG-knowledge.md`, `reglas/22`, `reglas/23`, `reglas/25`,
   `frontend/rules.md` y `modulos/README.md`.
4. Reutilizar `docs/db`, `docs/despliegue`, `docs/tuneles` y `docs/actualizacion`
   como fuente de verdad; no duplicar su contenido dentro de `knowledge/`.
5. Mapear los 11 `data-section` de `index.html:63-103` en `modulos/README.md`.
   Documentar los 11 módulos en carpetas directas, con `README.md`,
   `Agent-base.md` y una ficha por bloque en `Bloques/` (34 fichas). Sin niveles
   de grupo.
6. Corregir `README.md` con las credenciales vigentes en `app.js:43-44`.
7. Actualizar `servidor-router.php:16` para no publicar `knowledge/`, `plans/`,
   `ROUTER.md` ni `PROTOCOLO-DOCUMENTACION.md`. Verificar 404 con curl.
8. Alinear la versión de la UI (`index.html:114`) con `VERSION`: la UI la lee
   desde `/VERSION`, sin número fijo duplicado.
9. Actualizar `AGENTS.md` con el orden de arranque del protocolo.
10. Cerrar: keywords nuevas en `manifest.json` e `index.md`, línea en el
    CHANGELOG. No pushear sin autorización expresa.

## Evidencia usada

- `index.html:62-106` — navegación vigente (11 secciones).
- `app.js:43-44` — credenciales reales de la demo.
- `index.html:114` — versión fija que contradice `VERSION`.
- `servidor-router.php:14-23` — lista actual de rutas bloqueadas.
