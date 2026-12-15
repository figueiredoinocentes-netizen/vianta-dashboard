import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState, ErrorBox, NativeSelect } from '@/components/operacoes/shared';
import { errorMessage, useCarros, useFinanceiro, useRefreshOperacoes, useVendasContratos } from '@/hooks/useOperacoes';
import { eur } from '@/lib/operacoes/custos';
import { nomeCarro } from '@/lib/operacoes/identidadeViatura';
import { TIPOS_CONTRATO, dataPt, emFalta, valorDe } from '@/lib/operacoes/contratos';
import { ContratoDialog } from '@/components/contratos/ContratoDialog';
import type { Contrato } from '@/lib/operacoes/types';

const TIPO_CLIENTE: Record<string, string> = { TVDE: 'Motorista TVDE', Investidor: 'Investidor', Particular: 'Particular' };
const Falta = () => <span className="text-amber-500">—</span>;

/**
 * Contratos (tabela `vendas`): a fonte do painel de Vendas. Os fechos do CRM criam o contrato
 * automaticamente (função fechos-sync). A lista é só para consulta; clicar numa linha abre o
 * contrato, onde se completa o que o CRM não traz.
 */
export default function Contratos() {
  const { data: contratos, isLoading, isError, error } = useVendasContratos();
  const { data: carros } = useCarros();
  const { data: movs } = useFinanceiro();
  // Compras com a venda já no Financeiro (as outras abrem no fecho da venda).
  const vendasRegistadas = useMemo(
    () => new Set((movs || []).filter((m) => m.tipo === 'Venda' && m.venda_id != null).map((m) => m.venda_id)),
    [movs],
  );
  const falta = (c: Contrato) => emFalta(c, movs ? vendasRegistadas.has(c.id) : undefined);
  const refresh = useRefreshOperacoes();
  const [soFalta, setSoFalta] = useState(true);
  const [tipo, setTipo] = useState('');
  const [procura, setProcura] = useState('');
  const [abertoId, setAbertoId] = useState<number | null>(null);
  const aberto = (contratos || []).find((c) => c.id === abertoId) || null;

  const lista = useMemo(() => {
    const t = procura.trim().toLowerCase();
    return (contratos || [])
      .filter((c) => (soFalta ? falta(c).length > 0 : true))
      .filter((c) => (tipo ? c.tipo === tipo : true))
      .filter((c) => (t ? c.cliente_nome.toLowerCase().includes(t) : true))
      .sort((a, b) => (b.data_entrada || '').localeCompare(a.data_entrada || '') || b.id - a.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contratos, soFalta, tipo, procura, vendasRegistadas]);
  const nFalta = (contratos || []).filter((c) => falta(c).length > 0).length;

  return (
    <DashboardLayout>
      <div className="space-y-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-semibold">Fechos</h1>
            <p className="text-sm text-muted-foreground">
              Vendas, alugueres e slots por cliente. Os fechos do CRM entram sozinhos; abre um contrato para o completar.
              {nFalta > 0 && <span className="text-amber-500"> {nFalta} por completar.</span>}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refresh()}>
            <RefreshCw className="mr-1 h-4 w-4" /> Atualizar
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input className="w-56" placeholder="Procurar cliente" value={procura} onChange={(e) => setProcura(e.target.value)} />
          <NativeSelect value={tipo} onChange={(e) => setTipo(e.target.value)} className="w-40">
            <option value="">Todos os tipos</option>
            <option value="compra">Compra</option>
            <option value="aluguer">Aluguer</option>
            <option value="slot">Slot</option>
          </NativeSelect>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={soFalta} onChange={(e) => setSoFalta(e.target.checked)} />
            Só por completar
          </label>
        </div>

        {isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : isError ? (
          <ErrorBox text={`Erro ao carregar os contratos: ${errorMessage(error)}`} />
        ) : !lista.length ? (
          <EmptyState icon="✓" text={soFalta ? 'Todos os contratos estão completos.' : 'Sem contratos.'} />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecho</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Tipo de cliente</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Viatura</TableHead>
                  <TableHead>Fonte</TableHead>
                  <TableHead>Saída</TableHead>
                  <TableHead>Motivo de saída</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lista.map((c) => {
                  const emFaltaC = falta(c);
                  const v = valorDe(c);
                  const carro = c.carro_id ? (carros || []).find((x) => x.id === c.carro_id) : undefined;
                  return (
                    <TableRow key={c.id} className="cursor-pointer" onClick={() => setAbertoId(c.id)}>
                      <TableCell className="whitespace-nowrap text-xs">{dataPt(c.data_entrada)}</TableCell>
                      <TableCell className="text-xs">
                        <div className="font-medium">{c.cliente_nome}</div>
                        {emFaltaC.length > 0 && <div className="text-[10px] text-amber-500">falta: {emFaltaC.join(', ')}</div>}
                      </TableCell>
                      <TableCell className="text-xs">{TIPOS_CONTRATO[c.tipo] || c.tipo}</TableCell>
                      <TableCell className="text-xs">{c.tipo_cliente ? TIPO_CLIENTE[c.tipo_cliente] || c.tipo_cliente : <Falta />}</TableCell>
                      <TableCell className="whitespace-nowrap text-right text-xs">
                        {v ? `${eur(v)}${c.tipo === 'compra' ? '' : '/sem.'}` : <Falta />}
                      </TableCell>
                      <TableCell className="text-xs">
                        {c.tipo === 'slot' ? (
                          <span className="text-muted-foreground">—</span>
                        ) : carro ? (
                          [carro.matricula, nomeCarro(carro)].filter(Boolean).join(' · ')
                        ) : (
                          <Falta />
                        )}
                      </TableCell>
                      <TableCell className="text-xs">{c.fonte || '—'}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs">{c.data_saida ? dataPt(c.data_saida) : '—'}</TableCell>
                      <TableCell className="text-xs">{c.motivo_saida || '—'}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
      <ContratoDialog
        contrato={aberto}
        onOpenChange={(o) => !o && setAbertoId(null)}
        onAbrir={(c) => setAbertoId(c.id)}
      />
    </DashboardLayout>
  );
}
