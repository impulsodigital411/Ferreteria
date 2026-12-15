import { describe, expect, it } from 'vitest';
import { construirServidor } from './servidor.js';

describe('ruta de salud', () => {
  it('responde ok', async () => {
    const { servidor } = await construirServidor();
    const respuesta = await servidor.inject({
      method: 'GET',
      url: '/api/salud',
    });

    expect(respuesta.statusCode).toBe(200);
    const cuerpo = respuesta.json() as { ok: boolean; servicio: string; timestamp: string };
    expect(cuerpo.ok).toBe(true);
    expect(cuerpo.servicio).toBe('servidor-ferreteria');
    expect(typeof cuerpo.timestamp).toBe('string');

    await servidor.close();
  });
});
