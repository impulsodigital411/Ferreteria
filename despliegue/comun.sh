#!/usr/bin/env bash

# Funciones compartidas por los scripts de despliegue.
# No cargar ni imprimir credenciales: el proceso lee FERRETERIA_* mediante dotenv.

RUTA_REPO_PREDETERMINADA="/mnt/datos/CodigosYFuncionalidades/Ferreteria-MyA"
RUTA_RUNTIME_PREDETERMINADA="/home/dogo/ferreteria-mya-app"
RUTA_ENTORNO_PREDETERMINADA="/home/dogo/ferreteria-mya.env"
PUERTO_SALUD_PREDETERMINADO="8082"

informar() {
  printf '%s\n' "$*"
}

error() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

requerir_comando() {
  command -v "$1" >/dev/null 2>&1 || error "Falta el comando requerido: $1"
}

resolver_runtime() {
  printf '%s\n' "${FERRETERIA_RUNTIME:-$RUTA_RUNTIME_PREDETERMINADA}"
}

resolver_entorno() {
  printf '%s\n' "${FERRETERIA_ENTORNO:-$RUTA_ENTORNO_PREDETERMINADA}"
}

preparar_runtime() {
  local runtime="$1"
  umask 027
  mkdir -p -- "$runtime" "$runtime/releases" "$runtime/registros"
  chmod 750 "$runtime" "$runtime/releases" "$runtime/registros" 2>/dev/null || true
}

bloquear_despliegue() {
  local runtime="$1"
  requerir_comando flock
  exec 9>"$runtime/despliegue.lock"
  flock -n 9 || error "Hay otro despliegue o reversión en curso"
}

verificar_node() {
  local version
  version="$(node --version 2>/dev/null)" || error "Node.js no está disponible"
  node -e 'const [mayor, menor] = process.versions.node.split(".").map(Number); process.exit(mayor > 20 || (mayor === 20 && menor >= 19) ? 0 : 1);' \
    || error "Se requiere Node.js >= 20.19 (detectado $version)"
}

verificar_archivo_entorno() {
  local archivo="$1"
  [ -f "$archivo" ] || error "No existe el archivo de entorno: $archivo"
  [ -r "$archivo" ] || error "No se puede leer el archivo de entorno: $archivo"
}

resolver_release_por_enlace() {
  local runtime="$1" enlace="$2" destino
  [ -L "$enlace" ] || return 1
  destino="$(readlink -f -- "$enlace" 2>/dev/null)" || return 1
  [ -d "$destino" ] || return 1
  case "$destino" in
    "$runtime"/releases/*) printf '%s\n' "$destino" ;;
    *) return 1 ;;
  esac
}

resolver_release_activo() {
  local runtime="$1"
  resolver_release_por_enlace "$runtime" "$runtime/actual"
}

leer_metadato_release() {
  local release="$1" nombre="$2"
  local archivo="$release/.ferreteria-$nombre"
  [ -f "$archivo" ] || return 1
  tr -d '\r\n' < "$archivo"
}

validar_release() {
  local release="$1"
  [ -d "$release" ] || error "No existe el release indicado: $release"
  [ -f "$release/aplicacion/servidor/dist/inicio-servidor.js" ] \
    || error "El release no contiene el servidor compilado"
  [ -f "$release/aplicacion/interfaz/dist/index.html" ] \
    || error "El release no contiene la interfaz compilada"
  [ -n "$(leer_metadato_release "$release" version 2>/dev/null || true)" ] \
    || error "El release no registra la versión desplegada"
  [ -n "$(leer_metadato_release "$release" commit 2>/dev/null || true)" ] \
    || error "El release no registra el commit desplegado"
}

cambiar_enlace() {
  local enlace="$1" destino="$2" temporal
  temporal="$(dirname -- "$enlace")/.$(basename -- "$enlace").$$"
  rm -f -- "$temporal"
  ln -s "$destino" "$temporal"
  mv -Tf -- "$temporal" "$enlace"
}

resolver_puerto_salud() {
  local release="$1" archivo="$2" puerto
  if [ -n "${FERRETERIA_PUERTO_SALUD:-}" ]; then
    case "$FERRETERIA_PUERTO_SALUD" in
      ''|*[!0-9]*) error "FERRETERIA_PUERTO_SALUD debe ser un puerto numérico" ;;
    esac
    printf '%s\n' "$FERRETERIA_PUERTO_SALUD"
    return
  fi

  puerto="$(cd "$release" && DOTENV_CONFIG_PATH="$archivo" node --input-type=module -e '
    import "dotenv/config";
    const puerto = process.env.PUERTO_SERVIDOR ?? "8082";
    if (!/^\d+$/.test(puerto) || Number(puerto) < 1 || Number(puerto) > 65535) process.exit(1);
    process.stdout.write(puerto);
  ')" || error "No se pudo leer PUERTO_SERVIDOR del archivo de entorno"
  printf '%s\n' "$puerto"
}

verificar_puerto_libre() {
  local puerto="$1"
  node -e '
    const net = require("node:net");
    const servidor = net.createServer();
    servidor.once("error", () => process.exit(1));
    servidor.listen(Number(process.argv[1]), "127.0.0.1", () => servidor.close(() => process.exit(0)));
  ' "$puerto"
}

validar_configuracion_entorno() {
  local release="$1" archivo="$2" runtime="$3"
  if ! (cd "$release" && DOTENV_CONFIG_PATH="$archivo" node --input-type=module -e '
    import "dotenv/config";
    import { statSync } from "node:fs";
    import { isAbsolute, relative, resolve, sep } from "node:path";

    const directorio = (process.env.FERRETERIA_ADJUNTOS_DIR ?? "").trim();
    if (!directorio || !isAbsolute(directorio)) process.exit(1);

    const ruta = resolve(directorio);
    const releases = resolve(process.argv[1], "releases");
    const relativa = relative(releases, ruta);
    const fueraDeReleases = relativa === ".." || relativa.startsWith(`..${sep}`) || isAbsolute(relativa);
    if (!fueraDeReleases) process.exit(1);

    try {
      if (!statSync(ruta).isDirectory()) process.exit(1);
    } catch {
      process.exit(1);
    }
  ' "$runtime"); then
    error "FERRETERIA_ADJUNTOS_DIR debe ser un directorio absoluto existente y fuera de releases"
  fi
}

verificar_procesamiento_imagenes() {
  local release="$1" archivo="$2" exigir="${3:-false}" salida
  local comprobador="$release/aplicacion/servidor/dist/modulos/compras/comprobar-imagenes.js"
  if [ ! -f "$comprobador" ]; then
    if [ "$exigir" = "true" ]; then
      error "El release no incluye la comprobación del procesador de imágenes"
    fi
    return 0
  fi

  if ! salida="$(
    cd "$release" || exit 1
    ulimit -c 0 2>/dev/null || true
    DOTENV_CONFIG_PATH="$archivo" node "$comprobador" 2>&1
  )"; then
    error "El procesador de imágenes no es compatible en este servidor; no se modificó la versión activa. ${salida}"
  fi
  informar "$salida"
}
