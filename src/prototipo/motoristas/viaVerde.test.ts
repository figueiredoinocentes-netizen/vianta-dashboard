import { describe, expect, it } from 'vitest';
import { lerViaVerde } from './viaVerde';

const contexto = {
  fim: '2026-12-20',
  equipa: [],
  permiteMotorista: () => true,
  vinculos: [
    { pessoaId: 1, carro: 'AA-11-BB · Exemplo', inicio: '2026-11-01', fim: '2026-12-12' },
    { pessoaId: 2, carro: 'AA-11-BB · Exemplo', inicio: '2026-12-13', fim: '' },
  ],
};
const linha = ['100', '00123', 'AA-11-BB', 'Portagens', '--', '--', '12-12-2026 10:00:00', 'Saída A', 'Operador', '1,49'];

describe('Importação do aviso Via Verde', () => {
  it('imputa pela saída, mesmo quando o aviso chega depois da troca de motorista', () => {
    expect(lerViaVerde([linha], contexto)[0]).toMatchObject({ destino: 'm1', data: '2026-12-12', valor: 1.49 });
    const posterior = [...linha];
    posterior[6] = '13-12-2026 10:00:00';
    expect(lerViaVerde([posterior], contexto)[0].destino).toBe('m2');
  });
  it('separa colaboradores e remete os conflitos ou pagamentos bloqueados para associação', () => {
    const destino = (overrides: Partial<typeof contexto>) => lerViaVerde([linha], { ...contexto, ...overrides })[0].destino;
    expect(destino({ equipa: [{ via: '00123' }] })).toBe('c0');
    expect(destino({ equipa: [{ via: '00123' }, { via: 'AA11BB' }] })).toBe('');
    expect(destino({ permiteMotorista: () => false })).toBe('');
    expect(destino({ vinculos: [...contexto.vinculos, { ...contexto.vinculos[0], pessoaId: 3 }] })).toBe('');
  });
  it('rejeita duplicações e datas inválidas ou posteriores ao fecho', () => {
    expect(() => lerViaVerde([linha, linha], contexto)).toThrow(/repetido/);
    for (const data of ['31-11-2026 10:00:00', '21-12-2026 10:00:00']) {
      const invalida = [...linha];
      invalida[6] = data;
      expect(() => lerViaVerde([linha, invalida], contexto)).toThrow(/Linha Via Verde 3/);
    }
  });
});
