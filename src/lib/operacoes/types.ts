export interface Carro {
  id: number;
  matricula: string | null;
  marca?: string | null;
  marca_modelo: string | null;
  ano: string | number | null;
  combustivel: string | null;
  combustivel_secundario?: string | null;
  combustivel_principal?: string | null;
  plug_in?: boolean | null;
  kms_atuais: string | number | null;
  proprietario: string | null;
  investidor_id: number | null;
  tipo_gestao: string | null;
  estado: string | null;
  preco_venda: string | number | null;
  valor_aluguer_semanal: string | number | null;
  motorista_atual: string | null;
  cliente_id: number | null;
  data_previsao_pronto: string | null;
  foto_url: string | null;
  checklist_prep: Record<string, boolean | string> | null;
  // Ficha comercial (colunas a criar com supabase/migrations/*_carros_ficha_comercial.sql).
  // Até a migração correr no Supabase estes campos vêm indefinidos.
  versao?: string | null;
  cor?: string | null;
  caixa?: string | null;
  autonomia_km?: string | null;
  categorias_tvde?: string | null;
  caucao?: string | null;
  garantia_viatura?: string | null;
  garantia_bateria?: string | null;
  cavalos?: string | null;
  bateria_kwh?: string | null;
  volume_bagageira?: string | null;
  estado_bateria_pct?: string | null;
  credito_120_meses?: string | null;
  credito_60_meses?: string | null;
  credito_48_meses?: string | null;
  fim_elegibilidade_tvde?: string | null;
  docs_link?: string | null;
  fotos_link?: string | null;
  fotos?: string[] | null;
  obs?: string | null;
  preco_compra?: string | number | null;
  /** Taxa de IVA da venda: 0 ou 23. `preco_venda` é c/ IVA. Null = por definir. */
  iva_venda?: number | string | null;
  /** % da margem bruta s/ IVA que fica para o investidor (0-100). Null = por definir. */
  pct_investidor?: number | string | null;
  /** Comissão do investidor na venda como valor fixo (€ s/ IVA). Quando preenchido, vale em vez da %. */
  comissao_investidor_venda?: number | string | null;
  /** Valor final s/ IVA que fica para a Vianta. Calculado por trigger na BD (mesma conta que `resumoCarro`). */
  margem_bruta?: number | string | null;
  data_compra?: string | null;
  data_venda?: string | null;
  /** 'Compra' (fatura de compra no Financeiro) | 'Consignação'. Viaturas antigas: null. */
  aquisicao?: string | null;
  /** Ativo fixo do TVDE (esteve em aluguer): no P&L a venda é alienação de ativo no TVDE, não venda do Stand. */
  ativo_fixo_tvde?: boolean | null;
}

export interface Motorista {
  id: number;
  nome: string | null;
  email: string | null;
  tipo: string | null;
  estado?: string | null;
  /** Pessoa (clientes) a que esta ficha do Frota360 pertence. */
  cliente_id?: number | null;
}

export interface Investidor {
  id: number;
  nome: string;
  email: string | null;
  telefone: string | null;
  iban: string | null;
  nif: string | null;
}

export interface Cliente {
  id: number;
  nome: string;
  email: string | null;
  telefone: string | null;
  nif?: string | null;
  morada?: string | null;
  cc_numero?: string | null;
  data_nascimento?: string | null;
  ghl_contact_id?: string | null;
  /** Pasta do cliente em AQUISIÇÃO/Vendas/Pedidos Financiamento (link ou ID do Drive). */
  pasta_financiamento?: string | null;
  /** Leitura da pasta pelo Hermes: pedido → em_curso → concluido | erro. */
  extracao_estado?: 'pedido' | 'em_curso' | 'concluido' | 'erro' | null;
  extracao_pedida_em?: string | null;
  extracao_concluida_em?: string | null;
  /** Proposta do Hermes, por confirmar no dashboard. */
  extracao_resultado?: ExtracaoCliente | null;
  extracao_erro?: string | null;
}

/** O que o Hermes leu da pasta de financiamento (campos em falta ficam de fora). */
export interface ExtracaoCliente {
  nome?: string;
  nif?: string;
  morada?: string;
  cc_numero?: string;
  data_nascimento?: string;
  email?: string;
  telefone?: string;
  pasta_financiamento?: string;
  /** Ficheiro de onde saiu cada campo. */
  fontes?: Record<string, string>;
}

export interface ArmazemItem {
  id: number;
  item: string | null;
  categoria: string | null;
  stock_atual: number | string | null;
  stock_minimo: number | string | null;
  unidade: string | null;
  fornecedor: string | null;
  ultima_compra: string | null;
}

export interface Pagamento {
  id: number;
  motorista_id: number | null;
  total_bruto: number | string | null;
  aluguer: number | string | null;
  taxa_admin: number | string | null;
  iva: number | string | null;
  liquidio: number | string | null;
  estado: string | null;
  data_pagamento: string | null;
}

/** Movimento financeiro de uma viatura (tabela `financeiro`). Custos negativos, receitas positivas. */
export interface Movimento {
  id: number;
  carro_id: number | null;
  data: string | null;
  tipo: string | null;
  categoria: string | null;
  descricao: string | null;
  contraparte: string | null;
  valor: number | string | null;
  valor_sem_iva: number | string | null;
  iva: number | string | null;
  kms: string | null;
  comprovativo: string | null;
  obs: string | null;
  ocorrencia_id?: number | null;
  /** Nº da fatura / documento do fornecedor (área Financeiro). */
  n_documento?: string | null;
  /** TVDE | Stand | Turismo | Geral (área Financeiro). A natureza do custo é `categoria`. */
  centro_custo?: string | null;
  /** Caminho do ficheiro original da fatura no bucket privado `faturas` (Supabase Storage). */
  ficheiro?: string | null;
  ficheiro_nome?: string | null;
  /** Vendas: ID da lead no GHL (coluna ID da aba RAW_LEADS da DB Leads Log). */
  ghl_lead_id?: string | null;
  /** Vendas: 'provisorio' (registada no fecho do negócio) | 'validado' (fatura associada). */
  estado_validacao?: string | null;
  validado_em?: string | null;
  /** Contrato (tabela `vendas`) a que o movimento pertence. */
  venda_id?: number | null;
}

/** Dano, avaria ou aviso numa viatura, com fotos (tabela `ocorrencias`). */
export interface Ocorrencia {
  id: number;
  carro_id: number;
  data: string | null;
  tipo: string | null;
  descricao: string | null;
  gravidade: string | null;
  estado: string | null;
  origem: string | null;
  item: string | null;
  fotos: string[] | null;
  reportado_por: string | null;
  resolvido_em: string | null;
  sinistro_id: number | null;
}

/** Período de uma viatura num estado (tabela `carros_estados_log`); `ate` null = estado atual. */
export interface EstadoLog {
  id: number;
  carro_id: number;
  estado: string | null;
  desde: string;
  ate: string | null;
}

/** Sinistro de uma viatura (tabela `sinistros`); as manutenções ligam-se por `ocorrencias.sinistro_id`. */
export interface Sinistro {
  id: number;
  carro_id: number;
  data_inicio: string | null;
  data_fim: string | null;
  orcamento_seguro: number | string | null;
  descricao: string | null;
}

export interface DriveFile {
  id: string;
  name: string;
  webViewLink: string;
}

export interface DriveFolder {
  id: string;
  name?: string;
}

export interface DriveListing {
  files: DriveFile[];
  folder: DriveFolder | null;
}

/** Contrato (tabela `vendas`): compra, aluguer ou slot de um cliente. */
/** Linha da vista `vendas_margem`: receita, custos e margem por contrato. */
export interface ContratoMargem {
  id: number;
  estado: 'provisorio' | 'validado' | null;
  receita_sem_iva: number | string | null;
  custos: number | string | null;
  margem_bruta: number | string | null;
  margem_falta: string | null;
}

export interface Contrato {
  id: number;
  tipo: 'compra' | 'aluguer' | 'slot';
  carro_id: number | null;
  motorista_id: number | null;
  ghl_contact_id: string | null;
  ghl_opportunity_id: string | null;
  cliente_nome: string;
  data_lead: string | null;
  data_entrada: string;
  data_saida: string | null;
  valor_total: number | string | null;
  valor_semanal: number | string | null;
  fonte: string | null;
  registado_por: string | null;
  tipo_cliente: 'TVDE' | 'Investidor' | 'Particular' | null;
  motivo_saida: string | null;
  cliente_id?: number | null;
  /** Valor da fatura de venda c/ IVA (pode ser só o financiado). */
  valor_faturado?: number | string | null;
  /** Entrada inicial / outro valor (c/ IVA). Só registo. */
  entrada_inicial?: number | string | null;
  entrada_descricao?: string | null;
  /** % da comissão do financiamento sobre o valor faturado c/ IVA. */
  comissao_financiamento_pct?: number | string | null;
  /** Comprovativo de emissão do crédito (bucket privado `faturas`). */
  comprovativo_credito?: string | null;
  comprovativo_credito_nome?: string | null;
  /** Desconto comercial (€, c/ IVA) sobre o preço da ficha; valor_total já é o final. */
  desconto_comercial?: number | string | null;
  /** Venda com crédito (financiamento). */
  com_credito?: boolean | null;
  /** Prestação mensal final do crédito (€). */
  prestacao_mensal?: number | string | null;
  prazo_credito_meses?: number | string | null;
  /** Titular da fatura/crédito quando é outra pessoa (ex.: familiar). Vazio = o próprio cliente. */
  titular_id?: number | null;
  /** Notas da comercial: exceções de negociação, condições especiais. */
  notas_comerciais?: string | null;
  /** Quando a comercial fechou o registo (campos bloqueados até carregar em Editar). */
  registo_fechado_em?: string | null;
}

/**
 * Serviço de Turismo (transfer/tour) da app de transfers — tabela `transfers` do Supabase, só leitura.
 * Os valores vêm como texto (esquema herdado da sheet "DB Transfers").
 */
export interface ServicoTurismo {
  id: string;
  /** Parceiro (hotel, agência) ou "Cliente FINAL (B2C)". */
  hotel: string | null;
  partner_id: string | null;
  /** Nome do cliente final. */
  name: string | null;
  /** YYYY-MM-DD */
  date: string | null;
  /** pendente | confirmado | concluido | por-faturar | cancelado */
  status: string | null;
  /** Preço ao cliente (€). */
  price: string | number | null;
  /** hotel | driver (quem recebe o pagamento) */
  payment?: string | null;
  service_type?: string | null;
  car_type?: string | null;
  origin?: string | null;
  destination?: string | null;
  dir?: string | null;
}
