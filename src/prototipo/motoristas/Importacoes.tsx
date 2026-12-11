import { Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IMPORTACOES, CONCILIACAO, eur } from './dados';
import { Cabecalho, SemanaChip, Caixa, Tabela, Td, Etiqueta, NotaPlano } from './ui';

export default function Importacoes() {
  return (
    <div>
      <Cabecalho titulo="Importações e conciliação" sub="Os ficheiros das plataformas e dos fornecedores entram aqui e são associados a cada pessoa pelo ID, cartão ou identificador.">
        <SemanaChip />
        <Button size="sm"><Upload className="mr-1.5 h-4 w-4" />Importar ficheiro</Button>
      </Cabecalho>

      <Caixa titulo="Ficheiros da semana">
        <Tabela cab={['Fonte', 'Ficheiro', 'Linhas', 'Sem pessoa', 'Total', 'Estado', 'Nota']} alinharDireita={[2, 3, 4]}>
          {IMPORTACOES.map((i) => (
            <tr key={i.fonte}>
              <Td className="font-medium">{i.fonte}</Td>
              <Td className="text-xs text-muted-foreground">{i.ficheiro}</Td>
              <Td direita>{i.linhas || '—'}</Td>
              <Td direita className={i.semPessoa ? 'text-amber-300' : ''}>{i.semPessoa || '—'}</Td>
              <Td direita>{i.total ? eur(i.total) : '—'}</Td>
              <Td><Etiqueta tom={i.estado === 'Importado' ? 'verde' : i.estado === 'Com avisos' ? 'amarelo' : 'cinza'}>{i.estado}</Etiqueta></Td>
              <Td className="text-xs text-muted-foreground">{i.nota}</Td>
            </tr>
          ))}
        </Tabela>
        <NotaPlano>
          Linhas "sem pessoa" abrem um pop-up para escolher a quem pertencem; a associação fica guardada para as semanas seguintes. Importação Uber/Bolt
          automática por API fica para uma fase posterior — começa por CSV, como hoje no Frota360.
        </NotaPlano>
      </Caixa>

      <Caixa titulo="Conciliação por fornecedor" className="mt-5">
        <Tabela cab={['Fornecedor', 'Fatura', 'Valor da fatura', 'Motoristas', 'Colaboradores', 'Sem motorista', 'Diferença']} alinharDireita={[2, 3, 4, 5, 6]}>
          {CONCILIACAO.map((c) => {
            const dif = Math.round((c.valorFatura - c.motoristas - c.colaboradores - c.semMotorista) * 100) / 100;
            return (
              <tr key={c.fornecedor}>
                <Td className="font-medium">{c.fornecedor}</Td>
                <Td>{c.fatura}</Td>
                <Td direita>{eur(c.valorFatura)}</Td>
                <Td direita>{eur(c.motoristas)}</Td>
                <Td direita>{eur(c.colaboradores)}</Td>
                <Td direita>{eur(c.semMotorista)}</Td>
                <Td direita>{dif === 0 ? <Etiqueta tom="verde">Bate certo</Etiqueta> : <Etiqueta tom="vermelho">{eur(dif)}</Etiqueta>}</Td>
              </tr>
            );
          })}
        </Tabela>
        <NotaPlano>Fatura = motoristas + colaboradores + sem motorista (a mesma regra do Frota360). A fatura em si fica registada no Financeiro, ligada a esta conciliação.</NotaPlano>
      </Caixa>
    </div>
  );
}
