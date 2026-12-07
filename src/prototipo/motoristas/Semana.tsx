import { useState } from 'react';
import { Download, FileCheck2, Lock, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { PESSOAS, calcular, eur, type Calculo } from './dados';
import { Cabecalho, SemanaChip, Kpi, Caixa, Tabela, Td, Etiqueta, tomTipo, NotaPlano } from './ui';
import { ExtratoDialog } from './Extrato';

type Estado = 'Pendente' | 'Pago' | 'Sem movimento' | 'Negativo';

export default function Semana() {
  const linhas = PESSOAS.filter((p) => p.tipo !== 'Proprietário').map(calcular);
  const inicial: Record<number, Estado> = {};
  for (const c of linhas) inicial[c.pessoa.id] = c.aPagar < 0 ? 'Negativo' : c.bruto === 0 && c.turismoTotal === 0 && c.lancamentosTotal === 0 ? 'Sem movimento' : 'Pendente';
  const [estado, setEstado] = useState(inicial);
  const [sel, setSel] = useState<number[]>([]);
  const [aberto, setAberto] = useState<Calculo | null>(null);
  const [filtro, setFiltro] = useState<'Todos' | 'TVDE' | 'Turismo' | 'Ambos'>('Todos');

  const visiveis = linhas.filter((c) => {
    const l = c.pessoa.linhas;
    if (filtro === 'TVDE') return l.includes('TVDE');
    if (filtro === 'Turismo') return l.includes('Turismo');
    if (filtro === 'Ambos') return l.includes('TVDE') && l.includes('Turismo');
    return true;
  });
  const pendentes = linhas.filter((c) => estado[c.pessoa.id] === 'Pendente');
  const totPend = pendentes.reduce((a, c) => a + c.aPagar, 0);
  const totPago = linhas.filter((c) => estado[c.pessoa.id] === 'Pago').reduce((a, c) => a + c.aPagar, 0);

  const marcar = (ids: number[]) => {
    setEstado((e) => ({ ...e, ...Object.fromEntries(ids.map((id) => [id, 'Pago' as Estado])) }));
    setSel([]);
  };
  const tom = (e: Estado) => (e === 'Pago' ? 'verde' : e === 'Negativo' ? 'vermelho' : e === 'Sem movimento' ? 'cinza' : 'amarelo');

  return (
    <div>
      <Cabecalho titulo="Pagamentos da semana" sub="Um valor por pessoa: líquido TVDE + Turismo + acertos. Quem faz as duas linhas recebe uma só transferência.">
        <SemanaChip />
        <Button variant="outline" size="sm"><Download className="mr-1.5 h-4 w-4" />Exportar XLSX</Button>
        <Button variant="outline" size="sm" disabled={!sel.length}><FileCheck2 className="mr-1.5 h-4 w-4" />Gerar SEPA ({sel.length})</Button>
        <Button size="sm" disabled={!sel.length} onClick={() => marcar(sel)}>Marcar pagos ({sel.length})</Button>
        <Button variant="secondary" size="sm"><Lock className="mr-1.5 h-4 w-4" />Fechar semana</Button>
      </Cabecalho>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi rotulo="Por pagar" valor={eur(totPend)} detalhe={`${pendentes.length} pessoas`} tom="aviso" />
        <Kpi rotulo="Pago" valor={eur(totPago)} tom="bom" />
        <Kpi rotulo="Negativos" valor={linhas.filter((c) => c.aPagar < 0).length} detalhe="transitam como défice" tom="mau" />
        <Kpi rotulo="Sem movimento" valor={linhas.filter((c) => estado[c.pessoa.id] === 'Sem movimento').length} />
      </div>

      <Caixa
        className="mt-5"
        titulo="Extrato por pessoa"
        acao={
          <div className="flex gap-1 rounded-lg bg-white/5 p-1 text-xs">
            {(['Todos', 'TVDE', 'Turismo', 'Ambos'] as const).map((f) => (
              <button key={f} onClick={() => setFiltro(f)} className={f === filtro ? 'rounded-md bg-primary/15 px-2 py-1 text-primary' : 'px-2 py-1 text-muted-foreground'}>
                {f}
              </button>
            ))}
          </div>
        }
      >
        <Tabela cab={['', 'Pessoa', 'Tipo', 'Bruto plataformas', 'Descontos', 'Líquido TVDE', 'Turismo', 'Acertos', 'A pagar', 'Estado', '']} alinharDireita={[3, 4, 5, 6, 7, 8]}>
          {visiveis.map((c) => {
            const e = estado[c.pessoa.id];
            const desc = c.descontos.reduce((a, d) => a + d.valor, 0);
            return (
              <tr key={c.pessoa.id} className="hover:bg-white/[0.03]">
                <Td>
                  <Checkbox disabled={e !== 'Pendente'} checked={sel.includes(c.pessoa.id)} onCheckedChange={(v) => setSel((s) => (v ? [...s, c.pessoa.id] : s.filter((x) => x !== c.pessoa.id)))} />
                </Td>
                <Td>
                  <div className="font-medium">{c.pessoa.nome}</div>
                  <div className="text-xs text-muted-foreground">{c.pessoa.linhas.join(' + ')}</div>
                </Td>
                <Td><Etiqueta tom={tomTipo[c.pessoa.tipo]}>{c.pessoa.tipo}</Etiqueta></Td>
                <Td direita>{c.bruto ? eur(c.bruto) : '—'}</Td>
                <Td direita className="text-red-300">{desc ? '− ' + eur(desc) : '—'}</Td>
                <Td direita>{c.bruto || desc ? eur(c.tvdeLiquido) : '—'}</Td>
                <Td direita>{c.turismoTotal ? eur(c.turismoTotal) : '—'}</Td>
                <Td direita>{c.lancamentosTotal ? eur(c.lancamentosTotal) : '—'}</Td>
                <Td direita className={c.aPagar < 0 ? 'font-bold text-red-300' : 'font-bold'}>{eur(c.aPagar)}</Td>
                <Td><Etiqueta tom={tom(e)}>{e}</Etiqueta></Td>
                <Td className="whitespace-nowrap text-right">
                  <button className="text-xs text-primary hover:underline" onClick={() => setAberto(c)}>Explicar cálculo</button>
                  {e === 'Pendente' && (
                    <button className="ml-3 text-xs text-muted-foreground hover:text-foreground" onClick={() => marcar([c.pessoa.id])}>
                      <Upload className="mr-1 inline h-3 w-3" />Pago + comprovativo
                    </button>
                  )}
                </Td>
              </tr>
            );
          })}
        </Tabela>
        <NotaPlano>
          Regras por implementar: "fechar a zero" (negativo pequeno perdoado), escolha de como liquidar negativos (transitar / descontar na caução / plano
          de pagamento), bloqueio da semana depois de fechada e envio automático do extrato ao motorista.
        </NotaPlano>
      </Caixa>

      <ExtratoDialog c={aberto} onClose={() => setAberto(null)} />
    </div>
  );
}
