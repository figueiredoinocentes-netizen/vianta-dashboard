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
  it('arredonda meio cêntimo de IVA para o par nos dois sentidos', () => {
    expect(simular(100.75, { ivaPct: 6 }).aPagar).toBe(74.71);
    expect(simular(100.25, { ivaPct: 6 }).aPagar).toBe(74.23);
  });
});
