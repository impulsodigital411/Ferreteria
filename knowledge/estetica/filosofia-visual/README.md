# Filosofía visual

Estado: `objetivo`. Aplica a todo el frontend del ERP.

## 1. Principios de diseño

1. **Claridad antes que estilo.** El usuario abre el sistema para trabajar, no
   para admirar la interfaz. Cada elemento debe tener una función.
2. **Jerarquía explícita.** Un dato principal por pantalla. El tamaño, el color y
   la posición indican qué mirar primero.
3. **Densidad con aire.** El ERP maneja mucha información: se muestra lo
   necesario, agrupado y con espacio suficiente para leer sin esfuerzo.
4. **Consistencia radical.** El mismo problema se resuelve igual en todos los
   módulos. Un botón, una tabla o un modal se ven y se comportan de la misma
   manera.
5. **Marca disciplinada.** Cuatro colores, una tipografía, una escala de espacio.
   El acento se usa para lo importante, no para decorar.
6. **Mobile first real.** Se diseña primero para 360 px y se amplía. No se
   encoge el escritorio.
7. **Honestidad del dato.** Los números no se recortan, no se esconden ni se
   muestran sin contexto. Los estados y errores se explican.
8. **Accesibilidad por defecto.** Contraste, foco, teclado y área táctil son
   requisitos, no mejoras posteriores.
9. **Rapidez percibida.** Skeletons, feedback inmediato y transiciones cortas.
   La interfaz responde aunque el servidor tarde.
10. **Evolución documentada.** Lo que no está en la documentación no existe como
    criterio. Se propone, se aprueba y se documenta antes de implementar.

## 2. Experiencia de usuario

### Lo que el usuario debe poder hacer siempre

- Saber dónde está y cómo volver.
- Ver el estado de sus datos (cargando, guardado, error).
- Encontrar la acción principal sin buscarla.
- Deshacer o confirmar una acción destructiva.
- Leer sin zoom y tocar sin errar.
- Usar el sistema con una sola mano en el celular.

### Reglas de interacción

- Toda acción tiene feedback en menos de 100 ms.
- Las operaciones largas muestran progreso y permiten seguir navegando si es
  seguro.
- Los formularios no pierden datos por un error de red.
- Los filtros y la paginación se conservan al volver.
- Las acciones destructivas se confirman y, si se puede, se deshacen.
- No se usan dobles pasos innecesarios.
- No se pide el mismo dato dos veces.

### Tono de la interfaz

- Directo, en español neutro, sin tecnicismos.
- Voz activa: "Guardar cambios", no "Los cambios serán guardados".
- Sin signos de exclamación, sin humor y sin emojis.
- Los errores explican qué pasó y cómo seguir.

## 3. Consistencia entre módulos

Todo módulo comparte:

| Elemento | Regla |
|---|---|
| Shell | Sidebar, barra superior y contenido con las mismas medidas |
| Encabezado | Título + descripción + acción principal en la misma posición |
| KPIs | Misma tarjeta, misma jerarquía, mismos formatos |
| Filtros | Arriba del listado, mismo comportamiento responsive |
| Tablas | Mismas columnas de acción, misma paginación |
| Formularios | Etiqueta arriba, mismas alturas, mismas validaciones |
| Modales | Misma estructura, mismos botones, mismo orden |
| Estados | Mismos colores, textos y transiciones |
| Formatos | Moneda, fecha y números iguales en todo el sistema |

Un módulo no puede tener su propio lenguaje visual. Si un caso necesita una
variante, se agrega al sistema y se documenta.

## 4. Accesibilidad

Objetivo: WCAG 2.2 nivel AA.

| Criterio | Regla |
|---|---|
| Contraste | 4.5:1 texto normal; 3:1 texto grande y componentes |
| Foco | Visible en toda superficie, nunca eliminado |
| Teclado | Toda función disponible sin mouse |
| Área táctil | Mínimo 44 x 44 px en móvil |
| Etiquetas | Todo control tiene nombre accesible |
| Errores | Se anuncian y explican con texto |
| Movimiento | Se respeta `prefers-reduced-motion` |
| Zoom | La interfaz funciona al 200 % sin pérdida de contenido |
| Color | Nunca es el único portador de significado |
| Idioma | `<html lang="es">` y textos en español |

## 5. Reglas para incorporar elementos nuevos

Antes de crear algo, en este orden:

1. **Buscar** si ya existe un componente o patrón que resuelva el caso.
2. **Reutilizar** el componente existente con sus variantes.
3. **Extender** con una variante nueva, sin duplicar el archivo.
4. **Proponer** si hace falta un patrón nuevo: describir el problema, la solución
   y por qué los existentes no alcanzan.
5. **Documentar** la ficha antes o junto con la implementación.
6. **Validar** en móvil, tablet y escritorio, con teclado y con datos reales.

Un elemento nuevo se rechaza si:

- Introduce un color fuera de la paleta sin justificación.
- Duplica un componente existente.
- No tiene estado vacío, error o carga.
- No funciona en móvil.
- No es accesible por teclado.
- No está documentado.

## 6. Qué significa "terminado"

- La ficha existe y coincide con el código.
- Los estados están implementados.
- La validación responsive pasó.
- La accesibilidad básica está verificada.
- El changelog tiene su línea.
- No hay estilos ad hoc fuera de los tokens.

## 7. Antipatrones prohibidos

- Copiar un componente y cambiarle el color.
- Usar `#000000` o `#FFF` literales en lugar de tokens.
- Ocultar información en móvil sin alternativa.
- Tablas con scroll horizontal como única solución.
- Modales que no caben en la pantalla.
- Botones de 32 px en móvil.
- Texto gris claro sobre blanco.
- Animaciones largas o decorativas.
- Gráficos sin título, unidad o período.
- Errores técnicos mostrados al usuario.
