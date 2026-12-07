# Instrucciones para agentes — MyA – La Ferretera

## Entrada de trabajo
- Leer la sección técnica de la tarjeta, `README.md` y únicamente los documentos indicados. Verificar rama, cambios existentes, rutas reales y dependencias. No asumir que una propuesta es un requisito aprobado.
- Fase 0: documentación exclusivamente. No implementar módulos, instalar paquetes, migrar datos o modificar infraestructura. Si falta una decisión con efecto funcional, de seguridad, arquitectura o alcance, detener esa parte y preguntar. No rellenar con supuestos.

## Código y nombres
- Archivos y carpetas propios en español, descriptivos, idealmente hasta tres palabras; nunca nombres de tareas, IDs de Trello ni etiquetas de fases. Excepciones: nombres obligatorios (`package.json`, `tsconfig.json`, `AGENTS.md`) y contratos existentes de infraestructura.
- Separar por responsabilidad y funcionalidad; evitar archivos gigantes, duplicados, capas sin propósito y carpetas vacías. No imponer MVC ni cambiar tecnologías sin acuerdo.
- Mantener TypeScript/Node.js como rumbo comunicado; consultar [arquitectura](documentacion/arquitectura.md) antes de instalar frameworks. Respetar `index.php`, `servidor-router.php`, `api/health.php`, `VERSION`, `database/schema.sql` y `database/migraciones/` hasta migración aprobada.

## Integridad y seguridad
- Validar autorización del lado servidor, ámbito de sucursal, transacciones e idempotencia. No usar datos simulados en producción. No borrar ventas, cobros ni movimientos históricos; corregir con reversión trazable.
- Secretos fuera de Git y Trello, permisos mínimos, datos internos inaccesibles por HTTP. Nunca divulgar contraseñas ni acceder a otros proyectos. No ejecutar cambios destructivos ni migraciones en producción sin autorización.

## Documentación
- Actualizar el documento dueño del dato, reemplazando la sección obsoleta; no crear copias por tarea, ni repetir reglas. Git conserva versiones; migraciones aplicadas son inmutables. Añadir enlaces al índice solo si realmente se necesita un documento nuevo.
- Markdown breve, títulos precisos, tablas cuando ahorren texto. Separar confirmado, propuesto y bloqueado. Si una decisión se aprueba, actualizar relevamiento, matriz y planificación afectados, retirar la fila resuelta de decisiones; no eliminar historia de Git.

## Cierre
- Ejecutar verificaciones de la tarjeta; comprobar diff, nombres, rutas, enlaces y criterios. Reportar en pocas líneas resultado, archivos tocados, pruebas y bloqueos. No afirmar pruebas no ejecutadas.
- No sobrescribir cambios ajenos ni hacer merge, push, despliegue o cambios remotos sin autorización. El desarrollador revisa antes de mover a Terminadas.
