import { Link } from 'react-router-dom';
import { Cabecalho, Caixa, Tabela, Td, Etiqueta } from './ui';

export const FASES = [
  '1 · Segurança (login + API protegida)',
  '2 · Pessoas, contratos e regras',
  '3 · Importações e conciliação',
  '4 · Cálculo semanal e pagamentos',
  '5 · Acertos, financiamentos, proprietários, Turismo',
  '6 · Portal do motorista e comunicação',
  '7 · Semanas em paralelo e corte do Frota360',
];

type Dec = 'Incluído' | 'Mais tarde' | 'A decidir' | 'Não precisa';
const M: [string, string, string, number, Dec][] = [
  ['Pagamentos semanais por pessoa (pendente / pago / sem movimento)', 'Pagamentos', '/operacoes/pagamentos', 4, 'Incluído'],
  ['Explicar cálculo', 'Pagamentos → Explicar cálculo', '/operacoes/pagamentos', 4, 'Incluído'],
  ['Comprovativo e pagamentos em massa', 'Operações → Pagamentos (SEPA + marcar pagos)', '/operacoes/pagamentos', 4, 'Incluído'],
  ['Exportar XLSX/CSV', 'Pagamentos', '/operacoes/pagamentos', 4, 'Incluído'],
  ['Saldos negativos, défice transitado, fechar a zero', 'Pagamentos + Configurações', '/configuracoes?tab=motoristas', 4, 'Incluído'],
  ['Taxas: taxa admin, aluguer, taxa bancária, acréscimo cartões', 'Configurações → Motoristas + ficha', '/configuracoes?tab=motoristas', 2, 'Incluído'],
  ['Encargos fiscais (IVA, IRS, IVA proprietários)', 'Configurações → Motoristas', '/configuracoes?tab=motoristas', 2, 'A decidir'],
  ['Locatários / Afiliados / Proprietários / Colaboradores', 'Operações → Motoristas (tipos)', '/operacoes/motoristas', 2, 'Incluído'],
  ['Ficha: pagamentos, veículo, dados, contrato, bancário', 'Operações → Motoristas → ficha', '/operacoes/motoristas', 2, 'Incluído'],
  ['Vínculos (mesma pessoa motorista e proprietário)', 'Operações → Motoristas → ficha', '/operacoes/motoristas', 2, 'Incluído'],
  ['Integração Uber / Bolt (ganhos)', 'Importações (CSV)', '/operacoes/importacoes', 3, 'Incluído'],
  ['Integração PRIO / PRIO.E / Via Verde', 'Importações', '/operacoes/importacoes', 3, 'Incluído'],
  ['Conciliação por fornecedor', 'Importações → Conciliação', '/operacoes/importacoes', 3, 'Incluído'],
  ['Importação automática por API das plataformas', '—', '', 3, 'Mais tarde'],
  ['Lançamentos (aprovar / rejeitar, importar Excel, categorias)', 'Lançamentos e pedidos', '/operacoes/lancamentos', 5, 'Incluído'],
  ['Reembolsos pedidos pelos motoristas', 'Lançamentos + Portal', '/operacoes/lancamentos', 5, 'Incluído'],
  ['Bónus por objetivos e indicações', 'Lançamentos (automático)', '/operacoes/lancamentos', 5, 'Incluído'],
  ['Financiamentos (prestações)', 'Lançamentos → Financiamentos', '/operacoes/lancamentos', 5, 'Incluído'],
  ['Repasse a proprietários', 'Operações → Investidores → Repasses', '/operacoes/repasses', 5, 'Incluído'],
  ['Turismo: pagamento aos motoristas', 'Turismo + extrato único', '/operacoes/turismo', 5, 'Incluído'],
  ['Documentos dos motoristas (upload, validade)', 'Documentos + Portal', '/operacoes/documentos', 6, 'Incluído'],
  ['App / portal do motorista', 'Portal do motorista', '/portal-motorista', 6, 'Incluído'],
  ['Comunicação (email, notificações, push)', 'Configurações → Motoristas', '/configuracoes?tab=motoristas', 6, 'Incluído'],
  ['Utilizadores e perfis de permissão', 'Configurações → Utilizadores', '/configuracoes?tab=motoristas', 1, 'Incluído'],
  ['Fluxo de caixa / Analista financeiro / Rentabilidade', 'P&L do dashboard (já existe)', '/financeiro/pl', 7, 'Incluído'],
  ['Recibos verdes', '—', '', 6, 'A decidir'],
  ['Faturas emitidas aos motoristas (aluguer, taxa)', '—', '', 4, 'A decidir'],
  ['Performance / ranking de motoristas', 'Operações → Visão geral (mais tarde)', '/operacoes/semana', 7, 'Mais tarde'],
  ['Controlo de horas e Monitor (mapa, localização)', '—', '', 7, 'A decidir'],
  ['Agendamentos / Parceiros / Transfers do Frota360', 'App de transfers (já existe)', '', 5, 'Não precisa'],
  ['Alugueres (contratos de aluguer de viatura)', 'Contratos (Vendas) + ficha', '/contratos', 2, 'A decidir'],
  ['Identidade / Páginas / Tráfego (branding da app)', 'Portal com marca Vianta', '/portal-motorista', 6, 'Incluído'],
];
const tom = { Incluído: 'verde', 'Mais tarde': 'azul', 'A decidir': 'amarelo', 'Não precisa': 'cinza' } as const;

export default function Cobertura() {
  const cont = (d: Dec) => M.filter((m) => m[4] === d).length;
  return (
    <div>
      <Cabecalho
        titulo="Cobertura das funcionalidades do Frota360"
        sub={`${M.length} funcionalidades: ${cont('Incluído')} incluídas, ${cont('A decidir')} a decidir, ${cont('Mais tarde')} para mais tarde, ${cont('Não precisa')} sem necessidade.`}
      />
      <Caixa>
        <Tabela cab={['Funcionalidade no Frota360', 'Onde fica no dashboard', 'Fase', 'Decisão']}>
          {M.map(([f, onde, link, fase, d]) => (
            <tr key={f}>
              <Td>{f}</Td>
              <Td>{link ? <Link to={link} className="text-primary hover:underline">{onde}</Link> : <span className="text-muted-foreground">{onde}</span>}</Td>
              <Td className="whitespace-nowrap text-xs">{FASES[fase - 1]}</Td>
              <Td><Etiqueta tom={tom[d]}>{d}</Etiqueta></Td>
            </tr>
          ))}
        </Tabela>
      </Caixa>
      <Caixa titulo="Fases" className="mt-5">
        <ol className="space-y-1.5 text-sm">
          {FASES.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ol>
      </Caixa>
    </div>
  );
}
