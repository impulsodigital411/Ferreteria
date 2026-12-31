#!/usr/bin/env bash
set -euo pipefail
set -o pipefail

DIR_SCRIPT="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
# shellcheck source=comun.sh
. "$DIR_SCRIPT/comun.sh"

if [ "$#" -gt 1 ]; then
  error "Uso: $0 [revisión] (predeterminado: origin/main)"
fi

REVISION="${1:-origin/main}"
REPO="${FERRETERIA_REPO:-$(CDPATH= cd -- "$DIR_SCRIPT/.." && pwd)}"
RUNTIME="$(resolver_runtime)"
ENTORNO="$(resolver_entorno)"

for comando in git tar npm node curl flock install mv ln rm readlink tr mktemp grep cmp date; do
  requerir_comando "$comando"
done
verificar_node
verificar_archivo_entorno "$ENTORNO"

git -C "$REPO" rev-parse --git-dir >/dev/null 2>&1 \
  || error "El repositorio indicado no es un repositorio Git válido: $REPO"

preparar_runtime "$RUNTIME"
bloquear_despliegue "$RUNTIME"

COMMIT="$(git -C "$REPO" rev-parse --verify "${REVISION}^{commit}" 2>/dev/null)" \
  || error "No se encontró la revisión solicitada: $REVISION"
if git -C "$REPO" rev-parse --verify --quiet origin/main >/dev/null; then
  git -C "$REPO" merge-base --is-ancestor "$COMMIT" origin/main \
    || error "La revisión $COMMIT no pertenece a origin/main"
fi

COMMIT_CORTO="${COMMIT:0:7}"
VERSION="$(git -C "$REPO" show "$COMMIT:VERSION" 2>/dev/null | tr -d '\r\n')" || VERSION=""
[ -n "$VERSION" ] || VERSION="0.0.00"
[[ "$VERSION" =~ ^[A-Za-z0-9._-]+$ ]] || error "La versión de la revisión no es válida"

ENLACE_PREVIO=""
RELEASE_PREVIO=""
COMMIT_PREVIO=""
if RELEASE_PREVIO="$(resolver_release_activo "$RUNTIME")"; then
  ENLACE_PREVIO="$(readlink -- "$RUNTIME/actual")" \
    || error "No se pudo leer el enlace de la versión activa"
  COMMIT_PREVIO="$(leer_metadato_release "$RELEASE_PREVIO" commit 2>/dev/null || true)"
elif [ -e "$RUNTIME/actual" ] || [ -L "$RUNTIME/actual" ]; then
  error "El enlace $RUNTIME/actual es inválido; revisar el runtime antes de desplegar"
fi

if [ -n "$COMMIT_PREVIO" ]; then
  git -C "$REPO" cat-file -e "${COMMIT_PREVIO}^{commit}" 2>/dev/null \
    || error "El commit activo $COMMIT_PREVIO no está en el repositorio; no se pueden comprobar migraciones"
  node "$DIR_SCRIPT/verificar-migraciones.mjs" \
    --solo-cambios --repo "$REPO" --anterior "$COMMIT_PREVIO" --actual "$COMMIT"
fi

FECHA="$(date -u +%Y%m%d%H%M%S)"
NOMBRE_RELEASE="${VERSION}-${COMMIT_CORTO}-${FECHA}"
RELEASE_DESTINO="$RUNTIME/releases/$NOMBRE_RELEASE"
[ ! -e "$RELEASE_DESTINO" ] || error "Ya existe el release $NOMBRE_RELEASE"

STAGING="$(mktemp -d "$RUNTIME/.staging.XXXXXX")"
trap 'if [ -n "${STAGING:-}" ] && [ -d "$STAGING" ]; then rm -rf -- "$STAGING"; fi' EXIT
chmod 750 "$STAGING" 2>/dev/null || true

informar "Preparando release $NOMBRE_RELEASE desde $COMMIT_CORTO"
git -C "$REPO" archive --format=tar "$COMMIT" | tar -xf - -C "$STAGING" \
  || error "No se pudo exportar la revisión $COMMIT"

(
  cd "$STAGING"
  npm ci --include=dev --no-audit --no-fund
) || error "Falló la instalación de dependencias; la versión activa no fue modificada"

node "$DIR_SCRIPT/verificar-migraciones.mjs" \
  --repo "$REPO" --anterior "$COMMIT_PREVIO" --actual "$COMMIT" \
  --entorno "$ENTORNO" --paquete "$STAGING/package.json" \
  || error "No se pudo verificar el estado de las migraciones en MariaDB; la versión activa no fue modificada"

(
  cd "$STAGING"
  npm run compilar
) || error "Falló la compilación; la versión activa no fue modificada"

[ -f "$STAGING/aplicacion/servidor/dist/inicio-servidor.js" ] \
  || error "La compilación no generó el servidor"
[ -f "$STAGING/aplicacion/interfaz/dist/index.html" ] \
  || error "La compilación no generó la interfaz"

printf '%s\n' "$VERSION" > "$STAGING/.ferreteria-version"
printf '%s\n' "$COMMIT" > "$STAGING/.ferreteria-commit"

validar_configuracion_entorno "$STAGING" "$ENTORNO" "$RUNTIME"
verificar_procesamiento_imagenes "$STAGING" "$ENTORNO" true
PUERTO="$(resolver_puerto_salud "$STAGING" "$ENTORNO")"

mv -T -- "$STAGING" "$RELEASE_DESTINO"
STAGING=""

restaurar_anterior() {
  FERRETERIA_RUNTIME="$RUNTIME" FERRETERIA_ENTORNO="$ENTORNO" \
    bash "$DIR_SCRIPT/detener-servidor.sh" >/dev/null 2>&1 || true

  if [ -n "$ENLACE_PREVIO" ]; then
    cambiar_enlace "$RUNTIME/actual" "$ENLACE_PREVIO"
    if FERRETERIA_RUNTIME="$RUNTIME" FERRETERIA_ENTORNO="$ENTORNO" \
      bash "$DIR_SCRIPT/iniciar-servidor.sh"; then
      if FERRETERIA_RUNTIME="$RUNTIME" FERRETERIA_ENTORNO="$ENTORNO" \
        bash "$DIR_SCRIPT/verificar-servidor.sh" >/dev/null; then
        informar "Se restauró la versión activa anterior"
        return 0
      fi
      error "La versión anterior se activó pero no superó la verificación; revisar el servicio"
    fi
    error "No se pudo reiniciar la versión anterior; revisar el servicio"
  fi

  rm -f -- "$RUNTIME/actual"
  informar "No había versión anterior; se retiró el enlace actual"
  return 0
}

if ! FERRETERIA_RUNTIME="$RUNTIME" FERRETERIA_ENTORNO="$ENTORNO" \
  bash "$DIR_SCRIPT/detener-servidor.sh"; then
  error "No se pudo detener el servidor activo; no se cambió la versión"
fi

if ! verificar_puerto_libre "$PUERTO"; then
  if [ -n "$ENLACE_PREVIO" ]; then
    FERRETERIA_RUNTIME="$RUNTIME" FERRETERIA_ENTORNO="$ENTORNO" \
      bash "$DIR_SCRIPT/iniciar-servidor.sh" >/dev/null 2>&1 || true
  fi
  error "El puerto $PUERTO está ocupado por otro proceso; no se cambió la versión"
fi

cambiar_enlace "$RUNTIME/actual" "releases/$NOMBRE_RELEASE"

if ! FERRETERIA_RUNTIME="$RUNTIME" FERRETERIA_ENTORNO="$ENTORNO" \
  bash "$DIR_SCRIPT/iniciar-servidor.sh"; then
  restaurar_anterior
  error "No se pudo iniciar el release $NOMBRE_RELEASE; el release quedó conservado para diagnóstico"
fi

if ! FERRETERIA_RUNTIME="$RUNTIME" FERRETERIA_ENTORNO="$ENTORNO" \
  bash "$DIR_SCRIPT/verificar-servidor.sh"; then
  restaurar_anterior
  error "El release $NOMBRE_RELEASE no superó la verificación; se revirtió la activación"
fi

if [ -n "$ENLACE_PREVIO" ]; then
  cambiar_enlace "$RUNTIME/anterior" "$ENLACE_PREVIO"
else
  rm -f -- "$RUNTIME/anterior"
fi

informar "Despliegue completado: $NOMBRE_RELEASE"
informar "Versión $VERSION, commit $COMMIT_CORTO, puerto $PUERTO"
informar "No se modificaron MariaDB, migraciones, adjuntos ni el túnel"
