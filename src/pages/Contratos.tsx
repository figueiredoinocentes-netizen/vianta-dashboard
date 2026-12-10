import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState, ErrorBox, NativeSelect } from '@/components/operacoes/shared';
import { errorMessage, useCarros, useRefreshOperacoes, useUpdateContratoField, useVendasContratos } from '@/hooks/useOperacoes';
import { nomeCarro } from '@/lib/operacoes/identidadeViatura';
import type { Contrato } from '@/lib/operacoes/types';
import { cn } from '@/lib/utils';
import { ContratoDialog } from '@/components/contratos/ContratoDialog';

const TIPOS: Record<Contrato['tipo'], string> = { compra: 'Compra', aluguer: 'Aluguer', slot: 'Slot' };

/** Valor do contrato: preço na compra, valor semanal no aluguer/slot. */
const campoValor = (c: Contrato) => (c.tipo === 'compra' ? 'valor_total' : 'valor_semanal');
const valorDe = (c: Contrato) => {
  const v = c[campoValor(c)];
  return v == null || v === '' ? null : Number(v);
};

/** O que falta preencher à mão num contrato. */
function emFalta(c: Contrato): string[] {
  const f: string[] = [];
  if (!c.tipo_cliente) f.push('tipo de cliente');
  if (!valorDe(c)) f.push(c.tipo === 'compra' ? 'valor' : 'valor semanal');
  if (c.tipo !== 'slot' && !c.carro_id) f.push('viatura');
  return f;
}

const dataPt = (d: string | null) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '—');

/**
 * Contratos (tabela `vendas`): a fonte do painel de Vendas. Os fechos do CRM criam o contrato
 * automaticamente (função fechos-sync); aqui completa-se o que o CRM não traz.
 */
export default function Contratos() {
  const { data: contratos, isLoading, isError, error } = useVendasContratos();
  const { data: carros } = useCarros();
  const refresh = useRefreshOperacoes();
  const guardar = useUpdateContratoField();
  const [soFalta, setSoFalta] = useState(true);
  const [tipo, setTipo] = useState('');
  const [procura, setProcura] = useState('');
  const [abertoId, setAbertoId] = useState<number | null>(null);
  const aberto = (contratos || []).find((c) => c.id === abertoId) || null;

  const lista = useMemo(() => {
    const t = procura.trim().toLowerCase();
    return (contratos || [])
      .filter((c) => (soFalta ? emFalta(c).length > 0 : true))
      .filter((c) => (tipo ? c.tipo === tipo : true))
      .filter((c) => (t ? c.cliente_nome.toLowerCase().includes(t) : true))
      .sort((a, b) => (b.data_entrada || '').localeCompare(a.data_entrada || '') || b.id - a.id);
  }, [contratos, soFalta, tipo, procura]);
  const nFalta = (contratos || []).filter((c) => emFalta(c).length > 0).length;

  async function gravarValor(c: Contrato, texto: string) {
    const t = texto.trim().replace(/\s/g, '').replace(',', '.');
    const n = t === '' ? null : Number(t);
    if (n != null && isNaN(n)) return;
    if (n === valorDe(c)) return;
    await guardar(c, campoValor(c), n);
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-semibold">Contratos</h1>
            <p className="text-sm text-muted-foreground">
              Vendas, alugueres e slots por cliente. Os fechos do CRM entram sozinhos; completa aqui o resto. Clica no cliente para ver o contrato completo.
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
                  <TableHead>Valor (€)</TableHead>
                  <TableHead>Viatura</TableHead>
                  <TableHead>Fonte</TableHead>
                  <TableHead>Saída</TableHead>
                  <TableHead>Motivo de saída</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lista.map((c) => {
                  const falta = emFalta(c);
                  return (
                    <TableRow key={c.id}>
                      <TableCell className="whitespace-nowrap text-xs">{dataPt(c.data_entrada)}</TableCell>
                      <TableCell className="text-xs">
                        <button
                          type="button"
                          className="text-left font-medium text-primary hover:underline"
                          onClick={() => setAbertoId(c.id)}
                        >
                          {c.cliente_nome}
                        </button>
                        {falta.length > 0 && <div className="text-[10px] text-amber-500">falta: {falta.join(', ')}</div>}
                      </TableCell>
                      <TableCell className="text-xs">{TIPOS[c.tipo] || c.tipo}</TableCell>
                      <TableCell>
                        <NativeSelect
                          className={cn('h-8 w-32 text-xs', !c.tipo_cliente && 'border-amber-500/60')}
                          value={c.tipo_cliente || ''}
                          onChange={(e) => void guardar(c, 'tipo_cliente', e.target.value || null)}
                        >
                          <option value="">— classificar —</option>
                          <option value="TVDE">Motorista TVDE</option>
                          <option value="Investidor">Investidor</option>
                          <option value="Particular">Particular</option>
                        </NativeSelect>
                      </TableCell>
                      <TableCell>
                        <Input
                          key={`v-${c.id}-${valorDe(c)}`}
                          className={cn('h-8 w-28 text-xs', !valorDe(c) && 'border-amber-500/60')}
                          inputMode="decimal"
                          placeholder={c.tipo === 'compra' ? 'preço' : '€/semana'}
                          defaultValue={valorDe(c) ?? ''}
                          onBlur={(e) => void gravarValor(c, e.target.value)}
                        />
                      </TableCell>
                      <TableCell>
                        {c.tipo === 'slot' ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          <NativeSelect
                            className={cn('h-8 w-44 text-xs', !c.carro_id && 'border-amber-500/60')}
                            value={c.carro_id ?? ''}
                            onChange={(e) => void guardar(c, 'carro_id', e.target.value ? Number(e.target.value) : null)}
                          >
                            <option value="">— escolher —</option>
                            {(carros || [])
                              .slice()
                              .sort((a, b) => (a.matricula || '').localeCompare(b.matricula || ''))
                              .map((x) => (
                                <option key={x.id} value={x.id}>
                                  {[x.matricula, nomeCarro(x)].filter(Boolean).join(' · ')}
                                </option>
                              ))}
                          </NativeSelect>
                        )}
                      </TableCell>
                      <TableCell>
                        <Input
                          key={`f-${c.id}-${c.fonte}`}
                          className="h-8 w-36 text-xs"
                          defaultValue={c.fonte || ''}
                          onBlur={(e) => {
                            const v = e.target.value.trim() || null;
                            if (v !== (c.fonte || null)) void guardar(c, 'fonte', v);
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="date"
                          className="h-8 w-36 text-xs"
                          value={c.data_saida?.slice(0, 10) || ''}
                          onChange={(e) => void guardar(c, 'data_saida', e.target.value || null)}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          key={`m-${c.id}-${c.motivo_saida}`}
                          className="h-8 w-48 text-xs"
                          placeholder={c.data_saida ? 'porque saiu?' : ''}
                          defaultValue={c.motivo_saida || ''}
                          onBlur={(e) => {
                            const v = e.target.value.trim() || null;
                            if (v !== (c.motivo_saida || null)) void guardar(c, 'motivo_saida', v);
                          }}
                        />
                      </TableCell>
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
