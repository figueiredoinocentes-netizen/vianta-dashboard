import { useConfiguracoes } from '@/hooks/useOperacoes';

/** Chave em `configuracoes`: margem de negociação (€) das viaturas à venda, definida pelo diretor comercial. */
export const CHAVE_MARGEM_NEGOCIACAO = 'margem_negociacao_venda';
/** Valor de partida enquanto não houver um gravado (decidido 2026-12-14). */
export const MARGEM_NEGOCIACAO_PADRAO = 500;

/** Margem gravada (texto da tabela `configuracoes`) ou o valor de partida. */
export function lerMargemNegociacao(valor: string | null | undefined): number {
  const n = Number(String(valor ?? '').replace(',', '.').trim());
  return valor != null && String(valor).trim() !== '' && Number.isFinite(n) && n >= 0 ? n : MARGEM_NEGOCIACAO_PADRAO;
}

/** Preço mínimo a que a comercial pode fechar: preço da ficha − margem (nunca negativo). */
export const precoMinimo = (preco: number, margem: number) => Math.max(0, Math.round((preco - margem) * 100) / 100);

export function useMargemNegociacao(): number {
  const { data } = useConfiguracoes();
  return lerMargemNegociacao(data?.find((c) => c.chave === CHAVE_MARGEM_NEGOCIACAO)?.valor);
}
