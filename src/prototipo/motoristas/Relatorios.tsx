import { useState } from 'react';
import {
  teste as t,
  SEMANA as s,
  PESSOAS as ps,
  LANCAMENTOS as ls,
  eur,
  soma,
  r2,
  dias,
  renda,
  calcular,
  repasseProprietario,
  dia,
  Equipa,
  pessoa,
  GANHOS,
} from './dados';
import { useSessao, ativos, guardar, arquivos, csv } from './sessao';
import { Cabecalho, Tabela, Td, Caixa, Kpi, SemanaChip } from './ui';
import { Campo as C, Janela, bt, barra, principal, grelha, Filtro, num, str } from './Controlos';
const grid = 'grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4';
export function Rentabilidade() {
  useSessao();
  const [n, N] = useState('4'),
    [tipo, T] = useState('Todas');
  const semanas = [
    {
      carros: t.carros,
      vinculos: t.vinculos,
      mov: ls.filter((l) => l.data >= s.inicio),
      linhas: ativos().map(calcular),
      inicio: s.inicio,
      fim: s.fim,
      atividade: t.atividade,
    },
    ...arquivos,
  ].slice(0, +n);
  const lista = t.carros
    .map((c) => {
      const partes = semanas.flatMap((w) => {
        const carro = w.carros.find((x) => x.nome === c.nome);
        if (!carro) return [];
        const vinculos = w.vinculos.filter(
          (v) => v.carro === c.nome && v.inicio <= w.fim && (!v.fim || v.fim >= w.inicio),
        );
        const drivers = w.linhas.filter((l) => vinculos.some((v) => v.pessoaId === l.pessoa.id));
        const parcela = (id: number) => {
          const cont = w.vinculos.filter(
            (v) => v.pessoaId === id && v.inicio <= w.fim && (!v.fim || v.fim >= w.inicio),
          );
          const diasV = (v: (typeof cont)[number]) =>
            1 +
            (Date.parse(!v.fim || v.fim > w.fim ? w.fim : v.fim) -
              Date.parse(v.inicio < w.inicio ? w.inicio : v.inicio)) /
              86400000;
          return (
            soma(
              cont.filter((x) => x.carro === c.nome),
              diasV,
            ) / soma(cont, diasV)
          );
        };
        const gerado = soma(drivers, (l) => l.bruto * parcela(l.pessoa.id));
        const taxas = soma(
          drivers,
          (l) =>
            soma(
              l.descontos.filter((d) => d.rotulo === 'Taxa admin'),
              (d) => d.valor,
            ) * parcela(l.pessoa.id),
        );
        const aluguel = soma(drivers, (l) =>
          soma(
            l.descontos.filter((d) => d.rotulo === 'Aluguer · ' + c.nome),
            (d) => d.valor,
          ),
        );
        const dono = w.linhas.find((x) => x.pessoa.id === carro.dono);
        const repasse = dono
          ? soma(
              dono.ganhos.filter((g) => g.rotulo.startsWith(c.nome + ' · ')),
              (x) => x.valor,
            ) -
            soma(
              dono.descontos.filter((d) => d.rotulo === 'Comissão · ' + c.nome),
              (d) => d.valor,
            )
          : 0;
        const mov = w.mov.filter((l) => !l.pessoaId && l.carro === c.nome && l.estado === 'Aprovado');
        const custo = r2(carro.seguro + carro.manutencao - soma(mov, (l) => l.valor));
        return [
          {
            gerado,
            taxas,
            aluguel,
            repasse,
            custo,
            margem: r2(aluguel + taxas - repasse - custo),
            nomes: drivers.map((l) => l.pessoa.nome),
            slot: drivers.some((l) => l.pessoa.tipo === 'Slot'),
            detalhe:
              w.fim +
              ' · Seguro ' +
              eur(carro.seguro) +
              ' · Manutenção ' +
              eur(carro.manutencao) +
              ' ' +
              mov.map((m) => m.descricao + ' ' + eur(m.valor)).join(' · '),
          },
        ];
      });
      return {
        c,
        partes,
        nomes: [...new Set(partes.flatMap((x) => x.nomes))].join(', '),
        slot: partes.some((x) => x.slot),
        gerado: soma(partes, (x) => x.gerado),
        taxas: soma(partes, (x) => x.taxas),
        renda: soma(partes, (x) => x.aluguel),
        repasse: soma(partes, (x) => x.repasse),
        custo: soma(partes, (x) => x.custo),
        margem: soma(partes, (x) => x.margem),
      };
    })
    .filter(
      (x) =>
        tipo === 'Todas' || (tipo === 'Margem negativa' ? x.margem < 0 : tipo === 'Slot' ? x.slot : x.renda > 0),
    );
  const margem = soma(lista, (x) => x.margem);
  return (
    <>
      <Cabecalho
        titulo="Rentabilidade por viatura"
        sub="Rendas + taxas − repasses sem IVA − custos da frota. Em trocas de carro, ganhos e taxas são repartidos pelos dias de vínculo."
      >
        <SemanaChip />
      </Cabecalho>
      <div className={barra}>
        Últimas <Filtro titulo="Semanas" opcoes={['1', '4', '8', '12']} valor={n} set={N} /> semanas ·{' '}
        {semanas.length} disponíveis{' '}
        <Filtro titulo="Viaturas" opcoes={['Todas', 'Alugadas', 'Slot', 'Margem negativa']} valor={tipo} set={T} />
      </div>
      <div className={grid}>
        <Kpi rotulo="Margem da frota" valor={eur(margem)} />
        <Kpi rotulo="Receita dos motoristas" valor={eur(soma(lista, (x) => x.gerado))} />
        <Kpi rotulo="Repasses base" valor={eur(soma(lista, (x) => x.repasse))} />
        <Kpi
          rotulo="Margem por viatura / semana"
          valor={eur(
            margem /
              Math.max(
                1,
                soma(lista, (x) => x.partes.length),
              ),
          )}
        />
      </div>
      <Caixa titulo="Margem operacional · abra a matrícula para ver custos">
        <Tabela
          cab={[
            'Viatura',
            'Tipo',
            'Motoristas',
            'Km atuais',
            'Receita',
            'Renda',
            'Taxas',
            'Repasse',
            'Custos',
            'Margem',
            'Por semana',
          ]}
        >
          {lista.map((x) => (
            <tr key={x.c.nome}>
              <Td>
                <details>
                  <summary className="cursor-pointer text-primary">{x.c.nome}</summary>
                  {x.partes.map((y) => (
                    <p key={y.detalhe}>{y.detalhe}</p>
                  ))}
                </details>
              </Td>
              <Td>{x.slot ? 'Slot' : x.c.dono ? 'Proprietário' : 'Frota'}</Td>
              <Td>{x.nomes}</Td>
              <Td>{x.c.km || '—'}</Td>
              {[
                x.gerado,
                x.renda,
                x.taxas,
                x.repasse,
                x.custo,
                x.margem,
                x.margem / Math.max(1, x.partes.length),
              ].map((v, i) => (
                <Td key={i} direita className={v < 0 ? 'text-red-400' : ''}>
                  {eur(v)}
                </Td>
              ))}
            </tr>
          ))}
        </Tabela>
      </Caixa>
    </>
  );
}
export function EquipaTeste() {
  useSessao();
  const [ed, E] = useState<number>();
  const e = t.equipa[ed];
  const total = (x: Equipa) => r2(x.base + x.fechos * x.comissao + x.bonus);
  const consumos = (i: number) => t.consumos.filter((c) => c.destino === 'c' + i);
  return (
    <>
      <Cabecalho
        titulo="Colaboradores e remunerações"
        sub="Simulação semanal. Introduza fechos, comissão unitária e bónus aprovados. Os consumos internos ficam separados."
      >
        <SemanaChip />
        <button className={principal} disabled={t.fechada} onClick={() => E(-1)}>
          Novo colaborador
        </button>
      </Cabecalho>
      <div className={grid}>
        <Kpi rotulo="Remunerações" valor={eur(soma(t.equipa, total))} />
        <Kpi rotulo="Comissões de fecho" valor={eur(soma(t.equipa, (x) => x.fechos * x.comissao))} />
        <Kpi rotulo="Bónus" valor={eur(soma(t.equipa, (x) => x.bonus))} />
        <Kpi
          rotulo="Consumo interno"
          valor={eur(
            soma(
              t.consumos.filter((x) => x.destino.startsWith('c')),
              (x) => x.valor,
            ),
          )}
        />
      </div>
      <Caixa titulo="Equipa">
        <Tabela cab={['Colaborador', 'Tipo', 'Base', 'Fechos', 'Comissão', 'Bónus', 'Total', 'Consumos', '']}>
          {t.equipa.map((x, i) => (
            <tr key={i}>
              <Td>{x.nome}</Td>
              <Td>{x.tipo}</Td>
              <Td>{eur(x.base)}</Td>
              <Td>{x.fechos}</Td>
              <Td>{eur(x.fechos * x.comissao)}</Td>
              <Td>{eur(x.bonus)}</Td>
              <Td>{eur(total(x))}</Td>
              <Td>
                <details>
                  <summary>{eur(soma(consumos(i), (x) => x.valor))}</summary>
                  {consumos(i).map((c) => (
                    <p key={c.referencia}>
                      {c.data} · {c.fonte} · {eur(c.valor)}
                    </p>
                  ))}
                </details>
              </Td>
              <Td>
                <button className={bt} disabled={t.fechada} onClick={() => E(i)}>
                  Editar
                </button>
              </Td>
            </tr>
          ))}
        </Tabela>
      </Caixa>
      {ed !== undefined && (
        <Janela
          titulo="Ficha e remuneração"
          fechar={() => E(undefined)}
          acao={(f) => {
            const x = {
              nome: str(f, 'nome'),
              tipo: str(f, 'tipo'),
              morada: str(f, 'morada'),
              banco: str(f, 'banco'),
              prio: str(f, 'prio'),
              energia: str(f, 'energia'),
              via: str(f, 'via'),
              base: num(f, 'base'),
              fechos: num(f, 'fechos'),
              comissao: num(f, 'comissao'),
              bonus: num(f, 'bonus'),
            };
            if (
              !Number.isInteger(x.fechos) ||
              !x.nome ||
              t.equipa.some((y, i) => i !== ed && ['prio', 'energia', 'via'].some((k) => x[k] && x[k] === y[k]))
            )
              throw Error('Verifique nome, número de fechos e cartões duplicados.');
            guardar('Remuneração · ' + x.nome, () => {
              if (e) t.equipa[ed] = x;
              else t.equipa.push(x);
            });
          }}
        >
          <div className={grelha}>
            <C nome="tipo" titulo="Tipo" valor={e?.tipo} opcoes={['Interno', 'Externo']} />
            {Object.entries({
              nome: 'Nome',
              morada: 'Morada',
              banco: 'Referência bancária fictícia',
              prio: 'Cartão PRIO',
              energia: 'Cartão PRIO.E',
              via: 'Via Verde',
              base: 'Base semanal €',
              fechos: 'N.º de fechos',
              comissao: 'Comissão por fecho €',
              bonus: 'Bónus €',
            }).map(([k, v]) => (
              <C
                nome={k}
                key={k}
                titulo={v}
                valor={e?.[k]}
                tipo={['base', 'fechos', 'comissao', 'bonus'].includes(k) ? 'number' : 'text'}
              />
            ))}
          </div>
        </Janela>
      )}
    </>
  );
}
export function Desempenho() {
  useSessao();
  const [sem, S] = useState(s.inicio),
    [d, D] = useState('Consolidado'),
    [plat, P] = useState('Todas'),
    [ed, E] = useState(false);
  const semanas = [{ inicio: s.inicio, atividade: t.atividade }, ...arquivos],
    idx = semanas.findIndex((x) => x.inicio === sem);
  const de = (i: number) =>
    semanas[i]?.atividade.filter(
      (x) =>
        (plat === 'Todas' || x.fonte === plat) &&
        (d === 'Consolidado' || x.data === dia(semanas[i].inicio, +d.slice(-1) - 1)),
    ) || [];
  const a = de(idx),
    antes = de(idx + 1),
    total = soma(a, (x) => x.valor),
    viagens = soma(a, (x) => x.viagens);
  const ranking = [...new Set(a.map((x) => x.id))]
    .map((id) => {
      const b = a.filter((x) => x.id === id);
      return {
        nome: pessoa(id).nome,
        valor: soma(b, (x) => x.valor),
        km: soma(b, (x) => x.km),
        horas: soma(b, (x) => x.horas),
        viagens: soma(b, (x) => x.viagens),
        nota: soma(b, (x) => x.avaliacao * x.viagens) / soma(b, (x) => x.viagens),
      };
    })
    .sort((a, b) => b.valor - a.valor);
  const pico = [...new Set(a.map((x) => x.hora))].sort(
    (x, y) =>
      soma(
        a.filter((b) => b.hora === y),
        (b) => b.viagens,
      ) -
      soma(
        a.filter((b) => b.hora === x),
        (b) => b.viagens,
      ),
  )[0];
  return (
    <>
      <Cabecalho
        titulo="Desempenho dos motoristas"
        sub="Exemplos fictícios de atividade independentes dos pagamentos. Cada linha corresponde a um intervalo de atividade."
      >
        <button className={principal} disabled={t.fechada || idx !== 0} onClick={() => E(true)}>
          Adicionar atividade
        </button>
      </Cabecalho>
      <div className={barra}>
        <Filtro titulo="Semana iniciada em" opcoes={semanas.map((x) => x.inicio)} set={S} valor={sem} />
        <Filtro
          titulo="Dia"
          opcoes={['Consolidado', ...Array.from({ length: 7 }, (_, i) => 'Dia ' + (i + 1))]}
          set={D}
          valor={d}
        />
        <Filtro titulo="Plataforma" opcoes={['Todas', 'Uber', 'Bolt', 'Pop']} valor={plat} set={P} />
        <button
          className={bt}
          onClick={() =>
            csv('desempenho', [
              ['Nome', 'Bruto', 'Km', 'Horas', 'Viagens', 'Avaliação'],
              ...ranking.map((x) => Object.values(x)),
            ])
          }
        >
          Exportar
        </button>
      </div>
      <div className={grid}>
        <Kpi
          rotulo="Faturação"
          valor={eur(total)}
          detalhe={antes.length ? 'Anterior ' + eur(soma(antes, (x) => x.valor)) : 'Sem comparação'}
        />
        <Kpi rotulo="Viagens" valor={viagens} detalhe={eur(total / (viagens || 1)) + ' por viagem'} />
        <Kpi rotulo="Motoristas ativos" valor={ranking.length} detalhe={soma(a, (x) => x.horas) + ' h online'} />
        <Kpi
          rotulo="Pico de viagens"
          valor={pico === undefined ? '—' : pico + 'h'}
          detalhe={
            a.length && d === 'Consolidado'
              ? 'Projeção 7 dias ' + eur((total * 7) / new Set(a.map((x) => x.data)).size)
              : ''
          }
        />
      </div>
      <div className={grid}>
        {['Uber', 'Bolt', 'Pop'].map((f) => {
          const b = a.filter((x) => x.fonte === f);
          return (
            <Kpi
              key={f}
              rotulo={f}
              valor={eur(soma(b, (x) => x.valor))}
              detalhe={soma(b, (x) => x.viagens) + ' viagens · ' + soma(b, (x) => x.horas) + ' h'}
            />
          );
        })}
      </div>
      <Caixa titulo="Ranking por faturação">
        <Tabela cab={['Motorista', 'Bruto', 'Viagens', 'Km', 'Horas', 'Por hora', 'Avaliação']}>
          {ranking.map((x, i) => (
            <tr key={i}>
              {[x.nome, eur(x.valor), x.viagens, x.km, x.horas, eur(x.valor / x.horas), x.nota.toFixed(2)].map(
                (v, i) => (
                  <Td key={i}>{v}</Td>
                ),
              )}
            </tr>
          ))}
        </Tabela>
        {!a.length && <p className="p-5">Sem atividade registada. Adicione um intervalo para testar o ranking.</p>}
      </Caixa>
      {ed && (
        <Janela
          titulo="Atividade de teste"
          fechar={() => E(false)}
          acao={(f) => {
            const x = {
              id: num(f, 'id'),
              fonte: str(f, 'fonte'),
              data: str(f, 'data'),
              hora: num(f, 'hora'),
              horas: num(f, 'horas'),
              km: num(f, 'km'),
              viagens: num(f, 'viagens'),
              avaliacao: num(f, 'avaliacao'),
              valor: num(f, 'valor'),
            };
            if (!Number.isInteger(x.viagens) || !Number.isInteger(x.hora))
              throw Error('Indique hora e viagens inteiras.');
            guardar('Atividade', () => t.atividade.push(x));
          }}
        >
          <div className={grelha}>
            <C
              nome="id"
              titulo="Motorista"
              opcoes={ativos()
                .filter((x) => x.tipo !== 'Proprietário')
                .map((x) => [x.id, x.nome])}
            />
            <C nome="fonte" titulo="Plataforma" opcoes={['Uber', 'Bolt', 'Pop']} />
            <C nome="data" tipo="date" titulo="Dia" min={s.inicio} max={s.fim} valor={s.inicio} obrigatorio />
            {Object.entries({
              hora: 'Hora inicial',
              horas: 'Horas online',
              km: 'Km',
              viagens: 'Viagens',
              avaliacao: 'Avaliação / 5',
              valor: 'Bruto €',
            }).map(([k, v]) => (
              <C
                key={k}
                nome={k}
                titulo={v}
                tipo="number"
                obrigatorio
                min={k === 'viagens' ? 1 : k === 'horas' ? 0.01 : 0}
                max={{ hora: 23, horas: 24, avaliacao: 5 }[k]}
              />
            ))}
          </div>
        </Janela>
      )}
    </>
  );
}
