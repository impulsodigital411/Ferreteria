---
scope: [AGENTS.md, ROUTER.md]
---

# Regla 23 — Escalones de ejecución

| Acción | Quién la hace |
|---|---|
| Leer, editar, compilar sintaxis (`node --check`, `php -l`) | El agente, siempre |
| Tests, migraciones, levantar servicios, `SELECT` de verificación | El usuario, con pedido explícito en ese momento |
| Escribir en la base, secretos o `.env`, dependencias nuevas, `push`/`pull`/`merge` | Nunca sin autorización expresa |

Si algo no compila, se corrige y se sigue: no se entrega código roto.

En este proyecto además:

- El working tree es compartido con el servo por `Z:`. Un cambio local ya está
  en el servo; actualizar desde `main` es otra cosa y se hace con el script.
- Los túneles ajenos no se tocan.
- `VERSION` se sube solo cuando el usuario avisa un merge en `main`.
- El merge a `main` requiere pedido explícito del dev; el agente no lo hace por
  iniciativa propia. Preferir fast-forward y avisar si hay divergencia.
