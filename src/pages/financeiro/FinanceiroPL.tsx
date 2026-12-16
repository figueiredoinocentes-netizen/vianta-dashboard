import { Fragment, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronRight, Info, Plus, Trash2 } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ErrorBox } from '@/components/operacoes/shared';
import { useCarros, useConfiguracoes, useFinanceiro, useGuardarConfiguracao, useServicosTurismo } from '@/hooks/useOperacoes';
import { FaturaDialog } from '@/components/financeiro/FaturaDialog';
import { VehicleDetailDialog } from '@/components/operacoes/VehicleDetailDialog';
import { nomeCarro } from '@/lib/operacoes/identidadeViatura';
import { MovimentosPLDialog, type SelecaoPL } from '@/components/financeiro/MovimentosPLDialog';
import { mesDe, naturezasSugeridas, nomeMes } from '@/lib/financeiro';
import { eur as eurDecimal } from '@/lib/operacoes/custos';

/** P&L sem cêntimos: arredonda ao euro. */
const eur = (n: number) => eurDecimal(Math.round(n) || 0);
import type { Carro, Movimento } from '@/lib/operacoes/types';
import {
  AREAS,
  calcularMatriz,
  CRITERIOS_PADRAO,
  LINHAS,
  lerCriterios,
  totalDe,
  type Area,
  type CriteriosPL,
  type LinhaDef,
  type LinhaId,
  type Parcela,
  type Pct,
  type Valores,
} from '@/lib/plMatriz';
import { cn } from '@/lib/utils';

const CHAVE_CRITERIOS = 'pl_imputacao';
const dataDe = (m: Movimento) => (m.data || '').slice(0, 10);
const rotuloMes = (ym: string) => nomeMes(ym).replace(/ de /, ' ').replace(/^./, (c) => c.toUpperCase());
const pctDe = (v: number, base: number) => (base ? `${((v / base) * 100).toFixed(1)}%` : '—');
const COLUNAS: (Area | 'Total')[] = [...AREAS, 'Total'];

/**
 * P&L — Matriz de margem bruta por área de negócio (TVDE / Turismo / Stand), com a fonte de informação
 * de cada linha e os critérios de imputação. Estrutura da sheet "MATRIZ DE MARGEM POR ÁREA DE NEGÓCIO".
 */
export default function FinanceiroPL() {
  const { data: movs = [], isLoading, isError } = useFinanceiro();
  const { data: carros = [] } = useCarros();
  const { data: servicos = [], isLoading: aCarregarServicos, isError: erroServicos } = useServicosTurismo();
  const { data: configs } = useConfiguracoes();
  const guardarConfig = useGuardarConfiguracao();

  const anos = useMemo(
    () => [...new Set(movs.map((m) => dataDe(m).slice(0, 4)).filter((y) => /^\d{4}$/.test(y)))].sort().reverse(),
    [movs],
  );
  const [ano, setAno] = useState('');
  /** Meses escolhidos (YYYY-MM); vazio = ano completo. */
  const [mesesSel, setMesesSel] = useState<string[]>([]);
  const anoAtivo = ano || anos[0] || String(new Date().getFullYear());
  const meses = Array.from({ length: 12 }, (_, i) => `${anoAtivo}-${String(i + 1).padStart(2, '0')}`).filter((ym) =>
    movs.some((m) => mesDe(m.data) === ym),
  );

  const criterios = useMemo(
    () => lerCriterios(configs?.find((c) => c.chave === CHAVE_CRITERIOS)?.valor),
    [configs],
  );

  const r = useMemo(() => {
    const noPeriodo = (m: Movimento) => {
      const d = dataDe(m);
      return d.startsWith(anoAtivo) && (!mesesSel.length || mesesSel.includes(d.slice(0, 7)));
    };
    return calcularMatriz(movs, carros, noPeriodo, criterios, servicos);
  }, [movs, carros, criterios, anoAtivo, mesesSel, servicos]);

  const comTotal = (v: Valores) => ({ ...v, Total: totalDe(v) });
  const rend = comTotal(r.rendimentos);

  const naturezas = useMemo(() => naturezasSugeridas(movs), [movs]);
  const [selecao, setSelecao] = useState<SelecaoPL | null>(null);
  const [fatura, setFatura] = useState<Movimento | null>(null);
  const [viatura, setViatura] = useState<number | null>(null);
  // Viaturas vendidas com dados em falta, uma linha por viatura com todos os motivos.
  const viaturasIncompletas = (() => {
    const m = new Map<number, { carroId: number; carro?: Carro; dataVenda: string; motivos: string[] }>();
    const juntar = (lista: { carroId: number; carro?: Carro; dataVenda: string }[], motivo: string) => {
      for (const v of lista) {
        const atual = m.get(v.carroId) || { ...v, motivos: [] };
        atual.motivos.push(motivo);
        m.set(v.carroId, atual);
      }
    };
    juntar(r.semPrecoCompra, 'sem preço de compra');
    juntar(r.semPctInvestidor, 'falta % ou valor do investidor');
    juntar(r.semProprietario, 'proprietário por definir');
    return [...m.values()];
  })();
  const nIncompletos = viaturasIncompletas.length + r.vendasSemViatura.length;
  /** Colunas cujo valor não é final (custo das vendas do Stand incompleto). */
  const incompleta = (c: Area | 'Total') => nIncompletos > 0 && (c === 'Stand' || c === 'Total');
  const avisoIncompleto = `Incompleto: ${nIncompletos} venda(s) de viatura com dados em falta`;
  const MarcaIncompleto = () => (
    <Tooltip>
      <TooltipTrigger asChild>
        <AlertTriangle className="mr-1 inline h-3.5 w-3.5 text-amber-500" aria-label={avisoIncompleto} />
      </TooltipTrigger>
      <TooltipContent className="text-xs">{avisoIncompleto}</TooltipContent>
    </Tooltip>
  );
  const periodo = !mesesSel.length
    ? `Ano ${anoAtivo}`
    : [...mesesSel].sort().map((m) => rotuloMes(m).replace(` ${anoAtivo}`, '')).join(', ') + ` ${anoAtivo}`;
  /** Movimentos de umas linhas numa coluna (área ou Total); `negativas` entram com sinal menos (margem). */
  const parcelasDe = (ids: LinhaId[], c: Area | 'Total', negativas: LinhaId[] = []): Parcela[] =>
    [...ids, ...negativas].flatMap((id) =>
      (c === 'Total' ? AREAS : [c]).flatMap((a) =>
        r.detalhe[id][a].map((p) => (negativas.includes(id) ? { ...p, valor: -p.valor } : p)),
      ),
    );
  const abrir = (titulo: string, ids: LinhaId[], c: Area | 'Total', negativas: LinhaId[] = []) =>
    setSelecao({ titulo: `${titulo} — ${c === 'Total' ? 'Total' : c}`, subtitulo: periodo, parcelas: parcelasDe(ids, c, negativas) });
  const idsGrupo = (g: LinhaDef['grupo']) => LINHAS.filter((l) => l.grupo === g).map((l) => l.id);

  if (isError) return <DashboardLayout><ErrorBox text="Erro ao carregar os movimentos financeiros." /></DashboardLayout>;

  const celulas = (v: Valores, titulo: string, ids: LinhaId[], negrito = false, marcar = false) => {
    const t = comTotal(v);
    return COLUNAS.map((c) => (
      <Fragment key={c}>
        <td className={cn('px-3 py-2 text-right tabular-nums', negrito && 'font-semibold', c === 'Total' && 'bg-muted/30', marcar && incompleta(c) && 'text-amber-500')}>
          {marcar && incompleta(c) && <MarcaIncompleto />}
          {t[c] ? (
            <button type="button" className="tabular-nums underline-offset-2 hover:text-primary hover:underline" onClick={() => abrir(titulo, ids, c)}>
              {eur(t[c])}
            </button>
          ) : <span className="text-muted-foreground">—</span>}
        </td>
        <td className={cn('px-2 py-2 text-right text-[11px] text-muted-foreground tabular-nums', c === 'Total' && 'bg-muted/30')}>
          {t[c] ? pctDe(t[c], rend[c]) : ''}
        </td>
      </Fragment>
    ));
  };

  const linhaGrupo = (l: LinhaDef) => {
    const vazio = totalDe(r.linhas[l.id]) === 0;
    return (
      <tr key={l.id} className="border-t border-border/60">
        <td className="sticky left-0 z-10 bg-card px-3 py-2">
          <div className="flex items-center gap-1 whitespace-nowrap text-xs font-medium">
            {l.nome}
            <Tooltip>
              <TooltipTrigger asChild>
                <button type="button" aria-label={`Fonte: ${l.nome}`} className="text-muted-foreground hover:text-foreground">
                  <Info className="h-3.5 w-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-xs text-xs">{l.fonte}</TooltipContent>
            </Tooltip>
            {l.porLigar && vazio && <span className="ml-2 whitespace-nowrap rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-normal text-amber-500">fonte por ligar</span>}
            {l.imputavel && criterios.linhas[l.id] && <span className="ml-2 whitespace-nowrap rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-normal text-sky-500">% estimada</span>}
          </div>
        </td>
        {celulas(r.linhas[l.id], l.nome, [l.id], false, l.id === 'custo_vendas' || (l.id === 'comissoes_investidores' && (r.semPctInvestidor.length + r.semProprietario.length) > 0))}
      </tr>
    );
  };

  const cabecalhoGrupo = (nome: string, grupo: LinhaDef['grupo'], v: Valores, tom: string) => (
    <tr className="border-t-2 border-border bg-muted/40">
      <td className={cn('sticky left-0 z-10 bg-muted px-3 py-2 text-xs font-bold uppercase tracking-wide', tom)}>{nome}</td>
      {celulas(v, nome, idsGrupo(grupo), true, grupo === 'gastos')}
    </tr>
  );

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Financeiro / Relatórios</p>
            <h1 className="font-display text-2xl font-bold text-foreground">P&L — Margem bruta por área de negócio</h1>
            <p className="text-sm text-muted-foreground">Rendimentos e gastos por área, sem IVA, com a fonte e o critério de imputação de cada linha</p>
          </div>
          <div className="flex gap-2">
            <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" aria-label="Ano" value={anoAtivo} onChange={(e) => { setAno(e.target.value); setMesesSel([]); }}>
              {anos.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <Popover>
              <PopoverTrigger asChild>
                <button type="button" aria-label="Meses" className="flex h-10 min-w-[170px] max-w-[320px] items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-sm">
                  <span className="truncate">
                    {!mesesSel.length ? 'Ano completo' : mesesSel.length === 1 ? rotuloMes(mesesSel[0]) : `${mesesSel.length} meses`}
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-60 p-2">
                <button
                  type="button"
                  className={cn('w-full rounded px-2 py-1.5 text-left text-sm hover:bg-muted', !mesesSel.length && 'font-semibold')}
                  onClick={() => setMesesSel([])}
                >
                  Ano completo
                </button>
                <div className="my-1 border-t border-border" />
                {meses.map((m) => (
                  <label key={m} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted">
                    <Checkbox
                      checked={mesesSel.includes(m)}
                      onCheckedChange={(v) => setMesesSel((sel) => (v ? [...sel, m].sort() : sel.filter((x) => x !== m)))}
                    />
                    {rotuloMes(m)}
                  </label>
                ))}
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {erroServicos && (
          <p className="rounded-md border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-400">
            Não foi possível carregar os serviços da app de transfers: o Turismo mostra só as faturas.
          </p>
        )}
        {isLoading || aCarregarServicos ? (
          <div className="h-64 animate-pulse rounded-xl bg-muted" />
        ) : (
          <>
            {nIncompletos > 0 && (
              <section className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="h-4 w-4" />
                  Dados incompletos: a margem do Stand (e o total) ainda não é final
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Viaturas vendidas no período ({periodo}) com dados em falta. Sem preço de compra ou sem a viatura no sistema, o custo das vendas fica por baixo;
                  sem a % ou o valor da comissão do investidor (ou sem saber de quem é a viatura), a comissão do investidor fica por calcular. Em ambos os casos a margem fica por cima.
                  Viaturas em consignação não entram na verificação do preço de compra.
                </p>
                <ul className="mt-2 space-y-1">
                  {viaturasIncompletas.map((s) => (
                    <li key={s.carroId} className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium">{s.carro ? nomeCarro(s.carro) : `Viatura ${s.carroId}`}</span>
                      {s.carro?.matricula && <span className="text-muted-foreground">{s.carro.matricula}</span>}
                      {s.dataVenda && <span className="text-muted-foreground">· vendida a {s.dataVenda.split('-').reverse().join('/')}</span>}
                      {s.motivos.map((motivo) => (
                        <span key={motivo} className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-600 dark:text-amber-400">{motivo}</span>
                      ))}
                      {s.carro && !s.carro.aquisicao && s.motivos.includes('sem preço de compra') && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">aquisição por definir</span>
                      )}
                      {s.carro && (
                        <button type="button" className="text-primary underline-offset-2 hover:underline" onClick={() => setViatura(s.carroId)}>
                          Abrir ficha
                        </button>
                      )}
                    </li>
                  ))}
                  {r.vendasSemViatura.map((m) => (
                    <li key={`v${m.id}`} className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium">{(m.descricao || '').replace(/^venda( viatura)?\s*/i, '').split(',')[0]}</span>
                      {m.data && <span className="text-muted-foreground">· vendida a {m.data.slice(0, 10).split('-').reverse().join('/')}</span>}
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-600 dark:text-amber-400">viatura não está no sistema</span>
                      <button type="button" className="text-primary underline-offset-2 hover:underline" onClick={() => setFatura(m)}>
                        Ver fatura de venda
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-xs">
                  <thead className="bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium">Rendimentos e gastos</th>
                      {COLUNAS.map((c) => (
                        <Fragment key={c}>
                          <th className={cn('px-3 py-2 text-right font-semibold text-foreground', c === 'Total' && 'bg-muted/60')}>{c === 'Total' ? 'TOTAL' : c.toUpperCase()}</th>
                          <th className={cn('px-2 py-2 text-right font-medium', c === 'Total' && 'bg-muted/60')}>%</th>
                        </Fragment>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {cabecalhoGrupo('Rendimentos', 'rendimentos', r.rendimentos, 'text-emerald-600')}
                    {LINHAS.filter((l) => l.grupo === 'rendimentos').map(linhaGrupo)}
                    {cabecalhoGrupo('Gastos', 'gastos', r.gastos, 'text-rose-600')}
                    {LINHAS.filter((l) => l.grupo === 'gastos').map(linhaGrupo)}
                    <tr className="border-t-2 border-foreground/30 bg-muted/50">
                      <td className="sticky left-0 z-10 bg-muted px-3 py-3 text-sm font-bold">MARGEM BRUTA</td>
                      {COLUNAS.map((c) => {
                        const v = comTotal(r.margem)[c];
                        return (
                          <Fragment key={c}>
                            <td className={cn('px-3 py-3 text-right text-sm font-bold tabular-nums', incompleta(c) ? 'text-amber-500' : v >= 0 ? 'text-emerald-600' : 'text-rose-600')}>
                              {incompleta(c) && <MarcaIncompleto />}
                              <button type="button" className="tabular-nums underline-offset-2 hover:underline" onClick={() => abrir('Margem bruta', idsGrupo('rendimentos'), c, idsGrupo('gastos'))}>
                                {eur(v)}
                              </button>
                            </td>
                            <td className="px-2 py-3 text-right text-[11px] font-semibold text-muted-foreground tabular-nums">{pctDe(v, rend[c])}</td>
                          </Fragment>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
                % = peso da linha nos rendimentos da área. Custo das vendas: compra e custos até à venda das {r.nVendas} viatura(s) vendida(s) no período
                (vendas registadas e faturas de venda com matrícula de uma viatura do sistema).
              </p>
            </section>

            <div className="grid gap-3 md:grid-cols-3">
              <Caixa
                titulo="Custos de estrutura (Geral)"
                valor={eur(r.estrutura)}
                nota="Centro de custo Geral: fora da margem bruta, sem repartição por área."
                onClick={() => setSelecao({ titulo: 'Custos de estrutura (Geral)', subtitulo: periodo, parcelas: r.detalheEstrutura })}
              />
              <Caixa
                onClick={() => setSelecao({ titulo: 'Por classificar', subtitulo: periodo, parcelas: r.detalhePorClassificar })}
                titulo="Por classificar"
                valor={`${eur(r.porClassificar.gastos)} gastos · ${eur(r.porClassificar.receita)} rendimentos`}
                nota={`${r.porClassificar.n} movimento(s) sem centro de custo. Classificar em Financeiro → Movimentos para entrarem na matriz.`}
                alerta={r.porClassificar.n > 0}
              />
              <Caixa
                onClick={() => setSelecao({ titulo: 'Viaturas em stock', subtitulo: periodo, parcelas: r.detalheEmStock })}
                titulo="Viaturas em stock" valor={eur(r.emStock)} nota="Custos do período de viaturas do Stand ainda não vendidas: entram no custo das vendas quando forem vendidas." />
            </div>

            <Criterios criterios={criterios} onGuardar={(c) => guardarConfig(CHAVE_CRITERIOS, JSON.stringify(c))} />
          </>
        )}
        <MovimentosPLDialog selecao={selecao} onClose={() => setSelecao(null)} onAbrir={(p) => setFatura(p.mov)} />
        <VehicleDetailDialog carro={viatura != null ? { id: viatura, tab: 'carac' } : null} onClose={() => setViatura(null)} />
        <FaturaDialog open={!!fatura} mov={fatura} carros={carros} naturezas={naturezas} onOpenChange={(o) => { if (!o) setFatura(null); }} />
      </div>
    </DashboardLayout>
  );
}

function Caixa({ titulo, valor, nota, alerta, onClick }: { titulo: string; valor: string; nota: string; alerta?: boolean; onClick?: () => void }) {
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => { if (onClick && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick(); } }}
      className={cn('rounded-xl border bg-card p-4', alerta ? 'border-amber-500/40' : 'border-border', onClick && 'cursor-pointer hover:bg-muted/40')}
    >
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        {alerta && <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />}
        {titulo}
      </div>
      <div className="mt-1 text-sm font-semibold">{valor}</div>
      <div className="mt-1 text-[10px] text-muted-foreground">{nota}</div>
    </div>
  );
}

/** Editor dos critérios de imputação (% por área), gravado em `configuracoes.pl_imputacao`. */
function Criterios({ criterios, onGuardar }: { criterios: CriteriosPL; onGuardar: (c: CriteriosPL) => Promise<boolean> }) {
  const [aberto, setAberto] = useState(false);
  const [rascunho, setRascunho] = useState<CriteriosPL>(criterios);
  const [aGuardar, setAGuardar] = useState(false);
  useEffect(() => setRascunho(criterios), [criterios]);

  const num = (t: string) => {
    const n = Number(t.replace(',', '.'));
    return t.trim() === '' || isNaN(n) ? undefined : n;
  };
  const soma = (p: Pct) => AREAS.reduce((s, a) => s + Number(p[a] || 0), 0);
  const camposPct = (p: Pct, mudar: (p: Pct) => void) => (
    <>
      {AREAS.map((a) => (
        <Input
          key={a}
          className="h-8 w-20 text-xs"
          inputMode="decimal"
          placeholder={a}
          value={p[a] ?? ''}
          onChange={(e) => mudar({ ...p, [a]: num(e.target.value) })}
        />
      ))}
      <span className={cn('w-14 text-right text-[11px]', soma(p) && soma(p) !== 100 ? 'text-amber-500' : 'text-muted-foreground')}>
        {soma(p) ? `${soma(p)}%` : 'centro'}
      </span>
    </>
  );

  async function guardar() {
    setAGuardar(true);
    await onGuardar(rascunho);
    setAGuardar(false);
  }

  return (
    <section className="rounded-xl border border-border bg-card">
      <button type="button" className="flex w-full items-center gap-2 px-4 py-3 text-left" onClick={() => setAberto(!aberto)}>
        {aberto ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        <div>
          <h2 className="text-sm font-semibold">Critérios de imputação</h2>
          <p className="text-xs text-muted-foreground">% por área (TVDE / Turismo / Stand). Sem % preenchida, conta o centro de custo de cada fatura.</p>
        </div>
      </button>
      {aberto && (
        <div className="space-y-4 border-t border-border p-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold">Linhas com % estimada</div>
            {LINHAS.filter((l) => l.imputavel).map((l) => (
              <div key={l.id} className="flex flex-wrap items-center gap-2">
                <span className="w-40 text-xs">{l.nome}</span>
                {camposPct(rascunho.linhas[l.id] || {}, (p) => setRascunho({ ...rascunho, linhas: { ...rascunho.linhas, [l.id]: p } }))}
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <div className="text-xs font-semibold">Pessoal (procura o nome no fornecedor ou na descrição da fatura)</div>
            {rascunho.pessoal.map((p, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <Input
                  className="h-8 w-40 text-xs"
                  value={p.nome}
                  onChange={(e) => {
                    const pessoal = [...rascunho.pessoal];
                    pessoal[i] = { ...p, nome: e.target.value };
                    setRascunho({ ...rascunho, pessoal });
                  }}
                />
                {camposPct(p.pct, (pct) => {
                  const pessoal = [...rascunho.pessoal];
                  pessoal[i] = { ...p, pct };
                  setRascunho({ ...rascunho, pessoal });
                })}
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => setRascunho({ ...rascunho, pessoal: rascunho.pessoal.filter((_, j) => j !== i) })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setRascunho({ ...rascunho, pessoal: [...rascunho.pessoal, { nome: '', pct: {} }] })}>
              <Plus className="mr-1 h-3.5 w-3.5" /> Pessoa
            </Button>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setRascunho(CRITERIOS_PADRAO)}>Repor padrão</Button>
            <Button type="button" size="sm" disabled={aGuardar} onClick={() => void guardar()}>{aGuardar ? 'A guardar…' : 'Guardar critérios'}</Button>
          </div>
        </div>
      )}
    </section>
  );
}
