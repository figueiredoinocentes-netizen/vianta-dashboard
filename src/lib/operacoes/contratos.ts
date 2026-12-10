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

/** Fonte da lista a partir do que veio do CRM (RAW_LEADS "Fonte"). Sem correspondência óbvia, fica por escolher. */
export function fonteDaLead(fonteCrm: string | null | undefined): string {
  const f = (fonteCrm || '').trim();
  if ((FONTES as readonly string[]).includes(f)) return f;
  if (/facebook|instagram|meta/i.test(f)) return 'Anúncios Meta';
  if (/email/i.test(f)) return 'Email marketing';
  if (/refer[eê]ncia|boca a boca/i.test(f)) return 'Referência';
  return '';
}
