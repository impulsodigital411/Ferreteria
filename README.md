# MyA – La Ferretera | Impulso

Base inicial organizada. Sin maqueta, datos ficticios ni módulos de negocio. Fase activa: documentación.

- [Contexto para desarrolladores](documentacion/contexto_proyecto.md)
- [Reglas para agentes](AGENTS.md)
- [Fase 0: documentación](documentacion/fase_documentacion.md)
- [Relevamiento funcional](documentacion/relevamiento.md)
- [Matriz de requerimientos y preguntas técnicas](documentacion/requerimientos.md)
- [Decisiones de alcance pendientes](documentacion/alcance_preliminar.md)
- [Infraestructura y conexiones](documentacion/infraestructura.md)
- [Impact Mapping](documentacion/mapa_impacto.md)
- [User Story Mapping](documentacion/mapa_historias.md)
- [Historias de usuario](documentacion/historias_usuario.md)
- [Roadmap del MVP](documentacion/roadmap.md)
- [Arquitectura propuesta](documentacion/arquitectura.md)
- [Modelo conceptual de datos](documentacion/modelo_datos.md)
- [Plan de pruebas](documentacion/plan_pruebas.md)

## Comprobar el puente existente
En el servidor se conserva el arranque existente y su archivo privado. En una PC, con Tailscale y el túnel SSH hacia MariaDB activos (puerto local 3307), preparar una sola vez `.env.local` copiando `.env.example` y completando las credenciales autorizadas. Ver [infraestructura](documentacion/infraestructura.md). No subir el archivo privado a Git.

Desde la raíz, con PHP y PDO MySQL instalados y la configuración privada cargada:

```sh
php -S 127.0.0.1:8082 servidor-router.php
```

Abrir `http://127.0.0.1:8082/`. Consultar `/api/health.php` para verificar MariaDB y `/VERSION` para verificar la revisión desplegada. En el servidor existente usar su script de arranque, no iniciar otra instancia.

El puente PHP es temporal; Node.js y TypeScript son el rumbo comunicado. Frameworks, arquitectura y migración se documentarán al validar el acuerdo técnico. `VERSION` conserva la revisión previa 0.0.03; no equivale a la versión del futuro MVP. No apto para ventas reales.
