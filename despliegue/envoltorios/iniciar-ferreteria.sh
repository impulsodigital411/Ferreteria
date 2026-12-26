#!/usr/bin/env bash
set -euo pipefail

REPO="${FERRETERIA_REPO:-/mnt/datos/CodigosYFuncionalidades/Ferreteria-MyA}"
exec bash "$REPO/despliegue/iniciar-servidor.sh" "$@"
