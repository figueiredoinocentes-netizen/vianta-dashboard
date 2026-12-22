import { excel, diferencas } from './Importacoes';
import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  teste as t,
  SEMANA as s,
  Calculo,
  calcular,
  eur,
  soma,
  repasseProprietario,
  planos,
  prestacao,
  r2,
  FINANCIAMENTOS,
  LANCAMENTOS,
} from './dados';
import { ExtratoCorpo, ExtratoDialog } from './Extrato';
import { Cabecalho, Tabela, Td, Kpi, Caixa, SemanaChip } from './ui';
import {
  Janela,
  Campo as C,
  bt,
  barra,
  principal,
  grelha,
  Filtro,
  estilo,
  num,
  str,
  usePeriodo,
} from './Controlos';
import {
  pendente,
  bloqueado,
  useSessao,
  ativos,
  estado,
  guardar,
  avancar,
  arquivos,
  csv,
  download,
} from './sessao';
const rubrica = (c: Calculo, n: string) =>
  soma(
    c.descontos.filter((d) => d.rotulo.startsWith(n)),
    (d) => d.valor,
  );
function Editar({ c, fechar }: { c: Calculo; fechar: () => void }) {
  const p = c.pessoa,
    a = t.ajustes[p.id];
  return (
    <Janela
      titulo={'Editar pagamento · ' + p.nome}
      fechar={fechar}
      botao="Guardar e recalcular"
      acao={(f) => {
        const motivo = str(f, 'motivo');
        if (!motivo) throw Error('Indique o motivo.');
        guardar(p.nome + ' · ' + motivo + ' · antes ' + eur(c.aPagar), () => {
          const opt = (k: string) => (str(f, k) ? num(f, k) : undefined);
          const base = str(f, 'baseFiscal');
          t.ajustes[p.id] = {
            campanhaExcluida: opt('campanha'),
            aluguerSemSlot: f.has('aluguerSemSlot'),
            baseFiscal: base === 'bruto' || base === 'liquido' || base === 'plataformas' ? base : undefined,
            combustivel: opt('comb'),
            energia: opt('en'),
            via: opt('via'),
            motivo,
            bonus: num(f, 'bonus'),
            desconto: num(f, 'desconto'),
            tributavel: f.has('iva'),
          };
        });
      }}
    >
      <p className="mb-3">Líquido atual {eur(c.aPagar)}</p>
      <div className={grelha}>
        {p.linhas.includes('TVDE') && p.tipo !== 'Proprietário' && (
          <>
            <p className="sm:col-span-2 text-xs">
              Substituir consumos antes de acréscimos. Deixe em branco para usar importações.
            </p>
            <C nome="campanha" titulo="Campanha já incluída nos ganhos a excluir da base (€)" tipo="number"
              max={Math.max(0, c.bruto)} valor={a?.campanhaExcluida} />
            <C nome="baseFiscal" titulo="Base de IRS e IVA da fatura nesta semana"
              valor={a?.baseFiscal || ''} opcoes={[[ '', 'Usar contrato'], ['bruto','Bruto das plataformas'],
                ['liquido','Líquido antes de impostos'], ['plataformas','Base ajustada']]} />
            {p.tipo === 'Slot' && <C nome="aluguerSemSlot" tipo="check" titulo="Substituir taxa Slot pela renda se houver aluguer nesta semana" valor={a?.aluguerSemSlot} />}
            <C nome="comb" titulo="Combustível €" tipo="number" valor={a?.combustivel} />
            <C nome="en" titulo="Energia €" tipo="number" valor={a?.energia} />
            <C nome="via" titulo="Portagens €" tipo="number" valor={a?.via} />
          </>
        )}
        <C nome="bonus" titulo="Bónus (€)" tipo="number" valor={a?.bonus || 0} />
        <C nome="desconto" titulo="Desconto (€)" tipo="number" valor={a?.desconto || 0} />
        <C nome="motivo" titulo="Motivo no recibo" obrigatorio valor={a?.motivo} />
        <C nome="iva" tipo="check" titulo="Deduzir desconto à base do IVA" valor={a?.tributavel} />
      </div>
    </Janela>
  );
}
export default function Semana() {
  useSessao();
  const [tipo, T] = useState('Todas as modalidades'),
    [st, S] = useState('Todos os estados'),
    [q, Q] = useState(''),
    [linha, L] = useState('Todas as linhas'),
    [sel, B] = useState<number[]>([]),
    [expandir, X] = useState(''),
    [modal, M] = useState<{ c: Calculo; acao: string; fim: string }>(),
    per = usePeriodo();
  const atual = ativos().map(calcular),
    fechar = () => M(undefined);
  const rows = [{ fim: s.fim, linhas: atual, estados: t.pagamentos, decisoes: t.negativos }, ...arquivos]
    .filter((w) => per.cabe(w.fim))
    .flatMap((w) =>
      w.linhas.map((c) => ({
        c,
        fim: w.fim,
        id: c.pessoa.id,
        decisao: w.decisoes?.[c.pessoa.id],
        e: w.estados[c.pessoa.id] || (c.aPagar < 0 || c.compensacao ? 'Negativo' : c.aPagar ? 'Pendente' : 'Sem movimento'),
      })),
    )
    .filter(({ c, e }) => {
      const p = c.pessoa;
      return (
        (tipo.startsWith('Todas') || p.tipo === tipo) &&
        (linha.startsWith('Todas') ||
          (linha === 'Ambos' ? p.linhas.length === 2 : p.linhas.some((x) => x === linha))) &&
        (st.startsWith('Todos') || e === st) &&
        [p.nome, p.email, p.viatura].join(' ').toLowerCase().includes(q.toLowerCase())
      );
    });
  const total = (fn: (c: Calculo) => number) => soma(rows, (x) => fn(x.c));
  const elegiveis = rows.filter((x) => x.fim === s.fim && x.e === 'Pendente' && !t.fechada && !pendente(x.id));
  const semComprovativo = rows.filter((x) => x.fim === s.fim && x.e === 'Pago sem comprovativo');
  const mostrarComprovativos = () => semComprovativo.length > 0 && !t.fechada;
  const lote = elegiveis.filter((x) => sel.includes(x.id));
  const pagar = (ids: number[]) => {
    if (confirm('Simular pagamento de ' + ids.length + ' registo(s)? Não há transferência bancária.')) {
      guardar('Pagamento simulado · ' + ids.join(', '), () =>
        ids.forEach((id) => (t.pagamentos[id] = 'Pago sem comprovativo')),
      );
      B([]);
    }
  };
  const pendentes = atual.filter(
    (c) =>
      estado(c) === 'Pendente' ||
      estado(c) === 'Pago sem comprovativo' ||
      (c.aPagar < 0 && !t.negativos[c.pessoa.id]),
  ).length;
  const porConferir = diferencas();
  const porAssociar = t.consumos.filter((x) => !x.destino).length;
  const pedidos =
    LANCAMENTOS.filter((l) => l.estado === 'Pedido do motorista').length +
    FINANCIAMENTOS.filter((f) => f.estado === 'Pedido').length;
  const colabs = t.consumos.filter((x) => x.destino.startsWith('c'));
  const resumo = (nome: string) => total((c) => rubrica(c, nome));
  const m = modal?.c;
  return (
    <>
      <Cabecalho
        titulo="Pagamentos"
        sub="Totais do filtro por data de fecho. Ações disponíveis apenas na semana ativa."
      >
        <SemanaChip />
        <button
          className={bt}
          onClick={() =>
            excel('pagamentos-teste', [
              ['Semana', 'Pessoa', 'Tipo', 'Bruto', 'Descontos líquidos', 'Turismo', 'Acertos', 'Compensação', 'Destino do défice', 'Líquido', 'Estado'],
              ...rows.map(({ fim, c, e }) => [
                fim,
                c.pessoa.nome,
                c.pessoa.tipo,
                c.bruto,
                r2(c.bruto - c.tvdeLiquido),
                c.turismoTotal,
                c.lancamentosTotal,
                c.compensacao || 0,
                c.destinoDefice || '',
                c.aPagar,
                e,
              ]),
            ])
          }
        >
          Exportar XLSX
        </button>
      </Cabecalho>
      <div className={barra}>
        {per.filtro}
        <Filtro
          opcoes={['Todas as modalidades', 'Aluguer', 'Slot', 'Só Turismo', 'Proprietário']}
          valor={tipo}
          set={T}
          titulo="Modalidade"
        />
        <Filtro opcoes={['Todas as linhas', 'TVDE', 'Turismo', 'Ambos']} valor={linha} set={L} titulo="Linha" />
        <Filtro
          opcoes={['Todos os estados', 'Pendente', 'Pago sem comprovativo', 'Pago', 'Negativo', 'Sem movimento']}
          valor={st}
          set={S}
          titulo="Estado"
        />
        <input
          className={estilo}
          placeholder="Nome, email ou matrícula"
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi
          rotulo="Ganhos das plataformas"
          valor={eur(total((c) => (c.pessoa.tipo === 'Proprietário' ? 0 : c.bruto)))}
          detalhe={['Uber', 'Bolt', 'Pop', 'Bónus das plataformas']
            .map(
              (n) =>
                n +
                ' ' +
                eur(
                  total((c) =>
                    soma(
                      c.ganhos.filter((g) => g.rotulo === n),
                      (x) => x.valor,
                    ),
                  ),
                ),
            )
            .join(' · ')}
        />
        <Kpi
          rotulo="Despesas operacionais"
          valor={eur(soma(['Combustível', 'Energia', 'Portagens', 'Seguro'], resumo))}
          detalhe={['Combustível', 'Energia', 'Portagens', 'Seguro']
            .map((n) => n + ' ' + eur(resumo(n)))
            .join(' · ')}
        />
        <Kpi
          rotulo="IVA deduzido"
          valor={eur(resumo('IVA'))}
          detalhe={
            'Slot ' +
            eur(total((c) => (c.pessoa.tipo === 'Slot' ? rubrica(c, 'IVA') : 0))) +
            ' · Aluguer ' +
            eur(total((c) => (c.pessoa.tipo === 'Aluguer' ? rubrica(c, 'IVA') : 0))) +
            ' · IVA fatura a motoristas ' + eur(-resumo('Crédito IVA fatura')) +
            ' · Adicionado a proprietários ' +
            eur(
              total((c) =>
                soma(
                  c.ganhos.filter((x) => x.rotulo.startsWith('IVA')),
                  (x) => x.valor,
                ),
              ),
            )
          }
        />
        <Kpi
          rotulo="Repasses positivos"
          valor={eur(total((c) => Math.max(0, c.aPagar)))}
          detalhe={['Aluguer', 'Slot', 'Proprietário', 'Só Turismo']
            .map((n) => n + ' ' + eur(total((c) => (c.pessoa.tipo === n ? Math.max(0, c.aPagar) : 0))))
            .join(' · ')}
        />
        <Kpi
          rotulo="Receita da empresa · estimada"
          valor={eur(
            resumo('Aluguer') +
              resumo('Taxa admin') -
              total((c) =>
                c.pessoa.tipo === 'Proprietário'
                  ? c.bruto -
                    soma(
                      c.ganhos.filter((g) => g.rotulo.startsWith('IVA')),
                      (g) => g.valor,
                    ) -
                    rubrica(c, 'Comissão')
                  : 0,
              ) +
              total((c) => c.juros || 0),
          )}
          detalhe={
            'Taxas ' +
            eur(resumo('Taxa admin')) +
            ' · Rendas ' +
            eur(resumo('Aluguer')) +
            ' · Juros ' +
            eur(total((c) => c.juros || 0)) +
            ' · Prestações ' +
            eur(resumo('Prestação'))
          }
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Receita estimada do filtro = rendas + taxas + juros − repasses base a proprietários. Selecione todas as
        modalidades para o valor global.
      </p>
      <div className={barra}>
        <Link className={bt} to="/motoristas/importacoes">
          Sem associação · {porAssociar} {porConferir.length > 0 && ' · Conferir ' + porConferir.join(', ')}
        </Link>
        <Link className={bt} to="/rh/remuneracoes">
          Consumos internos · {eur(soma(colabs, (x) => x.valor))}
        </Link>
        <Link className={bt} to="/motoristas/pedidos">
          Lançamentos · {pedidos} pedidos
        </Link>
        <span className="text-sm ml-auto">
          Por pagar{' '}
          <b>
            {eur(
              soma(
                rows.filter((x) => x.e === 'Pendente'),
                (x) => x.c.aPagar,
              ),
            )}
          </b>{' '}
          · Pagos{' '}
          {eur(
            soma(
              rows.filter((x) => x.e.startsWith('Pago')),
              (x) => x.c.aPagar,
            ),
          )}{' '}
          · {rows.filter((x) => x.e === 'Negativo').length} negativos
        </span>
      </div>
      <Caixa
        titulo={'Extratos · ' + rows.length}
        acao={
          <button className={principal} disabled={!lote.length} onClick={() => pagar(lote.map((x) => x.id))}>
            Simular pagamento · {eur(soma(lote, (x) => x.c.aPagar))}
          </button>
        }
      >
        <div className={barra}>
          {mostrarComprovativos() && (
            <button className={bt} onClick={() => M({ c: atual[0], acao: 'Lote', fim: s.fim })}>
              Registar comprovativo do lote ({semComprovativo.length})
            </button>
          )}
          <button className={bt} onClick={() => B(lote.length ? [] : elegiveis.map((x) => x.id))}>
            {lote.length ? 'Limpar seleção' : 'Selecionar pendentes'}
          </button>
          <button
            className={bt}
            disabled={!lote.length}
            onClick={() =>
              csv('lote-simulacao', [
                ['Teste sem IBAN', 'Valor'],
                ...lote.map((x) => [x.c.pessoa.nome, x.c.aPagar]),
              ])
            }
          >
            Prévia do lote SEPA · CSV
          </button>
        </div>
        <Tabela
          cab={['', 'Pessoa', 'Ganhos', 'Descontos líquidos', 'Turismo', 'Acertos', 'Líquido', 'Estado', 'Ações']}
          alinharDireita={[2, 3, 4, 5, 6]}
        >
          {rows.map(({ c, id, fim, e, decisao }) => {
            const p = c.pessoa,
              key = fim + '-' + id,
              livre = fim === s.fim && !t.fechada,
              abrir = (acao: string) => M({ c, acao, fim });
            return (
              <Fragment key={key}>
                <tr>
                  <Td>
                    {livre && !pendente(id) && e === 'Pendente' && (
                      <input
                        aria-label={'Selecionar ' + p.nome}
                        type="checkbox"
                        checked={sel.includes(id)}
                        onChange={(ev) => B(ev.target.checked ? [...sel, id] : sel.filter((n) => n !== id))}
                      />
                    )}
                  </Td>
                  <Td>
                    <b>{p.nome}</b>
                    <small className="block text-muted-foreground">
                      {p.tipo} · {fim}
                      <br />
                      {p.email || '—'}
                    </small>
                  </Td>
                  {[c.bruto, r2(c.bruto - c.tvdeLiquido), c.turismoTotal, c.lancamentosTotal, c.aPagar].map(
                    (v, i) => (
                      <Td
                        key={i}
                        direita
                        className={
                          i === 4 ? (v < 0 ? 'text-red-400 font-bold' : 'text-emerald-400 font-bold') : ''
                        }
                      >
                        {eur(v)}
                        {i === 4 && !!c.compensacao && <small className="block">Compensação +{eur(c.compensacao)}</small>}
                      </Td>
                    ),
                  )}
                  <Td>
                    {e}
                    {livre && pendente(id) && <small className="block text-amber-400">Rever pedidos</small>}
                    {!livre && decisao && <small className="block">{decisao}</small>}
                    {livre && !pendente(id) && e === 'Negativo' && (
                      <select
                        aria-label="Liquidar negativo"
                        className={estilo}
                        value={t.negativos[id] || ''}
                        onChange={(ev) =>
                          guardar('Défice · ' + p.nome, () => {
                            t.negativos[id] = ev.target.value;
                          })
                        }
                      >
                        <option value="">Decidir</option>
                        <option>Transitar</option>
                        <option value="Financiar">Financiar em 4</option>
                        <option value="Financiar em 2">Financiar em 2 · fixas</option>
                        <option value="Financiar em 3">Financiar em 3 · fixas</option>
                        <option disabled={p.caucao < (c.compensacao || -c.aPagar)}>Caução</option>
                        <option>Fechar a zero</option>
                      </select>
                    )}
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-1 min-w-44">
                      <button className={bt} onClick={() => X(expandir === key ? '' : key)}>
                        {expandir === key ? 'Recolher' : 'Expandir'}
                      </button>
                      {['Explicar cálculo', 'Ver recibo', ...(livre && !bloqueado(id) ? ['Editar'] : [])].map(
                        (a) => (
                          <button key={a} className={bt} onClick={() => abrir(a)}>
                            {a}
                          </button>
                        ),
                      )}
                      {livre && e === 'Pago sem comprovativo' && (
                        <button className={bt} onClick={() => abrir('Comprovativo')}>
                          Comprovativo
                        </button>
                      )}
                    </div>
                  </Td>
                </tr>
                {expandir === key && (
                  <tr>
                    <Td colSpan={9}>
                      <div className="max-w-2xl mx-auto p-4">
                        <ExtratoCorpo c={c} />
                      </div>
                    </Td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </Tabela>
        {!rows.length && <p className="p-5">Sem extratos neste período.</p>}
      </Caixa>
      <div className={barra}>
        {t.fechada ? (
          <button
            className={principal}
            onClick={() => {
              avancar();
              location.reload();
            }}
          >
            Abrir semana seguinte
          </button>
        ) : (
          <button
            className={bt}
            disabled={!!(pendentes + porAssociar + pedidos + porConferir.length)}
            onClick={() =>
              confirm('Bloquear esta semana de teste?') &&
              guardar('Semana fechada', () => {
                t.fechada = true;
              })
            }
          >
            Fechar semana
          </button>
        )}
        <span className="text-xs text-muted-foreground">
          {t.fechada
            ? 'Semana bloqueada'
            : pendentes +
              ' extratos, ' +
              porAssociar +
              ' associações e ' +
              pedidos +
              ' pedidos por resolver. O financiamento começa na semana seguinte, sem juros. Nas parcelas fixas, conferir o saldo final em Lançamentos.'}
        </span>
      </div>
      {modal?.acao === 'Lote' && (
        <Janela
          titulo="Comprovativo de teste do lote"
          fechar={fechar}
          acao={(f) => {
            const referencia = str(f, 'ref');
            if (!referencia) throw Error('Indique uma referência.');
            guardar(
              'Comprovativo ' + referencia + ' · ' + semComprovativo.map((x) => x.c.pessoa.nome).join(', '),
              () => {
                for (const x of semComprovativo) t.pagamentos[x.id] = 'Pago';
              },
            );
          }}
        >
          <p className="mb-3 text-sm">
            Confirmar os {semComprovativo.length} pagamentos visíveis ·{' '}
            {eur(soma(semComprovativo, (x) => x.c.aPagar))}
          </p>
          <C nome="ref" titulo="Referência fictícia" obrigatorio />
        </Janela>
      )}
      {modal?.acao === 'Editar' && <Editar c={m} fechar={fechar} />}
      {modal?.acao === 'Explicar cálculo' && <ExtratoDialog c={m} onClose={fechar} semana={modal.fim} />}
      {modal?.acao === 'Comprovativo' && (
        <Janela
          titulo="Referência de teste"
          fechar={fechar}
          acao={(f) =>
            guardar('Comprovativo · ' + m.pessoa.nome + ' · ' + str(f, 'ref'), () => {
              t.pagamentos[m.pessoa.id] = 'Pago';
            })
          }
        >
          <C nome="ref" titulo="Referência fictícia" obrigatorio />
        </Janela>
      )}
      {modal?.acao === 'Ver recibo' && (
        <Janela titulo="Recibo semanal · simulação" fechar={fechar}>
          <section id="recibo">
            <h2 className="text-lg font-bold">Vianta · {m.pessoa.nome}</h2>
            <p>Semana até {modal.fim} · Sem valor fiscal</p>
            <ExtratoCorpo c={m} />
          </section>
          <div className={barra}>
            <button className={bt} onClick={() => window.print()}>
              Imprimir ou guardar PDF
            </button>
            <button
              className={bt}
              onClick={() => download('recibo-' + modal.fim + '.txt', document.getElementById('recibo').innerText)}
            >
              Transferir
            </button>
          </div>
          <style>
            {
              '@media print{body *{visibility:hidden}#recibo,#recibo *{visibility:visible;color:black!important}#recibo{position:absolute;top:0;left:0;width:100%}[role=dialog]{position:static!important;transform:none!important;overflow:visible!important;max-height:none!important}}'
            }
          </style>
        </Janela>
      )}
    </>
  );
}
