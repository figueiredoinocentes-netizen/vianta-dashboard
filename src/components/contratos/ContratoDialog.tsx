import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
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
import { fonteDaLead, TIPOS_CONTRATO as TIPOS, campoValor, dataPt, valorDe } from '@/lib/operacoes/contratos';
import { useQueryClient } from '@tanstack/react-query';
import { FechoVenda } from './FechoVenda';
import { ContratoCompra } from './ContratoCompra';
import { ContratoSemanal } from './ContratoSemanal';
import { Bloco, Grelha, Linha } from './blocos';
import { ClienteVenda } from './ClienteVenda';
import { sincronizarVendaProvisoria, vendasProvisorias } from '@/lib/operacoes/vendaDetalhes';
import { eur, toNum } from '@/lib/operacoes/custos';
import type { Contrato } from '@/lib/operacoes/types';
import { useLeadsPorId } from '@/lib/leads';

const vazio = (v: unknown) => v == null || v === '';
const euroOu = (v: unknown) => (vazio(v) ? '—' : eur(toNum(v)));

/** Comprovativo de emissão do crédito (intermediário): abre o ficheiro, ou permite anexá-lo se faltar. */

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
  // Pessoa dona do contrato (tabela única de pessoas) e, se for outra, o titular da fatura/crédito.
  const cliente = c
    ? (c.cliente_id ? clientes.find((x) => x.id === c.cliente_id) : undefined) ||
      (c.ghl_contact_id ? clientes.find((x) => x.ghl_contact_id === c.ghl_contact_id) : undefined)
    : undefined;
  const titular = c?.titular_id ? clientes.find((x) => x.id === c.titular_id) : undefined;
  // Ficha do Frota360 desta pessoa (motoristas.cliente_id).
  const frota = cliente ? motoristas.find((m) => m.cliente_id === cliente.id) : undefined;
  const frotaTexto = frota
    ? [frota.tipo, frota.estado].filter(Boolean).join(' · ') || 'ligado'
    : 'ainda não está no Frota360';
  const lead = leads?.[0];
  const movimentos = c
    ? movs.filter((m) => m.venda_id === c.id).sort((a, b) => (a.data || '').localeCompare(b.data || ''))
    : [];
  const outros = c && (c.cliente_id || c.ghl_contact_id)
    ? contratos
        .filter(
          (x) =>
            x.id !== c.id &&
            ((c.cliente_id && x.cliente_id === c.cliente_id) || (c.ghl_contact_id && x.ghl_contact_id === c.ghl_contact_id)),
        )
        .sort((a, b) => (a.data_entrada || '').localeCompare(b.data_entrada || ''))
    : [];
  const valor = c ? valorDe(c) : null;
  // Venda ainda por fechar: contrato de compra sem a venda registada no Financeiro.
  // Compra ainda sem venda no Financeiro: abre o fecho da venda (que cria a venda e fecha o registo).
  const porFechar = c?.tipo === 'compra' && !c.registo_fechado_em && !movimentos.some((m) => m.tipo === 'Venda');
  // Slot/Aluguer com o registo ainda por fechar: só o formulário da comercial (como o fecho da venda).
  const semanalPorFechar = (c?.tipo === 'slot' || c?.tipo === 'aluguer') && !c.registo_fechado_em;
  const titularDiferente = !!titular && titular.id !== cliente?.id;
  // Ficha da fatura (NIF, morada, CC): do titular quando é outra pessoa, senão do próprio cliente.
  const fichaCompra = titular || cliente;

  // Dados da lead (DB Leads Log), mostrados dentro do card do Cliente.
  const linhasLead = c?.ghl_opportunity_id ? (
    aCarregarLead ? (
      <Linha label="Lead">A carregar…</Linha>
    ) : erroLead || !lead ? (
      <Linha label="Lead" aviso>não encontrada na DB Leads Log</Linha>
    ) : (
      <>
        <Linha label="Oferta">{lead.oferta || '—'}</Linha>
        <Linha label="Registo da lead">{lead.data || '—'}</Linha>
        <Linha label="Fonte (formulário)">{lead.fonte || '—'}</Linha>
        <Linha label="Campanha">{lead.campanha || '—'}</Linha>
        <Linha label="Ad set">{lead.adset || '—'}</Linha>
        <Linha label="Criativo">{lead.criativo || '—'}</Linha>
      </>
    )
  ) : null;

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
            ) : semanalPorFechar ? (
              <ContratoSemanal
                key={c.id}
                contrato={c}
                fonteSugerida={fonteDaLead(lead?.fonte, lead) || undefined}
              />
            ) : (
              <div className="space-y-3">
                {c.tipo === 'slot' || c.tipo === 'aluguer' ? (
                  <ContratoSemanal
                    key={c.id}
                    contrato={c}
                    fonteSugerida={fonteDaLead(lead?.fonte, lead) || undefined}
                    extraCliente={
                      <>
                        {titularDiferente && <Linha label="Titular da fatura / crédito">{titular!.nome}</Linha>}
                        <Linha label="Frota360" aviso={!frota}>{frotaTexto}</Linha>
                        {cliente?.nif && <Linha label="NIF">{cliente.nif}</Linha>}
                        {cliente?.telefone && <Linha label="Telefone">{cliente.telefone}</Linha>}
                        {cliente?.email && <Linha label="Email">{cliente.email}</Linha>}
                        <Linha label="Contacto GHL" aviso={!c.ghl_contact_id}>
                          {c.ghl_contact_id || 'sem contacto (não entra no LTV)'}
                        </Linha>
                        <Linha label="Oportunidade GHL">{c.ghl_opportunity_id || '—'}</Linha>
                        {linhasLead}
                      </>
                    }
                  />
                ) : (
                  <>
                <ContratoCompra
                  key={c.id}
                  contrato={c}
                  valor={valor}
                  gravarValor={gravarValor}
                  movsCarro={carro ? movs.filter((m) => m.carro_id === carro.id) : []}
                  slot={outros.find((o) => o.tipo === 'slot')}
                />

                {fichaCompra ? (
                  <ClienteVenda
                    key={fichaCompra.id}
                    cliente={fichaCompra}
                    contrato={c}
                    extra={
                      <>
                        {titularDiferente && <Linha label="Cliente do contrato">{cliente?.nome || c.cliente_nome}</Linha>}
                        <Linha label="Frota360" aviso={!frota}>{frotaTexto}</Linha>
                        <Linha label="Contacto GHL" aviso={!c.ghl_contact_id}>
                          {c.ghl_contact_id || 'sem contacto (não entra no LTV)'}
                        </Linha>
                        <Linha label="Oportunidade GHL">{c.ghl_opportunity_id || '—'}</Linha>
                        {linhasLead}
                      </>
                    }
                  />
                ) : (
                  <Bloco titulo="Cliente">
                    <Grelha>
                      <Linha label="Nome">{c.cliente_nome}</Linha>
                      <Linha label="Ficha" aviso>sem ficha de pessoa ligada a este contrato</Linha>
                      {linhasLead}
                    </Grelha>
                  </Bloco>
                )}
                  </>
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
