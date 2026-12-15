import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const formato = 'scrypt$1';
const opciones = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 ** 2 };
const longitudSal = 16;
const longitudHuella = 32;

function derivarHuella(contrasena: string, sal: Buffer): Promise<Buffer> {
  return new Promise((resolver, rechazar) => {
    scrypt(contrasena, sal, longitudHuella, opciones, (error, huella) => {
      if (error) rechazar(error);
      else resolver(huella);
    });
  });
}

export async function crearHashContrasena(contrasena: string): Promise<string> {
  const sal = randomBytes(longitudSal);
  const huella = await derivarHuella(contrasena, sal);
  return `${formato}$${sal.toString('base64url')}$${huella.toString('base64url')}`;
}

export async function verificarContrasena(contrasena: string, hashGuardado?: string): Promise<boolean> {
  const partes = hashGuardado?.match(/^scrypt\$1\$([A-Za-z0-9_-]{22})\$([A-Za-z0-9_-]{43})$/);
  const sal = partes ? Buffer.from(partes[1], 'base64url') : Buffer.alloc(longitudSal);
  const esperada = partes ? Buffer.from(partes[2], 'base64url') : Buffer.alloc(longitudHuella);
  const coincide = timingSafeEqual(await derivarHuella(contrasena, sal), esperada);
  return Boolean(partes) && coincide;
}
