#!/usr/bin/env bash
set -euo pipefail

DIR_SCRIPT="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
# shellcheck source=comun.sh
. "$DIR_SCRIPT/comun.sh"

for comando in node curl cmp mktemp grep sort; do
  requerir_comando "$comando"
done

RUNTIME="$(resolver_runtime)"
ENTORNO="$(resolver_entorno)"
verificar_archivo_entorno "$ENTORNO"

RELEASE="$(resolver_release_activo "$RUNTIME")" \
  || error "No hay una versión activa para verificar"
validar_release "$RELEASE"

VERSION="$(leer_metadato_release "$RELEASE" version)"
COMMIT="$(leer_metadato_release "$RELEASE" commit)"
COMMIT_CORTO="${COMMIT:0:7}"
PUERTO="$(resolver_puerto_salud "$RELEASE" "$ENTORNO")"
BASE="http://127.0.0.1:${PUERTO}"
DIRECTORIO_INTERFAZ="$RELEASE/aplicacion/interfaz/dist"

TEMPORAL="$(mktemp -d "${TMPDIR:-/tmp}/verificar-ferreteria.XXXXXX")"
trap 'rm -rf -- "$TEMPORAL"' EXIT

SALUD="$(curl -fsS --max-time 5 "$BASE/api/v1/salud")" \
  || error "No respondió /api/v1/salud"
node -e '
  const datos = JSON.parse(process.argv[1]);
  const [version, commit] = process.argv.slice(2);
  if (!datos.ok || datos.servicio !== "servidor-ferreteria" || datos.version !== version || datos.commit !== commit) {
    process.exit(1);
  }
' "$SALUD" "$VERSION" "$COMMIT_CORTO" \
  || error "La salud no coincide con la versión $VERSION y el commit $COMMIT_CORTO"
informar "OK salud: versión $VERSION, commit $COMMIT_CORTO"

curl -fsS --max-time 10 -D "$TEMPORAL/base-datos.cabeceras" -o "$TEMPORAL/base-datos.json" \
  "$BASE/api/v1/salud/base-datos" || error "No respondió la salud de MariaDB"
node -e '
  const datos = JSON.parse(process.argv[1]);
  if (!datos.ok || datos.dependencia !== "base-datos") process.exit(1);
' "$(cat "$TEMPORAL/base-datos.json")" \
  || error "MariaDB no figura disponible en /api/v1/salud/base-datos"
grep -qi '^cache-control:.*no-store' "$TEMPORAL/base-datos.cabeceras" \
  || error "La salud de MariaDB no envió Cache-Control: no-store"
informar "OK MariaDB: dependencia disponible"

curl -fsS --max-time 5 "$BASE/" -o "$TEMPORAL/index.html" \
  || error "No respondió la raíz de la interfaz"
cmp -s "$TEMPORAL/index.html" "$DIRECTORIO_INTERFAZ/index.html" \
  || error "El índice servido no coincide con el build activo"

grep -oE '/assets/[^"]+\.(js|css)' "$TEMPORAL/index.html" | sort -u > "$TEMPORAL/recursos.txt" || true
[ -s "$TEMPORAL/recursos.txt" ] || error "El índice servido no referencia assets compilados"
while IFS= read -r recurso; do
  archivo="$DIRECTORIO_INTERFAZ$recurso"
  [ -f "$archivo" ] || error "Falta el asset referenciado: $recurso"
  curl -fsS --max-time 10 "$BASE$recurso" -o "$TEMPORAL/recurso" \
    || error "No se pudo descargar el asset $recurso"
  cmp -s "$TEMPORAL/recurso" "$archivo" \
    || error "El asset servido no coincide con el archivo compilado: $recurso"
done < "$TEMPORAL/recursos.txt"

curl -fsS --max-time 5 "$BASE/ruta-interna-verificacion" -o "$TEMPORAL/spa.html" \
  || error "No respondió el respaldo de rutas de la interfaz"
cmp -s "$TEMPORAL/spa.html" "$DIRECTORIO_INTERFAZ/index.html" \
  || error "El respaldo de rutas no devuelve el índice compilado"

CODIGO_ASSET="$(curl -sS --max-time 5 -o "$TEMPORAL/asset-ausente.json" -w '%{http_code}' \
  "$BASE/assets/asset-ausente-verificacion.js")"
[ "$CODIGO_ASSET" = "404" ] || error "Un asset ausente no devolvió HTTP 404 (obtenido $CODIGO_ASSET)"

informar "OK interfaz: índice, assets y respaldo de rutas"
informar "Verificación local completa en $BASE"
