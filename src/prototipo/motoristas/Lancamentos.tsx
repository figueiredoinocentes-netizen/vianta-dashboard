import { Importar } from './Importacoes';
import { useState } from 'react';
import {
  PESSOAS as ps,
  LANCAMENTOS as ls,
  FINANCIAMENTOS as fs,
  teste as t,
  SEMANA as s,
  eur,
  dataPT,
  Lancamento,
  Financiamento,
  prestacao,
  totalFin,
  repartir,
  r2,
  soma,
  pessoa,
  dia,
} from './dados';
import { useSessao, guardar, bloqueado, ativos } from './sessao';
import { Cabecalho, Tabela, Td, Kpi, Caixa, SemanaChip } from './ui';
import {
  Campo as C,
  Janela,
  bt,
  principal,
  barra,
  grelha,
  str,
  num,
  Filtro,
  usePeriodo,
  estilo,
} from './Controlos';
const nome = (id: number) => (id ? pessoa(id).nome : 'Frota');
const situacao = (l: Lancamento) =>
  l.estado === 'Rejeitado'
    ? 'Cancelado'
    : l.estado === 'Pedido do motorista'
      ? 'Pendente'
      : l.pago || (l.data >= s.inicio && t.pagamentos[l.pessoaId])
        ? 'Pago'
        : 'Processado';
function Form({ l, fechar }: { l?: Lancamento; fechar: () => void }) {
  const anterior = fs.find((f) => f.id === l?.finId);
  const [ids, set] = useState([l?.pessoaId || 0]),
    [modo, modoSet] = useState('Igual'),
    [fin, F] = useState(!!anterior),
    [valor, V] = useState(Math.abs(l?.valor || 0)),
    [n, N] = useState(anterior?.prestacoes || 4),
    [j, J] = useState(anterior?.jurosPct || 0),
    [metodo, M] = useState(anterior?.metodo || 'Simples'),
    [modalidade, A] = useState(anterior?.modalidade || 'Financiamento'),
    [tipo, T] = useState(l && l.valor > 0 ? 'Receita' : 'Despesa');
  const plano: Financiamento = {
    id: 0,
    pessoaId: ids[0],
    capital: valor,
    jurosPct: modalidade === 'Financiamento' ? j : 0,
    metodo,
    modalidade,
    motivo: '',
    estado: 'Ativo',
    prestacoes: modalidade === 'Contínuo' ? 1 : n,
    pagas: 0,
  };
  const opcoes: [number, string][] = [
    [0, 'Frota'],
    ...ativos().map((p) => [p.id, p.tipo + ' · ' + p.nome] as [number, string]),
  ];
  function gravar(f: FormData) {
    const pesos = ids.map((_, i) => (modo === 'Igual' ? 1 : num(f, 'peso' + i)));
    if (ids.some((id) => bloqueado(id)) || new Set(ids).size !== ids.length)
      throw Error('Escolha destinatários distintos e sem pagamentos liquidados.');
    if (modo !== 'Igual' && soma(pesos, (x) => x) !== (modo === 'Percentagem' ? 100 : valor))
      throw Error('A distribuição tem de somar 100% ou o valor integral.');
    const partes = repartir(valor, pesos);
    if (partes.some((v) => !v)) throw Error('Cada parte tem de ter pelo menos um cêntimo.');
    if (
      fin &&
      (ids.length !== 1 ||
        !ids[0] ||
        tipo !== 'Despesa' ||
        !Number.isInteger(plano.prestacoes) ||
        !Number.isSafeInteger(Math.round(totalFin(plano) * 100)))
    )
      throw Error('Financie uma despesa de um motorista ou proprietário com prazo inteiro e total válido.');
    const categoria = str(f, 'categoria'),
      descricao = str(f, 'obs') || categoria,
      data = str(f, 'data');
    if (!categoria) throw Error('Indique a categoria.');
    guardar('Lançamento · ' + descricao, () => {
      if (!t.categorias.includes(categoria)) t.categorias.push(categoria);
      if (anterior) fs.splice(fs.indexOf(anterior), 1);
      if (l) ls.splice(ls.indexOf(l), 1);
      ids.forEach((pessoaId, i) => {
        const finId = fin ? t.sequencia++ : undefined;
        if (fin) fs.push({ ...plano, id: finId, motivo: descricao, inicio: data });
        ls.push({
          id: l?.id ?? t.sequencia++,
          pessoaId,
          tipo: tipo === 'Receita' ? 'Receita' : 'Despesa',
          descricao,
          categoria,
          valor: partes[i] * (tipo === 'Receita' ? 1 : -1),
          data,
          origem: 'Gestor',
          estado: 'Aprovado',
          carro: str(f, 'carro'),
          finId,
          anexo: (f.get('anexo') as File)?.name || l?.anexo,
        });
      });
    });
  }
  return (
    <Janela titulo={l ? 'Editar lançamento' : 'Novo lançamento'} fechar={fechar} acao={gravar}>
      <div className={grelha}>
        <C
          nome="tipo"
          titulo="Tipo · efeito no destinatário"
          opcoes={['Despesa', 'Receita']}
          valor={tipo}
          alterar={(x) => {
            T(x);
            F(false);
          }}
        />
        <label className="grid gap-1 text-xs text-muted-foreground">
          Categoria ou nova categoria
          <input required className={estilo} list="cats" name="categoria" defaultValue={l?.categoria || l?.tipo} />
          <datalist id="cats">
            {t.categorias.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </datalist>
        </label>
        <C
          nome="valor"
          tipo="number"
          titulo="Valor (€)"
          obrigatorio
          min={0.01}
          max={10000000}
          valor={valor || ''}
          alterar={(v) => V(+v)}
        />
        <C
          nome="data"
          tipo="date"
          titulo="Data do lançamento"
          min={s.inicio}
          max={s.fim}
          valor={l?.data || s.fim}
          obrigatorio
        />
        <C
          nome="carro"
          titulo="Viatura"
          valor={l?.carro}
          opcoes={[['', 'Sem matrícula'], ...t.carros.map((c) => c.nome)]}
        />
        <C nome="obs" titulo="Observações no recibo" valor={l?.descricao} />
        <C nome="anexo" titulo="Comprovativo · só nome no teste" tipo="file" />
        {!l && !fin && (
          <C nome="modo" titulo="Distribuição" opcoes={['Igual', 'Percentagem', 'Valor']} alterar={modoSet} />
        )}
      </div>
      {ids.map((id, i) => (
        <div className={barra} key={i}>
          <C
            nome={'p' + i}
            titulo="Destinatário"
            opcoes={opcoes}
            valor={id}
            alterar={(v) => set(ids.map((x, k) => (i === k ? +v : x)))}
          />
          {modo !== 'Igual' && <C nome={'peso' + i} titulo={modo} tipo="number" min={0.01} obrigatorio />}
          {i === ids.length - 1 && i > 0 && (
            <button type="button" className={bt} onClick={() => set(ids.slice(0, -1))}>
              Remover
            </button>
          )}
        </div>
      ))}
      {!l && !fin && (
        <button type="button" className={bt} onClick={() => set([...ids, 0])}>
          + Adicionar destinatário
        </button>
      )}
      {!l && ids.length === 1 && modo !== 'Igual' && (
        <p className="text-xs">Indique a primeira parte e adicione outro destinatário.</p>
      )}
      {tipo === 'Despesa' && ids.length === 1 && (
        <div className="mt-4">
          <C
            nome="fin"
            tipo="check"
            titulo="Financiado?"
            valor={fin}
            alterar={(x) => {
              F(!!x);
              modoSet('Igual');
            }}
          />
        </div>
      )}
      {fin && (
        <div className="mt-3 space-y-3">
          <div className={grelha}>
            <C
              nome="modal"
              titulo="Modalidade"
              opcoes={['Financiamento', 'Adiantamento recuperável', 'Contínuo']}
              valor={modalidade}
              alterar={A}
            />
            {modalidade !== 'Contínuo' && (
              <C
                nome="n"
                titulo="Prestações semanais"
                valor={n}
                tipo="number"
                min={1}
                max={520}
                obrigatorio
                alterar={(x) => N(+x)}
              />
            )}
            {modalidade === 'Financiamento' && (
              <>
                <C
                  nome="met"
                  titulo="Juros semanais sobre o capital"
                  opcoes={['Simples', 'Composto', 'Único']}
                  valor={metodo}
                  alterar={M}
                />
                <C
                  nome="j"
                  tipo="number"
                  max={100}
                  titulo={metodo === 'Único' ? 'Taxa única (%)' : 'Taxa semanal (%)'}
                  valor={j}
                  alterar={(x) => J(+x)}
                />
              </>
            )}
          </div>
          <p className="text-sm text-primary">
            {modalidade === 'Contínuo'
              ? eur(valor) + ' por semana até cancelar'
              : n > 0
                ? 'Primeira prestação ' + eur(prestacao(plano)) + ' · Total ' + eur(totalFin(plano))
                : ''}
          </p>
        </div>
      )}
    </Janela>
  );
}
export default function Lancamentos() {
  useSessao();
  const [ed, E] = useState<Lancamento | null | undefined>(),
    [filtro, F] = useState('Todos'),
    per = usePeriodo();
  const lista = ls
    .filter((l) => per.cabe(l.data) && (filtro === 'Todos' || situacao(l) === filtro))
    .sort((a, b) => b.data.localeCompare(a.data));
  const fechado = (l: Lancamento) => bloqueado(l.pessoaId) || l.data < s.inicio || l.pago;
  const alterar = (l: Lancamento, estado: Lancamento['estado']) =>
    guardar(estado + ' · ' + l.descricao, () => {
      l.estado = estado;
      const f = fs.find((f) => f.id === l.finId);
      if (f) f.estado = estado === 'Rejeitado' ? 'Cancelado' : 'Ativo';
    });
  const estados = ['Todos', 'Pendente', 'Processado', 'Pago', 'Cancelado'];
  const valido = lista.filter((l) => situacao(l) !== 'Cancelado');
  return (
    <>
      <Cabecalho titulo="Lançamentos" sub="Receitas creditam o destinatário. Despesas descontam no extrato.">
        <SemanaChip />
        <button className={principal} disabled={t.fechada} onClick={() => E(null)}>
          Novo lançamento
        </button>
      </Cabecalho>
      <Importar />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {['Pendente', 'Receitas', 'Despesas', 'Pago', 'Cancelado'].map((x) => (
          <Kpi
            key={x}
            rotulo={x}
            valor={
              x === 'Receitas' || x === 'Despesas'
                ? eur(soma(valido, (l) => (l.valor > 0 === (x === 'Receitas') ? Math.abs(l.valor) : 0)))
                : lista.filter((l) => situacao(l) === x).length
            }
          />
        ))}
      </div>
      <div className={barra}>
        {per.filtro}
        <Filtro titulo="Estado" opcoes={estados} valor={filtro} set={F} />
      </div>
      <Caixa titulo="Movimentos · valor original">
        <Tabela cab={['Data', 'Destinatário', 'Categoria', 'Descrição', 'Valor', 'Estado', 'Ações']}>
          {lista.map((l) => (
            <tr key={l.id}>
              <Td>{dataPT(l.data)}</Td>
              <Td>{nome(l.pessoaId)}</Td>
              <Td>
                {l.valor > 0 ? 'Receita' : 'Despesa'} · {l.categoria || l.tipo}
              </Td>
              <Td>
                {l.descricao} {l.finId ? '· Financiado' : ''}
                <small className="block">
                  {l.carro} {l.anexo}
                </small>
              </Td>
              <Td>{eur(l.valor)}</Td>
              <Td>{situacao(l)}</Td>
              <Td>
                {!fechado(l) && l.estado !== 'Rejeitado' && (
                  <div className={barra}>
                    {l.estado === 'Pedido do motorista' ? (
                      <button className={bt} onClick={() => alterar(l, 'Aprovado')}>
                        Aprovar
                      </button>
                    ) : (
                      <button className={bt} onClick={() => E(l)}>
                        Editar
                      </button>
                    )}
                    {!l.pessoaId && (
                      <button
                        className={bt}
                        onClick={() =>
                          guardar('Frota liquidada', () => {
                            l.pago = true;
                          })
                        }
                      >
                        Pago
                      </button>
                    )}
                    <button
                      className={bt}
                      onClick={() =>
                        confirm('Anular e retirar do cálculo, mantendo histórico?') && alterar(l, 'Rejeitado')
                      }
                    >
                      Anular
                    </button>
                  </div>
                )}
              </Td>
            </tr>
          ))}
        </Tabela>
        {!lista.length && <p className="p-4">Sem movimentos neste período.</p>}
      </Caixa>
      <Caixa className="mt-5" titulo="Financiamentos · semana ativa">
        <Tabela
          cab={[
            'Pessoa',
            'Motivo',
            'Capital',
            'Juros',
            'Parcela',
            'Pagas',
            'Total',
            'Por liquidar',
            'Estado',
            'Ações',
          ]}
        >
          {fs.map((f) => (
            <tr key={f.id}>
              <Td>{nome(f.pessoaId)}</Td>
              <Td>
                {f.motivo}
                {f.estado === 'Ativo' && (
                  <details>
                    <summary className="text-primary cursor-pointer">Plano semanal</summary>
                    {Array.from({ length: f.modalidade === 'Contínuo' ? 1 : f.prestacoes - f.pagas }, (_, i) => (
                      <p key={i}>
                        {dataPT(dia(s.fim, 7 * i))} · {eur(prestacao({ ...f, pagas: f.pagas + i }))}
                      </p>
                    ))}
                  </details>
                )}
                <small className="block">
                  {f.modalidade} {f.inicio}
                </small>
              </Td>
              <Td>{eur(f.capital)}</Td>
              <Td>
                {f.jurosPct}% · {f.metodo || 'Único'}
              </Td>
              <Td>{eur(prestacao(f))}</Td>
              <Td>
                {f.pagas}/{f.modalidade === 'Contínuo' ? '∞' : f.prestacoes}
              </Td>
              <Td>{f.modalidade === 'Contínuo' ? '—' : eur(totalFin(f))}</Td>
              <Td>
                {f.modalidade === 'Contínuo' ? '—' : eur(totalFin(f) - r2((totalFin(f) * f.pagas) / f.prestacoes))}
              </Td>
              <Td>{f.estado}</Td>
              <Td>
                {!bloqueado(f.pessoaId) && ['Ativo', 'Pedido'].includes(f.estado) && (
                  <>
                    {f.estado === 'Pedido' && (
                      <button
                        className={bt}
                        onClick={() =>
                          guardar('Financiamento aprovado', () => {
                            f.estado = 'Ativo';
                          })
                        }
                      >
                        Aprovar
                      </button>
                    )}
                    <button
                      className={bt}
                      onClick={() =>
                        confirm('Cancelar prestações futuras?') &&
                        guardar('Plano cancelado', () => {
                          f.estado = 'Cancelado';
                          const l = ls.find((x) => x.finId === f.id);
                          if (l) l.estado = 'Rejeitado';
                        })
                      }
                    >
                      Cancelar
                    </button>
                  </>
                )}
              </Td>
            </tr>
          ))}
        </Tabela>
      </Caixa>
      {ed !== undefined && <Form l={ed} fechar={() => E(undefined)} />}
    </>
  );
}
