# MyA – La Ferretera | Impulso

La fase 0 está aprobada y cerrada en Trello. La fase 1 comienza con la preparación de la base segura. El MVP `0.0.1` tiene presentación prevista para el **02/01/2027** e incluye comprobantes internos de venta. Su alcance está en [acuerdos aprobados](documentacion/analisis/acuerdos_alcance.md).

## Índice documental

### Análisis

- [Relevamiento funcional](documentacion/analisis/relevamiento.md)
- [Acuerdos de alcance y decisiones](documentacion/analisis/acuerdos_alcance.md)
- [Matriz de requerimientos y preguntas](documentacion/analisis/requerimientos.md)
- [Mapa de impacto](documentacion/analisis/mapa_impacto.md)
- [Mapa de historias](documentacion/analisis/mapa_historias.md)
- [Historias de usuario](documentacion/analisis/historias_usuario.md)
- [Plan de entregas](documentacion/analisis/plan_entregas.md)
- [Cierre del análisis](documentacion/analisis/cierre_analisis.md)

### Sistema

- [Guía para desarrolladores](documentacion/sistema/contexto_proyecto.md)
- [Arquitectura](documentacion/sistema/arquitectura.md)
- [Modelo conceptual de datos](documentacion/sistema/modelo_datos.md)
- [Base de datos, diccionario y migraciones](documentacion/sistema/base_datos.md)
- [Infraestructura y conexiones](documentacion/sistema/infraestructura.md)
- [Plan de pruebas](documentacion/sistema/plan_pruebas.md)

## Trabajo de desarrollo

Consultar las [reglas para agentes](AGENTS.md) y el [plan de entregas](documentacion/analisis/plan_entregas.md#preparación-de-la-base-segura). Registrar cada funcionalidad implementada en la documentación del sistema, según el formato de la guía. La revisión documental 0.4, la versión del MVP y el archivo `VERSION` corresponden a controles distintos.

## Comprobar el puente PHP existente

Usar las credenciales autorizadas y la [configuración privada local](documentacion/sistema/infraestructura.md#mariadb-y-acceso-de-desarrolladores). Desde la raíz, con PHP y PDO MySQL disponibles:

```sh
php -S 127.0.0.1:8082 servidor-router.php
```

Abrir `http://127.0.0.1:8082/`. `/api/health.php` comprueba MariaDB y `/VERSION` muestra la revisión desplegada. En el servidor usar el arranque existente. El puente se conserva hasta aprobar y verificar su transición.
