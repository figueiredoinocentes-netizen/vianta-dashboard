import { describe, expect, it } from 'vitest';
import { calcularMatriz, CRITERIOS_PADRAO, totalDe } from '@/lib/plMatriz';
import type { Carro, Movimento } from '@/lib/operacoes/types';

let id = 0;
const mov = (p: Partial<Movimento>): Movimento => ({ id: ++id, data: '2026-10-10', tipo: 'Custo', valor: 0, ...p }) as Movimento;
const todos = () => true;

describe('calcularMatriz', () => {
  const carros = [
    { id: 1, tipo_gestao: 'Venda', preco_compra: '10000' },
    { id: 2, tipo_gestao: 'Venda', preco_compra: '8000' },
    { id: 3, tipo_gestao: 'Aluguer' },
  ] as unknown as Carro[];

  it('venda de viatura: receita na Garagem e compra + custos no Custo das vendas', () => {
    const r = calcularMatriz(
      [
        mov({ tipo: 'Venda', carro_id: 1, valor: 14760, valor_sem_iva: 12000, centro_custo: 'Stand' }),
        mov({ carro_id: 1, valor: -615, valor_sem_iva: -500, categoria: 'Preparação', data: '2026-08-01' }),
        mov({ carro_id: 2, valor: -123, valor_sem_iva: -100, categoria: 'Manutenção' }), // carro 2 não vendido
      ],
      carros, todos,
    );
    expect(r.linhas.garagem.Stand).toBe(12000);
    expect(r.linhas.custo_vendas.Stand).toBe(10500);
    expect(r.linhas.manutencao.Stand).toBe(0);
    expect(r.emStock).toBe(100);
    expect(r.margem.Stand).toBe(1500);
  });

  it('custos por centro de custo; Geral fica em estrutura; sem centro fica por classificar', () => {
    const r = calcularMatriz(
      [
        mov({ carro_id: 3, valor: -100, categoria: 'Manutenção', centro_custo: 'TVDE' }),
        mov({ valor: -50, categoria: 'Eletricidade', centro_custo: 'Geral' }),
        mov({ valor: -30, categoria: 'Outro' }),
        mov({ valor: -20, categoria: 'Subcontratação de serviços', centro_custo: 'Turismo' }),
      ],
      carros, todos,
    );
    expect(r.linhas.manutencao.TVDE).toBe(100);
    expect(r.linhas.outros.Turismo).toBe(20);
    expect(r.estrutura).toBe(50);
    expect(r.porClassificar.gastos).toBe(30);
  });

  it('pessoal por pessoa (Francisco 50/50) e linha imputável por %', () => {
    const r = calcularMatriz(
      [
        mov({ valor: -1000, categoria: 'Pessoal', contraparte: 'Francisco Inocentes' }),
        mov({ valor: -200, categoria: 'Seguro', centro_custo: 'Geral' }),
      ],
      carros, todos,
      { ...CRITERIOS_PADRAO, linhas: { seguros: { TVDE: 75, Stand: 25 } } },
    );
    expect(r.linhas.pessoal).toEqual({ TVDE: 500, Turismo: 0, Stand: 500 });
    expect(r.linhas.seguros).toEqual({ TVDE: 150, Turismo: 0, Stand: 50 });
    expect(totalDe(r.gastos)).toBe(1200);
  });

  it('faturas SAF-T anuladas não contam', () => {
    const r = calcularMatriz(
      [
        mov({ n_documento: 'SAFT FT 1', valor: 100, centro_custo: 'Turismo' }),
        mov({ n_documento: 'SAFT FT 2', valor: 100, centro_custo: 'Turismo', descricao: '[ANULADA] x' }),
      ],
      carros, todos,
    );
    expect(r.linhas.turismo.Turismo).toBe(100);
  });

  it('fatura SAF-T de venda liga ao carro pela matrícula; venda registada + fatura conta uma vez', () => {
    const cs = [{ id: 9, tipo_gestao: 'Venda', matricula: 'AB-12-CD', preco_compra: '5000' }] as unknown as Carro[];
    const r = calcularMatriz(
      [
        mov({ n_documento: 'SAFT FT 9', valor: 8000, valor_sem_iva: 8000, centro_custo: 'Stand', descricao: 'Venda Fiat AB-12-CD', data: '2026-10-05' }),
        mov({ tipo: 'Venda', carro_id: 9, valor: 8000, valor_sem_iva: 8000, centro_custo: 'Stand', data: '2026-10-05' }),
        mov({ carro_id: 9, valor: -300, categoria: 'Pneus', data: '2026-09-01' }),
        mov({ carro_id: 9, valor: -50, categoria: 'Manutenção', centro_custo: 'TVDE', data: '2026-11-01' }), // depois da venda
      ],
      cs, todos,
    );
    expect(r.linhas.garagem.Stand).toBe(8000);
    expect(r.linhas.custo_vendas.Stand).toBe(5300);
    expect(r.linhas.manutencao.TVDE).toBe(50);
    expect(r.semPrecoCompra).toEqual([]);
  });
});

describe('comissão do investidor', () => {
  const venda = (carro_id: number) =>
    mov({ tipo: 'Venda', carro_id, valor: 12300, valor_sem_iva: 10000, centro_custo: 'Stand' });

  it('viatura de investidor com %: comissão = % da margem da venda', () => {
    const cs = [{ id: 1, tipo_gestao: 'Venda', preco_compra: '7000', investidor_id: 5, proprietario: 'Bernardo Leal', pct_investidor: 50 }] as unknown as Carro[];
    const r = calcularMatriz([venda(1), mov({ carro_id: 1, valor: -1000, valor_sem_iva: -1000, data: '2026-09-01' })], cs, todos);
    expect(r.linhas.comissoes_investidores.Stand).toBe(1000); // 50% de (10000 − 7000 − 1000)
    expect(r.margem.Stand).toBe(1000);
    expect(r.semPctInvestidor).toEqual([]);
  });

  it('viatura de investidor sem %: sem comissão e entra no aviso', () => {
    const cs = [{ id: 1, tipo_gestao: 'Venda', preco_compra: '7000', proprietario: 'Bernardo Leal' }] as unknown as Carro[];
    const r = calcularMatriz([venda(1)], cs, todos);
    expect(r.linhas.comissoes_investidores.Stand).toBe(0);
    expect(r.semPctInvestidor.map((s) => s.carroId)).toEqual([1]);
  });

  it('viatura da Vianta não tem comissão; sem proprietário entra no aviso', () => {
    const cs = [
      { id: 1, tipo_gestao: 'Venda', preco_compra: '7000', proprietario: 'VIANTA' },
      { id: 2, tipo_gestao: 'Venda', preco_compra: '7000', proprietario: null },
    ] as unknown as Carro[];
    const r = calcularMatriz([venda(1), venda(2)], cs, todos);
    expect(r.linhas.comissoes_investidores.Stand).toBe(0);
    expect(r.semProprietario.map((s) => s.carroId)).toEqual([2]);
  });
});

describe('comissão do investidor registada no Financeiro', () => {
  it('usa o movimento registado (não calcula outra vez) e não o conta como custo da viatura', () => {
    const cs = [{ id: 1, tipo_gestao: 'Venda', preco_compra: '7000', investidor_id: 5, proprietario: 'Bernardo Leal', pct_investidor: 50 }] as unknown as Carro[];
    const r = calcularMatriz(
      [
        mov({ tipo: 'Venda', carro_id: 1, valor: 12300, valor_sem_iva: 10000, centro_custo: 'Stand' }),
        mov({ carro_id: 1, valor: -900, valor_sem_iva: -900, categoria: 'Comissão a investidores', centro_custo: 'Stand' }),
      ],
      cs, todos,
    );
    expect(r.linhas.comissoes_investidores.Stand).toBe(900);
    expect(r.linhas.custo_vendas.Stand).toBe(7000);
  });
});

describe('comissão do investidor em valor fixo no P&L', () => {
  it('sem % mas com valor fixo: não entra no aviso e usa o valor', () => {
    const cs = [{ id: 1, tipo_gestao: 'Venda', preco_compra: '7000', investidor_id: 5, proprietario: 'X', pct_investidor: null, comissao_investidor_venda: 800 }] as unknown as Carro[];
    const r = calcularMatriz([mov({ tipo: 'Venda', carro_id: 1, valor: 12300, valor_sem_iva: 10000, centro_custo: 'Stand' })], cs, todos);
    expect(r.semPctInvestidor).toEqual([]);
    expect(r.linhas.comissoes_investidores.Stand).toBe(800);
  });
});
