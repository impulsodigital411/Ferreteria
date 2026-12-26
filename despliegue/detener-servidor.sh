#!/usr/bin/env bash
set -euo pipefail

DIR_SCRIPT="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
# shellcheck source=comun.sh
. "$DIR_SCRIPT/comun.sh"

RUNTIME="$(resolver_runtime)"
ARCHIVO_PID="$RUNTIME/servidor.pid"

if [ ! -f "$ARCHIVO_PID" ]; then
  informar "No hay servidor registrado en $ARCHIVO_PID"
  exit 0
fi

PID="$(tr -d ' \r\n' < "$ARCHIVO_PID")"
if ! [[ "$PID" =~ ^[0-9]+$ ]]; then
  rm -f -- "$ARCHIVO_PID"
  informar "Se retiró un PID inválido"
  exit 0
fi

if ! kill -0 "$PID" 2>/dev/null; then
  rm -f -- "$ARCHIVO_PID"
  informar "El servidor no estaba en ejecución; se retiró el PID vencido"
  exit 0
fi

if [ -r "/proc/$PID/cmdline" ]; then
  CMDLINE="$(tr '\0' ' ' < "/proc/$PID/cmdline")"
  case "$CMDLINE" in
    *aplicacion/servidor/dist/inicio-servidor.js*) ;;
    *) error "El PID $PID no corresponde al servidor de la aplicación; no se detuvo" ;;
  esac
fi

kill -TERM "$PID"

for ((intento = 1; intento <= 20; intento++)); do
  if ! kill -0 "$PID" 2>/dev/null; then
    rm -f -- "$ARCHIVO_PID"
    informar "Servidor detenido: PID $PID"
    exit 0
  fi
  if [ -r "/proc/$PID/stat" ] && [ "$(cut -d' ' -f3 "/proc/$PID/stat" 2>/dev/null || true)" = "Z" ]; then
    rm -f -- "$ARCHIVO_PID"
    informar "Servidor detenido: PID $PID"
    exit 0
  fi
  sleep 0.5
done

kill -KILL "$PID" 2>/dev/null || true
sleep 0.2
if kill -0 "$PID" 2>/dev/null; then
  error "El servidor con PID $PID no terminó; revisar el proceso antes de continuar"
fi

rm -f -- "$ARCHIVO_PID"
informar "Servidor detenido con SIGKILL: PID $PID"
