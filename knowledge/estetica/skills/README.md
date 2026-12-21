# Skills — instrucciones para agentes de IA

Estado: `actual`. Esta sección es de cumplimiento obligatorio para cualquier
agente que modifique el frontend.

## 1. Antes de escribir código

1. Leer `knowledge/estetica/README.md`.
2. Leer `filosofia-visual/README.md`.
3. Leer la ficha del componente o la sección que se va a tocar.
4. Leer `responsive-mobile/README.md` si el cambio afecta pantallas.
5. Verificar si ya existe un componente que resuelva el caso.
6. Si el cambio es grande (más de 3 archivos o más de un sistema), escribir un
   plan en `plans/` antes de tocar código.

## 2. Reglas de trabajo

- Documentación primero, código después.
- Se cita `archivo:línea` para cada afirmación sobre el código actual.
- Se usan tokens; nunca HEX, tamaños o sombras literales.
- Se reutiliza antes de crear.
- Se respeta la identidad: blanco, negro, amarillo y rojo.
- Se diseña primero en móvil.
- Se valida en 360, 390, 768, 1024 y 1280 px.
- No se declara terminado sin evidencia.

## 3. Archivos de esta sección

| Archivo | Uso |
|---|---|
| [reglas-crear-componentes.md](reglas-crear-componentes.md) | Alta de un componente nuevo |
| [reglas-modificar-componentes.md](reglas-modificar-componentes.md) | Cambio de un componente existente |
| [procedimiento-actualizar-documentacion.md](procedimiento-actualizar-documentacion.md) | Cierre y actualización de fichas |

## 4. Prohibiciones

- Crear un componente visual sin ficha.
- Copiar un componente y cambiarle el color.
- Introducir un color, tipografía o sombra fuera de la identidad.
- Ocultar información en móvil sin alternativa.
- Usar `div` clicable en lugar de `button`.
- Eliminar el foco visible.
- Dejar una tabla con scroll horizontal como única opción en móvil.
- Inventar estados, textos o flujos que no están en la documentación o en el
  código.
- Actualizar la documentación sin reflejar el estado real.

## 5. Definición de terminado

- [ ] El componente o cambio respeta los tokens.
- [ ] Tiene todos los estados documentados.
- [ ] Funciona en móvil, tablet y escritorio.
- [ ] Es accesible por teclado.
- [ ] La ficha está actualizada.
- [ ] El changelog tiene su línea.
- [ ] No hay overflow horizontal a 360 px.
- [ ] No hay errores en consola.
