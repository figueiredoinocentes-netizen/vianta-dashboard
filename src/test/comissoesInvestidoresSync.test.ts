import { describe, expect, it } from 'vitest';
import { comissoesEmFalta } from '../../netlify/functions/comissoes-investidores-sync.js';
import { resumoCarro } from '@/lib/operacoes/custos';
import type { Carro, Movimento } from '@/lib/operacoes/types';

const carro = { id: 1, matricula: 'BS-15-VI', estado: 'Vendido', tipo_gestao: 'Venda', investidor_id: 5, proprietario: 'Bernardo Leal', pct_investidor: 50, preco_compra: null, preco_venda: '21750', iva_venda: 23, data_venda: '2026-10-30' };
const movs = [
  { id: 1, carro_id: 1, data: '2026-09-25', tipo: 'Compra', valor: -14366, valor_sem_iva: -14366 },
  { id: 2, carro_id: 1, data: '2026-10-30', tipo: 'Venda', valor: 21750, valor_sem_iva: 17682.93 },
  { id: 3, carro_id: 1, data: '2026-09-25', tipo: 'Custo', valor: -24.6, valor_sem_iva: -20 },
];

describe('comissoes-investidores-sync', () => {
  it('cria a comissão com o mesmo valor que a ficha da viatura', () => {
    const [m] = comissoesEmFalta(movs, [carro], [{ id: 5, nome: 'Bernardo Leal' }]);
    const ficha = resumoCarro(carro as unknown as Carro, movs as unknown as Movimento[]);
    expect(m.valor).toBe(-ficha.comissaoInvestidor);
    expect(m).toMatchObject({ carro_id: 1, data: '2026-10-30', categoria: 'Comissão a investidores', contraparte: 'Bernardo Leal', estado_validacao: 'provisorio' });
  });

  it('não cria se já existe, se falta a %, se falta a compra ou se é da Vianta', () => {
    const jaTem = [...movs, { id: 4, carro_id: 1, data: '2026-10-30', tipo: 'Custo', categoria: 'Comissão a investidores', valor: -1000 }];
    expect(comissoesEmFalta(jaTem, [carro])).toEqual([]);
    expect(comissoesEmFalta(movs, [{ ...carro, pct_investidor: null }])).toEqual([]);
    expect(comissoesEmFalta(movs.filter((m) => m.tipo !== 'Compra'), [carro])).toEqual([]);
    expect(comissoesEmFalta(movs, [{ ...carro, investidor_id: null, proprietario: 'VIANTA' }])).toEqual([]);
  });

  it('com a comissão registada, a ficha usa o valor registado', () => {
    const jaTem = [...movs, { id: 4, carro_id: 1, data: '2026-10-30', tipo: 'Custo', categoria: 'Comissão a investidores', valor: -1000, valor_sem_iva: -1000 }];
    const r = resumoCarro(carro as unknown as Carro, jaTem as unknown as Movimento[]);
    expect(r.comissaoInvestidor).toBe(1000);
    expect(r.margem).toBe(Math.round((r.margemBruta - 1000) * 100) / 100);
  });
});

describe('comissão do investidor em valor fixo', () => {
  const fixo = { ...carro, pct_investidor: null, comissao_investidor_venda: 1500 };

  it('a função regista o valor fixo e a ficha usa-o', () => {
    const [m] = comissoesEmFalta(movs, [fixo]);
    expect(m.valor).toBe(-1500);
    expect(m.descricao).toContain('valor fixo');
    const r = resumoCarro(fixo as unknown as Carro, movs as unknown as Movimento[]);
    expect(r.comissaoInvestidor).toBe(1500);
    expect(r.comissaoFixa).toBe(1500);
    expect(r.faltaPct).toBe(false);
    expect(r.margem).toBe(Math.round((r.margemBruta - 1500) * 100) / 100);
  });

  it('lerComissaoInvestidor valida % e valor', async () => {
    const { lerComissaoInvestidor } = await import('@/lib/operacoes/custos');
    expect(lerComissaoInvestidor('pct', '30', '')).toEqual({ pct_investidor: 30, comissao_investidor_venda: null });
    expect(lerComissaoInvestidor('valor', '', '1.500,50')).toEqual({ pct_investidor: null, comissao_investidor_venda: 1500.5 });
    expect('erro' in lerComissaoInvestidor('pct', '120', '')).toBe(true);
    expect('erro' in lerComissaoInvestidor('valor', '', '')).toBe(true);
  });
});
