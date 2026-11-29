---
scope: [app.js:599-617, index.html:316-331]
---

# Contrato común — Reportes

1. El período se aplica a todas las fichas; cambiarlo recalcula todo.
2. Importes con `money()`; cantidades en unidades; horas no se usan acá.
3. Anulados quedan fuera de los cálculos.
4. Si no hay datos en el rango, se muestra el estado vacío del panel.
5. Verificación: elegir un rango con ventas conocidas y comparar el total con
   el historial de Ventas; no hace falta reiniciar el servicio.
