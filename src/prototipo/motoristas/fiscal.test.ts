import { describe, expect, it, afterEach } from 'vitest';
import { calcular, GANHOS, PESSOAS, teste, type Regras } from './dados';

describe('Liquidação semanal de contratos TVDE', () => {
  const id = 99990;
  function simular(uber: number, regras: Partial<Regras>) {
    GANHOS[id] = { uber, bolt: 0, gorjetas: 0, portagensPlataforma: 0, bonusPlataforma: 0 };
    return calcular({
      ...PESSOAS[0], id, tipo: 'Slot', linhas: ['TVDE'],
      regras: {
        taxaAdmin: { modo: 'fixa', valor: 20 }, aluguer: 0, ivaSobreTaxa: false,
        ivaPct: 0, irsPct: 0, acrescimoCartoes: 0, ...regras,
      },
    });
  }
  afterEach(() => {
    delete GANHOS[id];
    delete teste.ajustes[id];
    delete teste.negativos[id];
  });
  it('isenta a taxa fixa e respetivo IVA sem ganhos, mesmo com bónus manual', () => {
    teste.ajustes[id] = { bonus: 12, desconto: 0, motivo: 'Teste', tributavel: false };
    expect(simular(0, { ivaTaxa: 23 }).aPagar).toBe(12);
    expect(simular(100, { ivaTaxa: 23 }).aPagar).toBe(87.4);
  });
  it('calcula o IVA a adicionar e o IRS sobre o mesmo líquido com acertos', () => {
    teste.ajustes[id] = { bonus: 0, desconto: 10, motivo: 'Teste', tributavel: false };
    const c = simular(130, { baseFiscal: 'liquido', ivaFaturaPct: 23, irsPct: 11.5 });
    expect(c.bruto).toBe(130);
    expect(c.aPagar).toBe(111.5);
    expect(c.descontos.map(d => d.valor)).toEqual([20, 11.5, -23]);
  });
  it('permite usar o bruto e não tributa saldos líquidos negativos', () => {
    expect(simular(100, { baseFiscal: 'bruto', ivaFaturaPct: 6, irsPct: 25 }).aPagar).toBe(61);
    expect(simular(5, { baseFiscal: 'liquido', ivaFaturaPct: 6, irsPct: 25 }).aPagar).toBe(-15);
  });
  it('arredonda a percentagem em euros, sem forçar todos os empates para o par', () => {
    expect(simular(100.75, { ivaPct: 6 }).aPagar).toBe(74.71);
    expect(simular(690.75, { ivaPct: 6 }).aPagar).toBe(629.30);
    expect(simular(321.75, { ivaPct: 6 }).aPagar).toBe(282.45);
    expect(simular(589.54, { irsPct: 25, baseFiscal: 'bruto' }).aPagar).toBe(422.16);
  });
  it('exclui da base a campanha já paga e aplica a base fiscal só na semana escolhida', () => {
    teste.ajustes[id] = { bonus: 0, desconto: 0, motivo: 'Contrato semanal', tributavel: false,
      baseFiscal: 'bruto', campanhaExcluida: 10 };
    const c = simular(100, { taxaAdmin: { modo: 'pct', valor: 10 }, ivaPct: 6, ivaFaturaPct: 6, baseFiscal: 'liquido' });
    expect(c.base).toBe(90);
    expect(c.bruto).toBe(100);
    expect(c.aPagar).toBe(91.60);
  });
  it('só substitui a taxa Slot quando a semana tem renda e a opção está ativa', () => {
    teste.ajustes[id] = { bonus: 0, desconto: 0, motivo: 'Aluguer', tributavel: false, aluguerSemSlot: true };
    expect(simular(100, {}).aPagar).toBe(80);
    teste.vinculos.push({ ...teste.vinculos[0], inicio: '2020-01-01', fim: '', pessoaId: id, renda: 40 });
    try {
      expect(simular(100, {}).aPagar).toBe(60);
      teste.ajustes[id].aluguerSemSlot = false;
      expect(simular(100, {}).aPagar).toBe(40);
    } finally {
      teste.vinculos.pop();
    }
  });
  it('mantém a dívida até à decisão e separa a compensação do saldo a pagar', () => {
    expect(simular(5, {}).aPagar).toBe(-15);
    teste.negativos[id] = 'Transitar';
    expect(simular(5, {})).toMatchObject({ aPagar: 0, compensacao: 15, destinoDefice: 'Transitar' });
  });
});

describe('Prestações fixas de défice', () => {
  it('assinala o cêntimo em falta e limita a última cobrança ao saldo', async () => {
    const { prestacao, porLiquidar } = await import('./dados');
    const plano = { id: 58, pessoaId: 99, motivo: 'Teste', capital: 100, jurosPct: 0,
      prestacoes: 3, pagas: 3, parcelaFixa: 33.33, estado: 'Saldo a conferir' as const };
    expect(porLiquidar(plano)).toBe(0.01);
    expect(prestacao(plano)).toBe(0);
    expect(prestacao({ ...plano, pagas: 2, parcelaFixa: 33.34 })).toBe(33.32);
  });
});
