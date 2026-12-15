import type { Contrato } from './types';

export const TIPOS_CONTRATO: Record<Contrato['tipo'], string> = { compra: 'Compra', aluguer: 'Aluguer', slot: 'Slot' };

/** Valor do contrato: preço na compra, valor semanal no aluguer/slot. */
export const campoValor = (c: Contrato) => (c.tipo === 'compra' ? 'valor_total' : 'valor_semanal');
export const valorDe = (c: Contrato) => {
  const v = c[campoValor(c)];
  return v == null || v === '' ? null : Number(v);
};

/** O que falta preencher à mão num contrato. */
/**
 * Estado único de um contrato (decidido 2026-12-15): o registo foi fechado ou não. Fechar o registo exige
 * os campos obrigatórios de cada tipo; os contratos até outubro de 2026 foram dados como fechados.
 */
export const registoFechado = (c: Contrato) => !!c.registo_fechado_em;

/**
 * O que falta num contrato. `vendaRegistada` (só Compra): a venda já está no Financeiro.
 * Sem ela, ou num Slot/Aluguer sem registo fechado, falta também "fechar registo"
 * (é o que o pop-up pede ao abrir o contrato).
 */
export function emFalta(c: Contrato, vendaRegistada?: boolean): string[] {
  const f: string[] = [];
  // Slot e Aluguer: o cliente é sempre Motorista TVDE (fica gravado ao fechar o registo).
  if (!c.tipo_cliente && c.tipo === 'compra') f.push('tipo de cliente');
  if (!valorDe(c)) f.push(c.tipo === 'compra' ? 'valor' : 'valor semanal');
  if (c.tipo !== 'slot' && !c.carro_id) f.push('viatura');
  if (!c.fonte) f.push('fonte');
  const porFechar = c.tipo === 'compra' ? vendaRegistada === false : !c.registo_fechado_em;
  if (porFechar) f.push('fechar registo');
  return f;
}

export const dataPt = (d: string | null | undefined) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '—');

/** Fonte da conversão: o canal que trouxe ESTE negócio (decidido 2026-12-10). */
export const FONTES = ['Anúncios Meta', 'Email marketing', 'Referência', 'Cliente existente', 'Inbound/orgânico'] as const;

/** Fonte do slot criado no fecho de uma compra de viatura (o cliente comprou e fica em slot). */
export const FONTE_SLOT_COMPRA = 'Compra de viatura';

/** Fontes possíveis num contrato: o slot pode vir da compra de viatura. */
export const fontesDoContrato = (tipo: string): readonly string[] =>
  tipo === 'slot' ? [...FONTES, FONTE_SLOT_COMPRA] : FONTES;

const vazioCrm = (v: string | null | undefined) => !v || /^[\s\-—]*$/.test(v);

/**
 * Fonte da lista a partir do que veio do CRM (RAW_LEADS). Lead com campanha, ad set ou criativo, ou com fonte
 * Facebook/Instagram (anúncio, não DM), é Anúncios Meta (decidido 2026-12-15). Sem correspondência óbvia, fica por escolher.
 */
export function fonteDaLead(
  fonteCrm: string | null | undefined,
  lead?: { campanha?: string | null; adset?: string | null; criativo?: string | null } | null,
): string {
  const f = (fonteCrm || '').trim();
  if ((FONTES as readonly string[]).includes(f)) return f;
  if (lead && (!vazioCrm(lead.campanha) || !vazioCrm(lead.adset) || !vazioCrm(lead.criativo))) return 'Anúncios Meta';
  if (!/\bdm\b/i.test(f) && /facebook|instagram|^ig\b|^fb\b|meta/i.test(f)) return 'Anúncios Meta';
  if (/email/i.test(f)) return 'Email marketing';
  if (/refer[eê]ncia|boca a boca/i.test(f)) return 'Referência';
  return '';
}
