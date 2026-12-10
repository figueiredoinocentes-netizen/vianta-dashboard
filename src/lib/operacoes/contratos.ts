import type { Contrato } from './types';

export const TIPOS_CONTRATO: Record<Contrato['tipo'], string> = { compra: 'Compra', aluguer: 'Aluguer', slot: 'Slot' };

/** Valor do contrato: preço na compra, valor semanal no aluguer/slot. */
export const campoValor = (c: Contrato) => (c.tipo === 'compra' ? 'valor_total' : 'valor_semanal');
export const valorDe = (c: Contrato) => {
  const v = c[campoValor(c)];
  return v == null || v === '' ? null : Number(v);
};

/** O que falta preencher à mão num contrato. */
export function emFalta(c: Contrato): string[] {
  const f: string[] = [];
  if (!c.tipo_cliente) f.push('tipo de cliente');
  if (!valorDe(c)) f.push(c.tipo === 'compra' ? 'valor' : 'valor semanal');
  if (c.tipo !== 'slot' && !c.carro_id) f.push('viatura');
  return f;
}

export const dataPt = (d: string | null | undefined) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '—');

/** Fonte da conversão: o canal que trouxe ESTE negócio (decidido 2026-12-10). */
export const FONTES = ['Anúncios Meta', 'Email marketing', 'Referência', 'Cliente existente', 'Inbound/orgânico'] as const;

/** Fonte sugerida a partir da lead (formulário do CRM). Só os anúncios Meta se deduzem sozinhos. */
export function fonteDaLead(fonteLead: string | null | undefined): string {
  return /facebook|instagram|meta|\bfb\b|\big\b/i.test(fonteLead || '') ? 'Anúncios Meta' : '';
}
