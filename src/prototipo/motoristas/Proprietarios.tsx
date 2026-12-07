import { PESSOAS, repasseProprietario, eur } from './dados';
import { Cabecalho, SemanaChip, Kpi, Caixa, Tabela, Td, NotaPlano } from './ui';

export default function Proprietarios() {
  const props = PESSOAS.filter((p) => p.tipo === 'Proprietário');
  const rep = props.map((p) => ({ p, r: repasseProprietario(p) }));
  const total = rep.reduce((a, x) => a + x.r.total, 0);
  const comissao = rep.reduce((a, x) => a + x.r.viaturas.reduce((b, v) => b + v.comissao, 0), 0);

  return (
    <div>
      <Cabecalho titulo="Proprietários (investidores)" sub="Repasse semanal do aluguer das viaturas que não são da Vianta, menos a comissão de gestão.">
        <SemanaChip />
      </Cabecalho>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kpi rotulo="Proprietários" valor={props.length} />
        <Kpi rotulo="Repasse da semana" valor={eur(total)} />
        <Kpi rotulo="Comissão Vianta" valor={eur(comissao)} tom="bom" />
      </div>
      {rep.map(({ p, r }) => (
        <Caixa key={p.id} className="mt-5" titulo={`${p.nome} · comissão ${p.comissaoVianta}%`} acao={<span className="text-sm font-semibold">{eur(r.total)}</span>}>
          <Tabela cab={['Viatura', 'Motorista', 'Aluguer cobrado', 'Comissão', 'Repasse']} alinharDireita={[2, 3, 4]}>
            {r.viaturas.map((v) => (
              <tr key={v.viatura}>
                <Td>{v.viatura}</Td>
                <Td>{v.motorista}</Td>
                <Td direita>{eur(v.aluguer)}</Td>
                <Td direita>{eur(v.comissao)}</Td>
                <Td direita className="font-semibold">{eur(v.repasse)}</Td>
              </tr>
            ))}
          </Tabela>
        </Caixa>
      ))}
      <NotaPlano>
        Por decidir: descontar ao proprietário manutenções/seguros da viatura, semanas sem motorista (viatura parada), e se o repasse é semanal ou mensal.
        Liga à área Investidores (Operações) e à comissão de venda que já existe no dashboard.
      </NotaPlano>
    </div>
  );
}
