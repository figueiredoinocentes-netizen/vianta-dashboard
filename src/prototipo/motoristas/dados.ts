// PROTÓTIPO — dados fictícios. Nada aqui lê ou escreve na base de dados.
// Serve para validar com a equipa os ecrãs e as regras antes de implementar a saída do Frota360.

export type Tipo = 'Aluguer' | 'Slot' | 'Proprietário' | 'Só Turismo';
export type Linha = 'TVDE' | 'Turismo';

export interface Regras {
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
  /** Acréscimo sobre combustível e energia dos cartões (%). */
  acrescimoCartoes: number;
}

export interface Documento {
  nome: string;
  validade: string;
  estado: 'OK' | 'A expirar' | 'Expirado' | 'Em falta';
}

export interface Pessoa {
  id: number;
  nome: string;
  tipo: Tipo;
  linhas: Linha[];
  estado: 'Ativo' | 'Em avaliação' | 'Inativo';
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
  ivaSobreTaxa: true,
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
const semRegras: Regras = { taxaAdmin: { modo: 'fixa', valor: 0 }, ivaSobreTaxa: false, aluguer: 0, ivaPct: 0, irsPct: 0, acrescimoCartoes: 0 };

const docsOk: Documento[] = [
  { nome: 'Carta de condução', validade: '2031-04-12', estado: 'OK' },
  { nome: 'Certificado TVDE', validade: '2028-02-01', estado: 'OK' },
  { nome: 'Registo criminal', validade: '2027-03-10', estado: 'OK' },
  { nome: 'Contrato assinado', validade: '—', estado: 'OK' },
];

export const PESSOAS: Pessoa[] = [
  { id: 1, nome: 'Rui Teixeira', tipo: 'Aluguer', linhas: ['TVDE', 'Turismo'], estado: 'Ativo', viatura: 'AA-11-BB · Tesla Model 3', nif: '2•••••481', iban: 'PT50 •••• •••• 4821', telefone: '+351 91• ••• 201', idUber: 'u-7f3a', idBolt: 'b-1182', cartaoPrio: 'PRIO •••• 3301', identificadorViaVerde: 'VV •••• 118', regras: regrasAluguer(250), documentos: docsOk, caucao: 600, desde: '2026-02-09' },
  { id: 2, nome: 'Marta Lopes', tipo: 'Slot', linhas: ['TVDE', 'Turismo'], estado: 'Ativo', viatura: 'CC-22-DD · Mercedes E220d (própria)', nif: '2•••••902', iban: 'PT50 •••• •••• 1190', telefone: '+351 93• ••• 448', idUber: 'u-2c91', idBolt: 'b-4410', regras: regrasSlot, documentos: [...docsOk.slice(0, 3), { nome: 'Seguro da viatura', validade: '2026-12-20', estado: 'A expirar' }], caucao: 0, desde: '2025-11-03' },
  { id: 3, nome: 'Tiago Ramos', tipo: 'Aluguer', linhas: ['TVDE'], estado: 'Ativo', viatura: 'EE-33-FF · Dacia Jogger', nif: '2•••••335', iban: 'PT50 •••• •••• 7733', telefone: '+351 96• ••• 870', idUber: 'u-55d0', idBolt: 'b-9021', cartaoPrio: 'PRIO •••• 7712', identificadorViaVerde: 'VV •••• 204', regras: regrasAluguer(235), documentos: docsOk, caucao: 500, desde: '2026-05-18' },
  { id: 4, nome: 'Inês Carvalho', tipo: 'Aluguer', linhas: ['TVDE'], estado: 'Ativo', viatura: 'GG-44-HH · MG4', nif: '2•••••610', iban: 'PT50 •••• •••• 0614', telefone: '+351 92• ••• 155', idUber: 'u-a810', cartaoPrio: 'PRIO •••• 0042', identificadorViaVerde: 'VV •••• 377', regras: regrasAluguer(290), documentos: [...docsOk.slice(0, 2), { nome: 'Registo criminal', validade: '2026-11-30', estado: 'Expirado' }, docsOk[3]], caucao: 600, desde: '2026-08-24' },
  { id: 5, nome: 'Paulo Mendes', tipo: 'Slot', linhas: ['TVDE'], estado: 'Ativo', viatura: 'JJ-55-KK · Toyota Corolla (própria)', nif: '2•••••077', iban: 'PT50 •••• •••• 5507', telefone: '+351 91• ••• 932', idUber: 'u-0be4', idBolt: 'b-3307', regras: regrasSlot, documentos: docsOk, caucao: 0, desde: '2025-06-02' },
  { id: 6, nome: 'Sofia Antunes', tipo: 'Aluguer', linhas: ['TVDE', 'Turismo'], estado: 'Ativo', viatura: 'LL-66-MM · Tesla Model Y', nif: '2•••••248', iban: 'PT50 •••• •••• 2488', telefone: '+351 93• ••• 610', idUber: 'u-c4e2', idBolt: 'b-7765', cartaoPrio: 'PRIO •••• 9180', identificadorViaVerde: 'VV •••• 512', regras: { ...regrasPct(60), ivaPct: 0 }, documentos: docsOk, caucao: 0, desde: '2026-03-30' },
  { id: 7, nome: 'Nuno Ferraz', tipo: 'Aluguer', linhas: ['TVDE'], estado: 'Ativo', viatura: 'NN-77-PP · Peugeot 5008', nif: '2•••••563', iban: 'PT50 •••• •••• 5631', telefone: '+351 96• ••• 024', idUber: 'u-9910', idBolt: 'b-0051', cartaoPrio: 'PRIO •••• 6604', identificadorViaVerde: 'VV •••• 639', regras: regrasAluguer(250), documentos: docsOk, caucao: 250, desde: '2026-10-05' },
  { id: 8, nome: 'Helena Costa', tipo: 'Só Turismo', linhas: ['Turismo'], estado: 'Ativo', viatura: 'QQ-88-RR · Mercedes Classe V (Vianta)', nif: '2•••••719', iban: 'PT50 •••• •••• 7190', telefone: '+351 92• ••• 577', regras: semRegras, documentos: docsOk, caucao: 0, desde: '2024-04-15' },
  { id: 9, nome: 'Bruno Pires', tipo: 'Só Turismo', linhas: ['Turismo'], estado: 'Ativo', nif: '2•••••840', iban: 'PT50 •••• •••• 8402', telefone: '+351 91• ••• 366', regras: semRegras, documentos: [...docsOk.slice(0, 3), { nome: 'Contrato assinado', validade: '—', estado: 'Em falta' }], caucao: 0, desde: '2026-07-01' },
  { id: 10, nome: 'Carla Freitas', tipo: 'Aluguer', linhas: ['TVDE'], estado: 'Em avaliação', viatura: 'SS-99-TT · Dacia Jogger', nif: '2•••••127', iban: 'PT50 •••• •••• 1273', telefone: '+351 93• ••• 845', idUber: 'u-4471', regras: regrasAluguer(235), documentos: [docsOk[0], { nome: 'Certificado TVDE', validade: '—', estado: 'Em falta' }, docsOk[2], docsOk[3]], caucao: 0, desde: '2026-12-01' },
  { id: 11, nome: 'Atlântico Rent, Lda', tipo: 'Proprietário', linhas: ['TVDE'], estado: 'Ativo', viaturasProprias: ['AA-11-BB · Tesla Model 3', 'NN-77-PP · Peugeot 5008'], comissaoVianta: 20, nif: '5•••••902', iban: 'PT50 •••• •••• 9022', telefone: '+351 21• ••• 400', regras: semRegras, documentos: [{ nome: 'Contrato de cedência', validade: '2027-06-30', estado: 'OK' }], caucao: 0, desde: '2025-09-01' },
  { id: 12, nome: 'João Matias', tipo: 'Proprietário', linhas: ['TVDE'], estado: 'Ativo', viaturasProprias: ['GG-44-HH · MG4'], comissaoVianta: 15, nif: '2•••••390', iban: 'PT50 •••• •••• 3901', telefone: '+351 91• ••• 712', regras: semRegras, documentos: [{ nome: 'Contrato de cedência', validade: '2027-01-31', estado: 'OK' }], caucao: 0, desde: '2026-01-12' },
];

export const SEMANA = { inicio: '2026-11-30', fim: '2026-12-06', rotulo: '30/11 – 06/12/2026' };

/** Ganhos importados das plataformas na semana (CSV Uber Fleet / Bolt Fleet). */
export interface Ganhos { uber: number; bolt: number; gorjetas: number; portagensPlataforma: number; bonusPlataforma: number; }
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
export interface Despesas { combustivel: number; energia: number; viaVerde: number; }
export const DESPESAS: Record<number, Despesas> = {
  1: { combustivel: 0, energia: 58.2, viaVerde: 21.4 },
  3: { combustivel: 96.5, energia: 0, viaVerde: 33.1 },
  4: { combustivel: 0, energia: 41.9, viaVerde: 8.6 },
  6: { combustivel: 0, energia: 0, viaVerde: 31.2 },
  7: { combustivel: 88.3, energia: 0, viaVerde: 27.75 },
  10: { combustivel: 35, energia: 0, viaVerde: 0 },
};

export type TipoLancamento = 'Despesa' | 'Receita' | 'Adiantamento' | 'Reembolso' | 'Bónus' | 'Indicação' | 'Multa';
export interface Lancamento {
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
  { id: 1, pessoaId: 3, tipo: 'Reembolso', descricao: 'Lavagem da viatura (fatura anexa)', valor: 12, estado: 'Pedido do motorista', origem: 'Portal do motorista', data: '2026-12-04' },
  { id: 2, pessoaId: 1, tipo: 'Adiantamento', descricao: 'Adiantamento pedido a 02/12', valor: -100, estado: 'Aprovado', origem: 'Gestor', data: '2026-12-02' },
  { id: 3, pessoaId: 5, tipo: 'Indicação', descricao: 'Prémio por indicar a Carla Freitas', valor: 50, estado: 'Aprovado', origem: 'Automático', data: '2026-12-01' },
  { id: 4, pessoaId: 7, tipo: 'Multa', descricao: 'Estacionamento EMEL 18/11 (auto anexo)', valor: -60, estado: 'Aprovado', origem: 'Gestor', data: '2026-12-03' },
  { id: 5, pessoaId: 3, tipo: 'Bónus', descricao: 'Objetivo 60 viagens/semana atingido', valor: 30, estado: 'Aprovado', origem: 'Automático', data: '2026-12-06' },
  { id: 6, pessoaId: 4, tipo: 'Despesa', descricao: 'Carregamento fora da rede PRIO', valor: 18.4, estado: 'Pedido do motorista', origem: 'Portal do motorista', data: '2026-12-05' },
];

/** Défice transitado da semana anterior (valor a descontar). */
export const DEFICE_ANTERIOR: Record<number, number> = { 4: 112.44, 10: 0 };

export interface Financiamento {
  id: number;
  pessoaId: number;
  motivo: string;
  capital: number;
  jurosPct: number;
  prestacoes: number;
  pagas: number;
  estado: 'Ativo' | 'Concluído' | 'Pedido';
}
export const FINANCIAMENTOS: Financiamento[] = [
  { id: 1, pessoaId: 5, motivo: 'Reparação da caixa de velocidades', capital: 1200, jurosPct: 4, prestacoes: 24, pagas: 9, estado: 'Ativo' },
  { id: 2, pessoaId: 1, motivo: 'Caução em prestações', capital: 600, jurosPct: 0, prestacoes: 12, pagas: 12, estado: 'Concluído' },
  { id: 3, pessoaId: 7, motivo: 'Caução em prestações', capital: 500, jurosPct: 0, prestacoes: 10, pagas: 4, estado: 'Ativo' },
  { id: 4, pessoaId: 3, motivo: 'Curso de inglês para Turismo', capital: 300, jurosPct: 0, prestacoes: 6, pagas: 0, estado: 'Pedido' },
];
export const prestacao = (f: Financiamento) => (f.capital * (1 + f.jurosPct / 100)) / f.prestacoes;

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
  { id: 'T-2381', pessoaId: 1, data: '2026-12-01', rota: 'Hotel Baixa → Aeroporto', parceiro: 'Hotel Baixa', preco: 25, payout: 20, regraPayout: 'Escalão automático' },
  { id: 'T-2390', pessoaId: 1, data: '2026-12-03', rota: 'Aeroporto → Hotel Chiado', parceiro: 'Hotel Chiado', preco: 40, payout: 25, regraPayout: 'Manual' },
  { id: 'T-2394', pessoaId: 2, data: '2026-12-04', rota: 'Tour Sintra (8h)', parceiro: 'Agência Atlântida', preco: 275, payout: 120, regraPayout: 'Manual' },
  { id: 'T-2401', pessoaId: 6, data: '2026-12-05', rota: 'Lisboa → Porto', parceiro: 'Hotel Avenida', preco: 500, payout: 180, regraPayout: 'Manual' },
  { id: 'T-2402', pessoaId: 8, data: '2026-12-02', rota: 'Full Day Lisboa', parceiro: 'Agência Atlântida', preco: 275, payout: 110, regraPayout: 'Manual' },
  { id: 'T-2405', pessoaId: 8, data: '2026-12-05', rota: 'Aeroporto → Cascais', parceiro: 'Hotel Cascais', preco: 45, payout: 30, regraPayout: 'Manual' },
  { id: 'T-2407', pessoaId: 9, data: '2026-12-06', rota: 'Hotel Baixa → Aeroporto', parceiro: 'Hotel Baixa', preco: 25, payout: 20, regraPayout: 'Escalão automático' },
  { id: 'T-2409', pessoaId: 9, data: '2026-12-06', rota: 'Transfer escolar (semana)', parceiro: 'Colégio Lumiar', preco: 150, payout: 90, regraPayout: 'Manual' },
];

/** Importações da semana: estado de cada ficheiro e linhas por associar. */
export interface Importacao {
  fonte: string;
  ficheiro: string;
  estado: 'Importado' | 'Por importar' | 'Com avisos';
  linhas: number;
  semPessoa: number;
  total: number;
  nota: string;
}
export const IMPORTACOES: Importacao[] = [
  { fonte: 'Uber Fleet — ganhos por motorista', ficheiro: 'uber_payments_2026-11-30.csv', estado: 'Importado', linhas: 9, semPessoa: 0, total: 4640.35, nota: 'Associado pelo ID de motorista Uber.' },
  { fonte: 'Bolt Fleet — ganhos por motorista', ficheiro: 'bolt_earnings_2026-11-30.csv', estado: 'Com avisos', linhas: 7, semPessoa: 1, total: 1594.65, nota: '1 linha com um ID Bolt que não está em nenhuma ficha.' },
  { fonte: 'PRIO — combustível', ficheiro: 'myprio_combustivel_nov.xlsx', estado: 'Importado', linhas: 14, semPessoa: 0, total: 219.8, nota: 'Associado pelo número do cartão.' },
  { fonte: 'PRIO.E — carregamentos', ficheiro: 'myprio_energia_nov.xlsx', estado: 'Importado', linhas: 22, semPessoa: 2, total: 104.9, nota: '2 carregamentos de um cartão sem motorista (viatura em oficina).' },
  { fonte: 'Via Verde — portagens', ficheiro: 'viaverde_extrato_nov.pdf', estado: 'Por importar', linhas: 0, semPessoa: 0, total: 0, nota: 'Extrato mensal; associa-se pelo identificador da viatura.' },
  { fonte: 'Turismo — serviços concluídos', ficheiro: 'automático (app de transfers)', estado: 'Importado', linhas: 8, semPessoa: 0, total: 595, nota: 'Lido da app de transfers; só serviços com estado concluído.' },
];

/** Conciliação por fornecedor: valor da fatura vs. o que foi imputado. */
export const CONCILIACAO = [
  { fornecedor: 'PRIO (combustível)', fatura: 'FT 2026/88412', valorFatura: 236.2, motoristas: 219.8, colaboradores: 16.4, semMotorista: 0 },
  { fornecedor: 'PRIO.E (energia)', fatura: 'FT 2026/88413', valorFatura: 109.7, motoristas: 100.1, colaboradores: 4.8, semMotorista: 4.8 },
  { fornecedor: 'Via Verde', fatura: 'Extrato 11/2026', valorFatura: 151.9, motoristas: 122.05, colaboradores: 0, semMotorista: 0 },
];

// ── Motor de cálculo ─────────────────────────────────────────────────────────

export interface Passo { rotulo: string; valor: number; nota?: string; }
export interface Calculo {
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
  aPagar: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function calcular(p: Pessoa): Calculo {
  const g = GANHOS[p.id] || { uber: 0, bolt: 0, gorjetas: 0, portagensPlataforma: 0, bonusPlataforma: 0 };
  const d = DESPESAS[p.id] || { combustivel: 0, energia: 0, viaVerde: 0 };
  const R = p.regras;
  const bruto = g.uber + g.bolt + g.bonusPlataforma;
  const base = r2(bruto - g.gorjetas - g.portagensPlataforma);
  const ganhos: Passo[] = [];
  if (g.uber) ganhos.push({ rotulo: 'Uber', valor: g.uber, nota: g.gorjetas ? `inclui ${g.gorjetas.toFixed(2)} € de gorjetas` : undefined });
  if (g.bolt) ganhos.push({ rotulo: 'Bolt', valor: g.bolt });
  if (g.bonusPlataforma) ganhos.push({ rotulo: 'Bónus das plataformas', valor: g.bonusPlataforma });

  const descontos: Passo[] = [];
  const temTVDE = p.linhas.includes('TVDE') && p.tipo !== 'Proprietário';
  if (temTVDE) {
    const baseTxt = `base ${base.toFixed(2)} € = ganhos − gorjetas − portagens das plataformas`;
    if (R.taxaAdmin.modo === 'pct' && R.taxaAdmin.valor) descontos.push({ rotulo: `Taxa admin (${R.taxaAdmin.valor}%)`, valor: r2((base * R.taxaAdmin.valor) / 100), nota: baseTxt });
    if (R.taxaAdmin.modo === 'fixa' && R.taxaAdmin.valor) {
      descontos.push({ rotulo: 'Taxa admin (fixa)', valor: R.taxaAdmin.valor });
      if (R.ivaSobreTaxa) descontos.push({ rotulo: 'IVA 23% sobre a taxa', valor: r2(R.taxaAdmin.valor * 0.23) });
    }
    if (R.aluguer) descontos.push({ rotulo: 'Aluguer da viatura', valor: R.aluguer });
    if (R.ivaPct) descontos.push({ rotulo: `IVA ${R.ivaPct}% (dedução)`, valor: r2((base * R.ivaPct) / 100), nota: baseTxt });
    if (R.irsPct) descontos.push({ rotulo: `Retenção IRS ${R.irsPct}%`, valor: r2((base * R.irsPct) / 100), nota: 'regra a confirmar com a contabilidade' });
    const ac = 1 + R.acrescimoCartoes / 100;
    if (d.combustivel) descontos.push({ rotulo: 'Combustível (cartão PRIO)', valor: r2(d.combustivel * ac), nota: R.acrescimoCartoes ? `+${R.acrescimoCartoes}% de acréscimo` : undefined });
    if (d.energia) descontos.push({ rotulo: 'Energia (cartão PRIO.E)', valor: r2(d.energia * ac), nota: R.acrescimoCartoes ? `+${R.acrescimoCartoes}% de acréscimo` : undefined });
    if (d.viaVerde) descontos.push({ rotulo: 'Via Verde', valor: d.viaVerde });
    const fin = FINANCIAMENTOS.filter((f) => f.pessoaId === p.id && f.estado === 'Ativo');
    for (const f of fin) descontos.push({ rotulo: `Prestação ${f.pagas + 1}/${f.prestacoes} — ${f.motivo}`, valor: r2(prestacao(f)) });
    if (DEFICE_ANTERIOR[p.id]) descontos.push({ rotulo: 'Défice da semana anterior', valor: DEFICE_ANTERIOR[p.id] });
  }
  const tvdeLiquido = r2(bruto - descontos.reduce((a, x) => a + x.valor, 0));
  const turismo = TURISMO.filter((t) => t.pessoaId === p.id);
  const turismoTotal = r2(turismo.reduce((a, t) => a + t.payout, 0));
  const lancamentos = LANCAMENTOS.filter((l) => l.pessoaId === p.id && l.estado === 'Aprovado');
  const lancamentosTotal = r2(lancamentos.reduce((a, l) => a + l.valor, 0));
  return { pessoa: p, bruto: r2(bruto), base, ganhos, descontos, tvdeLiquido, turismo, turismoTotal, lancamentos, lancamentosTotal, aPagar: r2(tvdeLiquido + turismoTotal + lancamentosTotal) };
}

/** Repasse aos proprietários: aluguer recebido das viaturas deles menos a comissão da Vianta. */
export function repasseProprietario(p: Pessoa) {
  const viaturas = (p.viaturasProprias || []).map((v) => {
    const motorista = PESSOAS.find((m) => m.viatura === v);
    const aluguer = motorista ? motorista.regras.aluguer : 0;
    const comissao = r2((aluguer * (p.comissaoVianta || 0)) / 100);
    return { viatura: v, motorista: motorista?.nome || '—', aluguer, comissao, repasse: r2(aluguer - comissao) };
  });
  return { viaturas, total: r2(viaturas.reduce((a, v) => a + v.repasse, 0)) };
}

export const eur = (n: number) =>
  new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 }).format(n || 0);
export const dataPT = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('/') : iso);
export const pessoa = (id: number) => PESSOAS.find((p) => p.id === id)!;
