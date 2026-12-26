#!/usr/bin/env bash
set -euo pipefail

DIR_SCRIPT="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
# shellcheck source=comun.sh
. "$DIR_SCRIPT/comun.sh"

REPO="${FERRETERIA_REPO:-$(CDPATH= cd -- "$DIR_SCRIPT/.." && pwd)}"
ORIGEN="$REPO/despliegue/envoltorios"
DESTINO="${FERRETERIA_BIN:-/home/dogo/bin}"

for nombre in actualizar-ferreteria.sh iniciar-ferreteria.sh sincronizar-ferreteria.sh; do
  [ -f "$ORIGEN/$nombre" ] || error "Falta el envoltorio versionado: $ORIGEN/$nombre"
done

install -d -m 755 "$DESTINO"
FECHA="$(date -u +%Y%m%d%H%M%S)"

for nombre in actualizar-ferreteria.sh iniciar-ferreteria.sh sincronizar-ferreteria.sh; do
  archivo="$DESTINO/$nombre"
  if [ -e "$archivo" ]; then
    cp -p -- "$archivo" "$archivo.legado-$FECHA"
  fi
  install -m 755 "$ORIGEN/$nombre" "$archivo"
done

informar "Envoltorios instalados en $DESTINO"
informar "Los scripts anteriores se conservaron con el sufijo .legado-$FECHA"
