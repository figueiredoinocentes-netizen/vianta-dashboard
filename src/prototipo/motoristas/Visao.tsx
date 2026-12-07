import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, AlertTriangle } from 'lucide-react';
import { PESSOAS, LANCAMENTOS, IMPORTACOES, FINANCIAMENTOS, calcular, repasseProprietario, eur } from './dados';
import { Cabecalho, SemanaChip, Kpi, Caixa } from './ui';

export default function Visao() {
  const motoristas = PESSOAS.filter((p) => p.tipo !== 'Proprietário' && p.estado !== 'Inativo');
  const calc = motoristas.map(calcular);
  const ambos = motoristas.filter((p) => p.linhas.includes('TVDE') && p.linhas.includes('Turismo')).length;
  const aPagar = calc.filter((c) => c.aPagar > 0).reduce((a, c) => a + c.aPagar, 0);
  const negativos = calc.filter((c) => c.aPagar < 0);
  const proprietarios = PESSOAS.filter((p) => p.tipo === 'Proprietário').reduce((a, p) => a + repasseProprietario(p).total, 0);
  const pedidos = LANCAMENTOS.filter((l) => l.estado === 'Pedido do motorista').length + FINANCIAMENTOS.filter((f) => f.estado === 'Pedido').length;
  const docs = PESSOAS.flatMap((p) => p.documentos.filter((d) => d.estado !== 'OK').map((d) => ({ p, d })));
  const importPend = IMPORTACOES.filter((i) => i.estado !== 'Importado');

  const passos = [
    { feito: importPend.length === 0, txt: 'Importar ganhos Uber/Bolt, PRIO, PRIO.E, Via Verde e Turismo', link: '/motoristas/importacoes', det: importPend.length ? `${importPend.length} por resolver` : 'tudo importado' },
    { feito: false, txt: 'Associar linhas sem motorista e conciliar faturas dos fornecedores', link: '/motoristas/importacoes', det: '3 linhas por associar' },
    { feito: false, txt: 'Aprovar ou rejeitar pedidos dos motoristas', link: '/motoristas/lancamentos', det: `${pedidos} pendentes` },
    { feito: false, txt: 'Rever extratos (negativos, défices, valores fora do normal)', link: '/motoristas/semana', det: `${negativos.length} negativos` },
    { feito: false, txt: 'Gerar ficheiro SEPA e marcar pagamentos', link: '/motoristas/semana', det: eur(aPagar) },
    { feito: false, txt: 'Pagar repasses aos proprietários', link: '/motoristas/proprietarios', det: eur(proprietarios) },
    { feito: false, txt: 'Fechar a semana (bloqueia alterações e envia extratos)', link: '/motoristas/semana', det: '' },
  ];

  return (
    <div>
      <Cabecalho titulo="Motoristas · Visão da semana" sub="Tudo o que hoje se faz no Frota360, num só sítio, para TVDE e Turismo.">
        <SemanaChip />
      </Cabecalho>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi rotulo="Motoristas ativos" valor={motoristas.length} detalhe={`${ambos} fazem TVDE e Turismo`} />
        <Kpi rotulo="A pagar a motoristas" valor={eur(aPagar)} detalhe="TVDE + Turismo + acertos" />
        <Kpi rotulo="Repasses a proprietários" valor={eur(proprietarios)} />
        <Kpi rotulo="Saldos negativos" valor={negativos.length} tom={negativos.length ? 'mau' : undefined} detalhe={negativos.map((c) => c.pessoa.nome).join(', ') || '—'} />
        <Kpi rotulo="Pedidos por aprovar" valor={pedidos} tom={pedidos ? 'aviso' : undefined} detalhe="reembolsos, despesas, financiamentos" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Caixa titulo="Fecho da semana — passo a passo" className="lg:col-span-2">
          <ol className="space-y-2">
            {passos.map((p, i) => (
              <li key={i}>
                <Link to={p.link} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-white/5">
                  {p.feito ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <Circle className="h-4 w-4 text-muted-foreground" />}
                  <span className="flex-1 text-sm text-foreground">{i + 1}. {p.txt}</span>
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
                <AlertTriangle className={d.estado === 'A expirar' ? 'h-4 w-4 shrink-0 text-amber-400' : 'h-4 w-4 shrink-0 text-red-400'} />
                <span>
                  <b>{p.nome}</b> — {d.nome}: {d.estado.toLowerCase()}
                </span>
              </li>
            ))}
            {negativos.map((c) => (
              <li key={'n' + c.pessoa.id} className="flex gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
                <span>
                  <b>{c.pessoa.nome}</b> fecha a semana com {eur(c.aPagar)} (transita como défice)
                </span>
              </li>
            ))}
          </ul>
        </Caixa>
      </div>
    </div>
  );
}
