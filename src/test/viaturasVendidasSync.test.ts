import { describe, expect, it } from 'vitest';
// @ts-expect-error — função Netlify em JavaScript (sem tipos)
import { marcaModelo, viaturasEmFalta } from '../../netlify/functions/viaturas-vendidas-sync.js';

const venda = (o: Record<string, unknown>) => ({
  tipo: 'Custo',
  centro_custo: 'Stand',
  n_documento: 'SAFT 1 2026/1',
  valor: 10000,
  data: '2026-03-01',
  ...o,
});

describe('viaturas-vendidas-sync', () => {
  it('tira marca e modelo da descrição da fatura', () => {
    expect(marcaModelo('Venda VW Touareg CB-61-QL, VIN:WVGZZZ7PZED016268, 262.000kms')).toEqual({ marca: 'VW', marca_modelo: 'Touareg' });
    expect(marcaModelo('Venda viatura Abarth 595 1.4 Pista CB-06-XT')).toEqual({ marca: 'Abarth', marca_modelo: '595 1.4 Pista' });
    expect(marcaModelo('Venda da viatura BYD ATTO 3 CG-21-NA')).toEqual({ marca: 'BYD', marca_modelo: 'ATTO 3' });
  });

  it('cria só as matrículas vendidas que não existem, com a 1.ª venda', () => {
    const r = viaturasEmFalta(
      [
        venda({ descricao: 'Venda VW Touareg CB-61-QL', data: '2026-01-13', valor: 16600 }),
        venda({ descricao: 'Venda VW Touareg CB-61-QL', data: '2026-02-01', valor: 1 }), // repetida: fica a 1.ª
        venda({ descricao: 'Venda Fiat Tipo AL-83-LF' }), // já existe (outro formato)
        venda({ descricao: '[ANULADA] Venda Opel Corsa AA-11-BB' }),
        venda({ descricao: 'Venda Opel Corsa AA-22-BB', centro_custo: 'TVDE' }),
        venda({ descricao: 'Venda Opel Corsa AA-33-BB', n_documento: 'FCT 2026.9' }), // não é SAF-T
        venda({ descricao: 'Venda Opel Corsa AA-44-BB', data: '2025-12-31' }), // antes de DESDE
        venda({ descricao: 'Serviço de preparação' }), // sem matrícula
      ],
      [{ id: 1, matricula: 'al 83 lf' }],
    );
    expect(r).toEqual([
      {
        matricula: 'CB-61-QL',
        marca: 'VW',
        marca_modelo: 'Touareg',
        proprietario: 'VIANTA',
        tipo_gestao: 'Venda',
        estado: 'Vendido',
        data_venda: '2026-01-13',
        preco_venda: '16600',
      },
    ]);
  });
});
