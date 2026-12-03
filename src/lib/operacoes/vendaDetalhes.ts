import { createCentral, updateCentralField } from '@/lib/operacoes/central';
import { NATUREZA_COMISSAO_FINANCIAMENTO, toNum } from '@/lib/operacoes/custos';
import { nomeCarro } from '@/lib/operacoes/identidadeViatura';
import type { Carro, Cliente, Contrato, ExtracaoCliente, Movimento } from '@/lib/operacoes/types';

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Valor da comissão do financiamento (c/ IVA da fatura): % × valor faturado c/ IVA. */
export const valorComissaoFinanciamento = (pct: number, faturado: number) => round2((faturado * pct) / 100);

/** Contrato de compra (tabela `vendas`) mais recente da viatura. */
export const contratoDaViatura = (contratos: Contrato[], carro: Carro) =>
  contratos
    .filter((c) => c.tipo === 'compra' && c.carro_id === carro.id)
    .sort((a, b) => b.id - a.id)[0];

/**
 * Movimento da comissão do financiamento no Financeiro: receita da Vianta, ligada ao carro e ao contrato,
 * provisória até haver fatura. `valor` é a comissão; `ivaPct` é o IVA dessa comissão (0 ou 23).
 */
export function corpoComissaoFinanciamento(carro: Carro, vendaId: number | null, data: string, valor: number, ivaPct: number, financeira: string) {
  const semIva = round2(valor / (1 + ivaPct / 100));
  return {
    carro_id: carro.id,
    venda_id: vendaId,
    data,
    tipo: 'Receita',
    categoria: NATUREZA_COMISSAO_FINANCIAMENTO,
    descricao: `Comissão do financiamento · ${[carro.matricula, nomeCarro(carro)].filter(Boolean).join(' · ')}`,
    contraparte: financeira || null,
    centro_custo: 'Stand',
    valor,
    valor_sem_iva: semIva,
    iva: round2(valor - semIva),
    estado_validacao: 'provisorio',
  };
}

export const registarComissaoFinanciamento = (...args: Parameters<typeof corpoComissaoFinanciamento>) =>
  createCentral<Movimento>('financeiro', corpoComissaoFinanciamento(...args));

/** Grava vários campos de um registo, um a um (a API só aceita PUT por campo). */
export async function gravarCampos(type: 'vendas' | 'clientes' | 'carros', id: number, campos: Record<string, unknown>) {
  for (const [k, v] of Object.entries(campos)) await updateCentralField(type, id, k, v);
}

/** Campos do cliente que o Hermes pode propor, pela ordem da ficha. */
export const CAMPOS_CLIENTE: { k: keyof ExtracaoCliente & keyof Cliente; label: string }[] = [
  { k: 'nome', label: 'Nome' },
  { k: 'nif', label: 'NIF' },
  { k: 'morada', label: 'Morada' },
  { k: 'cc_numero', label: 'N.º CC / título de residência' },
  { k: 'data_nascimento', label: 'Data de nascimento' },
  { k: 'email', label: 'Email' },
  { k: 'telefone', label: 'Telemóvel' },
  { k: 'pasta_financiamento', label: 'Pasta de financiamento' },
];

export const numOuNull = (s: string) => (s.trim() === '' ? null : round2(toNum(s)));
