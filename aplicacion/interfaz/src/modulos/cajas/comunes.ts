import type { MedioCaja, OrigenMovimientoCaja, TipoMovimientoCaja } from '@/servicios/api';

export const MEDIOS_CAJA: readonly MedioCaja[] = ['efectivo', 'transferencia', 'tarjeta'];
export const TIPOS_MOVIMIENTO_CAJA: readonly TipoMovimientoCaja[] = ['ingreso', 'egreso'];
export const ORIGENES_MOVIMIENTO_CAJA: readonly OrigenMovimientoCaja[] = ['manual', 'venta', 'devolucion'];

export const NOMBRES_MEDIOS: Record<MedioCaja, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
};

export const NOMBRES_TIPOS_MOVIMIENTO: Record<TipoMovimientoCaja, string> = {
  ingreso: 'Ingreso',
  egreso: 'Egreso',
};

export const NOMBRES_ORIGENES_MOVIMIENTO: Record<OrigenMovimientoCaja, string> = {
  manual: 'Manual',
  venta: 'Venta',
  devolucion: 'Devolución',
};

export function nombreMedio(medio: MedioCaja) {
  return NOMBRES_MEDIOS[medio];
}

export function nombreTipoMovimiento(tipo: TipoMovimientoCaja) {
  return NOMBRES_TIPOS_MOVIMIENTO[tipo];
}

export function nombreOrigenMovimiento(origen: OrigenMovimientoCaja) {
  return NOMBRES_ORIGENES_MOVIMIENTO[origen];
}

const decimalConSigno = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]{1,2})?$/;

export function aCentavos(valor: string): bigint | null {
  const texto = valor.trim();
  if (!decimalConSigno.test(texto)) return null;
  const negativo = texto.startsWith('-');
  const [entero, fraccion = ''] = (negativo ? texto.slice(1) : texto).split('.');
  const magnitud = BigInt(entero) * 100n + BigInt((fraccion + '00').slice(0, 2));
  return negativo ? -magnitud : magnitud;
}

export function formatearCentavos(valor: bigint): string {
  const signo = valor < 0n ? '-' : '';
  const absoluto = valor < 0n ? -valor : valor;
  return signo + (absoluto / 100n).toString() + '.' + (absoluto % 100n).toString().padStart(2, '0');
}
