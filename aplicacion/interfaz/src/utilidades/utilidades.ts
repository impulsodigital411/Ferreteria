import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function combinarClases(...valores: ClassValue[]) {
  return twMerge(clsx(valores));
}

export function claveIdempotencia(prefijo: string) {
  const aleatorio = typeof globalThis.crypto?.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefijo}-${aleatorio}`.slice(0, 96);
}

export function fechaHora(valor: string) {
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
  }).format(new Date(valor));
}

export function tamanoArchivo(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
