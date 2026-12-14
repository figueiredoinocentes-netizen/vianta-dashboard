import { describe, expect, it } from 'vitest';
import { MARGEM_NEGOCIACAO_PADRAO, lerMargemNegociacao, precoMinimo } from '@/lib/operacoes/negociacao';

describe('margem de negociação', () => {
  it('sem valor gravado usa os 500 €', () => {
    expect(MARGEM_NEGOCIACAO_PADRAO).toBe(500);
    expect(lerMargemNegociacao(undefined)).toBe(500);
    expect(lerMargemNegociacao('')).toBe(500);
    expect(lerMargemNegociacao('abc')).toBe(500);
  });

  it('lê o valor gravado (aceita vírgula e 0)', () => {
    expect(lerMargemNegociacao('750')).toBe(750);
    expect(lerMargemNegociacao('250,5')).toBe(250.5);
    expect(lerMargemNegociacao('0')).toBe(0);
  });

  it('preço mínimo = preço − margem, nunca negativo', () => {
    expect(precoMinimo(19500, 500)).toBe(19000);
    expect(precoMinimo(300, 500)).toBe(0);
  });
});
