import { TURISMO, pessoa, eur, dataPT } from './dados';
import { Cabecalho, SemanaChip, Kpi, Caixa, Tabela, Td, Etiqueta, tomTipo, NotaPlano } from './ui';

export default function Turismo() {
  const receita = TURISMO.reduce((a, t) => a + t.preco, 0);
  const payout = TURISMO.reduce((a, t) => a + t.payout, 0);
  const manual = TURISMO.filter((t) => t.regraPayout === 'Manual').length;
  return (
    <div>
      <Cabecalho titulo="Turismo — pagamentos a motoristas" sub="Os serviços concluídos na app de transfers entram no mesmo extrato semanal. Quem faz TVDE e Turismo recebe tudo junto.">
        <SemanaChip />
      </Cabecalho>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi rotulo="Serviços concluídos" valor={TURISMO.length} />
        <Kpi rotulo="Faturado a clientes" valor={eur(receita)} />
        <Kpi rotulo="A pagar a motoristas" valor={eur(payout)} />
        <Kpi rotulo="Margem bruta" valor={eur(receita - payout)} detalhe={`${Math.round(((receita - payout) / receita) * 100)}% antes de combustível e portagens`} tom="bom" />
      </div>
      <Caixa className="mt-5" titulo="Serviços da semana">
        <Tabela cab={['Serviço', 'Data', 'Motorista', 'Rota', 'Parceiro', 'Preço', 'Pagamento ao motorista', 'Regra']} alinharDireita={[5, 6]}>
          {TURISMO.map((t) => {
            const p = pessoa(t.pessoaId);
            return (
              <tr key={t.id}>
                <Td className="text-xs text-muted-foreground">{t.id}</Td>
                <Td>{dataPT(t.data)}</Td>
                <Td>
                  <div className="font-medium">{p.nome}</div>
                  <Etiqueta tom={tomTipo[p.tipo]}>{p.tipo}</Etiqueta>
                </Td>
                <Td>{t.rota}</Td>
                <Td>{t.parceiro}</Td>
                <Td direita>{eur(t.preco)}</Td>
                <Td direita className="font-semibold">{eur(t.payout)}</Td>
                <Td><Etiqueta tom={t.regraPayout === 'Manual' ? 'amarelo' : 'cinza'}>{t.regraPayout}</Etiqueta></Td>
              </tr>
            );
          })}
        </Tabela>
        <NotaPlano>
          {manual} de {TURISMO.length} serviços têm pagamento definido à mão. A app de transfers passa a ler motoristas da mesma tabela de pessoas (hoje tem
          lista própria na sheet "DB Transfers"); a comissão de parceiros continua na app de transfers.
        </NotaPlano>
      </Caixa>
    </div>
  );
}
