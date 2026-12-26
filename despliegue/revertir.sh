#!/usr/bin/env bash
set -euo pipefail

DIR_SCRIPT="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
# shellcheck source=comun.sh
. "$DIR_SCRIPT/comun.sh"

for comando in node curl flock install mv ln rm readlink bash; do
  requerir_comando "$comando"
done

RUNTIME="$(resolver_runtime)"
ENTORNO="$(resolver_entorno)"
verificar_archivo_entorno "$ENTORNO"
preparar_runtime "$RUNTIME"
bloquear_despliegue "$RUNTIME"

RELEASE_ACTUAL="$(resolver_release_activo "$RUNTIME")" \
  || error "No hay una versión activa para revertir"
RELEASE_ANTERIOR="$(resolver_release_por_enlace "$RUNTIME" "$RUNTIME/anterior")" \
  || error "No hay una versión anterior registrada para revertir"

ENLACE_ACTUAL="$(readlink -- "$RUNTIME/actual")"
ENLACE_ANTERIOR="$(readlink -- "$RUNTIME/anterior")"
validar_release "$RELEASE_ANTERIOR"
verificar_procesamiento_imagenes "$RELEASE_ANTERIOR" "$ENTORNO"
[ "$RELEASE_ACTUAL" != "$RELEASE_ANTERIOR" ] || error "La versión anterior coincide con la activa"

if ! FERRETERIA_RUNTIME="$RUNTIME" FERRETERIA_ENTORNO="$ENTORNO" \
  bash "$DIR_SCRIPT/detener-servidor.sh"; then
  error "No se pudo detener el servidor activo; no se revirtió la versión"
fi

cambiar_enlace "$RUNTIME/actual" "$ENLACE_ANTERIOR"

if ! FERRETERIA_RUNTIME="$RUNTIME" FERRETERIA_ENTORNO="$ENTORNO" \
  bash "$DIR_SCRIPT/iniciar-servidor.sh"; then
  cambiar_enlace "$RUNTIME/actual" "$ENLACE_ACTUAL"
  FERRETERIA_RUNTIME="$RUNTIME" FERRETERIA_ENTORNO="$ENTORNO" \
    bash "$DIR_SCRIPT/iniciar-servidor.sh" || true
  error "No se pudo iniciar la versión anterior; se restauró la versión activa"
fi

if ! FERRETERIA_RUNTIME="$RUNTIME" FERRETERIA_ENTORNO="$ENTORNO" \
  bash "$DIR_SCRIPT/verificar-servidor.sh"; then
  FERRETERIA_RUNTIME="$RUNTIME" FERRETERIA_ENTORNO="$ENTORNO" \
    bash "$DIR_SCRIPT/detener-servidor.sh" >/dev/null 2>&1 || true
  cambiar_enlace "$RUNTIME/actual" "$ENLACE_ACTUAL"
  if FERRETERIA_RUNTIME="$RUNTIME" FERRETERIA_ENTORNO="$ENTORNO" \
    bash "$DIR_SCRIPT/iniciar-servidor.sh" \
    && FERRETERIA_RUNTIME="$RUNTIME" FERRETERIA_ENTORNO="$ENTORNO" \
    bash "$DIR_SCRIPT/verificar-servidor.sh" >/dev/null; then
    error "La versión anterior no superó la verificación; se mantuvo la versión activa"
  fi
  error "La versión anterior no superó la verificación y falló la restauración de la versión activa"
fi

cambiar_enlace "$RUNTIME/anterior" "$ENLACE_ACTUAL"
informar "Reversión completada"
informar "Versión activa: $(basename -- "$RELEASE_ANTERIOR")"
informar "Se conservó como anterior: $(basename -- "$RELEASE_ACTUAL")"
informar "No se modificaron MariaDB, migraciones, adjuntos ni el túnel"
