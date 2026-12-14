import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { MAX_FATURA_MB, faturaUrl, uploadFatura } from '@/lib/operacoes/central';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/operacoes/shared';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  useCarros,
  useClientes,
  useFinanceiro,
  useMotoristas,
  useUpdateContratoField,
  useVendasContratos,
} from '@/hooks/useOperacoes';
import { fontesDoContrato, TIPOS_CONTRATO as TIPOS, campoValor, dataPt, valorDe } from '@/lib/operacoes/contratos';
import { useQueryClient } from '@tanstack/react-query';
import { FechoVenda } from './FechoVenda';
import { DadosVenda } from './DadosVenda';
import { sincronizarVendaProvisoria, vendasProvisorias } from '@/lib/operacoes/vendaDetalhes';
import { eur, toNum } from '@/lib/operacoes/custos';
import { nomeCarro } from '@/lib/operacoes/identidadeViatura';
import type { Contrato } from '@/lib/operacoes/types';
import { useLeadsPorId } from '@/lib/leads';
import { cn } from '@/lib/utils';

const ORIGEM: Record<string, string> = {
  'crm-fechado': 'Fecho no CRM (sincronização automática)',
  financeiro: 'Venda registada no Financeiro',
};

const vazio = (v: unknown) => v == null || v === '';
const euroOu = (v: unknown) => (vazio(v) ? '—' : eur(toNum(v)));

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-2 rounded-lg border border-border p-3">
      <h4 className="text-sm font-semibold">{titulo}</h4>
      {children}
    </section>
  );
}

/** Campo editável: etiqueta por cima, a amarelo quando falta. */
function Campo({ label, children, falta }: { label: string; children: ReactNode; falta?: boolean }) {
  return (
    <label className="block min-w-0">
      <span className={cn('text-[11px]', falta ? 'text-amber-500' : 'text-muted-foreground')}>{label}</span>
      {children}
    </label>
  );
}

function Linha({ label, children, aviso }: { label: string; children: ReactNode; aviso?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className={cn('break-words text-sm', aviso && 'text-amber-500')}>{children}</div>
    </div>
  );
}

const Grelha = ({ children }: { children: ReactNode }) => (
  <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">{children}</div>
);

/** Comprovativo de emissão do crédito (intermediário): abre o ficheiro, ou permite anexá-lo se faltar. */
function DocFinanciamento({ contrato: c }: { contrato: Contrato }) {
  const guardar = useUpdateContratoField();
  const [aEnviar, setAEnviar] = useState(false);
  async function anexar(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_FATURA_MB * 1024 * 1024) return toast.error(`O ficheiro tem mais de ${MAX_FATURA_MB} MB.`);
    setAEnviar(true);
    try {
      const path = await uploadFatura(file, c.data_entrada || undefined);
      if ((await guardar(c, 'comprovativo_credito', path)) && (await guardar(c, 'comprovativo_credito_nome', file.name)))
        toast.success('Documento de financiamento anexado');
    } catch (e) {
      toast.error(`Erro ao anexar: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setAEnviar(false);
    }
  }
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-muted-foreground">Doc. de financiamento emitido</div>
      {c.comprovativo_credito ? (
        <a
          href={faturaUrl(c.comprovativo_credito)}
          target="_blank"
          rel="noreferrer"
          className="break-words text-sm text-primary hover:underline"
        >
          {c.comprovativo_credito_nome || 'abrir documento'}
        </a>
      ) : (
        <Input
          type="file"
          accept="application/pdf,image/*"
          disabled={aEnviar}
          className="h-8 text-xs"
          onChange={(e) => void anexar(e.target.files?.[0])}
        />
      )}
    </div>
  );
}

/** Tudo o que se sabe de um contrato: dados do contrato, cliente, lead, viatura e movimentos. */
export function ContratoDialog({
  contrato,
  onOpenChange,
  onAbrir,
}: {
  contrato: Contrato | null;
  onOpenChange: (open: boolean) => void;
  /** Abre outro contrato (ex.: outro contrato do mesmo cliente). */
  onAbrir: (c: Contrato) => void;
}) {
  const { data: contratos = [] } = useVendasContratos();
  const { data: carros = [] } = useCarros();
  const { data: motoristas = [] } = useMotoristas();
  const { data: clientes = [] } = useClientes();
  const { data: movs = [] } = useFinanceiro();
  const guardar = useUpdateContratoField();
  const qc = useQueryClient();
  const leadIds = contrato?.ghl_opportunity_id ? [contrato.ghl_opportunity_id] : [];
  const { data: leads, isLoading: aCarregarLead, isError: erroLead } = useLeadsPorId(leadIds);

  const c = contrato;
  const carro = c?.carro_id ? carros.find((x) => x.id === c.carro_id) : undefined;
  const motorista = c?.motorista_id ? motoristas.find((x) => x.id === c.motorista_id) : undefined;
  const cliente = c
    ? clientes.find(
        (x) => (c.cliente_id && x.id === c.cliente_id) || (c.ghl_contact_id && x.ghl_contact_id === c.ghl_contact_id),
      )
    : undefined;
  const lead = leads?.[0];
  const movimentos = c
    ? movs.filter((m) => m.venda_id === c.id).sort((a, b) => (a.data || '').localeCompare(b.data || ''))
    : [];
  const outros = c?.ghl_contact_id
    ? contratos
        .filter((x) => x.id !== c.id && x.ghl_contact_id === c.ghl_contact_id)
        .sort((a, b) => (a.data_entrada || '').localeCompare(b.data_entrada || ''))
    : [];
  const valor = c ? valorDe(c) : null;
  // Venda ainda por fechar: contrato de compra sem a venda registada no Financeiro.
  const porFechar = c?.tipo === 'compra' && !movimentos.some((m) => m.tipo === 'Venda');
  const titularDiferente = !!cliente && cliente.nome.trim() !== c?.cliente_nome.trim();

  async function gravarValor(texto: string) {
    if (!c) return;
    const t = texto.trim().replace(/\s/g, '').replace(',', '.');
    const n = t === '' ? null : Number(t);
    if (n != null && isNaN(n)) return;
    if (n === valorDe(c)) return;
    if (!(await guardar(c, campoValor(c), n))) return;
    // Compra: o valor real vive só no contrato; a venda provisória no Financeiro acompanha-o.
    if (c.tipo === 'compra' && n != null && vendasProvisorias(movs, c.id).length) {
      try {
        await sincronizarVendaProvisoria(movs, c.id, n, carro);
        await qc.invalidateQueries({ queryKey: ['central', 'financeiro'] });
        toast.success('Valor da venda atualizado também no Financeiro (venda provisória).');
      } catch (e) {
        toast.error(`O contrato ficou com o valor novo, mas o Financeiro não: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
  async function gravarTexto(campo: 'fonte' | 'motivo_saida', texto: string) {
    if (!c) return;
    const v = texto.trim() || null;
    if (v !== (c[campo] || null)) await guardar(c, campo, v);
  }
  const emCurso = c ? !c.data_saida && c.tipo !== 'compra' : false;

  return (
    <Dialog open={!!c} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        {c && (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2">
                {porFechar && <span className="text-primary">Fecho da venda ·</span>}
                <span>{c.cliente_nome}</span>
                <Badge variant="secondary">{TIPOS[c.tipo] || c.tipo}</Badge>
                {c.tipo !== 'compra' && (
                  <Badge variant={emCurso ? 'default' : 'outline'}>{emCurso ? 'Em curso' : 'Terminado'}</Badge>
                )}
                <span className="text-xs font-normal text-muted-foreground">Contrato #{c.id}</span>
              </DialogTitle>
            </DialogHeader>

            {porFechar ? (
              <FechoVenda key={`${c.id}-${lead?.id || ''}`} contrato={c} lead={lead} />
            ) : (
              <div className="space-y-3">
                <Bloco titulo="Contrato">
                  <Grelha>
                    <Linha label="Data da lead">{dataPt(c.data_lead)}</Linha>
                    <Linha label={c.tipo === 'compra' ? 'Data da venda' : 'Início'}>{dataPt(c.data_entrada)}</Linha>
                    <Linha label="Origem do registo">{ORIGEM[c.registado_por || ''] || c.registado_por || '—'}</Linha>
                    <Campo label="Tipo de cliente" falta={!c.tipo_cliente}>
                      <NativeSelect
                        className={cn('h-8 w-full text-xs', !c.tipo_cliente && 'border-amber-500/60')}
                        value={c.tipo_cliente || ''}
                        onChange={(e) => void guardar(c, 'tipo_cliente', e.target.value || null)}
                      >
                        <option value="">— classificar —</option>
                        <option value="TVDE">Motorista TVDE</option>
                        <option value="Investidor">Investidor</option>
                        <option value="Particular">Particular</option>
                      </NativeSelect>
                    </Campo>
                    <Campo label={c.tipo === 'compra' ? 'Valor (€)' : 'Valor semanal (€)'} falta={!valor}>
                      <Input
                        key={`v-${c.id}-${valor}`}
                        className={cn('h-8 text-xs', !valor && 'border-amber-500/60')}
                        inputMode="decimal"
                        placeholder={c.tipo === 'compra' ? 'preço' : '€/semana'}
                        defaultValue={valor ?? ''}
                        onBlur={(e) => void gravarValor(e.target.value)}
                      />
                    </Campo>
                    <Campo label="Fonte" falta={!c.fonte}>
                      <NativeSelect
                        className={cn('h-8 w-full text-xs', !c.fonte && 'border-amber-500/60')}
                        value={c.fonte || ''}
                        onChange={(e) => void guardar(c, 'fonte', e.target.value || null)}
                      >
                        <option value="">— escolher —</option>
                        {c.fonte && !fontesDoContrato(c.tipo).includes(c.fonte) && (
                          <option value={c.fonte}>{c.fonte} (antiga)</option>
                        )}
                        {fontesDoContrato(c.tipo).map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </NativeSelect>
                    </Campo>
                    {c.tipo !== 'compra' && (
                      <>
                        <Campo label="Saída">
                          <Input
                            type="date"
                            className="h-8 text-xs"
                            value={c.data_saida?.slice(0, 10) || ''}
                            onChange={(e) => void guardar(c, 'data_saida', e.target.value || null)}
                          />
                        </Campo>
                        <Campo label="Motivo de saída">
                          <Input
                            key={`m-${c.id}-${c.motivo_saida}`}
                            className="h-8 text-xs"
                            placeholder={c.data_saida ? 'porque saiu?' : ''}
                            defaultValue={c.motivo_saida || ''}
                            onBlur={(e) => void gravarTexto('motivo_saida', e.target.value)}
                          />
                        </Campo>
                      </>
                    )}
                  </Grelha>
                </Bloco>

                <Bloco titulo="Cliente">
                  <Grelha>
                    <Linha label="Nome">{c.cliente_nome}</Linha>
                    {titularDiferente && <Linha label="Titular da fatura / crédito">{cliente!.nome}</Linha>}
                    {cliente?.nif && <Linha label="NIF">{cliente.nif}</Linha>}
                    {cliente?.telefone && <Linha label="Telefone">{cliente.telefone}</Linha>}
                    {cliente?.email && <Linha label="Email">{cliente.email}</Linha>}
                    <Linha label="Contacto GHL" aviso={!c.ghl_contact_id}>
                      {c.ghl_contact_id || 'sem contacto (não entra no LTV)'}
                    </Linha>
                    <Linha label="Oportunidade GHL">{c.ghl_opportunity_id || '—'}</Linha>
                    {c.tipo !== 'compra' && (
                      <Campo label="Motorista" falta={!motorista}>
                        <NativeSelect
                          className="h-8 w-full text-xs"
                          value={c.motorista_id ?? ''}
                          onChange={(e) =>
                            void guardar(c, 'motorista_id', e.target.value ? Number(e.target.value) : null)
                          }
                        >
                          <option value="">— não ligado —</option>
                          {motoristas
                            .slice()
                            .sort((a, b) => (a.nome || '').localeCompare(b.nome || ''))
                            .map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.nome || `#${m.id}`}
                                {m.tipo ? ` · ${m.tipo}` : ''}
                              </option>
                            ))}
                        </NativeSelect>
                      </Campo>
                    )}
                  </Grelha>
                </Bloco>

                {c.ghl_opportunity_id && (
                  <Bloco titulo="Lead (DB Leads Log)">
                    {aCarregarLead ? (
                      <p className="text-xs text-muted-foreground">A carregar…</p>
                    ) : erroLead || !lead ? (
                      <p className="text-xs text-muted-foreground">Lead não encontrada na DB Leads Log.</p>
                    ) : (
                      <Grelha>
                        <Linha label="Oferta">{lead.oferta || '—'}</Linha>
                        <Linha label="Registo">{lead.data || '—'}</Linha>
                        <Linha label="Fonte (formulário)">{lead.fonte || '—'}</Linha>
                        <Linha label="Campanha">{lead.campanha || '—'}</Linha>
                        <Linha label="Ad set">{lead.adset || '—'}</Linha>
                        <Linha label="Criativo">{lead.criativo || '—'}</Linha>
                      </Grelha>
                    )}
                  </Bloco>
                )}

                {c.tipo !== 'slot' && !porFechar && (
                  <Bloco titulo="Viatura">
                    <Grelha>
                      <Campo label="Viatura" falta={!carro}>
                        <NativeSelect
                          className={cn('h-8 w-full text-xs', !carro && 'border-amber-500/60')}
                          value={c.carro_id ?? ''}
                          onChange={(e) => void guardar(c, 'carro_id', e.target.value ? Number(e.target.value) : null)}
                        >
                          <option value="">— escolher —</option>
                          {carros
                            .slice()
                            .sort((a, b) => (a.matricula || '').localeCompare(b.matricula || ''))
                            .map((x) => (
                              <option key={x.id} value={x.id}>
                                {[x.matricula, nomeCarro(x)].filter(Boolean).join(' · ')}
                              </option>
                            ))}
                        </NativeSelect>
                      </Campo>
                      {carro && <Linha label="Estado">{carro.estado || '—'}</Linha>}
                    </Grelha>
                  </Bloco>
                )}

                {/* Dados da venda: editam-se aqui (e no Financeiro), nunca nas Operações. */}
                {c.tipo === 'compra' && !porFechar && carro && (
                  <>
                    <DadosVenda carro={carro} contrato={c} movs={movs.filter((m) => m.carro_id === carro.id)} />
                    <Bloco titulo="Financiamento">
                      <Grelha>
                        {!vazio(c.desconto_comercial) && (
                          <Linha label="Desconto comercial">{euroOu(c.desconto_comercial)}</Linha>
                        )}
                        <DocFinanciamento contrato={c} />
                      </Grelha>
                    </Bloco>
                  </>
                )}
                {c.tipo === 'compra' && !porFechar && !carro && (
                  <Bloco titulo="Dados da venda">
                    <p className="text-xs text-amber-500">
                      Escolha a viatura vendida (bloco Viatura) para editar os dados da venda e a ficha do cliente.
                    </p>
                    <Grelha>
                      <Linha label="Valor faturado (c/ IVA)">
                        {vazio(c.valor_faturado) ? 'igual ao valor real' : euroOu(c.valor_faturado)}
                      </Linha>
                      <Linha label="Entrada inicial / outro valor">
                        {euroOu(c.entrada_inicial)}
                        {c.entrada_descricao ? ` · ${c.entrada_descricao}` : ''}
                      </Linha>
                      <Linha label="Comissão de financiamento">
                        {vazio(c.comissao_financiamento_pct) ? '—' : `${toNum(c.comissao_financiamento_pct)}%`}
                      </Linha>
                      {!vazio(c.desconto_comercial) && (
                        <Linha label="Desconto comercial">{euroOu(c.desconto_comercial)}</Linha>
                      )}
                      <DocFinanciamento contrato={c} />
                    </Grelha>
                  </Bloco>
                )}

                <Bloco titulo={`Movimentos ligados (${movimentos.length})`}>
                  {movimentos.length ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Data</TableHead>
                          <TableHead>Tipo</TableHead>
                          <TableHead>Descrição</TableHead>
                          <TableHead className="text-right">Valor</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {movimentos.map((m) => (
                          <TableRow key={m.id}>
                            <TableCell className="whitespace-nowrap text-xs">{dataPt(m.data)}</TableCell>
                            <TableCell className="text-xs">
                              {[m.tipo, m.categoria].filter(Boolean).join(' · ')}
                            </TableCell>
                            <TableCell className="text-xs">{m.descricao || m.contraparte || '—'}</TableCell>
                            <TableCell className="text-right text-xs">{euroOu(m.valor)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Nenhum movimento do Financeiro ligado a este contrato
                      {c.tipo === 'compra' ? ' (a venda ainda não foi registada no Financeiro?).' : '.'}
                    </p>
                  )}
                </Bloco>

                {outros.length > 0 && (
                  <Bloco titulo="Outros contratos do mesmo cliente">
                    <ul className="space-y-1">
                      {outros.map((o) => (
                        <li key={o.id}>
                          <button
                            type="button"
                            className="text-left text-sm text-primary hover:underline"
                            onClick={() => onAbrir(o)}
                          >
                            #{o.id} · {TIPOS[o.tipo] || o.tipo} · {dataPt(o.data_entrada)}
                            {o.data_saida && o.tipo !== 'compra' ? ` → ${dataPt(o.data_saida)}` : ''}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </Bloco>
                )}
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
