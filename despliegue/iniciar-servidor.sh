#!/usr/bin/env bash
set -euo pipefail

DIR_SCRIPT="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
# shellcheck source=comun.sh
. "$DIR_SCRIPT/comun.sh"

for comando in node curl install mv readlink tail tr; do
  requerir_comando "$comando"
done

RUNTIME="$(resolver_runtime)"
ENTORNO="$(resolver_entorno)"
ARCHIVO_PID="$RUNTIME/servidor.pid"
ARCHIVO_LOG="$RUNTIME/registros/servidor.log"

verificar_archivo_entorno "$ENTORNO"
preparar_runtime "$RUNTIME"

RELEASE="$(resolver_release_activo "$RUNTIME")" \
  || error "No hay una versión activa; ejecutar primero el despliegue"
validar_release "$RELEASE"
validar_configuracion_entorno "$RELEASE" "$ENTORNO" "$RUNTIME"
verificar_procesamiento_imagenes "$RELEASE" "$ENTORNO"

PUERTO="$(resolver_puerto_salud "$RELEASE" "$ENTORNO")"

if [ -f "$ARCHIVO_PID" ]; then
  PID_ACTUAL="$(tr -d ' \r\n' < "$ARCHIVO_PID")"
  if [[ "$PID_ACTUAL" =~ ^[0-9]+$ ]] && kill -0 "$PID_ACTUAL" 2>/dev/null; then
    error "El servidor ya está en ejecución con PID $PID_ACTUAL"
  fi
  rm -f -- "$ARCHIVO_PID"
fi

verificar_puerto_libre "$PUERTO" \
  || error "El puerto $PUERTO ya está ocupado; detener el proceso anterior antes de continuar"

VERSION="$(leer_metadato_release "$RELEASE" version)"
COMMIT="$(leer_metadato_release "$RELEASE" commit)"
umask 027
: >> "$ARCHIVO_LOG"
chmod 640 "$ARCHIVO_LOG" 2>/dev/null || true

(
  cd "$RELEASE"
  umask 027
  export DOTENV_CONFIG_PATH="$ENTORNO"
  export FERRETERIA_VERSION="$VERSION"
  export FERRETERIA_COMMIT="$COMMIT"
  export FERRETERIA_INTERFAZ_DIR="$RELEASE/aplicacion/interfaz/dist"
  exec nohup node "$RELEASE/aplicacion/servidor/dist/inicio-servidor.js" \
    >> "$ARCHIVO_LOG" 2>&1 < /dev/null 9>&-
) &
PID=$!

printf '%s\n' "$PID" > "$ARCHIVO_PID.temporal"
mv -f -- "$ARCHIVO_PID.temporal" "$ARCHIVO_PID"

INTENTOS=40
for ((intento = 1; intento <= INTENTOS; intento++)); do
  if ! kill -0 "$PID" 2>/dev/null; then
    rm -f -- "$ARCHIVO_PID"
    printf 'El servidor finalizó durante el arranque. Últimas líneas del registro:\n' >&2
    tail -n 30 "$ARCHIVO_LOG" >&2 || true
    exit 1
  fi

  if curl -fsS --max-time 1 "http://127.0.0.1:${PUERTO}/api/v1/salud" >/dev/null 2>&1; then
    informar "Servidor iniciado: PID $PID, puerto $PUERTO"
    exit 0
  fi
  sleep 0.5
done

kill -TERM "$PID" 2>/dev/null || true
wait "$PID" 2>/dev/null || true
rm -f -- "$ARCHIVO_PID"
printf 'El servidor no respondió dentro del tiempo esperado. Últimas líneas del registro:\n' >&2
tail -n 30 "$ARCHIVO_LOG" >&2 || true
exit 1
