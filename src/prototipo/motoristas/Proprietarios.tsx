import { PESSOAS, repasseProprietario, eur } from './dados';
import { Cabecalho, SemanaChip, Kpi, Caixa, Tabela, Td, NotaPlano } from './ui';

export default function Proprietarios() {
  const props = PESSOAS.filter((p) => p.tipo === 'Proprietário');
  const rep = props.map((p) => ({ p, r: repasseProprietario(p) }));
  const total = rep.reduce((a, x) => a + x.r.total, 0);
  const comissao = rep.reduce((a, x) => a + x.r.viaturas.reduce((b, v) => b + v.comissao, 0), 0);

  return (
    <div>
      <Cabecalho
        titulo="Repasses a investidores"
        sub="Repasse semanal do aluguer das viaturas que não são da Vianta, menos a comissão de gestão."
      >
        <SemanaChip />
      </Cabecalho>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kpi rotulo="Investidores" valor={props.length} />
        <Kpi rotulo="Repasse da semana" valor={eur(total)} />
        <Kpi rotulo="Comissão Vianta" valor={eur(comissao)} tom="bom" />
      </div>
      {rep.map(({ p, r }) => (
        <Caixa
          key={p.id}
          className="mt-5"
          titulo={`${p.nome} · comissão ${p.comissaoVianta}%`}
          acao={<span className="text-sm font-semibold">{eur(r.total)}</span>}
        >
          <Tabela
            cab={['Viatura', 'Motorista', 'Aluguer cobrado', 'Comissão', 'IVA adicionado', 'Repasse']}
            alinharDireita={[2, 3, 4]}
          >
            {r.viaturas.map((v) => (
              <tr key={v.id}>
                <Td>{v.viatura}</Td>
                <Td>
                  {v.motorista} · gerou {eur(v.bruto)} {v.bloqueado ? '· Proteção ativa' : ''}
                </Td>
                <Td direita>{eur(v.aluguer)}</Td>
                <Td direita>{eur(v.comissao)}</Td>
                <Td direita>{eur(v.iva)}</Td>
                <Td direita className="font-semibold">
                  {eur(v.repasse)}
                </Td>
              </tr>
            ))}
          </Tabela>
        </Caixa>
      ))}
      <NotaPlano>
        O total inclui os lançamentos e ajustes do proprietário. Consulte o extrato em Pagamentos.
      </NotaPlano>
    </div>
  );
}
