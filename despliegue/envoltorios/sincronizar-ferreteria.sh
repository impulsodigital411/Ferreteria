#!/usr/bin/env bash
set -euo pipefail

REPO="${FERRETERIA_REPO:-/mnt/datos/CodigosYFuncionalidades/Ferreteria-MyA}"
git -C "$REPO" fetch origin main
printf 'origin/main: %s\n' "$(git -C "$REPO" rev-parse --short=7 origin/main)"
