export function esIdPersistente(valor: unknown): valor is string {
  return typeof valor === 'string' && /^[1-9][0-9]{0,19}$/.test(valor)
    && BigInt(valor) <= 18_446_744_073_709_551_615n;
}
