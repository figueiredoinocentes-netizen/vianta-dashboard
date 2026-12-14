import { describe, expect, it } from 'vitest';
import { valorFaturadoDe, valoresVenda, vendasProvisorias } from '@/lib/operacoes/vendaDetalhes';
import type { Movimento } from '@/lib/operacoes/types';

describe('valor da venda num só sítio (contrato)', () => {
  it('calcula o movimento de venda a partir do valor real e do IVA da ficha', () => {
    expect(valoresVenda(24600, 23)).toEqual({ valor: 24600, valor_sem_iva: 20000, iva: 4600 });
    expect(valoresVenda(15000, 0)).toEqual({ valor: 15000, valor_sem_iva: 15000, iva: 0 });
  });

  it('sem IVA na ficha deixa o s/ IVA por indicar', () => {
    expect(valoresVenda(19500, null)).toEqual({ valor: 19500, valor_sem_iva: null, iva: null });
  });

  it('valor faturado vazio é o valor real da venda', () => {
    expect(valorFaturadoDe({ valor_total: '33000', valor_faturado: null })).toBe(33000);
    expect(valorFaturadoDe({ valor_total: 33000, valor_faturado: '' })).toBe(33000);
    expect(valorFaturadoDe({ valor_total: 33000, valor_faturado: '25000' })).toBe(25000);
  });

  it('só as vendas provisórias do contrato seguem o valor do contrato', () => {
    const m = (id: number, extra: Partial<Movimento>) => ({ id, ...extra }) as Movimento;
    const movs = [
      m(1, { venda_id: 7, tipo: 'Venda', estado_validacao: 'provisorio' }),
      m(2, { venda_id: 7, tipo: 'Venda', estado_validacao: 'validado' }),
      m(3, { venda_id: 7, tipo: 'Receita', estado_validacao: 'provisorio' }),
      m(4, { venda_id: 8, tipo: 'Venda', estado_validacao: 'provisorio' }),
    ];
    expect(vendasProvisorias(movs, 7).map((x) => x.id)).toEqual([1]);
  });
});
