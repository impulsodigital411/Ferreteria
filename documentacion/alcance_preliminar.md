# Decisiones de alcance pendientes

Revisión 07/12/2026. Las decisiones confirmadas están en [relevamiento](relevamiento.md) y [requerimientos](requerimientos.md). Las propuestas de Nahuel del 5/12 y las anteriores no se convierten en requisitos aprobados sin ratificación. El usuario comunicó que hubo acuerdos de reunión, pero no se recibió su detalle completo.

| ID | Tema | Base original / propuesta y decisión necesaria |
|---|---|---|
| D-01 | MVP y ARCA | Original: ventas reales antes de Año Nuevo con facturación resuelta. Propuesta: presentación 02/01/2027, software 0.0.1, sin emitir facturas, preparación ARCA separada. Confirmar fecha, tipo de entrega y circuito fiscal válido. VERSION 0.0.03 es la revisión anterior, no la versión documental ni el MVP futuro. |
| D-02 | Roles | Original: permisos individuales. Propuesta: Administrador/Vendedor, permisos configurables por rol, costos y márgenes exclusivos del administrador. Confirmar matriz de roles y acciones, incluida autorización de caja/anulación. |
| D-03 | Sucursales | Original: stock separado y acceso a distintas sedes. Propuesta: módulo administrativo de alta, baja lógica y consultas por sede; asignación de sucursal al usuario. Confirmar alcance y acceso multisucursal. |
| D-04 | Consulta de stock | Propuesta: aviso cuando no haya stock en sede actual; opción configurable activada por defecto. Resolver cantidades insuficientes y visibilidad. No permite descontar ni transferir stock de otra sede. |
| D-05 | Precio por sede | Original: precio común. Propuesta: común por defecto o independiente por sucursal desde Configuraciones. Resolver cambio de modalidad y precio histórico. |
| D-06 | Gestión comercial | Nombre y alcance pendientes: sugerencias por margen, cambios masivos, descuentos y promociones; no incluir automáticamente en MVP. |
| D-07 | Auditoría | Propuesta: módulo solo administrador por defecto, vista simple y avanzada, actividad por sucursal, clientes y comprobantes. Confirmar alcance contractual: se había planteado Auditoría como extra; distinguir trazabilidad esencial de panel comercial. |
| D-08 | Comprobantes | Propuesta: pegar imagen en venta, comprimir con legibilidad y consultar desde Auditoría. Definir tipos, obligatoriedad, almacenamiento, permisos y retención. Una imagen no acredita por sí sola un pago. |
| D-09 | Lotes | Propuesta: costo, proveedor, cantidad y fecha por lote. Definir FIFO, promedio u otra valorización; etiquetas si se exige identificar físicamente lotes con el mismo código. Definir devoluciones y traslados. |
| D-10 | Proveedores | Propuesta: rendimiento por lote/proveedor. Definir indicadores y fase; no confundir con historial básico de compras. |
| D-11 | Devoluciones | Propuesta: renombrar anulación completa a devolución. Distinguir error de venta, devolución total y parcial, reingreso de mercadería apta, reversión de cobro y nota de crédito cuando corresponda. |
| D-12 | Continuidad | Offline posterior confirmado. Propuesta: no mostrar Continuidad al vendedor; decidir si el procedimiento de emergencia es documento interno o pantalla restringida. |
| D-13 | Configuraciones | Propuesta: módulo administrativo con precios por sede, consulta de stock y módulos por rol. Confirmar valores iniciales y opciones. |
| D-14 | Tecnologías | TypeScript y Node.js comunicados como elegidos. El ZIP del 03/12 describe React, Vite, shadcn/ui y Tailwind como objetivo de frontend; PHP era el backend previo. Confirmar framework backend, frontend final, versiones y arquitectura sin imponer MVC. MariaDB existente se conserva hasta decisión explícita. |
| D-15 | Carga inicial | Manual confirmada; código interno por variante y código de fabricante asociado. Confirmar equivalencia caja/unidad, responsable de carga física, importación Excel futura y procedimiento de prevención de duplicados. |

## Cierre de decisiones
Cada decisión requiere acuerdo explícito, responsable y criterio verificable; reemplazar texto obsoleto en su documento dueño y retirar la fila resuelta de este registro. Git conserva el historial. No crear copias paralelas. Las cuestiones P-01 a P-23 de la matriz complementan estas decisiones.

## Condiciones de salida
No operar comercialmente sin procedimiento fiscal validado, permisos efectivos, pruebas de stock/caja concurrentes, respaldos restaurables y capacidad de servidor demostrada. Los plazos se estiman después de validar alcance. El esquema SQL actual solo contiene registro de migraciones, no las tablas de negocio.
