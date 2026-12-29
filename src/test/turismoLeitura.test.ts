import { afterEach, describe, expect, it, vi } from 'vitest';
import { handler } from '../../netlify/functions/turismo-leitura.js';

const pedir = (httpMethod: string, type: string) => handler({ httpMethod, queryStringParameters: { type } });
const origem = (linhas: unknown) => {
  const f = vi.fn(async () => new Response(JSON.stringify(linhas), { status: 200 }));
  vi.stubGlobal('fetch', f);
  return f;
};
afterEach(() => vi.unstubAllGlobals());

describe('turismo-leitura', () => {
  it('recusa qualquer escrita sem contactar a origem', async () => {
    const f = origem([]);
    for (const m of ['POST', 'PUT', 'PATCH', 'DELETE']) expect((await pedir(m, 'transfers')).statusCode).toBe(405);
    expect(f).not.toHaveBeenCalled();
  });

  it('recusa tipos fora da lista', async () => {
    const f = origem([]);
    for (const t of ['subscriptions', 'constructor', '']) expect((await pedir('GET', t)).statusCode).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });

  it('não devolve dados pessoais dos clientes', async () => {
    origem([{ id: '1', name: 'SEGREDO', phone: 'SEGREDO', flight: 'SEGREDO', notes: 'SEGREDO', origin: 'SEGREDO', destination: 'SEGREDO', dropoff: 'SEGREDO', child_ages: 'SEGREDO', tour_arrival: 'SEGREDO', hotel: 'SEGREDO', novo_campo: 'SEGREDO', price: '25', time: '09:30' }]);
    const r = await pedir('GET', 'transfers');
    expect(r.body).not.toContain('SEGREDO');
    expect(JSON.parse(r.body)[0]).toMatchObject({ id: '1', price: '25', time: '09:30' });
  });

  it('encurta motoristas e tira matrículas', async () => {
    origem([{ id: 1, name: 'Nome Do Apelido', phone: '900000000', plate: 'ZZ-11-AA', car: 'Sedan Exemplo 22-ZZ-33' }]);
    expect(JSON.parse((await pedir('GET', 'drivers')).body)[0]).toEqual({ id: 1, name: 'Nome A.', active: '', category: '', vehicle_type: '', color: '', car: 'Sedan Exemplo' });
    origem([{ id: 1, name: 'Sedan Exemplo 11-ZZ-22' }]);
    expect(JSON.parse((await pedir('GET', 'vehicles')).body)[0].name).toBe('Sedan Exemplo');
  });
});
