// PROTÓTIPO — dados fictícios. Nada aqui lê ou escreve na base de dados.
// Serve para validar com a equipa os ecrãs e as regras antes de implementar a saída do Frota360.

export type Tipo = 'Aluguer' | 'Slot' | 'Proprietário' | 'Só Turismo';
export type Linha = 'TVDE' | 'Turismo';

export interface Regras {
  ivaTaxa?: number;
  incluiGorjetas?: boolean;
  incluiPortagens?: boolean;
  mensal?: boolean;
  seguro?: number;
  banco?: number;
  fixa?: number;
  caixa?: number;
  absorve?: string[];
  absorcao?: number;

  /** Taxa administrativa: valor fixo semanal (€) ou % sobre a base. */
  taxaAdmin: { modo: 'fixa' | 'pct'; valor: number };
  /** Aplica IVA de 23% sobre a taxa fixa (ex.: slot 35 € + IVA). */
  ivaSobreTaxa: boolean;
  /** Renda semanal da viatura (locatários). */
  aluguer: number;
  /** IVA sobre a base das plataformas descontado ao motorista (%). */
  ivaPct: number;
  /** Retenção de IRS (%), 0 = não retém. Regra a confirmar com a contabilidade. */
  irsPct: number;
  ivaFaturaPct?: number;
  baseFiscal?: 'bruto' | 'liquido' | 'plataformas';
  /** Acréscimo sobre combustível e energia dos cartões (%). */
  acrescimoCartoes: number;
}

export interface Documento {
  nome: string;
  validade: string;
  estado: 'OK' | 'A expirar' | 'Expirado' | 'Em falta';
}

export interface Pessoa {
  email?: string;
  turno?: string;
  morada?: string;
  ivaDono?: number;
  proteger?: boolean;
  reserva?: number;
  donoId?: number;
  perfil?: string;

  id: number;
  nome: string;
  tipo: Tipo;
  linhas: Linha[];
  estado: 'Ativo' | 'Em avaliação' | 'Inativo' | 'Pendente' | 'Rejeitado' | 'Cancelado';
  viatura?: string;
  /** Viaturas de que é proprietário (investidor). */
  viaturasProprias?: string[];
  /** % que a Vianta retém do aluguer das viaturas do proprietário. */
  comissaoVianta?: number;
  nif: string;
  iban: string;
  telefone: string;
  idUber?: string;
  idBolt?: string;
  cartaoPrio?: string;
  identificadorViaVerde?: string;
  regras: Regras;
  documentos: Documento[];
  caucao: number;
  desde: string;
}

const regrasAluguer = (aluguer: number): Regras => ({
  taxaAdmin: { modo: 'fixa', valor: 0 },
  ivaSobreTaxa: false,
  aluguer,
  ivaPct: 6,
  irsPct: 0,
  acrescimoCartoes: 5,
});
const regrasSlot: Regras = {
  taxaAdmin: { modo: 'fixa', valor: 35 },
  ivaSobreTaxa: false,
  aluguer: 0,
  ivaPct: 6,
  irsPct: 0,
  acrescimoCartoes: 5,
};
const regrasPct = (pct: number): Regras => ({
  taxaAdmin: { modo: 'pct', valor: pct },
  ivaSobreTaxa: false,
  aluguer: 0,
  ivaPct: 0,
  irsPct: 23,
  acrescimoCartoes: 0,
});
const semRegras: Regras = {
  taxaAdmin: { modo: 'fixa', valor: 0 },
  ivaSobreTaxa: false,
  aluguer: 0,
  ivaPct: 0,
  irsPct: 0,
  acrescimoCartoes: 0,
};

const docsOk: Documento[] = [
  { nome: 'Carta de condução', validade: '2031-04-12', estado: 'OK' },
  { nome: 'Certificado TVDE', validade: '2028-02-01', estado: 'OK' },
  { nome: 'Registo criminal', validade: '2027-03-10', estado: 'OK' },
  { nome: 'Contrato assinado', validade: '—', estado: 'OK' },
];

export const PESSOAS: Pessoa[] = [
  {
    id: 1,
    nome: 'Rui Teixeira',
    tipo: 'Aluguer',
    linhas: ['TVDE', 'Turismo'],
    estado: 'Ativo',
    viatura: 'AA-11-BB · Tesla Model 3',
    nif: '2•••••481',
    iban: 'PT50 •••• •••• 4821',
    telefone: '+351 91• ••• 201',
    idUber: 'u-7f3a',
    idBolt: 'b-1182',
    cartaoPrio: 'PRIO •••• 3301',
    identificadorViaVerde: 'VV •••• 118',
    regras: regrasAluguer(250),
    documentos: docsOk,
    caucao: 600,
    desde: '2026-02-09',
  },
  {
    id: 2,
    nome: 'Marta Lopes',
    tipo: 'Slot',
    linhas: ['TVDE', 'Turismo'],
    estado: 'Ativo',
    viatura: 'CC-22-DD · Mercedes E220d (própria)',
    nif: '2•••••902',
    iban: 'PT50 •••• •••• 1190',
    telefone: '+351 93• ••• 448',
    idUber: 'u-2c91',
    idBolt: 'b-4410',
    regras: regrasSlot,
    documentos: [
      ...docsOk.slice(0, 3),
      { nome: 'Seguro da viatura', validade: '2026-12-20', estado: 'A expirar' },
    ],
    caucao: 0,
    desde: '2025-11-03',
  },
  {
    id: 3,
    nome: 'Tiago Ramos',
    tipo: 'Aluguer',
    linhas: ['TVDE'],
    estado: 'Ativo',
    viatura: 'EE-33-FF · Dacia Jogger',
    nif: '2•••••335',
    iban: 'PT50 •••• •••• 7733',
    telefone: '+351 96• ••• 870',
    idUber: 'u-55d0',
    idBolt: 'b-9021',
    cartaoPrio: 'PRIO •••• 7712',
    identificadorViaVerde: 'VV •••• 204',
    regras: regrasAluguer(235),
    documentos: docsOk,
    caucao: 500,
    desde: '2026-05-18',
  },
  {
    id: 4,
    nome: 'Inês Carvalho',
    tipo: 'Aluguer',
    linhas: ['TVDE'],
    estado: 'Ativo',
    viatura: 'GG-44-HH · MG4',
    nif: '2•••••610',
    iban: 'PT50 •••• •••• 0614',
    telefone: '+351 92• ••• 155',
    idUber: 'u-a810',
    cartaoPrio: 'PRIO •••• 0042',
    identificadorViaVerde: 'VV •••• 377',
    regras: regrasAluguer(290),
    documentos: [
      ...docsOk.slice(0, 2),
      { nome: 'Registo criminal', validade: '2026-11-30', estado: 'Expirado' },
      docsOk[3],
    ],
    caucao: 600,
    desde: '2026-08-24',
  },
  {
    id: 5,
    nome: 'Paulo Mendes',
    tipo: 'Slot',
    linhas: ['TVDE'],
    estado: 'Ativo',
    viatura: 'JJ-55-KK · Toyota Corolla (própria)',
    nif: '2•••••077',
    iban: 'PT50 •••• •••• 5507',
    telefone: '+351 91• ••• 932',
    idUber: 'u-0be4',
    idBolt: 'b-3307',
    regras: regrasSlot,
    documentos: docsOk,
    caucao: 0,
    desde: '2025-06-02',
  },
  {
    id: 6,
    nome: 'Sofia Antunes',
    tipo: 'Aluguer',
    linhas: ['TVDE', 'Turismo'],
    estado: 'Ativo',
    viatura: 'LL-66-MM · Tesla Model Y',
    nif: '2•••••248',
    iban: 'PT50 •••• •••• 2488',
    telefone: '+351 93• ••• 610',
    idUber: 'u-c4e2',
    idBolt: 'b-7765',
    cartaoPrio: 'PRIO •••• 9180',
    identificadorViaVerde: 'VV •••• 512',
    regras: { ...regrasPct(60), ivaPct: 0 },
    documentos: docsOk,
    caucao: 0,
    desde: '2026-03-30',
  },
  {
    id: 7,
    nome: 'Nuno Ferraz',
    tipo: 'Aluguer',
    linhas: ['TVDE'],
    estado: 'Ativo',
    viatura: 'NN-77-PP · Peugeot 5008',
    nif: '2•••••563',
    iban: 'PT50 •••• •••• 5631',
    telefone: '+351 96• ••• 024',
    idUber: 'u-9910',
    idBolt: 'b-0051',
    cartaoPrio: 'PRIO •••• 6604',
    identificadorViaVerde: 'VV •••• 639',
    regras: regrasAluguer(250),
    documentos: docsOk,
    caucao: 250,
    desde: '2026-10-05',
  },
  {
    id: 8,
    nome: 'Helena Costa',
    tipo: 'Só Turismo',
    linhas: ['Turismo'],
    estado: 'Ativo',
    viatura: 'QQ-88-RR · Mercedes Classe V (Vianta)',
    nif: '2•••••719',
    iban: 'PT50 •••• •••• 7190',
    telefone: '+351 92• ••• 577',
    regras: semRegras,
    documentos: docsOk,
    caucao: 0,
    desde: '2024-04-15',
  },
  {
    id: 9,
    nome: 'Bruno Pires',
    tipo: 'Só Turismo',
    linhas: ['Turismo'],
    estado: 'Ativo',
    nif: '2•••••840',
    iban: 'PT50 •••• •••• 8402',
    telefone: '+351 91• ••• 366',
    regras: semRegras,
    documentos: [...docsOk.slice(0, 3), { nome: 'Contrato assinado', validade: '—', estado: 'Em falta' }],
    caucao: 0,
    desde: '2026-07-01',
  },
  {
    id: 10,
    nome: 'Carla Freitas',
    tipo: 'Aluguer',
    linhas: ['TVDE'],
    estado: 'Em avaliação',
    viatura: 'SS-99-TT · Dacia Jogger',
    nif: '2•••••127',
    iban: 'PT50 •••• •••• 1273',
    telefone: '+351 93• ••• 845',
    idUber: 'u-4471',
    regras: regrasAluguer(235),
    documentos: [docsOk[0], { nome: 'Certificado TVDE', validade: '—', estado: 'Em falta' }, docsOk[2], docsOk[3]],
    caucao: 0,
    desde: '2026-12-01',
  },
  {
    id: 11,
    nome: 'Atlântico Rent, Lda',
    tipo: 'Proprietário',
    linhas: ['TVDE'],
    estado: 'Ativo',
    viaturasProprias: ['AA-11-BB · Tesla Model 3', 'NN-77-PP · Peugeot 5008'],
    comissaoVianta: 20,
    nif: '5•••••902',
    iban: 'PT50 •••• •••• 9022',
    telefone: '+351 21• ••• 400',
    regras: semRegras,
    documentos: [{ nome: 'Contrato de cedência', validade: '2027-06-30', estado: 'OK' }],
    caucao: 0,
    desde: '2025-09-01',
  },
  {
    id: 12,
    nome: 'João Matias',
    tipo: 'Proprietário',
    linhas: ['TVDE'],
    estado: 'Ativo',
    viaturasProprias: ['GG-44-HH · MG4'],
    comissaoVianta: 15,
    nif: '2•••••390',
    iban: 'PT50 •••• •••• 3901',
    telefone: '+351 91• ••• 712',
    regras: semRegras,
    documentos: [{ nome: 'Contrato de cedência', validade: '2027-01-31', estado: 'OK' }],
    caucao: 0,
    desde: '2026-01-12',
  },
];

export const SEMANA = { inicio: '2026-11-30', fim: '2026-12-06', rotulo: '30/11 – 06/12/2026' };

/** Ganhos importados das plataformas na semana (CSV Uber Fleet / Bolt Fleet). */
export interface Ganhos {
  pop?: number;
  uber: number;
  bolt: number;
  gorjetas: number;
  portagensPlataforma: number;
  bonusPlataforma: number;
}
export const GANHOS: Record<number, Ganhos> = {
  1: { uber: 612.4, bolt: 318.75, gorjetas: 22.5, portagensPlataforma: 9.3, bonusPlataforma: 0 },
  2: { uber: 455.1, bolt: 201.6, gorjetas: 12, portagensPlataforma: 4.65, bonusPlataforma: 25 },
  3: { uber: 701.2, bolt: 412.9, gorjetas: 31, portagensPlataforma: 13.95, bonusPlataforma: 40 },
  4: { uber: 288.3, bolt: 0, gorjetas: 6, portagensPlataforma: 0, bonusPlataforma: 0 },
  5: { uber: 820.45, bolt: 366.1, gorjetas: 41.25, portagensPlataforma: 18.6, bonusPlataforma: 0 },
  6: { uber: 1125.89, bolt: 0, gorjetas: 43.75, portagensPlataforma: 19.15, bonusPlataforma: 0 },
  7: { uber: 540.7, bolt: 295.3, gorjetas: 15.5, portagensPlataforma: 6.2, bonusPlataforma: 0 },
  10: { uber: 96.4, bolt: 0, gorjetas: 0, portagensPlataforma: 0, bonusPlataforma: 0 },
};

/** Despesas imputadas por cartão/identificador (PRIO, PRIO.E, Via Verde). */
export interface Despesas {
  combustivel: number;
  energia: number;
  viaVerde: number;
}
export const DESPESAS: Record<number, Despesas> = {
  1: { combustivel: 0, energia: 58.2, viaVerde: 21.4 },
  3: { combustivel: 96.5, energia: 0, viaVerde: 33.1 },
  4: { combustivel: 0, energia: 41.9, viaVerde: 8.6 },
  6: { combustivel: 0, energia: 0, viaVerde: 31.2 },
  7: { combustivel: 88.3, energia: 0, viaVerde: 27.75 },
  10: { combustivel: 35, energia: 0, viaVerde: 0 },
};

export type TipoLancamento =
  'Despesa' | 'Receita' | 'Adiantamento' | 'Reembolso' | 'Bónus' | 'Indicação' | 'Multa';
export interface Lancamento {
  categoria?: string;
  finId?: number;
  carro?: string;
  anexo?: string;
  pago?: boolean;
  id: number;
  pessoaId: number;
  tipo: TipoLancamento;
  descricao: string;
  /** Positivo = a favor do motorista; negativo = desconto. */
  valor: number;
  estado: 'Pedido do motorista' | 'Aprovado' | 'Rejeitado';
  origem: 'Gestor' | 'Portal do motorista' | 'Automático';
  data: string;
}
export const LANCAMENTOS: Lancamento[] = [
  {
    id: 1,
    pessoaId: 3,
    tipo: 'Reembolso',
    descricao: 'Lavagem da viatura (fatura anexa)',
    valor: 12,
    estado: 'Pedido do motorista',
    origem: 'Portal do motorista',
    data: '2026-12-04',
  },
  {
    id: 2,
    pessoaId: 1,
    tipo: 'Adiantamento',
    descricao: 'Adiantamento pedido a 02/12',
    valor: -100,
    estado: 'Aprovado',
    origem: 'Gestor',
    data: '2026-12-02',
  },
  {
    id: 3,
    pessoaId: 5,
    tipo: 'Indicação',
    descricao: 'Prémio por indicar a Carla Freitas',
    valor: 50,
    estado: 'Aprovado',
    origem: 'Automático',
    data: '2026-12-01',
  },
  {
    id: 4,
    pessoaId: 7,
    tipo: 'Multa',
    descricao: 'Estacionamento EMEL 18/11 (auto anexo)',
    valor: -60,
    estado: 'Aprovado',
    origem: 'Gestor',
    data: '2026-12-03',
  },
  {
    id: 5,
    pessoaId: 3,
    tipo: 'Bónus',
    descricao: 'Objetivo 60 viagens/semana atingido',
    valor: 30,
    estado: 'Aprovado',
    origem: 'Automático',
    data: '2026-12-06',
  },
  {
    id: 6,
    pessoaId: 4,
    tipo: 'Despesa',
    descricao: 'Carregamento fora da rede PRIO',
    valor: 18.4,
    estado: 'Pedido do motorista',
    origem: 'Portal do motorista',
    data: '2026-12-05',
  },
];

/** Défice transitado da semana anterior (valor a descontar). */
export const DEFICE_ANTERIOR: Record<number, number> = { 4: 112.44, 10: 0 };

export interface Financiamento {
  parcelaFixa?: number;
  inicio?: string;
  metodo?: string;
  modalidade?: string;
  id: number;
  pessoaId: number;
  motivo: string;
  capital: number;
  jurosPct: number;
  prestacoes: number;
  pagas: number;
  estado: 'Ativo' | 'Concluído' | 'Pedido' | 'Cancelado' | 'Saldo a conferir';
}
export const FINANCIAMENTOS: Financiamento[] = [
  {
    id: 1,
    pessoaId: 5,
    motivo: 'Reparação da caixa de velocidades',
    capital: 1200,
    jurosPct: 4,
    prestacoes: 24,
    pagas: 9,
    estado: 'Ativo',
  },
  {
    id: 2,
    pessoaId: 1,
    motivo: 'Caução em prestações',
    capital: 600,
    jurosPct: 0,
    prestacoes: 12,
    pagas: 12,
    estado: 'Concluído',
  },
  {
    id: 3,
    pessoaId: 7,
    motivo: 'Caução em prestações',
    capital: 500,
    jurosPct: 0,
    prestacoes: 10,
    pagas: 4,
    estado: 'Ativo',
  },
  {
    id: 4,
    pessoaId: 3,
    motivo: 'Curso de inglês para Turismo',
    capital: 300,
    jurosPct: 0,
    prestacoes: 6,
    pagas: 0,
    estado: 'Pedido',
  },
];
/** Serviços de Turismo concluídos na semana (vêm da app de transfers). */
export interface ServicoTurismo {
  id: string;
  pessoaId: number;
  data: string;
  rota: string;
  parceiro: string;
  preco: number;
  payout: number;
  regraPayout: 'Escalão automático' | 'Manual';
}
export const TURISMO: ServicoTurismo[] = [
  {
    id: 'T-2381',
    pessoaId: 1,
    data: '2026-12-01',
    rota: 'Hotel Baixa → Aeroporto',
    parceiro: 'Hotel Baixa',
    preco: 25,
    payout: 20,
    regraPayout: 'Escalão automático',
  },
  {
    id: 'T-2390',
    pessoaId: 1,
    data: '2026-12-03',
    rota: 'Aeroporto → Hotel Chiado',
    parceiro: 'Hotel Chiado',
    preco: 40,
    payout: 25,
    regraPayout: 'Manual',
  },
  {
    id: 'T-2394',
    pessoaId: 2,
    data: '2026-12-04',
    rota: 'Tour Sintra (8h)',
    parceiro: 'Agência Atlântida',
    preco: 275,
    payout: 120,
    regraPayout: 'Manual',
  },
  {
    id: 'T-2401',
    pessoaId: 6,
    data: '2026-12-05',
    rota: 'Lisboa → Porto',
    parceiro: 'Hotel Avenida',
    preco: 500,
    payout: 180,
    regraPayout: 'Manual',
  },
  {
    id: 'T-2402',
    pessoaId: 8,
    data: '2026-12-02',
    rota: 'Full Day Lisboa',
    parceiro: 'Agência Atlântida',
    preco: 275,
    payout: 110,
    regraPayout: 'Manual',
  },
  {
    id: 'T-2405',
    pessoaId: 8,
    data: '2026-12-05',
    rota: 'Aeroporto → Cascais',
    parceiro: 'Hotel Cascais',
    preco: 45,
    payout: 30,
    regraPayout: 'Manual',
  },
  {
    id: 'T-2407',
    pessoaId: 9,
    data: '2026-12-06',
    rota: 'Hotel Baixa → Aeroporto',
    parceiro: 'Hotel Baixa',
    preco: 25,
    payout: 20,
    regraPayout: 'Escalão automático',
  },
  {
    id: 'T-2409',
    pessoaId: 9,
    data: '2026-12-06',
    rota: 'Transfer escolar (semana)',
    parceiro: 'Colégio Lumiar',
    preco: 150,
    payout: 90,
    regraPayout: 'Manual',
  },
];

// ── Motor de cálculo ─────────────────────────────────────────────────────────

export interface Passo {
  rotulo: string;
  valor: number;
  nota?: string;
}
export interface Calculo {
  juros?: number;
  pessoa: Pessoa;
  bruto: number;
  base: number;
  ganhos: Passo[];
  descontos: Passo[];
  tvdeLiquido: number;
  turismo: ServicoTurismo[];
  turismoTotal: number;
  lancamentos: Lancamento[];
  lancamentosTotal: number;
  compensacao?: number;
  destinoDefice?: string;
  aPagar: number;
}

export const r2 = (n: number) =>
  (Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON * Math.abs(n)) * 100)) / 100;
export interface Ajuste {
  campanhaExcluida?: number;
  baseFiscal?: Regras['baseFiscal'];
  aluguerSemSlot?: boolean;
  combustivel?: number;
  energia?: number;
  via?: number;
  bonus: number;
  desconto: number;
  motivo: string;
  tributavel: boolean;
}
export interface Carro {
  nome: string;
  dono: number;
  max: number;
  km: number;
  seguro: number;
  manutencao: number;
  apolice: string;
  vencimento: string;
  alertas: string;
  documentos: string;
  estado: string;
}
export interface Vinculo {
  id: number;
  carro: string;
  pessoaId: number;
  entrega: string;
  inicio: string;
  fim: string;
  devolucao: string;
  renda: number;
}
export interface Equipa {
  nome: string;
  tipo: string;
  morada: string;
  banco: string;
  prio: string;
  energia: string;
  via: string;
  base: number;
  fechos: number;
  comissao: number;
  bonus: number;
}
export interface Consumo {
  descricao?: string;
  fonte: string;
  valor: number;
  data: string;
  destino: string;
  referencia: string;
}
export interface Atividade {
  id: number;
  data: string;
  fonte: string;
  hora: number;
  horas: number;
  km: number;
  viagens: number;
  valor: number;
  avaliacao: number;
}
export const teste = {
  pagamentos: {} as Record<number, string>,
  ajustes: {} as Record<number, Ajuste>,
  negativos: {} as Record<number, string>,
  fechada: false,
  historico: [] as string[],
  categorias: [
    'Reparação',
    'Combustível',
    'Seguro',
    'Ajuste',
    'Manutenção',
    'Multa',
    'Portagens',
    'Acessório',
    'Administrativo',
    'Défice',
    'Bónus',
    'Outro',
  ],
  carros: PESSOAS.filter((p) => p.viatura).map((p) => ({
    nome: p.viatura!,
    dono: PESSOAS.find((x) => x.viaturasProprias?.includes(p.viatura))?.id || 0,
    max: 1,
    km: 0,
    seguro: 0,
    manutencao: 0,
    apolice: '',
    vencimento: '',
    alertas: '',
    documentos: '',
    estado: 'Disponível',
  })) as Carro[],
  vinculos: PESSOAS.filter((p) => p.viatura).map((p) => ({
    id: p.id,
    carro: p.viatura!,
    pessoaId: p.id,
    entrega: p.desde,
    inicio: p.desde,
    fim: '',
    devolucao: '',
    renda: p.regras.aluguer,
  })) as Vinculo[],
  equipa: ['Thais', 'Francis', 'Zeca', 'Duarte'].map((nome) => ({
    nome,
    tipo: 'Interno',
    morada: '',
    banco: '',
    prio: '',
    energia: '',
    via: '',
    base: 0,
    fechos: 0,
    comissao: 0,
    bonus: 0,
  })) as Equipa[],
  consumos: [
    ['Combustível', 16.4, 'c1'],
    ['Energia', 4.8, 'c2'],
    ['Energia', 2.4, ''],
    ['Energia', 2.4, ''],
    ['Bolt', 19, ''],
  ].map(([fonte, valor, destino], i) => ({
    fonte,
    valor,
    destino,
    data: '2026-12-02',
    referencia: 'SIM-' + (i + 1),
  })) as Consumo[],
  atividade: [] as Atividade[],
  padrao: { iva: 6, taxa: 35, renda: 250, cartoes: 5, ivaTaxa: 0, irs: 0, banco: 0, fixa: 0, proteger: false },
  faturas: {} as Record<string, number>,
  sequencia: 100,
};
for (const p of PESSOAS) {
  p.email = 'pessoa' + p.id + '@example.invalid';
  p.regras = { ...p.regras };
}
export const dia = (data: string, n: number) =>
  new Date(Date.parse(data) + n * 86400000).toISOString().slice(0, 10);
export const soma = <T>(xs: T[], fn: (x: T) => number) => r2(xs.reduce((a, x) => a + fn(x), 0));
export const dias = (v: Vinculo) =>
  Math.max(
    0,
    1 +
      (Date.parse(v.fim && v.fim < SEMANA.fim ? v.fim : SEMANA.fim) -
        Date.parse(v.inicio > SEMANA.inicio ? v.inicio : SEMANA.inicio)) /
        86400000,
  );
export const renda = (v: Vinculo) => r2((v.renda * dias(v)) / 7);
export const totalFin = (f: Financiamento) =>
  r2(
    f.capital *
      (f.metodo === 'Composto'
        ? (1 + f.jurosPct / 100) ** f.prestacoes
        : 1 + (f.jurosPct / 100) * (f.metodo === 'Simples' ? f.prestacoes : 1)),
  );
export const porLiquidar = (f: Financiamento) => {
  const pago = f.parcelaFixa === undefined
    ? r2((totalFin(f) * f.pagas) / f.prestacoes)
    : r2(f.parcelaFixa * f.pagas);
  return Math.max(0, r2(totalFin(f) - pago));
};
export const prestacao = (f: Financiamento) =>
  f.modalidade === 'Contínuo'
    ? f.capital
    : f.parcelaFixa !== undefined
    ? f.pagas >= f.prestacoes ? 0 : Math.min(f.parcelaFixa, porLiquidar(f))
    : r2((totalFin(f) * (f.pagas + 1)) / f.prestacoes) - r2((totalFin(f) * f.pagas) / f.prestacoes);
export function repartir(valor: number, pesos: number[]) {
  if (!pesos.length || pesos.some((p) => !(p > 0))) throw Error('Indique as partes a distribuir.');
  const total = pesos.reduce((a, b) => a + b, 0);
  let acumulado = 0,
    anterior = 0;
  return pesos.map((p) => {
    acumulado += p;
    const ate = r2((valor * acumulado) / total);
    const parte = r2(ate - anterior);
    anterior = ate;
    return parte;
  });
}
export function repasseProprietario(p: Pessoa) {
  const viaturas = teste.vinculos
    .filter((v) => dias(v) > 0 && teste.carros.some((c) => c.dono === p.id && c.nome === v.carro))
    .map((v) => {
      const m = pessoa(v.pessoaId),
        g = GANHOS[m.id];
      const bruto = (g ? g.uber + g.bolt + g.bonusPlataforma + (g.pop || 0) : 0) + consumo(m.id, 'Bolt');
      const bloqueado = (p.proteger ?? teste.padrao.proteger) && bruto < renda(v);
      const aluguer = bloqueado ? 0 : renda(v),
        comissao = r2((aluguer * (p.comissaoVianta || 0)) / 100),
        iva = r2(((aluguer - comissao) * (p.ivaDono || 0)) / 100);
      return {
        id: v.id,
        viatura: v.carro,
        motorista: m.nome,
        bruto,
        bloqueado,
        aluguer,
        comissao,
        iva,
        repasse: r2(aluguer - comissao + iva),
      };
    });
  const totalBase = soma(viaturas, (v) => v.repasse);
  return {
    viaturas,
    totalBase,
    total: r2(
      totalBase - (DEFICE_ANTERIOR[p.id] || 0) + acertos(p.id) + extra(p.id) - soma(planos(p.id), prestacao),
    ),
  };
}
export const consumo = (id: number, fonte: string) =>
  soma(
    teste.consumos.filter((c) => c.destino === 'm' + id && c.fonte === fonte),
    (c) => c.valor,
  );
// Amostra para explorar os relatórios antes da primeira importação.
for (const [id, g] of Object.entries(GANHOS))
  for (const fonte of ['Uber', 'Bolt']) {
    const valor = fonte === 'Uber' ? g.uber : g.bolt;
    if (!valor) continue;
    const pesos = [15, 14, 13, 16, 19, 13, 10];
    repartir(valor, pesos).forEach((v, i) => {
      const viagens = Math.max(1, Math.round(v / 7));
      teste.atividade.push({
        id: +id,
        fonte,
        valor: v,
        data: dia(SEMANA.inicio, i),
        hora: fonte === 'Uber' ? 8 + (i % 3) : 17 + (i % 2),
        viagens,
        km: viagens * 5,
        horas: r2(viagens / 3),
        avaliacao: 4.5 + (+id % 5) / 10,
      });
    });
  }
const extra = (id: number) => {
  const a = teste.ajustes[id];
  return a ? a.bonus - a.desconto : 0;
};
const movimentos = (id: number) =>
  LANCAMENTOS.filter(
    (l) =>
      l.pessoaId === id && l.estado === 'Aprovado' && !l.finId && l.data >= SEMANA.inicio && l.data <= SEMANA.fim,
  );
const acertos = (id: number) => soma(movimentos(id), (l) => l.valor);
export const planos = (id: number) =>
  FINANCIAMENTOS.filter((f) => f.pessoaId === id && f.estado === 'Ativo' && (!f.inicio || f.inicio <= SEMANA.fim));
// Compatibilidade com os extratos: arredondar a percentagem em euros
// diretamente a duas casas, sem o ajuste de epsilon de r2.
function encargo(base: number, pct: number) {
  return Number(((base * pct) / 100).toFixed(2));
}

export function calcular(p: Pessoa): Calculo {
  const ganhos: Passo[] = [],
    descontos: Passo[] = [];
  const add = (arr: Passo[], rotulo: string, valor: number, nota?: string) => {
    if (valor) arr.push({ rotulo, valor: r2(valor), nota });
  };
  const g = GANHOS[p.id],
    d = DESPESAS[p.id],
    R = p.regras,
    a = teste.ajustes[p.id];
  const dono = p.tipo === 'Proprietário';
  if (dono)
    for (const v of repasseProprietario(p).viaturas) {
      if (v.bloqueado)
        ganhos.push({ rotulo: v.viatura, valor: 0, nota: 'Renda protegida · faturação insuficiente' });
      add(ganhos, v.viatura + ' · ' + v.motorista, v.aluguer, 'Gerou ' + eur(v.bruto));
      add(ganhos, 'IVA adicionado · ' + v.viatura, v.iva);
      add(descontos, 'Comissão · ' + v.viatura, v.comissao);
    }
  else {
    add(ganhos, 'Uber', g?.uber);
    add(ganhos, 'Bolt', (g?.bolt || 0) + consumo(p.id, 'Bolt'));
    add(ganhos, 'Pop', g?.pop);
    add(ganhos, 'Bónus das plataformas', g?.bonusPlataforma);
  }
  const bruto = soma(ganhos, (x) => x.valor);
  const base = Math.max(
    0,
    r2(
      (dono
        ? bruto -
          soma(
            ganhos.filter((x) => x.rotulo.startsWith('IVA')),
            (x) => x.valor,
          ) -
          soma(descontos, (x) => x.valor)
        : bruto) -
        (R.incluiGorjetas ? 0 : g?.gorjetas || 0) -
        (R.incluiPortagens ? 0 : g?.portagensPlataforma || 0) -
        (a?.campanhaExcluida || 0) -
        (a?.tributavel ? a.desconto : 0),
    ),
  );
  if (!dono && p.linhas.includes('TVDE')) {
    const nota =
      'Base ' +
      eur(base) +
      ' · gorjetas ' +
      eur(g?.gorjetas) +
      ' · portagens das plataformas ' +
      eur(g?.portagensPlataforma) +
      (a?.campanhaExcluida ? ' · campanha excluída ' + eur(a.campanhaExcluida) : '');
    const taxa = R.taxaAdmin.modo === 'pct' ? r2((base * R.taxaAdmin.valor) / 100) : R.taxaAdmin.valor;
    const cobrar = !R.mensal || SEMANA.inicio.slice(0, 7) !== dia(SEMANA.inicio, -7).slice(0, 7);
    const soRenda = p.tipo === 'Slot' && a?.aluguerSemSlot &&
      teste.vinculos.some((v) => v.pessoaId === p.id && renda(v) > 0);
    if (soRenda) descontos.push({ rotulo: 'Taxa admin', valor: 0, nota: 'Substituída pela renda · ' + a.motivo });
    if (cobrar && !soRenda && (p.tipo !== 'Slot' || bruto > 0)) {
      add(descontos, 'Taxa admin', taxa, R.taxaAdmin.modo === 'pct' ? R.taxaAdmin.valor + '% · ' + nota : 'Fixa');
      const iva = R.ivaTaxa ?? (R.ivaSobreTaxa ? 23 : 0);
      add(descontos, 'IVA sobre taxa ' + iva + '%', (taxa * iva) / 100);
    }
    for (const v of teste.vinculos.filter((v) => v.pessoaId === p.id))
      add(descontos, 'Aluguer · ' + v.carro, renda(v), dias(v) + ' dias de ' + eur(v.renda) + '/semana');
    add(descontos, 'IVA plataformas ' + R.ivaPct + '%', encargo(base, R.ivaPct), nota);
    const fator = 1 + R.acrescimoCartoes / 100;
    for (const [nome, valor] of [
      ['Combustível', (a?.combustivel ?? (d?.combustivel || 0) + consumo(p.id, 'Combustível')) * fator],
      ['Energia', (a?.energia ?? (d?.energia || 0) + consumo(p.id, 'Energia')) * fator],
      ['Portagens', a?.via ?? (d?.viaVerde || 0) + consumo(p.id, 'Portagens')],
      ['Seguro', R.seguro || 0],
      ['Banco', R.banco || 0],
    ] as const) {
      const pct = R.absorve?.includes(nome) ? R.absorcao || 0 : 0;
      add(
        descontos,
        nome,
        valor * (1 - pct / 100),
        [
          nome === 'Energia'
            ? 'PRIO.E +' + R.acrescimoCartoes + '%'
            : nome === 'Combustível'
              ? 'PRIO +' + R.acrescimoCartoes + '%'
              : nome === 'Portagens'
                ? 'Via Verde'
                : '',
          pct ? pct + '% incluído na taxa' : '',
        ]
          .filter(Boolean)
          .join(' · '),
      );
    }
    add(descontos, 'Despesa fixa', R.fixa);
    add(descontos, 'Caixa individual', R.caixa);
  }
  add(descontos, 'Défice anterior', DEFICE_ANTERIOR[p.id]);
  for (const f of planos(p.id))
    add(
      descontos,
      'Prestação ' + (f.pagas + 1) + '/' + (f.modalidade === 'Contínuo' ? '∞' : f.prestacoes) + ' · ' + f.motivo,
      prestacao(f),
    );
  const turismo = TURISMO.filter((t) => t.pessoaId === p.id),
    turismoTotal = soma(turismo, (t) => t.payout);
  const lancamentos = [...movimentos(p.id)];
  if (a)
    for (const [tipo, valor] of [
      ['Bónus', a.bonus],
      ['Despesa', -a.desconto],
    ] as const)
      if (valor)
        lancamentos.push({
          tipo,
          descricao: a.motivo,
          valor,
          id: tipo === 'Bónus' ? -1 : -2,
          pessoaId: p.id,
          origem: 'Gestor',
          estado: 'Aprovado',
          data: SEMANA.fim,
        });
  const lancamentosTotal = soma(lancamentos, (l) => l.valor);
  if (!dono && p.linhas.includes('TVDE')) {
    // Ambos os encargos usam a mesma base, antes de aplicar qualquer um deles.
    const liquido = Math.max(0, r2(bruto - soma(descontos, (x) => x.valor) + lancamentosTotal));
    const modo = a?.baseFiscal ?? R.baseFiscal ?? 'plataformas';
    const fiscal = modo === 'bruto' ? bruto : modo === 'liquido' ? liquido : base;
    const nota = (modo === 'bruto' ? 'Bruto' : modo === 'liquido' ? 'Líquido antes de impostos' : 'Base ajustada') + ' · ' + eur(fiscal);
    add(descontos, 'Retenção IRS ' + R.irsPct + '%', encargo(fiscal, R.irsPct), nota);
    // Crédito da empresa, sem inflacionar os ganhos das plataformas.
    if (R.ivaFaturaPct)
      add(descontos, 'Crédito IVA fatura ' + R.ivaFaturaPct + '%', -encargo(fiscal, R.ivaFaturaPct), nota);
  }
  const tvdeLiquido = r2(bruto - soma(descontos, (x) => x.valor));
  const saldo = r2(tvdeLiquido + turismoTotal + lancamentosTotal);
  const destinoDefice = saldo < 0 ? teste.negativos[p.id] : undefined;
  const compensacao = destinoDefice ? -saldo : 0;
  return {
    pessoa: p,
    juros: soma(planos(p.id), (f) => prestacao(f) - prestacao({ ...f, jurosPct: 0 })),
    bruto,
    base,
    ganhos,
    descontos,
    tvdeLiquido,
    turismo,
    turismoTotal,
    lancamentos,
    lancamentosTotal,
    destinoDefice,
    compensacao,
    aPagar: r2(saldo + compensacao),
  };
}
export const eur = (n: number) =>
  new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 }).format(n || 0);
export const dataPT = (iso: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('/') : iso;
export const pessoa = (id: number) => PESSOAS.find((p) => p.id === id)!;
