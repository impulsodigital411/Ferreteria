# Contexto técnico

Estado: `actual`.

## Stack vigente

| Capa | Estado | Evidencia |
|---|---|---|
| Frontend | React 19 + TypeScript + Vite | `aplicacion/interfaz/src/**` |
| Estilos | Tailwind CSS + estilos propios + tokens | `aplicacion/interfaz/src/tema.css`, `aplicacion/interfaz/src/estilos.css` |
| Componentes | Base estilo shadcn/ui adaptada | `aplicacion/interfaz/src/componentes/**` |
| Backend | Node.js + Fastify + TypeScript | `aplicacion/servidor/src/**` |
| API | JSON bajo `/api/v1` | `aplicacion/servidor/src/servidor.ts` |
| Base de datos | MariaDB 10.4, solo `ferreteria_mya` | `database/schema.sql`, `documentacion/sistema/base_datos.md` |
| Puente legado | PHP conservado hasta transición autorizada | `index.php`, `servidor-router.php`, `api/health.php` |
| Versión | `VERSION` en raíz; salud expone `version` y `commit` | `VERSION`, `aplicacion/servidor/src/rutas/ruta-salud.ts` |

## Arquitectura

```
Navegador
  React SPA (Vite)
    -> fetch JSON /api/v1/*
Fastify (Node.js)
    -> pool MariaDB
MariaDB ferreteria_mya
```

Reglas:
- El frontend no accede a MySQL.
- El servidor valida permisos y sucursal.
- Sesión por cookie HttpOnly; mutaciones con cabecera CSRF.
- Secretos fuera de Git.

## Ejecución local

```sh
npm install
npm run desarrollo:servidor
npm run desarrollo:interfaz
```

Compilar/pruebas:
```sh
npm run compilar
npm run pruebas
```

## Versión visible

- Fuente: archivo `VERSION` (o `FERRETERIA_VERSION`).
- Commit: `FERRETERIA_COMMIT` (corto, 7 chars) o vacío.
- La interfaz muestra `VERSION - commit` en el sidebar cuando hay datos.
