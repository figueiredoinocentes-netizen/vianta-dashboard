import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/operacoes/shared';
import { errorMessage, useCarros, useUpdateCarroField, useVendasContratos } from '@/hooks/useOperacoes';
import { createCentral } from '@/lib/operacoes/central';
import { FONTES, dataPt, fonteDaLead } from '@/lib/operacoes/contratos';
import { eur, ivaVenda, toNum } from '@/lib/operacoes/custos';
import { nomeCarro } from '@/lib/operacoes/identidadeViatura';
import type { Contrato } from '@/lib/operacoes/types';
import {
  gravarCampos,
  numOuNull,
  registarComissaoFinanciamento,
  round2,
  valorComissaoFinanciamento,
} from '@/lib/operacoes/vendaDetalhes';
import type { Lead } from '@/lib/leads';
import { cn } from '@/lib/utils';

function F({ label, children, falta }: { label: string; children: React.ReactNode; falta?: boolean }) {
  return (
    <label className="block min-w-0">
      <span className={cn('text-[11px]', falta ? 'text-amber-500' : 'text-muted-foreground')}>{label}</span>
      {children}
    </label>
  );
}

const cls = 'h-8 text-xs';

/**
 * Fecho da venda de uma viatura, feito pela comercial no contrato de compra:
 * viatura, valor, fonte, cliente (quem usa o carro, dono do LTV) e titular (quem fica na fatura/crédito).
 * Ao gravar: completa o contrato, cria a ficha do titular, regista a venda no Financeiro como provisória
 * (a fatura associa-se depois na lista de vendas por validar), passa a viatura a Vendido,
 * termina o aluguer em curso do cliente e, se ficar em slot, cria o contrato de slot.
 */
export function FechoVenda({ contrato: c, lead }: { contrato: Contrato; lead?: Lead }) {
  const qc = useQueryClient();
  const { data: carros = [] } = useCarros();
  const { data: contratos = [] } = useVendasContratos();
  const updateCarro = useUpdateCarroField();

  // Clientes já existentes (um por contacto do CRM), para escolher quem fica com o carro.
  const clientesExistentes = useMemo(() => {
    const m = new Map<string, Contrato>();
    for (const x of contratos) if (x.ghl_contact_id && x.id !== c.id && !m.has(x.ghl_contact_id)) m.set(x.ghl_contact_id, x);
    return [...m.values()].sort((a, b) => a.cliente_nome.localeCompare(b.cliente_nome));
  }, [contratos, c.id]);

  const [carroId, setCarroId] = useState(c.carro_id ? String(c.carro_id) : '');
  const carro = carros.find((x) => String(x.id) === carroId);
  const [data, setData] = useState(c.data_entrada?.slice(0, 10) || new Date().toISOString().slice(0, 10));
  const [total, setTotal] = useState(c.valor_total != null && c.valor_total !== '' ? String(c.valor_total) : '');
  const [ivaEsc, setIvaEsc] = useState('');
  const ivaFicha = carro ? ivaVenda(carro) : null;
  const iva = ivaFicha != null ? String(ivaFicha) : ivaEsc;
  const [fonte, setFonte] = useState(
    (FONTES as readonly string[]).includes(c.fonte || '') ? c.fonte! : fonteDaLead(lead?.fonte || c.fonte),
  );
  // Cliente: '' = o contacto deste contrato; senão o ghl_contact_id de um cliente existente.
  const [clienteContacto, setClienteContacto] = useState('');
  const clienteOutro = clientesExistentes.find((x) => x.ghl_contact_id === clienteContacto);
  const clienteNome = clienteOutro?.cliente_nome || c.cliente_nome;
  const [titularOutro, setTitularOutro] = useState(false);
  const [titular, setTitular] = useState(lead?.nome || c.cliente_nome);
  const titularNome = (titularOutro || clienteOutro ? titular : clienteNome).trim();

  const [faturado, setFaturado] = useState('');
  const [entrada, setEntrada] = useState('');
  const [entradaDesc, setEntradaDesc] = useState('');
  const [pctCom, setPctCom] = useState('');
  const [ivaCom, setIvaCom] = useState('');
  const [financeira, setFinanceira] = useState('');
  const [slot, setSlot] = useState<'' | 'sim' | 'nao'>('');
  const [slotSemanal, setSlotSemanal] = useState('');

  // Aluguer em curso do cliente: termina na data da venda.
  const contactoCliente = clienteOutro?.ghl_contact_id || c.ghl_contact_id;
  const aluguerAberto = contactoCliente
    ? contratos.find((x) => x.tipo === 'aluguer' && !x.data_saida && x.ghl_contact_id === contactoCliente)
    : undefined;
  const [terminarAluguer, setTerminarAluguer] = useState(true);
  const [aGuardar, setAGuardar] = useState(false);

  const t = toNum(total);
  const semIva = iva === '' || !t ? null : round2(t / (1 + Number(iva) / 100));
  const valorFat = faturado.trim() === '' ? t : toNum(faturado);
  const comissao = toNum(pctCom) > 0 && valorFat > 0 ? valorComissaoFinanciamento(toNum(pctCom), valorFat) : 0;

  async function gravar() {
    if (!carro) return toast.error('Escolha a viatura vendida.');
    if (!t) return toast.error('Indique o valor da venda (c/ IVA).');
    if (iva === '') return toast.error('Escolha o IVA da venda.');
    if (!fonte) return toast.error('Escolha a fonte.');
    if (!titularNome) return toast.error('Indique o titular da fatura/crédito.');
    if (comissao && ivaCom === '') return toast.error('Escolha o IVA da comissão do financiamento.');
    if (!slot) return toast.error('Indique se o cliente fica em slot.');
    setAGuardar(true);
    try {
      const [cli] = await createCentral<{ id: number }>('clientes', {
        nome: titularNome,
        ...(titularNome === (lead?.nome || '').trim() ? { email: lead?.email || null, telefone: lead?.telemovel || null } : {}),
      });
      await gravarCampos('vendas', c.id, {
        carro_id: carro.id,
        data_entrada: data,
        data_saida: data,
        valor_total: round2(t),
        fonte,
        ...(clienteOutro ? { cliente_nome: clienteOutro.cliente_nome, ghl_contact_id: clienteOutro.ghl_contact_id } : {}),
        ...(clienteOutro && !c.tipo_cliente && clienteOutro.tipo_cliente ? { tipo_cliente: clienteOutro.tipo_cliente } : {}),
        valor_faturado: round2(valorFat),
        entrada_inicial: numOuNull(entrada),
        entrada_descricao: entradaDesc.trim() || null,
        comissao_financiamento_pct: numOuNull(pctCom),
        ...(cli?.id ? { cliente_id: cli.id } : {}),
      });
      await createCentral('financeiro', {
        carro_id: carro.id,
        venda_id: c.id,
        data,
        tipo: 'Venda',
        categoria: 'Venda de viatura',
        descricao: `Venda da viatura ${[carro.matricula, nomeCarro(carro)].filter(Boolean).join(' · ')}`,
        contraparte: titularNome,
        centro_custo: 'Stand',
        valor: round2(t),
        valor_sem_iva: semIva,
        iva: round2(t - (semIva ?? t)),
        ghl_lead_id: c.ghl_opportunity_id || null,
        estado_validacao: 'provisorio',
      });
      if (comissao) await registarComissaoFinanciamento(carro, c.id, data, comissao, Number(ivaCom), financeira.trim());
      if (cli?.id) await updateCarro(carro, 'cliente_id', cli.id);
      if (ivaFicha == null) await updateCarro(carro, 'iva_venda', Number(iva));
      if ((carro.data_venda || '').slice(0, 10) !== data) await updateCarro(carro, 'data_venda', data);
      if (carro.estado !== 'Vendido') await updateCarro(carro, 'estado', 'Vendido');
      if (aluguerAberto && terminarAluguer) {
        await gravarCampos('vendas', aluguerAberto.id, { data_saida: data, motivo_saida: 'comprou viatura' });
      }
      if (slot === 'sim') {
        await createCentral('vendas', {
          tipo: 'slot',
          carro_id: null,
          motorista_id: clienteOutro?.motorista_id ?? c.motorista_id ?? null,
          ghl_contact_id: contactoCliente || null,
          cliente_nome: clienteNome,
          data_entrada: data,
          valor_semanal: numOuNull(slotSemanal),
          fonte: 'Cliente existente',
          tipo_cliente: 'TVDE',
          registado_por: 'fecho-venda',
        });
      }
      await Promise.all(
        ['financeiro', 'vendas', 'vendas_margem', 'clientes', 'carros'].map((k) => qc.invalidateQueries({ queryKey: ['central', k] })),
      );
      toast.success('Venda fechada: registada no Financeiro como provisória até associar a fatura.');
    } catch (e) {
      toast.error(`Erro ao fechar a venda: ${errorMessage(e)}`);
    } finally {
      setAGuardar(false);
    }
  }

  return (
    <section
      className="space-y-3 rounded-lg border border-primary/50 p-3"
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.preventDefault();
      }}
    >
      <div>
        <h4 className="text-sm font-semibold">Fecho da venda</h4>
        <p className="text-[11px] text-muted-foreground">
          Ao gravar, a venda fica no Financeiro como provisória até se associar a fatura.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
        <F label="Viatura vendida" falta={!carro}>
          <NativeSelect className={cn(cls, 'w-full')} value={carroId} onChange={(e) => setCarroId(e.target.value)}>
            <option value="">— escolher —</option>
            {carros
              .filter((x) => x.estado !== 'Vendido' || String(x.id) === carroId)
              .sort((a, b) => (a.matricula || '').localeCompare(b.matricula || ''))
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {[x.matricula, nomeCarro(x)].filter(Boolean).join(' · ')}
                </option>
              ))}
          </NativeSelect>
        </F>
        <F label="Data da venda">
          <Input type="date" className={cls} value={data} onChange={(e) => setData(e.target.value)} />
        </F>
        <F label="Fonte" falta={!fonte}>
          <NativeSelect className={cn(cls, 'w-full')} value={fonte} onChange={(e) => setFonte(e.target.value)}>
            <option value="">— escolher —</option>
            {FONTES.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </NativeSelect>
        </F>
        <F label="Valor da venda (€, c/ IVA)" falta={!t}>
          <Input className={cls} inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} />
        </F>
        <F label="IVA da venda" falta={iva === ''}>
          {ivaFicha != null ? (
            <Input className={cls} value={`${ivaFicha}% (ficha comercial)`} disabled />
          ) : (
            <NativeSelect className={cn(cls, 'w-full')} value={ivaEsc} onChange={(e) => setIvaEsc(e.target.value)}>
              <option value="">— escolher —</option>
              <option value="23">23%</option>
              <option value="0">0%</option>
            </NativeSelect>
          )}
          {semIva != null && <p className="mt-1 text-[11px] text-muted-foreground">s/ IVA: {eur(semIva)}</p>}
        </F>
      </div>

      <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
        <F label="Cliente (quem fica com o carro · conta para o LTV)">
          <NativeSelect className={cn(cls, 'w-full')} value={clienteContacto} onChange={(e) => setClienteContacto(e.target.value)}>
            <option value="">{c.cliente_nome} (contacto deste negócio)</option>
            {clientesExistentes.map((x) => (
              <option key={x.ghl_contact_id!} value={x.ghl_contact_id!}>
                {x.cliente_nome} · já cliente
              </option>
            ))}
          </NativeSelect>
        </F>
        <F label="Titular da fatura / crédito">
          {clienteOutro || titularOutro ? (
            <Input className={cls} value={titular} onChange={(e) => setTitular(e.target.value)} />
          ) : (
            <div className="flex h-8 items-center gap-2 text-xs">
              <span>o próprio cliente</span>
              <button type="button" className="text-primary hover:underline" onClick={() => setTitularOutro(true)}>
                outra pessoa?
              </button>
            </div>
          )}
        </F>
      </div>
      {aluguerAberto && (
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={terminarAluguer} onChange={(e) => setTerminarAluguer(e.target.checked)} />
          Terminar o aluguer #{aluguerAberto.id} (desde {dataPt(aluguerAberto.data_entrada)}) nesta data, motivo
          "comprou viatura"
        </label>
      )}

      <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
        <F label="Valor faturado (€, c/ IVA)">
          <Input
            className={cls}
            inputMode="decimal"
            value={faturado}
            placeholder={t ? `${t} (igual à venda)` : 'igual à venda'}
            onChange={(e) => setFaturado(e.target.value)}
          />
        </F>
        <F label="Entrada inicial / outro valor (€)">
          <Input className={cls} inputMode="decimal" value={entrada} onChange={(e) => setEntrada(e.target.value)} />
        </F>
        <F label="Descrição da entrada">
          <Input className={cls} value={entradaDesc} placeholder="ex.: dinheiro, retoma…" onChange={(e) => setEntradaDesc(e.target.value)} />
        </F>
        <F label="Comissão do financiamento (%)">
          <Input className={cls} inputMode="decimal" value={pctCom} onChange={(e) => setPctCom(e.target.value)} />
          {comissao > 0 && <p className="mt-1 text-[11px] text-muted-foreground">= {eur(comissao)}</p>}
        </F>
        {comissao > 0 && (
          <>
            <F label="IVA da comissão" falta={ivaCom === ''}>
              <NativeSelect className={cn(cls, 'w-full')} value={ivaCom} onChange={(e) => setIvaCom(e.target.value)}>
                <option value="">— escolher —</option>
                <option value="23">23%</option>
                <option value="0">0%</option>
              </NativeSelect>
            </F>
            <F label="Financeira">
              <Input className={cls} value={financeira} onChange={(e) => setFinanceira(e.target.value)} />
            </F>
          </>
        )}
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
        <F label="Fica em slot connosco?" falta={!slot}>
          <NativeSelect className={cn(cls, 'w-full')} value={slot} onChange={(e) => setSlot(e.target.value as typeof slot)}>
            <option value="">— escolher —</option>
            <option value="sim">Sim</option>
            <option value="nao">Não</option>
          </NativeSelect>
        </F>
        {slot === 'sim' && (
          <F label="Valor semanal do slot (€)">
            <Input className={cls} inputMode="decimal" value={slotSemanal} placeholder="se já acordado" onChange={(e) => setSlotSemanal(e.target.value)} />
          </F>
        )}
      </div>

      <div className="flex justify-end">
        <Button type="button" size="sm" disabled={aGuardar} onClick={() => void gravar()}>
          {aGuardar ? 'A gravar…' : 'Fechar venda'}
        </Button>
      </div>
    </section>
  );
}
