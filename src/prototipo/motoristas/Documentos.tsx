import { PESSOAS, dataPT } from './dados';
import { Cabecalho, Caixa, Tabela, Td, Etiqueta, NotaPlano } from './ui';

const tomDoc = { OK: 'verde', 'A expirar': 'amarelo', Expirado: 'vermelho', 'Em falta': 'vermelho' } as const;

export default function Documentos() {
  const linhas = PESSOAS.flatMap((p) => p.documentos.map((d) => ({ p, d })));
  const probs = linhas.filter((x) => x.d.estado !== 'OK');
  return (
    <div>
      <Cabecalho titulo="Documentos" sub="Documentos de cada pessoa (carregados pelo gestor ou pelo motorista no portal), com validade e alertas." />
      <Caixa titulo={`Por resolver (${probs.length})`}>
        <Tabela cab={['Pessoa', 'Documento', 'Validade', 'Estado', '']}>
          {probs.map(({ p, d }) => (
            <tr key={p.id + d.nome}>
              <Td className="font-medium">{p.nome}</Td>
              <Td>{d.nome}</Td>
              <Td>{dataPT(d.validade)}</Td>
              <Td><Etiqueta tom={tomDoc[d.estado]}>{d.estado}</Etiqueta></Td>
              <Td className="text-right"><button className="text-xs text-primary hover:underline">Pedir ao motorista</button></Td>
            </tr>
          ))}
        </Tabela>
      </Caixa>
      <Caixa titulo="Todos os documentos" className="mt-5">
        <Tabela cab={['Pessoa', 'Documento', 'Validade', 'Estado']}>
          {linhas.map(({ p, d }) => (
            <tr key={p.id + d.nome}>
              <Td>{p.nome}</Td>
              <Td>{d.nome}</Td>
              <Td>{dataPT(d.validade)}</Td>
              <Td><Etiqueta tom={tomDoc[d.estado]}>{d.estado}</Etiqueta></Td>
            </tr>
          ))}
        </Tabela>
        <NotaPlano>Ficheiros guardados num bucket privado (como as faturas). Alerta 30 dias antes da validade; documento em falta bloqueia a ativação do motorista.</NotaPlano>
      </Caixa>
    </div>
  );
}
