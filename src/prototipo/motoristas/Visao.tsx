import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, AlertTriangle } from 'lucide-react';
import { teste } from './dados';
import { estado } from './sessao';
import { PESSOAS, LANCAMENTOS, FINANCIAMENTOS, calcular, repasseProprietario, eur, SEMANA } from './dados';
import { Cabecalho, SemanaChip, Kpi, Caixa } from './ui';

export default function Visao() {
  const motoristas = PESSOAS.filter(
    (p) => p.tipo !== 'Proprietário' && (p.estado === 'Ativo' || p.estado === 'Em avaliação'),
  );
  const calc = motoristas.map(calcular);
  const ambos = motoristas.filter((p) => p.linhas.includes('TVDE') && p.linhas.includes('Turismo')).length;
  const aPagar = calc.filter((c) => estado(c) === 'Pendente').reduce((a, c) => a + c.aPagar, 0);
  const negativos = calc.filter((c) => c.aPagar < 0);
  const proprietarios = PESSOAS.filter(
    (p) => p.tipo === 'Proprietário' && estado(calcular(p)) === 'Pendente',
  ).reduce((a, p) => a + repasseProprietario(p).total, 0);
  const pedidos =
    LANCAMENTOS.filter((l) => l.estado === 'Pedido do motorista').length +
    FINANCIAMENTOS.filter((f) => f.estado === 'Pedido').length;
  const docs = PESSOAS.flatMap((p) => p.documentos.filter((d) => d.estado !== 'OK').map((d) => ({ p, d })));
  const importPend = teste.consumos.filter((x) => !x.destino);

  const passos = [
    {
      feito: importPend.length === 0,
      txt: 'Importar ganhos Uber/Bolt, PRIO, PRIO.E, Via Verde e Turismo',
      link: '/motoristas/importacoes',
      det: importPend.length ? `${importPend.length} por resolver` : 'tudo importado',
    },
    {
      feito: !importPend.length,
      txt: 'Associar linhas sem motorista e conciliar faturas dos fornecedores',
      link: '/motoristas/importacoes',
      det: importPend.length + ' linhas por associar',
    },
    {
      feito: !pedidos,
      txt: 'Aprovar ou rejeitar pedidos dos motoristas',
      link: '/motoristas/pedidos',
      det: `${pedidos} pendentes`,
    },
    {
      feito: negativos.every((c) => !!teste.negativos[c.pessoa.id]),
      txt: 'Rever extratos (negativos, défices, valores fora do normal)',
      link: '/motoristas/pagamentos',
      det: `${negativos.length} negativos`,
    },
    {
      feito: !aPagar,
      txt: 'Validar o lote e simular pagamentos',
      link: '/motoristas/pagamentos',
      det: eur(aPagar),
    },
    {
      feito: !proprietarios,
      txt: 'Pagar repasses aos investidores',
      link: '/motoristas/pagamentos',
      det: eur(proprietarios),
    },
    { feito: teste.fechada, txt: 'Fechar a semana de teste (sem envio)', link: '/motoristas/pagamentos', det: '' },
  ];

  return (
    <div>
      <Cabecalho
        titulo="Fecho da semana"
        sub="Confira os dados de TVDE e Turismo e valide os repasses a investidores antes do fecho."
      >
        <SemanaChip />
        <Link
          to="/portal-motorista"
          className="rounded-lg border border-border px-3 py-2 text-xs text-primary hover:bg-white/5"
        >
          Ver portal do motorista
        </Link>
      </Cabecalho>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi rotulo="Motoristas ativos" valor={motoristas.length} detalhe={`${ambos} fazem TVDE e Turismo`} />
        <Kpi rotulo="A pagar a motoristas" valor={eur(aPagar)} detalhe="TVDE + Turismo + acertos" />
        <Kpi rotulo="Repasses a investidores" valor={eur(proprietarios)} />
        <Kpi
          rotulo="Saldos negativos"
          valor={negativos.length}
          tom={negativos.length ? 'mau' : undefined}
          detalhe={negativos.map((c) => c.pessoa.nome).join(', ') || '—'}
        />
        <Kpi
          rotulo="Pedidos por aprovar"
          valor={pedidos}
          tom={pedidos ? 'aviso' : undefined}
          detalhe="reembolsos, despesas, financiamentos"
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {[
          ['Pagamentos', '/motoristas/pagamentos'],
          ['Lançamentos', '/motoristas/pedidos'],
          ['Veículos e vínculos', '/motoristas/viaturas'],
          ['Rentabilidade', '/motoristas/rentabilidade'],
          ['Desempenho', '/motoristas/desempenho'],
          ['Consumos e remunerações', '/rh/remuneracoes'],
        ].map(([label, to]) => (
          <Link
            className="rounded-lg border border-border px-3 py-2 text-sm text-primary hover:bg-primary/10"
            key={to}
            to={to}
          >
            {label}
          </Link>
        ))}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Caixa titulo="Fecho da semana — passo a passo" className="lg:col-span-2">
          <ol className="space-y-2">
            {passos.map((p, i) => (
              <li key={i}>
                <Link to={p.link} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-white/5">
                  {p.feito ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Circle className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className="flex-1 text-sm text-foreground">
                    {i + 1}. {p.txt}
                  </span>
                  <span className="text-xs text-muted-foreground">{p.det}</span>
                </Link>
              </li>
            ))}
          </ol>
        </Caixa>

        <Caixa titulo="Alertas">
          <ul className="space-y-2 text-sm">
            {docs.map(({ p, d }) => (
              <li key={p.id + d.nome} className="flex gap-2">
                <AlertTriangle
                  className={
                    d.estado === 'A expirar' ? 'h-4 w-4 shrink-0 text-amber-400' : 'h-4 w-4 shrink-0 text-red-400'
                  }
                />
                <span>
                  <b>{p.nome}</b> — {d.nome}: {d.estado.toLowerCase()}
                </span>
              </li>
            ))}
            {negativos.map((c) => (
              <li key={'n' + c.pessoa.id} className="flex gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
                <span>
                  <b>{c.pessoa.nome}</b> fecha a semana com {eur(c.aPagar)}
                </span>
              </li>
            ))}
          </ul>
        </Caixa>
      </div>
    </div>
  );
}

/** Bloco para a Visão Geral de Operações: o estado da semana de motoristas e investidores. */
export function ResumoSemanaOperacoes() {
  const motoristas = PESSOAS.filter(
    (p) => p.tipo !== 'Proprietário' && (p.estado === 'Ativo' || p.estado === 'Em avaliação'),
  );
  const calc = motoristas.map(calcular);
  const aPagar = calc.filter((c) => estado(c) === 'Pendente').reduce((a, c) => a + c.aPagar, 0);
  const negativos = calc.filter((c) => c.aPagar < 0).length;
  const repasses = PESSOAS.filter((p) => p.tipo === 'Proprietário' && estado(calcular(p)) === 'Pendente').reduce(
    (a, p) => a + repasseProprietario(p).total,
    0,
  );
  const pedidos =
    LANCAMENTOS.filter((l) => l.estado === 'Pedido do motorista').length +
    FINANCIAMENTOS.filter((f) => f.estado === 'Pedido').length;
  const docs = PESSOAS.reduce((a, p) => a + p.documentos.filter((d) => d.estado !== 'OK').length, 0);
  const cartoes = [
    {
      r: 'A pagar a motoristas',
      v: eur(aPagar),
      d: `${negativos} saldos negativos`,
      to: '/motoristas/pagamentos',
    },
    {
      r: 'Pedidos por aprovar',
      v: String(pedidos),
      d: 'reembolsos, despesas, financiamentos',
      to: '/motoristas/pedidos',
    },
    {
      r: 'Documentos por resolver',
      v: String(docs),
      d: 'expirados, a expirar, em falta',
      to: '/motoristas/documentos',
    },
    { r: 'Repasses a investidores', v: eur(repasses), d: 'esta semana', to: '/investidores/repasses' },
  ];
  return (
    <div className="mb-5">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Motoristas e investidores · semana {SEMANA.rotulo}
        <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] normal-case tracking-normal text-amber-300">
          protótipo, dados fictícios
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cartoes.map((c) => (
          <Link
            key={c.r}
            to={c.to}
            className="rounded-xl border border-border bg-card p-4 hover:border-primary/40"
          >
            <div className="text-xs text-muted-foreground">{c.r}</div>
            <div className="mt-1 text-xl font-bold text-foreground">{c.v}</div>
            <div className="mt-1 text-xs text-muted-foreground">{c.d}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
