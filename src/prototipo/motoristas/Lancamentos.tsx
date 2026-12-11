import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LANCAMENTOS, FINANCIAMENTOS, pessoa, prestacao, eur, dataPT, type Lancamento, type Financiamento } from './dados';
import { Cabecalho, SemanaChip, Caixa, Tabela, Td, Etiqueta, NotaPlano } from './ui';

const tomEstado = (e: string) => (e === 'Aprovado' || e === 'Ativo' ? 'verde' : e === 'Rejeitado' ? 'vermelho' : e === 'Concluído' ? 'cinza' : 'amarelo');

export default function Lancamentos() {
  const [lancs, setLancs] = useState<Lancamento[]>(LANCAMENTOS);
  const [fins, setFins] = useState<Financiamento[]>(FINANCIAMENTOS);
  const decidir = (id: number, estado: Lancamento['estado']) => setLancs((l) => l.map((x) => (x.id === id ? { ...x, estado } : x)));
  const decidirFin = (id: number, estado: Financiamento['estado']) => setFins((l) => l.map((x) => (x.id === id ? { ...x, estado } : x)));

  return (
    <div>
      <Cabecalho titulo="Lançamentos e pedidos" sub="Tudo o que entra no extrato além dos ganhos e despesas importados: reembolsos, adiantamentos, multas, bónus, indicações e financiamentos.">
        <SemanaChip />
        <Button size="sm"><Plus className="mr-1.5 h-4 w-4" />Novo lançamento</Button>
      </Cabecalho>

      <Caixa titulo="Lançamentos da semana">
        <Tabela cab={['Data', 'Pessoa', 'Tipo', 'Descrição', 'Valor', 'Origem', 'Estado', '']} alinharDireita={[4]}>
          {lancs.map((l) => (
            <tr key={l.id}>
              <Td>{dataPT(l.data)}</Td>
              <Td className="font-medium">{pessoa(l.pessoaId).nome}</Td>
              <Td>{l.tipo}</Td>
              <Td className="text-muted-foreground">{l.descricao}</Td>
              <Td direita className={l.valor < 0 ? 'text-red-300' : 'text-emerald-300'}>{eur(l.valor)}</Td>
              <Td className="text-xs">{l.origem}</Td>
              <Td><Etiqueta tom={tomEstado(l.estado)}>{l.estado}</Etiqueta></Td>
              <Td className="whitespace-nowrap text-right">
                {l.estado === 'Pedido do motorista' && (
                  <>
                    <button className="text-xs text-emerald-400 hover:underline" onClick={() => decidir(l.id, 'Aprovado')}>Aprovar</button>
                    <button className="ml-3 text-xs text-red-400 hover:underline" onClick={() => decidir(l.id, 'Rejeitado')}>Rejeitar</button>
                  </>
                )}
              </Td>
            </tr>
          ))}
        </Tabela>
        <NotaPlano>
          Pedidos do portal chegam com foto da fatura. Bónus por objetivos e prémios de indicação são gerados automaticamente pelas regras (ex.: X viagens/semana,
          indicado que completa N semanas). Importação em massa por Excel mantém-se.
        </NotaPlano>
      </Caixa>

      <Caixa titulo="Financiamentos a motoristas" className="mt-5">
        <Tabela cab={['Pessoa', 'Motivo', 'Capital', 'Juros', 'Prestação semanal', 'Progresso', 'Em dívida', 'Estado', '']} alinharDireita={[2, 3, 4, 6]}>
          {fins.map((f) => {
            const p = prestacao(f);
            return (
              <tr key={f.id}>
                <Td className="font-medium">{pessoa(f.pessoaId).nome}</Td>
                <Td>{f.motivo}</Td>
                <Td direita>{eur(f.capital)}</Td>
                <Td direita>{f.jurosPct}%</Td>
                <Td direita>{eur(p)}</Td>
                <Td>
                  <div className="h-1.5 w-24 rounded bg-white/10">
                    <div className="h-1.5 rounded bg-primary" style={{ width: `${(f.pagas / f.prestacoes) * 100}%` }} />
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">{f.pagas}/{f.prestacoes}</div>
                </Td>
                <Td direita>{eur(p * (f.prestacoes - f.pagas))}</Td>
                <Td><Etiqueta tom={tomEstado(f.estado)}>{f.estado}</Etiqueta></Td>
                <Td className="whitespace-nowrap text-right">
                  {f.estado === 'Pedido' && (
                    <>
                      <button className="text-xs text-emerald-400 hover:underline" onClick={() => decidirFin(f.id, 'Ativo')}>Aprovar</button>
                      <button className="ml-3 text-xs text-red-400 hover:underline" onClick={() => decidirFin(f.id, 'Concluído')}>Recusar</button>
                    </>
                  )}
                </Td>
              </tr>
            );
          })}
        </Tabela>
        <NotaPlano>A prestação é descontada automaticamente no extrato semanal enquanto o financiamento estiver ativo. Juros entram no P&L como receita.</NotaPlano>
      </Caixa>
    </div>
  );
}
