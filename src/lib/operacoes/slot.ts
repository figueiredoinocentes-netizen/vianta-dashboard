import { useConfiguracoes } from '@/hooks/useOperacoes';

/** Chave em `configuracoes`: valor semanal tabelado do Slot (€), definido nas Definições → Comercial. */
export const CHAVE_VALOR_SLOT = 'valor_semanal_slot';
/** Valor de partida enquanto não houver um gravado (oferta Slot: 35 €/semana). */
export const VALOR_SLOT_PADRAO = 35;

export function lerValorSlot(valor: string | null | undefined): number {
  const n = Number(String(valor ?? '').replace(',', '.').trim());
  return valor != null && String(valor).trim() !== '' && Number.isFinite(n) && n >= 0 ? n : VALOR_SLOT_PADRAO;
}

export function useValorSlot(): number {
  const { data } = useConfiguracoes();
  return lerValorSlot(data?.find((c) => c.chave === CHAVE_VALOR_SLOT)?.valor);
}

/** Valor semanal final do slot: tabela − desconto comercial (nunca negativo). */
export const valorSlotFinal = (tabela: number, desconto: number | null | undefined) =>
  Math.max(0, Math.round((tabela - (Number(desconto) || 0)) * 100) / 100);
