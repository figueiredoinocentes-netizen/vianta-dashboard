// P&L — Matriz de margem bruta por área de negócio (TVDE / Turismo / Stand).
// Estrutura da sheet "MATRIZ DE MARGEM POR ÁREA DE NEGÓCIO" (Dos Inocentes, Lda), 2026-11-30.
// Tudo s/ IVA. Fonte: tabela `financeiro` (+ `carros` para o custo das vendas do Stand,
// + `transfers` — serviços da app de transfers — para a receita do Turismo).
import { comissaoFixaInvestidor, eComissaoInvestidor, precoCompraFatura, resumoCarro, toNum } from '@/lib/operacoes/custos';
import type { Carro, Movimento, ServicoTurismo } from '@/lib/operacoes/types';

export const AREAS = ['TVDE', 'Turismo', 'Stand'] as const;
export type Area = (typeof AREAS)[number];
export type Valores = Record<Area, number>;

export type LinhaId =
  | 'plataformas' | 'garagem' | 'turismo' | 'ativos_fixos'
  | 'custo_vendas' | 'pessoal' | 'motoristas' | 'comissoes_investidores' | 'comissoes_plataformas'
  | 'seguros' | 'combustiveis' | 'manutencao' | 'portagens' | 'outros';

export interface LinhaDef {
  id: LinhaId;
  nome: string;
  grupo: 'rendimentos' | 'gastos';
  /** Fonte de informação (da matriz). */
  fonte: string;
  /** Naturezas do custo (coluna `categoria` do financeiro) que caem nesta linha. */
  naturezas?: string[];
  /** A fonte ainda não está ligada ao dashboard. */
  porLigar?: boolean;
  /** Linha com % de imputação estimada (editável nos critérios). */
  imputavel?: boolean;
}

export const LINHAS: LinhaDef[] = [
  { id: 'plataformas', nome: 'Plataformas', grupo: 'rendimentos', fonte: 'Rendimento bruto mensal da Uber e da Bolt (portais das plataformas), sem IVA, registado com a natureza "Rendimento de plataformas" (tipo Receita, centro TVDE). Mais as faturas emitidas com centro TVDE.' },
  { id: 'garagem', nome: 'Garagem', grupo: 'rendimentos', fonte: 'Vendas e outros proveitos da Gestão de Frota, validados com as faturas emitidas (centro Stand).' },
  { id: 'turismo', nome: 'Turismo', grupo: 'rendimentos', fonte: 'Serviços da app de transfers (concluídos, por faturar, ou confirmados com data já passada), com ou sem fatura: preço da app, que já é s/ IVA. Mais todas as faturas emitidas do Turismo (centro Turismo), s/ IVA. Quando um serviço da app já tem fatura, conta a fatura e o serviço fica a 0: nos hotéis, a fatura cobre os serviços do mês anterior pagos pelo hotel (os pagos ao motorista contam pela app); nos clientes finais, os serviços feitos até à data da fatura. InterCruises conta só pelas faturas.' },
  { id: 'ativos_fixos', nome: 'Alienação de ativos fixos', grupo: 'rendimentos', fonte: 'Venda de viaturas marcadas como "Ativo fixo do TVDE" na ficha (estiveram em aluguer antes de serem vendidas). Mais ou menos-valia = venda s/ IVA − custo de compra + amortização acumulada. Amortização em 5 anos (60 duodécimos) do custo de compra, contando os meses desde o mês da aquisição até ao mês anterior ao da venda. Não entra na Garagem nem no Custo das vendas.' },
  { id: 'custo_vendas', nome: 'Custo das vendas', grupo: 'gastos', fonte: 'Valor de compra e custos da viatura (Gestão de Frota), das viaturas vendidas no período.' },
  { id: 'pessoal', nome: 'Pessoal', grupo: 'gastos', fonte: 'Recibos verdes / faturas e mapa de ordenados (natureza "Pessoal"), imputados por pessoa.', naturezas: ['Pessoal'] },
  { id: 'motoristas', nome: 'Motoristas', grupo: 'gastos', fonte: 'Repasse mensal a motoristas (Frota360), registado com a natureza "Pagamento a motoristas". É o líquido que o motorista recebe, já sem combustível, energia e portagens.', naturezas: ['Pagamento a motoristas'] },
  { id: 'comissoes_investidores', nome: 'Comissões a investidores', grupo: 'gastos', fonte: 'Venda de viatura de investidor: % do investidor (ficha da viatura) sobre a margem da venda, calculada automaticamente. Pagamentos registados com a natureza "Comissão a investidores" também entram. Repasse mensal a proprietários das viaturas (Frota360) também entra por esta natureza.', naturezas: ['Comissão a investidores'] },
  { id: 'comissoes_plataformas', nome: 'Comissões a plataformas', grupo: 'gastos', fonte: 'Comissão mensal descontada pela Uber e pela Bolt nos portais, natureza "Comissão de plataformas". As faturas de comissão ficam registadas com a natureza "Comissão de plataformas (fatura)" só como documento: não contam no P&L.', naturezas: ['Comissão de plataformas'] },
  { id: 'seguros', nome: 'Seguros', grupo: 'gastos', fonte: 'Prémios anuais/mensais, com % a imputar estimada.', naturezas: ['Seguro'], imputavel: true },
  { id: 'combustiveis', nome: 'Combustíveis', grupo: 'gastos', fonte: 'Faturas MyPrio (combustível e energia): mensal a partir da conciliação por fornecedor do Frota360, ou a fatura registada. Com % a imputar estimada.', naturezas: ['Combustível / Energia'], imputavel: true },
  { id: 'manutencao', nome: 'Manutenção', grupo: 'gastos', fonte: 'Gestão de Frota (ou pasta de documentos validados).', naturezas: ['Manutenção', 'Preparação', 'Pneus', 'Avaria'] },
  { id: 'portagens', nome: 'Portagens', grupo: 'gastos', fonte: 'Via Verde: mensal a partir da conciliação por fornecedor do Frota360, ou o extrato registado. Com imputação estimada.', naturezas: ['Portagens e estacionamento'], imputavel: true },
  { id: 'outros', nome: 'Outros pagamentos', grupo: 'gastos', fonte: 'Imputação manual ou pasta de documentos validados (todas as outras naturezas).' },
];

/** Naturezas do custo usadas pela matriz (para sugerir no registo de faturas). */
export const NATUREZAS_PL = LINHAS.flatMap((l) => l.naturezas || []);

export type Pct = Partial<Record<Area, number>>;
export interface CriteriosPL {
  /** % por área para as linhas imputáveis. Sem entrada = conta o centro de custo de cada fatura. */
  linhas: Partial<Record<LinhaId, Pct>>;
  /** Imputação do Pessoal por pessoa (procura o nome no fornecedor/descrição). */
  pessoal: { nome: string; pct: Pct }[];
}

export const CRITERIOS_PADRAO: CriteriosPL = {
  linhas: {},
  pessoal: [
    { nome: 'Francisco', pct: { TVDE: 50, Stand: 50 } },
    { nome: 'Thaís', pct: { TVDE: 50, Stand: 50 } },
    { nome: 'Zeca', pct: { TVDE: 100 } },
    { nome: 'Pedro', pct: { Turismo: 100 } },
  ],
};

export function lerCriterios(json: string | null | undefined): CriteriosPL {
  try {
    const c = JSON.parse(json || '');
    return { linhas: c.linhas || {}, pessoal: Array.isArray(c.pessoal) ? c.pessoal : CRITERIOS_PADRAO.pessoal };
  } catch {
    return CRITERIOS_PADRAO;
  }
}

const zero = (): Valores => ({ TVDE: 0, Turismo: 0, Stand: 0 });
const norm = (t: string | null | undefined) => (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const sv = (m: Movimento) => Math.abs(toNum(m.valor_sem_iva ?? m.valor));
const eArea = (c: string | null | undefined): c is Area => (AREAS as readonly string[]).includes(c || '');

// Mesmas regras do P&L anterior para identificar receitas e custos.
const anulada = (m: Movimento) => (m.descricao || '').startsWith('[ANULADA]');
const eSaft = (m: Movimento) => (m.n_documento || '').startsWith('SAFT ');
const eVendaViatura = (m: Movimento) => m.tipo === 'Venda' && !eSaft(m) && toNum(m.valor) > 0;
/** Natureza do rendimento bruto mensal da Uber e da Bolt (portais), tipo Receita, centro TVDE. */
export const NATUREZA_RENDIMENTO_PLATAFORMAS = 'Rendimento de plataformas';
const eRendimentoPlataformas = (m: Movimento) =>
  m.tipo === 'Receita' && norm(m.categoria) === norm(NATUREZA_RENDIMENTO_PLATAFORMAS) && !anulada(m) && toNum(m.valor) > 0;
/** Fatura de comissão das plataformas guardada só como documento: a comissão entra pelo valor descontado nos portais. */
export const NATUREZA_COMISSAO_FATURADA = 'Comissão de plataformas (fatura)';
const eSoDocumento = (m: Movimento) => norm(m.categoria) === norm(NATUREZA_COMISSAO_FATURADA);
/** Fatura SAF-T escolhida ao validar uma venda do dashboard: a receita conta pelo movimento da venda validada. */
const eFaturaAssociada = (m: Movimento) => (m.obs || '').includes('Associada à venda');
/** Fatura emitida (linha SAF-T) que conta como receita. As de tipo Venda também, salvo se associadas a uma venda validada. */
export const eReceitaSaft = (m: Movimento) =>
  eSaft(m) && !(m.tipo === 'Venda' && eFaturaAssociada(m)) && !anulada(m) && toNum(m.valor) > 0;
/** Amortização do ativo fixo do TVDE: 5 anos (60 duodécimos). */
export const DUODECIMOS_AMORTIZACAO = 60;
/** Duodécimos desde o mês da aquisição até ao mês anterior ao da venda (0 a 60). */
export function duodecimos(aquisicao: string, venda: string): number {
  const [ya, ma] = aquisicao.slice(0, 7).split('-').map(Number);
  const [yv, mv] = venda.slice(0, 7).split('-').map(Number);
  if (!ya || !ma || !yv || !mv) return 0;
  return Math.min(DUODECIMOS_AMORTIZACAO, Math.max(0, (yv - ya) * 12 + (mv - ma)));
}
export const eReceita = (m: Movimento) => eReceitaSaft(m) || eVendaViatura(m) || eRendimentoPlataformas(m);
export const eGasto = (m: Movimento) =>
  !eSaft(m) && m.tipo !== 'Compra' && !eSoDocumento(m) && (toNum(m.valor) < 0 || (toNum(m.valor) === 0 && (m.tipo === 'Custo' || m.tipo === 'Despesa')));

/** Reparte um valor pelas áreas segundo as %; o que não somar 100% fica por imputar. */
function repartir(valor: number, pct: Pct, alvo: (a: Area, v: number, p: number) => void): number {
  let usado = 0;
  for (const a of AREAS) {
    const p = Number(pct[a] || 0);
    if (p > 0) {
      alvo(a, (valor * p) / 100, p);
      usado += p;
    }
  }
  return usado >= 100 ? 0 : (valor * (100 - usado)) / 100;
}

/** Um movimento (ou parte dele) que entra num valor da matriz. */
export interface Parcela {
  /** Movimento do Financeiro; `null` = preço de compra tirado da ficha da viatura. */
  mov: Movimento | null;
  /** Valor que entra na célula (s/ IVA; parte imputada quando há %). */
  valor: number;
  /** Explicação (ex.: "50% de 1.000 €", "Compra · AA-00-BB"). */
  nota?: string;
  /** Viatura a que se refere (custo das vendas). */
  carro?: Carro;
  /** Serviço da app de transfers (receita do Turismo). */
  servico?: ServicoTurismo;
}

// ── Receita do Turismo: serviços da app de transfers + faturas de clientes fora da app ──
// Os preços da app já são s/ IVA (confirmado pelo Francisco, 2026-12-23): entram sem conversão.
/** Parceiros que contam só pelas faturas (a maior parte do que é faturado não passa pela app). */
const PARCEIROS_SO_FATURAS = /intercruises/;
const eB2C = (s: ServicoTurismo) => /cliente final|b2c/.test(norm(s.hotel));
/** Data do serviço (YYYY-MM-DD). */
export const dataServico = (s: ServicoTurismo) => (s.date || '').slice(0, 10);
/** Serviço já feito: concluído ou por faturar; confirmado só se a data já passou. */
export function servicoConta(s: ServicoTurismo, hoje: string): boolean {
  const st = norm(s.status);
  if (st === 'concluido' || st === 'por-faturar') return true;
  return st === 'confirmado' && dataServico(s) !== '' && dataServico(s) <= hoje;
}
/** Palavras que identificam um parceiro (sem as genéricas), para o ligar à contraparte das faturas. */
const GENERICAS = new Set(['hotel', 'hotels', 'house', 'country', 'collection', 'vignette', 'lda', 'unipessoal', 'sa', 'cliente', 'final', 'b2c', 'the', 'lisboa', 'lisbon', 'cascais', 'sintra', 'porto', 'tours', 'travel']);
const chavesParceiro = (nome: string | null | undefined) =>
  norm(nome).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !GENERICAS.has(w));
export type Detalhe = Record<LinhaId, Record<Area, Parcela[]>>;

export interface ResultadoPL {
  linhas: Record<LinhaId, Valores>;
  rendimentos: Valores;
  gastos: Valores;
  margem: Valores;
  /** Custos do centro "Geral" (estrutura): fora da margem bruta. */
  estrutura: number;
  /** Movimentos sem centro de custo (nem regra que os impute). */
  porClassificar: { receita: number; gastos: number; n: number };
  /** Custos de viaturas do Stand ainda não vendidas (no período): em stock, fora da margem. */
  emStock: number;
  /** Viaturas vendidas no período (custo das vendas). */
  nVendas: number;
  /** Viaturas vendidas no período sem preço de compra (Vianta ou investidor; consignação não conta): custo das vendas incompleto. */
  semPrecoCompra: { carroId: number; carro?: Carro; dataVenda: string }[];
  /** Faturas de venda de viaturas (Stand) no período que não ligam a nenhuma viatura do sistema: sem custo das vendas. */
  vendasSemViatura: Movimento[];
  /** Viaturas de investidor vendidas no período sem % do investidor: comissão por calcular. */
  semPctInvestidor: { carroId: number; carro?: Carro; dataVenda: string }[];
  /** Viaturas vendidas no período sem proprietário nem investidor definido: não se sabe se há comissão. */
  semProprietario: { carroId: number; carro?: Carro; dataVenda: string }[];
  /** Movimentos que compõem cada célula da matriz e as caixas de baixo. */
  detalhe: Detalhe;
  detalheEstrutura: Parcela[];
  detalhePorClassificar: Parcela[];
  detalheEmStock: Parcela[];
}

/**
 * Calcula a matriz para os movimentos de um período (`noPeriodo`).
 * Custo das vendas (Stand): por cada venda de viatura no período, compra + todos os custos dessa viatura.
 * Por isso os custos das viaturas de venda não entram nas outras linhas (nem em dobro, nem em stock).
 */
export function calcularMatriz(
  movs: Movimento[],
  carros: Carro[],
  noPeriodo: (m: Movimento) => boolean,
  criterios: CriteriosPL = CRITERIOS_PADRAO,
  servicos: ServicoTurismo[] = [],
  hoje: string = new Date().toISOString().slice(0, 10),
): ResultadoPL {
  const linhas = Object.fromEntries(LINHAS.map((l) => [l.id, zero()])) as Record<LinhaId, Valores>;
  const porClassificar = { receita: 0, gastos: 0, n: 0 };
  let estrutura = 0;
  let emStock = 0;
  const detalhe = Object.fromEntries(LINHAS.map((l) => [l.id, { TVDE: [], Turismo: [], Stand: [] }])) as unknown as Detalhe;
  const detalheEstrutura: Parcela[] = [];
  const detalhePorClassificar: Parcela[] = [];
  const detalheEmStock: Parcela[] = [];
  const somar = (linha: LinhaId, area: Area, p: Parcela) => {
    linhas[linha][area] += p.valor;
    detalhe[linha][area].push(p);
  };
  const pctNota = (p: number, total: number) => `${p}% de ${total.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

  const carroPorId = new Map(carros.map((c) => [c.id, c]));
  // Há matrículas com vários registos (importações repetidas). Escolhe o que tem compra/venda registada,
  // depois o de gestão Venda / estado Vendido, depois o que tem tipo de aquisição, e por fim o mais antigo.
  const comCompraVenda = new Set(movs.filter((m) => m.carro_id != null && (m.tipo === 'Compra' || m.tipo === 'Venda')).map((m) => m.carro_id));
  const peso = (c: Carro) =>
    (comCompraVenda.has(c.id) ? 8 : 0) + (c.tipo_gestao === 'Venda' || c.estado === 'Vendido' ? 4 : 0) + (c.aquisicao ? 2 : 0);
  const carroPorMatricula = new Map<string, Carro>();
  for (const c of carros) {
    if (!c.matricula) continue;
    const k = norm(c.matricula).replace(/[^a-z0-9]/g, '');
    const atual = carroPorMatricula.get(k);
    if (!atual || peso(c) > peso(atual) || (peso(c) === peso(atual) && c.id < atual.id)) carroPorMatricula.set(k, c);
  }
  const linhaDaNatureza = new Map<string, LinhaId>();
  for (const l of LINHAS) for (const n of l.naturezas || []) linhaDaNatureza.set(norm(n), l.id);

  // ── Vendas de viaturas (todas as datas): venda registada no dashboard ou fatura SAF-T com a matrícula ──
  const carroDaReceita = (m: Movimento): number | null => {
    if (eVendaViatura(m)) return m.carro_id ?? null;
    if (!eReceitaSaft(m)) return null;
    if (m.tipo === 'Venda' && m.carro_id != null) return m.carro_id;
    if (m.centro_custo !== 'Stand') return null;
    const mat = (m.descricao || '').toUpperCase().match(/\b([A-Z0-9]{2}-[A-Z0-9]{2}-[A-Z0-9]{2})\b/);
    return (mat && carroPorMatricula.get(norm(mat[1]).replace(/[^a-z0-9]/g, ''))?.id) ?? null;
  };
  const dataVenda = new Map<number, string>(); // carro → data da 1.ª venda
  const temFaturaSaft = new Set<number>();
  for (const m of movs) {
    const cid = carroDaReceita(m);
    if (cid == null) continue;
    if (eReceitaSaft(m)) temFaturaSaft.add(cid);
    const d = (m.data || '').slice(0, 10);
    if (!dataVenda.has(cid) || d < dataVenda.get(cid)!) dataVenda.set(cid, d);
  }
  /** Viatura que foi ativo fixo do TVDE: a venda é alienação de ativo, não venda do Stand. */
  const eAtivo = (cid: number | null | undefined) => cid != null && !!carroPorId.get(cid)?.ativo_fixo_tvde;

  // ── Turismo: faturas emitidas + serviços da app sem fatura ──
  const servicosApp = servicos.filter((s) => !PARCEIROS_SO_FATURAS.test(norm(s.hotel)) && servicoConta(s, hoje));
  /**
   * Serviços da app já faturados: a fatura é a fonte de verdade e o serviço fica a 0 €.
   * - Hotéis/agências: a fatura (mensal) cobre os serviços pagos pelo hotel até ao fim do mês anterior
   *   (ou até à própria data, se for emitida depois do dia 15). O que o cliente paga ao motorista não vai na fatura.
   * - Clientes finais (B2C): cobre os serviços desse cliente até à data da fatura.
   * Não há ligação serviço↔fatura na app; cruza-se por nome e data, no máximo 62 dias para trás.
   */
  const faturaDoServico = new Map<string, Movimento>();
  const faturasTurismo = movs
    .filter((m) => m.centro_custo === 'Turismo' && eReceita(m) && !!m.data && !!norm(m.contraparte))
    .sort((x, y) => x.data!.localeCompare(y.data!));
  for (const m of faturasTurismo) {
    const data = m.data!.slice(0, 10);
    const c = norm(m.contraparte);
    const chaves = new Set(chavesParceiro(m.contraparte));
    const limiteHotel = Number(data.slice(8, 10)) <= 15 ? `${data.slice(0, 7)}-00` : data;
    const inicio = new Date(Date.parse(data) - 62 * 86400000).toISOString().slice(0, 10);
    for (const s of servicosApp) {
      const d = dataServico(s);
      if (!d || d < inicio || faturaDoServico.has(s.id)) continue;
      const nome = norm(s.name);
      const coberto = eB2C(s)
        ? d <= data && !!nome && (nome.includes(c) || c.includes(nome))
        : d <= limiteHotel && s.payment !== 'driver' && chavesParceiro(s.hotel).some((w) => chaves.has(w));
      if (coberto) faturaDoServico.set(s.id, m);
    }
  }
  for (const s of servicosApp) {
    if (!noPeriodo({ data: dataServico(s) } as Movimento)) continue;
    const preco = toNum(s.price);
    const tipo = norm(s.service_type) === 'tour' ? 'Tour' : 'Transfer';
    const fatura = faturaDoServico.get(s.id);
    if (fatura) {
      // Fica no detalhe a 0 €, para se ver que foi considerado.
      somar('turismo', 'Turismo', { mov: null, servico: s, valor: 0, nota: `Serviço da app · ${tipo} · conta pela fatura ${fatura.n_documento || ''}`.trim() });
      continue;
    }
    somar('turismo', 'Turismo', {
      mov: null,
      servico: s,
      valor: preco,
      nota: preco > 0
        ? `Serviço da app · ${tipo} · ${preco.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € s/ IVA`
        : `Serviço da app · ${tipo} · sem preço`,
    });
  }

  // ── Rendimentos ──
  const carrosVendidos = new Set<number>(); // vendidos no período
  const vendasSemViatura: Movimento[] = [];
  const ativosVendidos = new Map<number, Movimento[]>(); // ativos fixos do TVDE vendidos no período → receitas da venda
  for (const m of movs) {
    if (!noPeriodo(m) || !eReceita(m)) continue;
    const cid = carroDaReceita(m);
    if (eAtivo(cid)) {
      // A mesma venda registada no dashboard e faturada (SAF-T) conta só pela fatura.
      if (eVendaViatura(m) && temFaturaSaft.has(cid!)) continue;
      ativosVendidos.set(cid!, [...(ativosVendidos.get(cid!) || []), m]);
      continue;
    }
    if (cid != null) carrosVendidos.add(cid);
    else if ((eVendaViatura(m) || m.centro_custo === 'Stand') && /venda|\b[A-Z0-9]{2}-[A-Z0-9]{2}-[A-Z0-9]{2}\b/i.test(m.descricao || ''))
      vendasSemViatura.push(m);
    // A mesma venda registada no dashboard e faturada (SAF-T) conta só pela fatura.
    if (eVendaViatura(m) && cid != null && temFaturaSaft.has(cid)) continue;
    const area = eVendaViatura(m) ? 'Stand' : m.centro_custo;
    if (!eArea(area)) {
      porClassificar.receita += sv(m);
      porClassificar.n++;
      detalhePorClassificar.push({ mov: m, valor: sv(m), nota: 'Rendimento sem centro de custo' });
      continue;
    }
    somar(area === 'TVDE' ? 'plataformas' : area === 'Stand' ? 'garagem' : 'turismo', area, { mov: m, valor: sv(m) });
  }

  // ── Custo das vendas (Stand): compra + custos da viatura até à data da venda ──
  // A comissão do investidor registada não é custo da viatura: vai para a linha "Comissões a investidores".
  const custoAteVenda = (m: Movimento) =>
    !eComissaoInvestidor(m) && !eAtivo(m.carro_id) &&
    m.carro_id != null && dataVenda.has(m.carro_id) && (m.data || '').slice(0, 10) <= dataVenda.get(m.carro_id)!;
  const semPrecoCompra: ResultadoPL['semPrecoCompra'] = [];
  const semPctInvestidor: ResultadoPL['semPctInvestidor'] = [];
  const semProprietario: ResultadoPL['semProprietario'] = [];

  // ── Alienação de ativos fixos (TVDE): venda s/ IVA − custo de compra + amortização acumulada ──
  // Os custos da viatura enquanto esteve no TVDE ficam nas linhas da natureza (não vão para o custo das vendas).
  for (const [cid, vendas] of ativosVendidos) {
    const carro = carroPorId.get(cid);
    const doCarro = movs.filter((m) => m.carro_id === cid);
    const mat = carro?.matricula || `viatura ${cid}`;
    for (const m of vendas) somar('ativos_fixos', 'TVDE', { mov: m, valor: sv(m), nota: `Venda s/ IVA · ${mat}`, carro });
    const faturasCompra = doCarro.filter((x) => x.tipo === 'Compra');
    let compra = 0;
    if (faturasCompra.length) {
      for (const m of faturasCompra) {
        compra += sv(m);
        somar('ativos_fixos', 'TVDE', { mov: m, valor: -sv(m), nota: `Custo de compra · ${mat}`, carro });
      }
    } else if (carro && toNum(carro.preco_compra) > 0) {
      compra = toNum(carro.preco_compra);
      somar('ativos_fixos', 'TVDE', { mov: null, valor: -compra, nota: `Custo de compra (ficha) · ${mat}`, carro });
    }
    const venda = dataVenda.get(cid) || '';
    if (!(compra > 0)) {
      semPrecoCompra.push({ carroId: cid, carro, dataVenda: venda });
      continue;
    }
    const aquisicao = (carro?.data_compra || faturasCompra.map((m) => (m.data || '').slice(0, 10)).filter(Boolean).sort()[0] || '').slice(0, 10);
    const n = aquisicao ? duodecimos(aquisicao, venda) : 0;
    const dataPt = (d: string) => d.split('-').reverse().join('/');
    somar('ativos_fixos', 'TVDE', {
      mov: null,
      valor: (compra * n) / DUODECIMOS_AMORTIZACAO,
      nota: aquisicao
        ? `Amortização acumulada: ${n}/${DUODECIMOS_AMORTIZACAO} duodécimos (aquisição ${dataPt(aquisicao)}, venda ${dataPt(venda)}) · ${mat}`
        : `Amortização acumulada: sem data de aquisição (0) · ${mat}`,
      carro,
    });
  }
  for (const cid of carrosVendidos) {
    const carro = carroPorId.get(cid);
    const doCarro = movs.filter((m) => m.carro_id === cid);
    const mat = carro?.matricula || `viatura ${cid}`;
    let compra = 0;
    if (precoCompraFatura(doCarro) != null) {
      for (const m of doCarro.filter((x) => x.tipo === 'Compra')) {
        compra += sv(m);
        somar('custo_vendas', 'Stand', { mov: m, valor: sv(m), nota: `Compra · ${mat}`, carro });
      }
    } else if (carro && toNum(carro.preco_compra) > 0) {
      compra = toNum(carro.preco_compra);
      somar('custo_vendas', 'Stand', { mov: null, valor: compra, nota: `Preço de compra da ficha · ${mat}`, carro });
    }
    // Consignação nunca tem preço de compra: não é falta de dados.
    if (!(compra > 0) && carro?.aquisicao !== 'Consignação')
      semPrecoCompra.push({ carroId: cid, carro, dataVenda: dataVenda.get(cid) || '' });
    const custos = doCarro.filter((x) => eGasto(x) && custoAteVenda(x));
    for (const m of custos) somar('custo_vendas', 'Stand', { mov: m, valor: sv(m), nota: `Custo até à venda · ${mat}`, carro });

    // ── Comissão do investidor: % da ficha sobre a margem da venda (mesma regra da margem da viatura na BD) ──
    const venda = { carroId: cid, carro, dataVenda: dataVenda.get(cid) || '' };
    const proprietario = (carro?.proprietario || '').trim();
    const deInvestidor = carro?.investidor_id != null || (proprietario !== '' && proprietario.toUpperCase() !== 'VIANTA');
    if (!deInvestidor) {
      if (!proprietario) semProprietario.push(venda);
      continue;
    }
    const pct = carro?.pct_investidor == null || carro.pct_investidor === '' ? NaN : toNum(carro.pct_investidor);
    const fixa = carro ? comissaoFixaInvestidor(carro) : null;
    if (!(pct >= 0 && pct <= 100) && fixa == null && !doCarro.some(eComissaoInvestidor)) {
      semPctInvestidor.push(venda);
      continue;
    }
    if (!(compra > 0)) continue; // sem preço de compra não há margem (já está no aviso)
    // Comissão já registada no Financeiro: entra pela linha da natureza (nos restantes gastos). Senão, estimativa
    // com a mesma conta da ficha da viatura (o valor que a função comissoes-investidores-sync vai registar).
    if (doCarro.some(eComissaoInvestidor) || !carro) continue;
    const resumo = resumoCarro(carro, doCarro);
    if (resumo.comissaoInvestidor)
      somar('comissoes_investidores', 'Stand', {
        mov: null,
        valor: resumo.comissaoInvestidor,
        nota: fixa != null
          ? `Estimativa (ainda não registada): valor fixo da ficha · ${mat}${proprietario ? ` · ${proprietario}` : ''}`
          : `Estimativa (ainda não registada): ${pct}% de ${resumo.margemBase.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € de margem · ${mat}${proprietario ? ` · ${proprietario}` : ''}`,
        carro,
      });
  }
  const eViaturaEmStock = (m: Movimento) =>
    m.carro_id != null && !dataVenda.has(m.carro_id) && !eAtivo(m.carro_id) && carroPorId.get(m.carro_id)?.tipo_gestao === 'Venda';

  // ── Restantes gastos ──
  const imputaveis = new Map<LinhaId, Movimento[]>();
  for (const m of movs) {
    if (!noPeriodo(m) || !eGasto(m)) continue;
    if (custoAteVenda(m)) continue; // custo da viatura vendida: está no custo das vendas (do período da venda)
    if (eViaturaEmStock(m)) {
      emStock += sv(m);
      detalheEmStock.push({ mov: m, valor: sv(m) });
      continue;
    }
    const linha = linhaDaNatureza.get(norm(m.categoria)) || 'outros';
    const valor = sv(m);

    if (linha === 'pessoal') {
      const quem = norm(`${m.contraparte || ''} ${m.descricao || ''}`);
      const regra = criterios.pessoal.find((p) => p.nome && quem.includes(norm(p.nome)));
      if (regra) {
        const resto = repartir(valor, regra.pct, (a, v, p) =>
          somar('pessoal', a, { mov: m, valor: v, nota: `${regra.nome}: ${pctNota(p, valor)}` }));
        if (resto) {
          porClassificar.gastos += resto;
          porClassificar.n++;
          detalhePorClassificar.push({ mov: m, valor: resto, nota: `${regra.nome}: parte sem % de imputação` });
        }
        continue;
      }
    }
    const pct = criterios.linhas[linha];
    if (pct && Object.values(pct).some((p) => Number(p) > 0)) {
      imputaveis.set(linha, [...(imputaveis.get(linha) || []), m]);
      continue;
    }
    if (eArea(m.centro_custo)) somar(linha, m.centro_custo, { mov: m, valor });
    else if (m.centro_custo === 'Geral') {
      estrutura += valor;
      detalheEstrutura.push({ mov: m, valor });
    } else {
      porClassificar.gastos += valor;
      porClassificar.n++;
      detalhePorClassificar.push({ mov: m, valor, nota: 'Gasto sem centro de custo' });
    }
  }
  for (const [linha, lista] of imputaveis) {
    for (const m of lista) {
      const valor = sv(m);
      const resto = repartir(valor, criterios.linhas[linha]!, (a, v, p) =>
        somar(linha, a, { mov: m, valor: v, nota: `% estimada: ${pctNota(p, valor)}` }));
      if (resto) {
        porClassificar.gastos += resto;
        detalhePorClassificar.push({ mov: m, valor: resto, nota: 'Parte sem % de imputação' });
      }
    }
  }

  const soma = (grupo: LinhaDef['grupo']) => {
    const t = zero();
    for (const l of LINHAS) if (l.grupo === grupo) for (const a of AREAS) t[a] += linhas[l.id][a];
    return t;
  };
  const rendimentos = soma('rendimentos');
  const gastos = soma('gastos');
  const margem = zero();
  for (const a of AREAS) margem[a] = rendimentos[a] - gastos[a];

  return {
    linhas, rendimentos, gastos, margem, estrutura, porClassificar, emStock, nVendas: carrosVendidos.size, semPrecoCompra, vendasSemViatura, semPctInvestidor, semProprietario,
    detalhe, detalheEstrutura, detalhePorClassificar, detalheEmStock,
  };
}

export const totalDe = (v: Valores) => AREAS.reduce((s, a) => s + v[a], 0);
