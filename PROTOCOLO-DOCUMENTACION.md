# Protocolo de documentación modular (portable)

Este archivo define cómo se documenta este proyecto. No es una sugerencia: es la
estructura y la metodología de trabajo. Se aplica desde el día uno y se mantiene
viva en cada sesión.

## Cómo activarlo

Copiar este archivo al proyecto nuevo (por ejemplo `docs/PROTOCOLO-DOCUMENTACION.md`)
y decirle al agente:

> Desde ahora la estructura y metodología de documentación funciona así:
> [adjuntar este archivo]

Si el proyecto no tiene sidebar, se usa el equivalente (menú, rutas, pantallas).
La idea que se conserva es siempre la misma: **una pantalla = un módulo, una
sección de esa pantalla = un bloque**.

## 1. Principios

1. No perder información.
2. Reutilizar antes de crear.
3. No duplicar.
4. Documentación primero, código después. El código se abre solo para verificar
   un punto puntual con `archivo:línea`.
5. Una sola fuente de verdad. Quedan prohibidos los documentos paralelos
   `FIX`, `V2`, `NUEVO`, `CORREGIDO`. Un cambio actualiza el archivo original.
6. Si la documentación y el código contradicen, gana el código y se corrige la
   documentación.
7. Ninguna tarea termina sin cerrar el enrutamiento (ver §7).
8. No declarar nada funcionando sin evidencia.
9. Cambio de más de 3 archivos o de más de 1 sistema: plan antes de tocar código.

## 2. Mapa de la red

| Archivo | Rol | Cuándo se lee |
|---|---|---|
| `AGENTS.md` | Reglas globales del proyecto, restricciones duras | Siempre, al arrancar |
| `PROTOCOLO-DOCUMENTACION.md` | Este archivo | Siempre, al arrancar |
| `ROUTER.md` | Protocolo puro, cero contenido. Decide por dónde entrar | Siempre, al arrancar |
| `knowledge/index.md` | Tabla de dominios: scope, keywords, punto de entrada | Siempre, al arrancar |
| `knowledge/glosario.md` | Vocabulario del usuario y del proyecto | Siempre, al arrancar |
| `knowledge/manifest.json` | Keywords que scorean y bajan al archivo exacto | Al descomponer el pedido |
| `knowledge/reglas/*.md` | Reglas transversales (doc primero, escalones, cierre) | Según la regla |
| `knowledge/modulos/README.md` | Mapa de módulos del sidebar y su estado | Preguntas de "cómo funciona esta pantalla" |
| `<modulo>/README.md` | Qué hace el módulo y tabla de bloques | Ruta directa |
| `<modulo>/Agent-base.md` | Contrato común del módulo (opcional) | Antes del bloque |
| `<modulo>/Bloques/<bloque>.md` | Ficha de comportamiento de un bloque | Ruta directa |
| `knowledge/CHANGELOG-knowledge.md` | Historial de cambios de la documentación | Al cerrar tareas |
| `plans/` | Planes de cambios grandes | Antes de tocar código |

## 3. Arranque obligatorio de toda sesión

En este orden, sin saltear:

1. Leer `AGENTS.md`, este protocolo, `knowledge/index.md` y
   `knowledge/glosario.md`. Nada más.
2. Detectar el `scope` del pedido. Si es ambiguo, preguntar antes de leer nada más.
3. Descomponer el pedido en intents del tipo `[botón] + [modal] + [acción]`.
4. Scorar `knowledge/manifest.json` con las keywords de esos intents. Cargar como
   máximo el top-3, con tope de ~6k tokens.
5. Si el usuario nombra módulo y bloque, es **override**: no se scorea nada. Se va
   directo al `README.md` del módulo, a su `Agent-base.md` si existe, y al
   `Bloques/<bloque>.md` correspondiente. Si el bloque no está en la tabla, se
   pregunta. Nunca se adivina.
6. Si una palabra matchea varias filas, se resuelve con la tabla de
   desambigüaciones de `ROUTER.md` antes de cargar nada.
7. Con el dominio localizado, se lee el `rules.md` de ese dominio para ubicar la
   sección y solo la ficha afectada. Nunca el dominio entero.
8. Prohibido listar `knowledge/**` de forma recursiva y leer variantes no
   seleccionadas.
9. El enrutamiento se re-scorea cada vez que cambia la naturaleza del pedido, no
   solo al arrancar. Un pedido que empieza en backend y pasa a "se ve mal"
   tiene que cargar la documentación visual antes de tocar la presentación.
10. Fuentes negativas: `legacy/`, `resultados/`, temporales, `logs/`, caches,
    `__pycache__/` y el historial de git. No son fuente de comportamiento vigente.

## 4. Estructura de carpetas

```
<raiz>/
  AGENTS.md
  ROUTER.md
  plans/
  knowledge/
    index.md
    glosario.md
    manifest.json
    CHANGELOG-knowledge.md
    reglas/
      22-documentacion-primero.md
      23-escalones-de-ejecucion.md
      25-mantener-el-enrutamiento.md
    frontend/
    modulos/
      README.md
      AGENT-BASE.md
      <grupo>/<modulo>/README.md
      <grupo>/<modulo>/Agent-base.md
      <grupo>/<modulo>/Bloques/<bloque>.md
      fuera-del-sidebar/README.md
```

Los números de las reglas son solo orden: se pueden renombrar, pero no se
eliminan las tres funciones (doc primero, escalones, mantener el enrutamiento).

## 5. Módulos del sidebar

- Un **módulo** es un ítem del sidebar. Cada ítem es una página.
- Cada página tiene **bloques**: cards, paneles o secciones con título.
- La fuente de verdad del listado es el array de navegación del frontend, con
  referencia `archivo:línea`. Si se agrega una página al sidebar, se actualiza
  el índice de módulos en la misma tarea.
- Estados de documentación: `pendiente` (hay que escribirla), `parcial` (tiene
  README pero no la tabla de bloques), `completo` (README + tabla + un archivo
  por bloque).
- Las páginas que existen pero no se muestran van en `fuera-del-sidebar/`.
  Tener handler y template no significa que deban publicarse. No se publican
  sin pedido explícito.
- Si el proyecto tiene dos layouts (por ejemplo páginas generales y páginas de
  un conector), se documenta la diferencia en el índice de módulos.
- En módulos, "skill", "ficha" y "bloque" son lo mismo. No existe `SKILLS/`.

## 6. Plantillas

### 6.1 `ROUTER.md`

```markdown
# ROUTER.md — protocolo (solo protocolo, cero contenido)

1. Al arrancar: leer AGENTS.md, PROTOCOLO-DOCUMENTACION.md, knowledge/index.md
   y knowledge/glosario.md. Nada más.
2. Detectar `scope:`. Si es ambiguo, preguntar antes de leer skills.
3. Descomponer en intents y scorear knowledge/manifest.json por keywords.
   Cargar top-3, tope ~6k tokens.
3b. Módulo + bloque = ruta directa. El nombre del usuario es override.
4. NUNCA listar knowledge/** recursivo ni leer variantes no seleccionadas.
4b. Re-scorear cuando cambia la naturaleza del pedido.
5. Una fila puede matchear más de una: mirar ## Desambigüaciones.
6. Override: nombre explícito de archivo/variante gana sobre la tabla.
7. Documentación primero, código después, solo con archivo:línea.
8. Restricciones duras del proyecto: [completar acá].
9. Fuentes negativas y regla de frescura.
10. Planes antes de cambios grandes.

## Desambigüaciones

| Palabra suelta | Va a | Por qué |
|---|---|---|
| [palabra] | [dominio/archivo] | [por qué matchea varios] |

Si el pedido no matchea ninguna fila: preguntar antes de leer a ciegas.
```

### 6.2 `knowledge/index.md`

```markdown
# [PROYECTO] · Knowledge Index — lo único que lee el router al arrancar

Reglas: nunca listar knowledge/** recursivo · filtrar por scope y alcance ·
nombre explícito del usuario = override · palabras que matchean varias filas se
resuelven en ROUTER.md · dominio localizado = rules.md + solo la ficha afectada.

Aliases: [lista de alias internos del proyecto].

| dominio | alcance | scope | keywords | entra con |
|---|---|---|---|---|
| frontend/global | visual | dashboard/** | estilo, css, layout | frontend/rules.md |
| modulos (índice) | sistema | [rutas del sidebar] | módulo, sidebar, página, mapa | modulos/README.md |
| modulos/<modulo> | visual | [archivos] | [keywords] | README → Agent-base → Bloques/<bloque>.md |
| backend | sistema | [archivos] | endpoint, api, ruta | backend/rules.md |

## Transversales

| archivo | keywords | entra con |
|---|---|---|
| glosario.md | glosario, vocabulario, qué quiere decir | lectura obligatoria |
| reglas/22-documentacion-primero.md | doc primero, skill vieja | siempre |
| reglas/23-escalones-de-ejecucion.md | escalones, tests, qué compila cada uno | siempre |
```

### 6.3 `knowledge/manifest.json`

```json
{
  "version": 1,
  "entradas": [
    {
      "id": "frontend/botones",
      "alcance": "visual",
      "scope": ["dashboard/**"],
      "keywords": ["boton", "btn", "hover", "guardar", "eliminar"],
      "entra_con": ["frontend/rules.md", "frontend/botones/skill.md"]
    },
    {
      "id": "modulos/<modulo>/<bloque>",
      "alcance": "sistema",
      "scope": ["<ruta o archivo>"],
      "keywords": ["<keyword del dominio>"],
      "entra_con": ["modulos/<modulo>/README.md", "Bloques/<bloque>.md"]
    }
  ]
}
```

### 6.4 `knowledge/modulos/README.md`

```markdown
---
scope: [<rutas que cubre>]
---

# Módulos del sistema — índice

Un módulo es un ítem del sidebar. Cada ítem es una página, y cada página tiene
bloques. Este archivo es el mapa: qué hay, dónde está y si está documentado.

Fuente de verdad: <archivo:línea del array de navegación>.
Si agregás una página al sidebar, actualizá la fila del grupo y este archivo.

Estados: `pendiente` · `parcial` · `completo`.

Estructura vigente: README.md + Agent-base.md + Bloques/<bloque>.md.
Ruta directa: "En <módulo>, bloque <X>" carga solo esa ficha.

## [GRUPO 1]

| # | Módulo | Ruta | Quién lo sirve | Bloques | Doc |
|---|---|---|---|---|---|
| 1 | [Nombre](<grupo>/<modulo>/README.md) | /ruta | <servidor> | N | completo |

## Páginas fuera del sidebar

| Página | Quién la sirve | Por qué no está |
|---|---|---|
| <pagina> | <servidor> | <motivo> |

## Reglas de este índice

1. Un módulo es un ítem del sidebar. Si no está en la navegación, va a fuera-del-sidebar.
2. Los bloques se leen del HTML: cards o secciones con título.
3. Cada módulo documentado tiene README, Agent-base y un archivo por bloque.
4. Actualizar este archivo es parte del cierre de cada tarea.
```

### 6.5 `README.md` de un módulo

```markdown
---
scope: [<archivos del módulo>]
---

# <Módulo> — <grupo>

Página: <ruta> · Sirve: <handler/archivo:línea> · Estado: <pendiente|parcial|completo>

## Qué hace

[Una o dos frases. Qué problema resuelve para el usuario.]

## Bloques

| Bloque | Archivo | Estado |
|---|---|---|
| <nombre del bloque> | Bloques/<bloque>.md | completo |

## Reglas del módulo

[Reglas que cruzan todos los bloques.]

## Archivos

- <archivo:línea> — [para qué sirve]
```

### 6.6 `Agent-base.md` de un módulo

```markdown
---
scope: [<archivos del módulo>]
---

# Contrato común — <Módulo>

Se aplica a todos los bloques del módulo.

1. [Convención de nombres, prefijos, unidades.]
2. [Restricción dura del módulo.]
3. [Qué nunca se toca sin pedido explícito.]
4. [Cómo se verifica un cambio acá.]
```

### 6.7 `Bloques/<bloque>.md` — plantilla de 9 bloques

```markdown
---
scope: [<archivos del bloque>]
---

# <Bloque> — <Módulo>

## 1. Qué resuelve
[Una frase. Para qué sirve este bloque.]

## 2. Handlers
- <endpoint o función> — <archivo:línea> — [qué hace]

## 3. Reglas
- [Regla de negocio.]
- [Validación o restricción.]

## 4. Modelo de datos
[Tabla/campo/estado que usa. Unidades. Valores posibles.]

## 5. Criterios de aceptación
- [ ] [Condición observable.]
- [ ] [Condición observable.]

## 6. Flujo paso a paso
1. El usuario [...]
2. El sistema [...]
3. El resultado [...]

## 7. Archivos con línea
- <archivo:línea> — [qué contiene]

## 8. Errores conocidos
- [Síntoma] → [causa] → [qué se hace]

## 9. Desviaciones
[Donde la ficha no coincide con el código hoy, y por qué.]
```

### 6.8 `knowledge/CHANGELOG-knowledge.md`

```markdown
# Changelog de conocimiento

Formato: `YYYY-MM-DD · módulo o dominio · qué cambió · archivos tocados`

- 2026-11-28 · enrutamiento · alta de keywords nuevas · index.md, manifest.json
```

## 7. Cierre obligatorio de cada sesión

Después de cada tarea, en este orden:

1. ¿Aprendiste keywords nuevas de un dominio? → `manifest.json` + `index.md` +
   una línea en `CHANGELOG-knowledge.md`.
2. ¿Documentaste un módulo o bloque? → actualizar su `README.md`, su
   `Agent-base.md` y el `Bloques/<bloque>.md`; sumar la fila en el README del
   grupo y en `modulos/README.md`.
3. ¿El cambio toca lógica compartida (token, prefijo, ruta de API, estado)? →
   actualizar también la ficha del dueño de esa lógica.
4. ¿Se agregó un ítem al sidebar? → fila nueva en `modulos/README.md` y su
   carpeta con README + base + bloques.
5. ¿El código contradice la documentación? → gana el código, se corrige la doc.
6. ¿Cambio de más de 3 archivos o de más de 1 sistema? → plan en `plans/`
   antes de tocar código.
7. ¿Doc vieja, regla faltante o router desactualizado? → se **propone**, no se
   toca sin el ok del usuario.
8. Nunca declarar algo funcionando sin evidencia.

## 8. Escalones de ejecución

| Acción | Quién la hace |
|---|---|
| Leer, editar, compilar sintaxis (`py_compile`, `node --check`) | El agente, siempre |
| Tests, endpoints que escriben, migraciones, levantar servicios, `SELECT` de verificación | El usuario, con pedido explícito en ese momento |
| Escribir en la base, secretos o `.env`, dependencias nuevas, `push`/`pull`/`merge` | Nunca sin autorización expresa |

Si algo no compila, se corrige y se sigue: no se entrega código roto.

## 9. Medición de sesiones (opcional, si el proyecto la usa)

Si se adopta, se mide solamente: tokens, tiempo, tasa de resolución de bugs e
ítems encontrados. Los topics los define el usuario en cada sesión. Los logs van
a un único lugar (`bot/core/metrics_logs/*.log` o el equivalente). Nada más.

## 10. Frase de activación

> Desde ahora la estructura y metodología de documentación funciona así:
> [adjuntar este archivo]

A partir de ahí este documento es regla global: el agente arranca por el
protocolo, documenta antes de tocar código, y cierra actualizando la red.
