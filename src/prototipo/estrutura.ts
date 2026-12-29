// PROTÓTIPO — estrutura de módulos (estilo ERP) e perfis de acesso por cargo.
// Nada disto é segurança real: o "Ver como" só filtra o menu para mostrar o que cada cargo veria.
import { FileSignature,
  Home, Bell, Filter, FileText, Layers, Users, LayoutDashboard, Megaphone, BarChart2, SlidersHorizontal,
  CalendarCheck, CalendarDays, Wallet, Upload, ListChecks, FolderOpen, Smartphone, Grid3x3, Wrench, ClipboardCheck, Car,
  Package, Gauge, Plane, Building2, Handshake, ArrowLeftRight, Receipt, ChartNoAxesCombined, IdCard, Network,
  Lock, ShoppingCart, LayoutGrid, Target, Settings, Contact, type LucideIcon,
} from 'lucide-react';

export type Grupo = 'Gestão' | 'Operações' | 'Fichas' | 'Relatórios' | 'Configuração';
export interface Item { to: string; label: string; icon: LucideIcon; grupo?: Grupo; end?: boolean; /** Fica encostado à direita na barra de separadores (ex.: Definições). */ direita?: boolean }
export interface Modulo { id: ModuloId; label: string; sub: string; icon: LucideIcon; itens: Item[] }
export type ModuloId = 'inicio' | 'comercial' | 'motoristas' | 'frota' | 'turismo' | 'investidores' | 'financeiro' | 'rh';

export const MODULOS: Modulo[] = [
  { id: 'inicio', icon: LayoutGrid, label: 'Início', sub: 'Tarefas e alertas', itens: [
    { to: '/inicio', label: 'Tarefas e alertas', icon: Home, end: true },
  ] },
  { id: 'comercial', icon: Target, label: 'Aquisição', sub: 'Marketing e venda de viaturas', itens: [
    { grupo: 'Gestão', to: '/', label: 'Geral', icon: LayoutDashboard, end: true },
    { grupo: 'Gestão', to: '/marketing', label: 'Marketing', icon: Megaphone },
    { grupo: 'Gestão', to: '/funil', label: 'Comercial', icon: Filter },
    { grupo: 'Gestão', to: '/planeamento', label: 'Planeamento', icon: BarChart2 },
    { grupo: 'Operações', to: '/crm', label: 'CRM', icon: Contact },
    { grupo: 'Operações', to: '/contratos', label: 'Fechos', icon: FileSignature },
    { grupo: 'Operações', to: '/propostas', label: 'Propostas', icon: FileText },
    { grupo: 'Operações', to: '/stock', label: 'Stock', icon: Layers },
    { grupo: 'Configuração', to: '/configuracoes', label: 'Definições', icon: Settings, direita: true },
  ] },
  { id: 'motoristas', icon: Users, label: 'Motoristas', sub: 'Clientes TVDE', itens: [
    { grupo: 'Operações', to: '/motoristas/semana', label: 'Fecho da semana', icon: CalendarCheck },
    { grupo: 'Operações', to: '/motoristas/onboarding', label: 'Onboarding', icon: ClipboardCheck },
    { grupo: 'Operações', to: '/motoristas/pagamentos', label: 'Pagamentos', icon: Wallet },
    { grupo: 'Operações', to: '/motoristas/importacoes', label: 'Importações', icon: Upload },
    { grupo: 'Operações', to: '/motoristas/pedidos', label: 'Lançamentos', icon: ListChecks },
    { grupo: 'Fichas', to: '/motoristas/clientes', label: 'Clientes motoristas', icon: Users },
    { grupo:'Fichas', to:'/motoristas/viaturas',label:'Veículos e vínculos',icon:Car },
    { grupo:'Relatórios', to:'/motoristas/rentabilidade',label:'Rentabilidade',icon:BarChart2 },
    { grupo:'Relatórios', to:'/motoristas/desempenho',label:'Desempenho',icon:Gauge },
    { grupo: 'Fichas', to: '/motoristas/documentos', label: 'Documentos', icon: FolderOpen },
    { grupo: 'Configuração', to: '/motoristas/regras', label: 'Taxas e regras', icon: SlidersHorizontal },
    { grupo: 'Configuração', to: '/portal-motorista', label: 'Portal do cliente', icon: Smartphone },
  ] },
  { id: 'frota', icon: Car, label: 'Frota', sub: 'Viaturas e manutenção', itens: [
    { grupo: 'Operações', to: '/operacoes/manutencao', label: 'Manutenções', icon: Wrench },
    { grupo: 'Operações', to: '/operacoes/checkin', label: 'Check-ins e entregas', icon: ClipboardCheck },
    { grupo: 'Fichas', to: '/operacoes/frota', label: 'Viaturas', icon: Car },
    { grupo: 'Fichas', to: '/operacoes/stock', label: 'Stock (preparação)', icon: Layers },
    { grupo: 'Fichas', to: '/operacoes/armazem', label: 'Armazém', icon: Package },
    { grupo: 'Relatórios', to: '/operacoes', label: 'Visão da frota', icon: Gauge, end: true },
  ] },
  { id: 'turismo', icon: Plane, label: 'Turismo', sub: 'Transfers e tours', itens: [
    { grupo: 'Operações', to: '/turismo/servicos', label: 'Serviços', icon: Plane },
    { grupo: 'Operações', to: '/turismo/calendario', label: 'Calendário', icon: CalendarDays },
    { grupo: 'Operações', to: '/turismo/pagamentos', label: 'Pagamentos a motoristas', icon: Wallet },
    { grupo: 'Fichas', to: '/turismo/parceiros', label: 'Parceiros', icon: Building2 },
    { grupo: 'Fichas', to: '/turismo/motoristas', label: 'Motoristas', icon: Users },
    { grupo: 'Relatórios', to: '/turismo/dashboard', label: 'Faturação e comissões', icon: BarChart2 },
  ] },
  { id: 'investidores', icon: Handshake, label: 'Investidores', sub: 'Viaturas cedidas', itens: [
    { grupo: 'Operações', to: '/investidores/repasses', label: 'Repasses', icon: ArrowLeftRight },
    { grupo: 'Fichas', to: '/operacoes/investidores', label: 'Investidores', icon: Handshake },
  ] },
  { id: 'financeiro', icon: Receipt, label: 'Financeiro', sub: 'Movimentos e P&L', itens: [
    { grupo: 'Operações', to: '/financeiro', label: 'Movimentos e faturas', icon: Receipt, end: true },
    { grupo: 'Fichas', to: '/financeiro/fornecedores', label: 'Fornecedores', icon: ShoppingCart },
    { grupo: 'Relatórios', to: '/financeiro/pl', label: 'P&L', icon: ChartNoAxesCombined },
  ] },
  { id: 'rh', icon: IdCard, label: 'RH e acessos', sub: 'Equipa, cargos e acessos', itens: [
    { grupo:'Fichas', to:'/rh/remuneracoes',label:'Remunerações',icon:Wallet },
    { grupo: 'Fichas', to: '/rh/colaboradores', label: 'Colaboradores e acessos', icon: IdCard },
    { grupo: 'Fichas', to: '/rh/organograma', label: 'Organograma', icon: Network },
    { grupo: 'Configuração', to: '/rh/perfis', label: 'Perfis por cargo', icon: Lock },
    { grupo: 'Configuração', to: '/rh/cobertura', label: 'Cobertura Frota360', icon: Grid3x3 },
  ] },
];

/** Módulo da página atual: o item com o caminho mais comprido que encaixa. */
export function moduloDe(pathname: string): Modulo {
  let melhor: { m: Modulo; len: number } | null = null;
  for (const m of MODULOS)
    for (const it of m.itens) {
      const ok = it.end ? pathname === it.to : pathname === it.to || pathname.startsWith(it.to + '/');
      if (ok && (!melhor || it.to.length > melhor.len)) melhor = { m, len: it.to.length };
    }
  return melhor?.m || MODULOS[0];
}

// ── Perfis por cargo (organograma atual) ────────────────────────────────────

/** T = total (aprovar e configurar) · E = editar · V = ver · null = sem acesso */
export type Nivel = 'T' | 'E' | 'V' | null;
export interface Perfil {
  id: string;
  cargo: string;
  area: string;
  acessos: Partial<Record<ModuloId, Nivel>>;
  /** Se definido, só estes itens aparecem dentro do módulo. */
  so?: Partial<Record<ModuloId, string[]>>;
  notas?: Partial<Record<ModuloId, string>>;
  dadosSensiveis: boolean;
  verMargens: boolean;
  aprovaPagamentos: boolean;
}

export const PERFIS: Perfil[] = [
  { id: 'direcao', cargo: 'CEO / Diretores', area: 'Direção', dadosSensiveis: true, verMargens: true, aprovaPagamentos: true,
    acessos: { inicio: 'T', comercial: 'T', motoristas: 'T', frota: 'T', turismo: 'T', investidores: 'T', financeiro: 'T', rh: 'T' } },
  { id: 'cfo', cargo: 'CFO', area: 'Direção', dadosSensiveis: true, verMargens: true, aprovaPagamentos: true,
    acessos: { inicio: 'V', comercial: 'V', motoristas: 'V', frota: 'V', turismo: 'V', investidores: 'T', financeiro: 'T', rh: 'V' },
    notas: { motoristas: 'aprova pagamentos' } },
  { id: 'gestor-tvde', cargo: 'Gestor de Frota TVDE + Preparação', area: 'TVDE / Stand', dadosSensiveis: false, verMargens: false, aprovaPagamentos: false,
    acessos: { inicio: 'V', comercial: 'V', motoristas: 'E', frota: 'E' },
    so: { comercial: ['/stock'] }, notas: { comercial: 'só stock', motoristas: 'prepara o fecho, não aprova' } },
  { id: 'compras', cargo: 'Compras', area: 'TVDE / Stand', dadosSensiveis: false, verMargens: true, aprovaPagamentos: false,
    acessos: { inicio: 'V', comercial: 'V', frota: 'E', investidores: 'V', financeiro: 'E' },
    so: { financeiro: ['/financeiro', '/financeiro/fornecedores'] }, notas: { financeiro: 'só faturas e fornecedores' } },
  { id: 'closer', cargo: 'Closer', area: 'Aquisição', dadosSensiveis: false, verMargens: false, aprovaPagamentos: false,
    acessos: { inicio: 'V', comercial: 'E', motoristas: 'V', frota: 'V' },
    so: { motoristas: ['/motoristas/clientes'], frota: ['/operacoes/frota'] }, notas: { motoristas: 'só fichas', frota: 'só viaturas' } },
  { id: 'setter', cargo: 'Appointment Setter', area: 'Aquisição', dadosSensiveis: false, verMargens: false, aprovaPagamentos: false,
    acessos: { inicio: 'V', comercial: 'E', motoristas: 'V' },
    so: { comercial: ['/funil', '/crm', '/stock'], motoristas: ['/motoristas/clientes'] }, notas: { comercial: 'leads e stock', motoristas: 'ficha básica' } },
  { id: 'content', cargo: 'Content Creator', area: 'Aquisição', dadosSensiveis: false, verMargens: false, aprovaPagamentos: false,
    acessos: { comercial: 'V' },
    so: { comercial: ['/stock', '/', '/marketing'] }, notas: { comercial: 'stock e relatórios' } },
  { id: 'media', cargo: 'Media Buyer (agência externa)', area: 'Aquisição', dadosSensiveis: false, verMargens: false, aprovaPagamentos: false,
    acessos: { comercial: 'V' }, so: { comercial: ['/marketing'] }, notas: { comercial: 'só marketing, sem dados pessoais' } },
  { id: 'gestor-turismo', cargo: 'Gestor de Frota Turismo', area: 'Turismo', dadosSensiveis: false, verMargens: false, aprovaPagamentos: false,
    acessos: { inicio: 'V', motoristas: 'V', frota: 'V', turismo: 'E' },
    so: { motoristas: ['/motoristas/clientes'], frota: ['/operacoes/frota', '/operacoes/manutencao'] }, notas: { motoristas: 'motoristas de Turismo', frota: 'edita as de Turismo' } },
  { id: 'comercial-turismo', cargo: 'Comercial Turismo', area: 'Turismo', dadosSensiveis: false, verMargens: false, aprovaPagamentos: false,
    acessos: { inicio: 'V', turismo: 'E' }, notas: { turismo: 'serviços e parceiros' } },
  { id: 'admin', cargo: 'Administrador da plataforma', area: 'Plataforma', dadosSensiveis: false, verMargens: false, aprovaPagamentos: false,
    acessos: { rh: 'E' }, so: { rh: ['/rh/colaboradores', '/rh/perfis', '/rh/cobertura'] },
    notas: { rh: 'utilizadores e perfis; sem contratos nem dados de negócio' } },
];

export function modulosVisiveis(p: Perfil): Modulo[] {
  return MODULOS.filter((m) => p.acessos[m.id]).map((m) => {
    const so = p.so?.[m.id];
    return so ? { ...m, itens: m.itens.filter((i) => so.includes(i.to)) } : m;
  });
}

const CHAVE = 'vianta.prototipo.perfil';
export const lerPerfil = (): Perfil => {
  try { return PERFIS.find((p) => p.id === localStorage.getItem(CHAVE)) || PERFIS[0]; } catch { return PERFIS[0]; }
};
export const gravarPerfil = (id: string) => {
  try { localStorage.setItem(CHAVE, id); } catch { /* sem localStorage */ }
  window.dispatchEvent(new Event('vianta-perfil'));
};

// ── Colaboradores: cada pessoa tem um ou mais cargos; o acesso é a soma dos perfis ──
const ORDEM: Record<string, number> = { V: 1, E: 2, T: 3 };
export function somarPerfis(ids: string[]): Pick<Perfil, 'acessos' | 'dadosSensiveis' | 'verMargens' | 'aprovaPagamentos'> {
  const ps = PERFIS.filter((p) => ids.includes(p.id));
  const acessos: Partial<Record<ModuloId, Nivel>> = {};
  for (const p of ps)
    for (const [m, n] of Object.entries(p.acessos) as [ModuloId, Nivel][])
      if (n && (!acessos[m] || ORDEM[n] > ORDEM[acessos[m]!])) acessos[m] = n;
  return {
    acessos,
    dadosSensiveis: ps.some((p) => p.dadosSensiveis),
    verMargens: ps.some((p) => p.verMargens),
    aprovaPagamentos: ps.some((p) => p.aprovaPagamentos),
  };
}
