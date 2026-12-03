// Cálculo de custos e margens por viatura (tabela `financeiro`).
import type { Carro, Movimento, Ocorrencia } from './types';
import { ePreparacao } from './trabalhos';

export const TIPOS_CUSTO = [
  'Manutenção',
  'Preparação',
  'Pneus',
  'Seguro',
  'IUC / IMT',
  'Combustível / Energia',
  'Multa',
  'Comissão',
  'Outro',
] as const;

/** Aceita "12500", "12.500,50", "300€/semana" … e devolve um número (0 se vazio). */
export function toNum(x: unknown): number {
  if (x == null) return 0;
  let t = String(x).replace(/[^\d.,-]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : 0;
}

export const eur = (n: number) => {
  const [int, dec] = Math.abs(n).toFixed(2).split('.');
  const milhares = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${n < 0 ? '-' : ''}${milhares}${dec === '00' ? '' : ',' + dec} €`;
};

/** Valor de um movimento sem IVA (custo ou receita), com sinal. */
export const semIva = (m: Movimento) => (m.valor_sem_iva != null ? toNum(m.valor_sem_iva) : toNum(m.valor));

/**
 * Preço de compra (s/ IVA) tirado das faturas de compra (tipo 'Compra') da viatura.
 * `null` quando não há fatura (consignação, viaturas antigas): aí vale o `preco_compra` da ficha.
 */
export function precoCompraFatura(movs: Movimento[]): number | null {
  const faturas = movs.filter((m) => m.tipo === 'Compra');
  if (!faturas.length) return null;
  return faturas.reduce((a, m) => a + Math.abs(semIva(m)), 0);
}

/** Preço de compra da viatura: a fatura de compra quando existe, senão o `preco_compra` da ficha. */
export const precoCompra = (carro: Carro, movs: Movimento[]) =>
  precoCompraFatura(movs) ?? toNum(carro.preco_compra);

/** Taxa de IVA da venda (0 ou 23) ou `null` se ainda não foi escolhida na ficha. */
export function ivaVenda(carro: Carro): number | null {
  if (carro.iva_venda == null || carro.iva_venda === '') return null;
  const n = Number(carro.iva_venda);
  return n === 0 || n === 23 ? n : null;
}

/** Preço de venda da ficha s/ IVA, ou `null` se a taxa de IVA ainda não foi escolhida. */
export function precoVendaSemIva(carro: Carro): number | null {
  const iva = ivaVenda(carro);
  if (iva == null) return null;
  return Math.round((toNum(carro.preco_venda) / (1 + iva / 100)) * 100) / 100;
}

/** Divide a margem bruta s/ IVA entre investidor (`pct` %) e Vianta (o resto). */
export function divisaoMargem(margem: number, pct: number) {
  const investidor = Math.round(margem * pct) / 100;
  return { investidor, vianta: Math.round((margem - investidor) * 100) / 100 };
}

/** Natureza do movimento da comissão do investidor (criado pela função `comissoes-investidores-sync`). */
export const NATUREZA_COMISSAO_INVESTIDOR = 'Comissão a investidores';
/** Movimento de comissão do investidor: não é custo da viatura, é a parte do investidor na margem. */
export const eComissaoInvestidor = (m: Movimento) => (m.categoria || '') === NATUREZA_COMISSAO_INVESTIDOR;

/** Natureza do movimento da comissão do financiamento (receita da Vianta, % do valor faturado c/ IVA). */
export const NATUREZA_COMISSAO_FINANCIAMENTO = 'Comissão de financiamento';
/** Comissão do financiamento: receita só da Vianta, fora da base da comissão do investidor. */
export const eComissaoFinanciamento = (m: Movimento) => (m.categoria || '') === NATUREZA_COMISSAO_FINANCIAMENTO;

/** A viatura é de um investidor (não da Vianta). */
export const temInvestidor = (carro: Carro) =>
  carro.investidor_id != null || (!!carro.proprietario && carro.proprietario !== 'VIANTA');

/** Comissão do investidor na venda como valor fixo (€ s/ IVA), ou `null` se é por %. */
export function comissaoFixaInvestidor(carro: Carro): number | null {
  const v = carro.comissao_investidor_venda;
  if (v == null || v === '') return null;
  const n = toNum(v);
  return n >= 0 ? n : null;
}

/**
 * Lê o campo "Comissão do investidor" dos formulários (% da margem ou valor fixo da venda).
 * Devolve as colunas a gravar, ou o erro a mostrar.
 */
export function lerComissaoInvestidor(tipo: 'pct' | 'valor', pct: string, valor: string) {
  if (tipo === 'valor') {
    const n = valor.trim() === '' ? null : toNum(valor);
    if (n == null || n < 0) return { erro: 'Indique o valor da comissão do investidor na venda (€ s/ IVA).' } as const;
    return { pct_investidor: null, comissao_investidor_venda: n } as const;
  }
  const n = pct.trim() === '' ? null : toNum(pct);
  if (n == null || n < 0 || n > 100) return { erro: 'Indique a comissão do investidor (% da margem bruta s/ IVA, entre 0 e 100).' } as const;
  return { pct_investidor: n, comissao_investidor_venda: null } as const;
}

/** % da margem bruta s/ IVA do investidor (0-100) ou `null` se não está preenchida. */
export function pctInvestidor(carro: Carro): number | null {
  if (carro.pct_investidor == null || carro.pct_investidor === '') return null;
  const n = toNum(carro.pct_investidor);
  return n >= 0 && n <= 100 ? n : null;
}

/**
 * Contas da viatura. `margem` é a margem bruta: o valor final s/ IVA que fica para a Vianta,
 * depois da compra, dos custos e da comissão do investidor.
 * ⚠️ A mesma conta está na BD (função `vianta_margem_bruta`, coluna `carros.margem_bruta`).
 */
export function resumoCarro(carro: Carro, movs: Movimento[]) {
  // A fatura de compra (tipo 'Compra') é o preço de compra: não conta como custo.
  // A comissão do investidor registada no Financeiro também não: é a parte dele na margem.
  const custos = -movs
    .filter((m) => toNum(m.valor) < 0 && m.tipo !== 'Compra' && !eComissaoInvestidor(m))
    .reduce((a, m) => a + semIva(m), 0);
  // A comissão do financiamento é receita só da Vianta: soma-se no fim, fora da base do investidor.
  const comissaoFinanciamento = movs
    .filter((m) => toNum(m.valor) > 0 && eComissaoFinanciamento(m))
    .reduce((a, m) => a + semIva(m), 0);
  const receitas = movs
    .filter((m) => toNum(m.valor) > 0 && !eComissaoFinanciamento(m))
    .reduce((a, m) => a + semIva(m), 0);
  const compra = precoCompra(carro, movs);
  // Com a taxa de IVA escolhida na ficha usa o preço s/ IVA; sem ela, o preço da ficha tal como está.
  const venda = carro.tipo_gestao === 'Venda' ? precoVendaSemIva(carro) ?? toNum(carro.preco_venda) : 0;
  const vendido = carro.estado === 'Vendido';
  // Venda: com venda registada no Financeiro (tipo 'Venda') vale o registado; sem ela, o preço da ficha.
  const temVendaRegistada = movs.some((m) => m.tipo === 'Venda');
  const receitaVenda = temVendaRegistada ? receitas : venda ? Math.max(venda, receitas) : receitas;
  // Base da comissão do investidor: venda − compra − despesas (s/ IVA), sem a comissão do financiamento.
  const margemBase = carro.tipo_gestao === 'Venda' ? receitaVenda - compra - custos : receitas - custos;
  const margemBruta = margemBase + comissaoFinanciamento;
  // Viatura de investidor: a margem do carro é a parte da Vianta, depois da comissão do investidor.
  // Sem a % preenchida fica a margem bruta, assinalada com `faltaPct`.
  const investidor = temInvestidor(carro);
  const pct = investidor ? pctInvestidor(carro) : null;
  // Viatura de venda sem preço de compra (sem fatura e sem preco_compra): não há margem.
  const faltaCompra = carro.tipo_gestao === 'Venda' && !(compra > 0);
  // Com a comissão já registada no Financeiro vale o valor registado (corrigido no pagamento); senão a % da ficha.
  const registadas = movs.filter(eComissaoInvestidor);
  const comissaoRegistada = registadas.length ? -registadas.reduce((a, m) => a + semIva(m), 0) : null;
  // Venda com comissão em valor fixo: vale o valor da ficha em vez da %.
  const fixa = investidor && carro.tipo_gestao === 'Venda' ? comissaoFixaInvestidor(carro) : null;
  const comissaoValor = comissaoRegistada ?? fixa;
  const faltaPct = investidor && pct == null && comissaoValor == null;
  const comissao = comissaoValor ?? (pct != null ? divisaoMargem(margemBase, pct).investidor : 0);
  const margem =
    comissaoValor != null || pct != null
      ? Math.round((margemBruta - comissao) * 100) / 100
      : margemBruta;
  return {
    margemBruta,
    investidor,
    pctInvestidor: pct,
    /** Comissão da venda em valor fixo (ficha), quando não é por %. */
    comissaoFixa: fixa,
    /** A comissão vem de um movimento registado no Financeiro. */
    comissaoRegistada: comissaoRegistada != null,
    comissaoInvestidor: comissao,
    faltaPct,
    faltaCompra,
    /** Margem não se mostra: falta o preço de compra ou a % do investidor. */
    semMargem: faltaCompra || faltaPct,
    custos,
    receitas,
    /** Comissão do financiamento (s/ IVA), já incluída em `margemBruta`. */
    comissaoFinanciamento,
    /** Margem antes da comissão do financiamento: base da % do investidor. */
    margemBase,
    receita: carro.tipo_gestao === 'Venda' ? receitaVenda : receitas,
    compra,
    venda,
    vendido,
    margem,
  };
}

// ── Custos de preparação ──
/** Custos de preparação: ligados a trabalhos de origem "Preparação" (ou com categoria "Preparação"). */
export const movsPreparacao = (movs: Movimento[], ocorrencias: Ocorrencia[]) => {
  const ids = new Set(ocorrencias.filter(ePreparacao).map((o) => o.id));
  return movs.filter((m) => (m.ocorrencia_id != null && ids.has(m.ocorrencia_id)) || m.categoria === 'Preparação');
};
