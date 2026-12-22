import { useState } from 'react';
import {
  teste as t,
  SEMANA as s,
  PESSOAS as ps,
  Pessoa,
  Carro,
  Vinculo,
  pessoa,
  eur,
  dia,
  dias,
  renda,
  calcular,
} from './dados';
import { Janela, Campo as C, bt, barra, principal, grelha, Filtro, estilo, num, str } from './Controlos';
import { useSessao, ativos, estado, guardar, bloqueado } from './sessao';
import { Cabecalho, Tabela, Td, Caixa, SemanaChip } from './ui';
const pad = t.padrao;
const donos = () =>
  [['0', 'Vianta'], ...ps.filter((x) => x.tipo === 'Proprietário').map((x) => [x.id, x.nome])] as [
    string | number,
    string,
  ][];
export function EditarPessoa({ p, fechar }: { p?: Pessoa; fechar: () => void }) {
  const [tipo, T] = useState<string>(p?.tipo || 'Aluguer'),
    r = p?.regras;
  const dono = tipo === 'Proprietário';
  const campos = {
    ivaPct: ['IVA das plataformas %', pad.iva],
    irsPct: ['Retenção IRS %', pad.irs],
    ivaFaturaPct: ['IVA da fatura pago pela empresa %', 0],
    ivaTaxa: ['IVA sobre taxa %', r?.ivaSobreTaxa ? 23 : pad.ivaTaxa],
    acrescimoCartoes: ['Acréscimo PRIO %', pad.cartoes],
    seguro: ['Seguro €', 0],
    banco: ['Custo bancário €', pad.banco],
    fixa: ['Despesa fixa €', pad.fixa],
    caixa: ['Fundo semanal €', 0],
    absorcao: ['Percentagem absorvida', 100],
  };
  const custos = ['Combustível', 'Energia', 'Portagens', 'Seguro', 'Banco'];
  function save(f: FormData) {
    const nome = str(f, 'nome'),
      id = p?.id || t.sequencia;
    if (!nome) throw Error('Indique um nome.');
    const linha = str(f, 'linha');
    const novo: Pessoa = {
      ...p,
      id,
      tipo: tipo as Pessoa['tipo'],
      nome,
      estado: str(f, 'estado') as Pessoa['estado'],
      email: str(f, 'email'),
      nif: str(f, 'nif'),
      iban: str(f, 'iban'),
      telefone: str(f, 'telefone'),
      morada: str(f, 'morada'),
      turno: str(f, 'turno'),
      perfil: str(f, 'perfil'),
      desde: str(f, 'desde'),
      documentos: p?.documentos || [],
      caucao: num(f, 'caucao'),
      reserva: num(f, 'reserva'),
      donoId: num(f, 'dono'),
      idUber: str(f, 'idUber'),
      idBolt: str(f, 'idBolt'),
      cartaoPrio: str(f, 'cartaoPrio'),
      identificadorViaVerde: str(f, 'identificadorViaVerde'),
      linhas: dono ? [] : tipo === 'Só Turismo' ? ['Turismo'] : linha === 'Ambos' ? ['TVDE', 'Turismo'] : ['TVDE'],
      ivaDono: num(f, 'ivaDono'),
      proteger: f.has('proteger'),
      comissaoVianta: num(f, 'comissao'),
      regras: {
        ...r,
        aluguer: r?.aluguer || 0,
        ivaPct: 0,
        irsPct: 0,
        acrescimoCartoes: 0,
        ivaSobreTaxa: num(f, 'ivaTaxa') > 0,
        ...Object.fromEntries(Object.keys(campos).map((k) => [k, num(f, k)])),
        taxaAdmin: { modo: str(f, 'modo') === 'Percentagem' ? 'pct' : 'fixa', valor: num(f, 'taxa') },
        baseFiscal: str(f, 'baseFiscal') === 'bruto' ? 'bruto' : str(f, 'baseFiscal') === 'liquido' ? 'liquido' : 'plataformas',
        mensal: f.has('mensal'),
        incluiGorjetas: f.has('gorjetas'),
        incluiPortagens: f.has('portagens'),
        absorve: custos.filter((k) => f.has(k)),
      },
    };
    if (novo.regras.taxaAdmin.modo === 'pct' && novo.regras.taxaAdmin.valor > 100)
      throw Error('Taxa superior a 100%.');
    if (
      p &&
      t.carros.some(
        (c) => c.dono && bloqueado(c.dono) && t.vinculos.some((v) => v.carro === c.nome && v.pessoaId === p.id),
      )
    )
      throw Error('O proprietário já foi liquidado.');
    if (p && novo.estado !== 'Ativo' && p.estado === 'Ativo' && calcular(p).aPagar)
      throw Error('Resolva o extrato antes de inativar a ficha.');
    guardar(nome + ' · ' + (p ? 'Taxas anteriores ' + JSON.stringify(p.regras) : 'Nova ficha'), () => {
      if (p) Object.assign(p, novo);
      else {
        ps.push(novo);
        t.sequencia++;
      }
    });
  }
  return (
    <Janela titulo={p ? 'Editar ficha' : 'Nova pessoa'} fechar={fechar} acao={save}>
      <div className={grelha}>
        <C nome="nome" titulo="Nome" obrigatorio valor={p?.nome} />
        {!p && (
          <C nome="tipo" titulo="Tipo" opcoes={['Aluguer', 'Slot', 'Só Turismo', 'Proprietário']} alterar={T} />
        )}
        <C
          nome="estado"
          titulo="Estado"
          opcoes={['Ativo', 'Pendente', 'Em avaliação', 'Inativo', 'Rejeitado', 'Cancelado']}
          valor={p?.estado}
        />
        <C nome="desde" tipo="date" titulo="Desde" valor={p?.desde || s.inicio} obrigatorio />
        {Object.entries({
          email: 'Email',
          telefone: 'Telefone',
          morada: 'Morada',
          nif: 'NIF fictício',
          iban: 'IBAN fictício',
        }).map(([k, v]) => (
          <C nome={k} titulo={v} key={k} valor={p?.[k]} />
        ))}
        {dono ? (
          <>
            <C nome="perfil" titulo="Perfil" opcoes={['Empresa', 'Particular']} valor={p?.perfil} />
            <C nome="comissao" titulo="Comissão Vianta %" tipo="number" max={100} valor={p?.comissaoVianta} />
            <C nome="ivaDono" titulo="IVA adicionado ao repasse %" tipo="number" max={100} valor={p?.ivaDono} />
            <C
              nome="proteger"
              tipo="check"
              titulo="Bloquear renda sem faturação suficiente"
              valor={p?.proteger ?? pad.proteger}
            />
          </>
        ) : (
          <>
            <C
              nome="linha"
              titulo="Atividade"
              opcoes={tipo === 'Só Turismo' ? ['Turismo'] : ['TVDE', 'Ambos']}
              valor={p?.linhas.length === 2 ? 'Ambos' : undefined}
            />
            <C nome="turno" titulo="Turno" opcoes={['Ambos', 'Diurno', 'Noturno']} valor={p?.turno} />
            <C nome="dono" titulo="Proprietário associado" opcoes={donos()} valor={p?.donoId} />
            <C nome="caucao" tipo="number" titulo="Caução €" valor={p?.caucao} />
            <C nome="reserva" tipo="number" titulo="Caixa acumulada €" valor={p?.reserva} />
            {Object.entries({
              idUber: 'ID Uber',
              idBolt: 'ID Bolt',
              cartaoPrio: 'PRIO / PRIO.E',
              identificadorViaVerde: 'Via Verde',
            }).map(([k, v]) => (
              <C nome={k} titulo={v} key={k} valor={p?.[k]} />
            ))}
            {tipo !== 'Só Turismo' && (
              <>
                <h3 className="sm:col-span-2 font-semibold mt-3">
                  Regras da semana · renda em Veículos e vínculos
                </h3>
                <C
                  nome="modo"
                  titulo="Taxa administrativa"
                  opcoes={['Fixa', 'Percentagem']}
                  valor={r?.taxaAdmin.modo === 'pct' ? 'Percentagem' : 'Fixa'}
                />
                <C
                  key={tipo}
                  nome="taxa"
                  titulo="Valor ou percentagem"
                  tipo="number"
                  valor={r?.taxaAdmin.valor ?? (tipo === 'Slot' ? pad.taxa : 0)}
                />
                <C nome="baseFiscal" titulo="Base de IRS e IVA da fatura"
                  valor={r ? r.baseFiscal ?? 'plataformas' : 'liquido'}
                  opcoes={[['liquido', 'Líquido após despesas e acertos, antes de IRS e IVA da fatura'],
                    ['bruto', 'Bruto das plataformas'], ['plataformas', 'Base ajustada das plataformas']]} />
                {Object.entries(campos).map(([k, [v, d]]) => (
                  <C
                    key={k}
                    nome={k}
                    titulo={String(v)}
                    tipo="number"
                    max={String(v).includes('%') || k === 'absorcao' ? 100 : undefined}
                    valor={r?.[k] ?? d}
                  />
                ))}
                <C
                  nome="mensal"
                  tipo="check"
                  valor={r?.mensal}
                  titulo="Taxa no primeiro início de semana do mês"
                />
                <C nome="gorjetas" tipo="check" valor={r?.incluiGorjetas} titulo="Incluir gorjetas na base" />
                <C nome="portagens" tipo="check" valor={r?.incluiPortagens} titulo="Incluir portagens na base" />
                <h3 className="sm:col-span-2">Despesas absorvidas pela taxa</h3>
                {custos.map((k) => (
                  <C key={k} nome={k} tipo="check" titulo={k} valor={r?.absorve?.includes(k)} />
                ))}
              </>
            )}
          </>
        )}
      </div>
    </Janela>
  );
}
export function conflito(v: Vinculo, max: number, lista: Vinculo[]) {
  const outros = lista.filter((x) => x.id !== v.id && x.carro === v.carro);
  return [v.inicio, ...outros.map((x) => x.inicio)]
    .filter((d) => d >= v.inicio && (!v.fim || d <= v.fim))
    .some((d) => {
      const em = outros.filter((x) => x.inicio <= d && (!x.fim || x.fim >= d));
      return (max > 0 && em.length >= max) || em.some((x) => x.pessoaId === v.pessoaId);
    });
}
export default function Viaturas() {
  useSessao();
  const [car, Ca] = useState<Carro | null | undefined>(),
    [v, V] = useState<Partial<Vinculo>>();
  const emUso = (nome: string) => t.vinculos.filter((x) => x.carro === nome && dias(x));
  const lock = (c: Carro) => bloqueado(c.dono) || emUso(c.nome).some((v) => bloqueado(v.pessoaId));
  return (
    <>
      <Cabecalho
        titulo="Veículos e vínculos"
        sub="A entrega e o primeiro dia cobrado são independentes. O último dia é incluído na renda."
      >
        <SemanaChip />
        <button className={principal} disabled={t.fechada} onClick={() => Ca(null)}>
          Nova viatura
        </button>
      </Cabecalho>
      <Caixa titulo="Viaturas de teste">
        <Tabela
          cab={['Matrícula e modelo', 'Proprietário', 'Motoristas da semana', 'Estado', 'Km', 'Seguro', 'Ações']}
        >
          {t.carros.map((c) => (
            <tr key={c.nome}>
              <Td>
                {c.nome}
                <small className="block">{c.alertas}</small>
              </Td>
              <Td>
                {c.dono
                  ? pessoa(c.dono).nome
                  : emUso(c.nome).some((x) => pessoa(x.pessoaId).tipo === 'Slot')
                    ? 'Slot'
                    : 'Vianta'}
              </Td>
              <Td>
                {emUso(c.nome)
                  .map((v) => pessoa(v.pessoaId).nome)
                  .join(', ')}
              </Td>
              <Td>{emUso(c.nome).length ? 'Atribuído' : c.estado}</Td>
              <Td>{c.km}</Td>
              <Td>
                {c.apolice} {c.vencimento}
              </Td>
              <Td>
                <button className={bt} disabled={lock(c)} onClick={() => Ca(c)}>
                  Ficha
                </button>{' '}
                <button className={bt} disabled={lock(c)} onClick={() => V({ carro: c.nome })}>
                  Atribuir
                </button>
              </Td>
            </tr>
          ))}
        </Tabela>
      </Caixa>
      <Caixa className="mt-4" titulo="Histórico de atribuições">
        <Tabela cab={['Viatura', 'Motorista', 'Entrega', 'Início', 'Fim', 'Devolução', 'Dias', 'Renda', '']}>
          {t.vinculos.map((x) => (
            <tr key={x.id}>
              {[
                x.carro,
                pessoa(x.pessoaId).nome,
                x.entrega,
                x.inicio,
                x.fim || '—',
                x.devolucao || '—',
                dias(x),
                eur(renda(x)),
              ].map((val, i) => (
                <Td key={i}>{val}</Td>
              ))}
              <Td>
                <button
                  className={bt}
                  disabled={bloqueado(x.pessoaId) || lock(t.carros.find((c) => c.nome === x.carro))}
                  onClick={() => V(x)}
                >
                  Editar vínculo
                </button>
              </Td>
            </tr>
          ))}
        </Tabela>
      </Caixa>
      {car !== undefined && (
        <Janela
          titulo="Ficha de viatura"
          fechar={() => Ca(undefined)}
          acao={(f) => {
            const nome = car?.nome || str(f, 'nome'),
              dono = num(f, 'dono'),
              max = num(f, 'max');
            if (
              !nome ||
              (!car && t.carros.some((c) => c.nome.toLowerCase() === nome.toLowerCase())) ||
              bloqueado(dono) ||
              !Number.isInteger(max) ||
              t.vinculos.some((x) => x.carro === nome && conflito(x, max, t.vinculos))
            )
              throw Error('Verifique matrícula, proprietário e limite de motoristas.');
            const novo = {
              nome,
              dono,
              max,
              estado: str(f, 'estado'),
              km: num(f, 'km'),
              seguro: num(f, 'seguro'),
              manutencao: num(f, 'manutencao'),
              apolice: str(f, 'apolice'),
              vencimento: str(f, 'vencimento'),
              alertas: str(f, 'alertas'),
              documentos: str(f, 'documentos'),
            };
            guardar(nome, () => {
              if (car) Object.assign(car, novo);
              else t.carros.push(novo);
              for (const p of ps.filter((p) => p.tipo === 'Proprietário'))
                p.viaturasProprias = t.carros.filter((c) => c.dono === p.id).map((c) => c.nome);
            });
          }}
        >
          <div className={grelha}>
            {!car && <C nome="nome" titulo="Matrícula · marca e modelo" obrigatorio />}
            <C nome="dono" titulo="Proprietário" opcoes={donos()} valor={car?.dono} />
            <C
              nome="estado"
              titulo="Estado sem atribuição"
              opcoes={['Disponível', 'Manutenção', 'Inativo']}
              valor={car?.estado}
            />
            <C nome="max" titulo="Máximo simultâneo (0 ilimitado)" tipo="number" valor={car?.max ?? 1} />
            {Object.entries({
              km: 'Quilometragem',
              seguro: 'Custo de seguro semanal €',
              manutencao: 'Manutenção da semana €',
              apolice: 'Apólice',
              vencimento: 'Data do pagamento',
              alertas: 'Alertas',
              documentos: 'Documentos · referências',
            }).map(([k, titulo]) => (
              <C
                key={k}
                nome={k}
                titulo={titulo}
                tipo={k === 'vencimento' ? 'date' : ['km', 'seguro', 'manutencao'].includes(k) ? 'number' : 'text'}
                valor={car?.[k]}
              />
            ))}
          </div>
        </Janela>
      )}
      {v && (
        <Janela
          titulo={'Atribuição · ' + v.carro}
          fechar={() => V(undefined)}
          acao={(f) => {
            const novo = {
              id: v.id || t.sequencia,
              carro: v.carro,
              pessoaId: num(f, 'id'),
              inicio: str(f, 'inicio'),
              fim: str(f, 'fim'),
              entrega: str(f, 'entrega'),
              devolucao: str(f, 'devolucao'),
              renda: num(f, 'renda'),
            };
            if (
              !novo.pessoaId ||
              bloqueado(novo.pessoaId) ||
              novo.inicio < novo.entrega ||
              (novo.fim && novo.fim < novo.inicio) ||
              (novo.devolucao && (!novo.fim || novo.devolucao < novo.entrega)) ||
              conflito(novo, t.carros.find((c) => c.nome === v.carro).max, t.vinculos)
            )
              throw Error('Verifique datas, limite simultâneo e pagamentos já liquidados.');
            guardar('Vínculo ' + v.carro, () => {
              if (v.id) Object.assign(v, novo);
              else {
                t.vinculos.push(novo);
                t.sequencia++;
              }
              for (const p of ps.filter((p) => p.tipo !== 'Proprietário')) {
                const x = t.vinculos.filter((x) => x.pessoaId === p.id && dias(x)).at(-1);
                p.viatura = x?.carro;
                p.regras = { ...p.regras, aluguer: x?.renda || 0 };
              }
            });
          }}
        >
          <div className={grelha}>
            <C
              nome="id"
              titulo="Motorista"
              opcoes={ativos()
                .filter((p) => p.tipo !== 'Proprietário')
                .map((p) => [p.id, p.nome])}
              valor={v.pessoaId}
            />
            <C nome="renda" tipo="number" titulo="Renda semanal €" valor={v.renda ?? pad.renda} obrigatorio />
            {Object.entries({
              entrega: 'Entrega',
              inicio: 'Início da cobrança',
              fim: 'Último dia cobrado',
              devolucao: 'Devolução',
            }).map(([k, titulo]) => (
              <C
                key={k}
                nome={k}
                tipo="date"
                titulo={titulo}
                obrigatorio={['inicio', 'entrega'].includes(k)}
                valor={v[k] ?? (k === 'entrega' ? s.inicio : k === 'inicio' ? dia(s.inicio, 1) : '')}
              />
            ))}
          </div>
        </Janela>
      )}
    </>
  );
}
