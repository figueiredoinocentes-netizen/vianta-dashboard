import { describe, expect, it } from 'vitest';
import { estadoEscolhivel } from '@/lib/operacoes/constants';

describe('estado Vendido só pelo contrato', () => {
  it('não deixa escolher Vendido à mão numa viatura por vender', () => {
    expect(estadoEscolhivel('Vendido', 'Para Venda')).toBe(false);
    expect(estadoEscolhivel('Vendido', null)).toBe(false);
  });

  it('mantém Vendido numa viatura já vendida (pelo contrato)', () => {
    expect(estadoEscolhivel('Vendido', 'Vendido')).toBe(true);
  });

  it('não mexe nos outros estados', () => {
    expect(estadoEscolhivel('Para Venda', 'Alugado')).toBe(true);
    expect(estadoEscolhivel('Manutenção', 'Vendido')).toBe(true);
  });
});
