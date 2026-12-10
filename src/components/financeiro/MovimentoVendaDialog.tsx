import { useState, type ReactNode } from 'react';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFinanceiro, useVendasContratos } from '@/hooks/useOperacoes';
import { faturaUrl } from '@/lib/operacoes/central';
import { eur, toNum } from '@/lib/operacoes/custos';
import { nomeCarro } from '@/lib/operacoes/identidadeViatura';
import type { Carro, Movimento } from '@/lib/operacoes/types';
import { contratoDaViatura } from '@/lib/operacoes/vendaDetalhes';
import { ePdf } from '@/lib/financeiro';
import { useLeadsPorId } from '@/lib/leads';
import { DadosVenda } from '@/components/operacoes/DadosVenda';
import { FaturaEmbed } from './FaturaPreview';
import { Validar } from './VendasViaturas';

const dataPt = (d: string | null | undefined) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '—');
const vazio = (v: unknown) => v == null || v === '';

function Bloco({ titulo, children, acao }: { titulo: string; children: ReactNode; acao?: ReactNode }) {
  return (
    <section className="space-y-2 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">{titulo}</h4>
        {acao}
      </div>
      {children}
    </section>
  );
}

function Linha({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="truncate text-sm">{children}</div>
    </div>
  );
}

/**
 * Movimento de venda (receita): venda de viatura (tipo 'Venda') ou fatura emitida SAF-T.
 * Mostra a venda em si — viatura, cliente, valores, contrato, lead e validação —, com a fatura como parte opcional.
 */
export function MovimentoVendaDialog({
  mov,
  carros,
  onOpenChange,
  onEditar,
}: {
  mov: Movimento | null;
  carros: Carro[];
  onOpenChange: (open: boolean) => void;
  /** Abre o editor dos campos base do movimento (data, valores, centro, fatura). */
  onEditar: (m: Movimento) => void;
}) {
  const { data: movs = [] } = useFinanceiro();
  const { data: contratos = [] } = useVendasContratos();
  const [aValidar, setAValidar] = useState(false);

  // Versão atual do movimento (depois de validar/editar, a lista é recarregada).
  const m = mov ? movs.find((x) => x.id === mov.id) || mov : null;
  const carro = m?.carro_id != null ? carros.find((c) => c.id === m.carro_id) : undefined;
  const contrato =
    (m?.venda_id != null ? contratos.find((c) => c.id === m.venda_id) : undefined) ||
    (carro && m?.tipo === 'Venda' ? contratoDaViatura(contratos, carro) : undefined);
  const leadId = m?.ghl_lead_id || contrato?.ghl_opportunity_id || '';
  const leads = useLeadsPorId(leadId ? [leadId] : []);
  const lead = leads.data?.find((l) => l.id === leadId);

  if (!m) return null;

  const vendaViatura = m.tipo === 'Venda';
  const validada = m.estado_validacao === 'validado';
  const margem = vazio(carro?.margem_bruta) ? null : toNum(carro!.margem_bruta);
  const movsCarro = carro ? movs.filter((x) => x.carro_id === carro.id) : [];
  const titulo = carro
    ? `Venda · ${[carro.matricula, nomeCarro(carro)].filter(Boolean).join(' · ')}`
    : `Venda · ${m.contraparte || m.descricao || m.n_documento || 'movimento'}`;

  return (
    <Dialog
      open={!!mov}
      onOpenChange={(o) => {
        if (!o) setAValidar(false);
        onOpenChange(o);
      }}
    >
      <DialogContent
        className={`max-h-[94vh] overflow-y-auto ${m.ficheiro ? 'max-w-[min(96vw,1400px)]' : 'max-w-3xl'}`}
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 pr-6">
            {titulo}
            {vendaViatura && (
              <span
                className={
                  'rounded px-1.5 py-0.5 text-[11px] font-normal ' +
                  (validada ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500')
                }
              >
                {validada ? 'Validada' : 'Provisória'}
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className={m.ficheiro ? 'grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' : ''}>
          <div className="space-y-3">
            <Bloco
              titulo="Venda"
              acao={
                <Button type="button" size="sm" variant="outline" onClick={() => onEditar(m)}>
                  <Pencil /> Editar movimento
                </Button>
              }
            >
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Linha label="Data">{dataPt(m.data)}</Linha>
                <Linha label="Centro de custo">{m.centro_custo || '—'}</Linha>
                {vendaViatura && (
                  <Linha label="Viatura">{carro ? [carro.matricula, nomeCarro(carro)].filter(Boolean).join(' · ') : '—'}</Linha>
                )}
                <Linha label="Cliente">{contrato?.cliente_nome || m.contraparte || 'por identificar'}</Linha>
                {vendaViatura && <Linha label="Tipo de cliente">{contrato?.tipo_cliente || '—'}</Linha>}
                {!carro && <Linha label="Descrição">{m.descricao || '—'}</Linha>}
              </div>
            </Bloco>

            <Bloco titulo="Valores">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Linha label="Valor c/ IVA">{vazio(m.valor) ? '—' : eur(toNum(m.valor))}</Linha>
                <Linha label="Valor s/ IVA">{vazio(m.valor_sem_iva) ? 'por indicar' : eur(toNum(m.valor_sem_iva))}</Linha>
                {vendaViatura && (
                  <Linha label="Margem bruta">
                    <span className={margem == null ? 'text-amber-500' : margem < 0 ? 'text-destructive' : 'text-emerald-500'}>
                      {margem == null ? '— (falta preço de compra ou % do investidor)' : eur(margem)}
                    </span>
                  </Linha>
                )}
              </div>
            </Bloco>

            {vendaViatura && (
              <Bloco titulo="Origem">
                <div className="grid grid-cols-2 gap-3">
                  <Linha label="Contrato">
                    {contrato ? (
                      <a href="/contratos" className="text-primary hover:underline">
                        #{contrato.id} · {contrato.tipo} · desde {dataPt(contrato.data_entrada)}
                      </a>
                    ) : (
                      <span className="text-amber-500">sem contrato</span>
                    )}
                  </Linha>
                  <Linha label="Fonte">{contrato?.fonte || lead?.fonte || '—'}</Linha>
                  <div className="col-span-2 min-w-0">
                    <div className="text-[11px] text-muted-foreground">Lead do CRM</div>
                    <div className="text-sm">
                      {!leadId
                        ? 'sem lead do CRM'
                        : leads.isLoading
                          ? 'a carregar…'
                          : lead
                            ? [lead.nome, dataPt(lead.data), lead.campanha, lead.adset, lead.criativo].filter(Boolean).join(' · ')
                            : `lead ligada (${leadId})`}
                    </div>
                  </div>
                </div>
              </Bloco>
            )}

            {vendaViatura && carro && contrato && <DadosVenda carro={carro} contrato={contrato} movs={movsCarro} />}

            {vendaViatura && (
              <Bloco
                titulo="Estado"
                acao={
                  !validada &&
                  !aValidar && (
                    <Button type="button" size="sm" variant="outline" onClick={() => setAValidar(true)}>
                      Associar fatura e validar
                    </Button>
                  )
                }
              >
                <p className="text-xs text-muted-foreground">
                  {validada
                    ? `Validada a ${dataPt(m.validado_em)} com a fatura ${m.n_documento || '—'}.`
                    : 'Provisória: registada no fecho do negócio, valida-se no fecho do mês ao associar a fatura de venda.'}
                </p>
                {aValidar && <Validar m={m} movs={movs} carro={carro} onFechar={() => setAValidar(false)} />}
              </Bloco>
            )}

            <Bloco titulo="Fatura">
              {m.ficheiro || m.n_documento ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>
                    {m.n_documento || 'Sem nº'}
                    {m.ficheiro_nome && <span className="text-muted-foreground"> · {m.ficheiro_nome}</span>}
                  </span>
                  {m.ficheiro && (
                    <a href={faturaUrl(m.ficheiro)} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">
                      Abrir fatura
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Sem fatura associada.</p>
              )}
              {m.comprovativo && (
                <a href={m.comprovativo} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">
                  Ver comprovativo (Drive)
                </a>
              )}
            </Bloco>
          </div>

          {m.ficheiro && (
            <FaturaEmbed
              src={faturaUrl(m.ficheiro)}
              pdf={ePdf(m.ficheiro_nome || m.ficheiro)}
              className={`hidden h-[80vh] ${ePdf(m.ficheiro_nome || m.ficheiro) ? 'lg:block' : 'lg:flex'}`}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
