import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage, useClientes } from '@/hooks/useOperacoes';
import { createCentral } from '@/lib/operacoes/central';
import { eComissaoFinanciamento, eur, toNum } from '@/lib/operacoes/custos';
import type { Carro, Contrato, Movimento } from '@/lib/operacoes/types';
import {
  gravarCampos,
  numOuNull,
  registarComissaoFinanciamento,
  valorComissaoFinanciamento,
  valorFaturadoDe,
} from '@/lib/operacoes/vendaDetalhes';
import { ClienteVenda } from './ClienteVenda';
import { Field, NativeSelect } from '@/components/operacoes/shared';

const str = (v: unknown) => (v == null ? '' : String(v));

/**
 * Dados da venda já registada (contrato de compra): valor real vs. valor faturado, entrada inicial,
 * comissão do financiamento e cliente. Só do lado das vendas: contrato (Contratos) e venda no Financeiro.
 * As Operações só registam custos.
 */
export function DadosVenda({ carro, contrato, movs }: { carro: Carro; contrato: Contrato; movs: Movimento[] }) {
  const qc = useQueryClient();
  const { data: clientes = [] } = useClientes();
  // Ficha da fatura (NIF, morada, CC): do titular quando é outra pessoa, senão do próprio cliente.
  const idFicha = contrato.titular_id ?? contrato.cliente_id;
  const cliente = idFicha ? clientes.find((c) => c.id === idFicha) : undefined;
  const valorReal = str(contrato.valor_total);
  const [faturado, setFaturado] = useState(str(contrato.valor_faturado));
  const [entrada, setEntrada] = useState(str(contrato.entrada_inicial));
  const [entradaDesc, setEntradaDesc] = useState(str(contrato.entrada_descricao));
  const [pct, setPct] = useState(str(contrato.comissao_financiamento_pct));
  const [ivaCom, setIvaCom] = useState('');
  const [financeira, setFinanceira] = useState('');
  const [aGuardar, setAGuardar] = useState(false);
  useEffect(() => {
    setFaturado(str(contrato.valor_faturado));
    setEntrada(str(contrato.entrada_inicial));
    setEntradaDesc(str(contrato.entrada_descricao));
    setPct(str(contrato.comissao_financiamento_pct));
  }, [contrato]);

  const comissoes = movs.filter(eComissaoFinanciamento);
  const comissaoRegistada = comissoes.reduce((a, m) => a + toNum(m.valor), 0);
  // Vazio = a fatura é do valor real da venda (o único valor do ticket, no contrato).
  const valorFat = valorFaturadoDe({ valor_total: valorReal, valor_faturado: faturado.trim() === '' ? null : faturado });
  const pctN = toNum(pct);
  const comissaoCalc = pctN > 0 && valorFat > 0 ? valorComissaoFinanciamento(pctN, valorFat) : 0;
  const diferenca = toNum(valorReal) && valorFat ? toNum(valorReal) - valorFat : 0;

  const recarregar = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['central', 'vendas'] }),
      qc.invalidateQueries({ queryKey: ['central', 'financeiro'] }),
      qc.invalidateQueries({ queryKey: ['central', 'clientes'] }),
    ]);

  async function guardar() {
    if (pctN && !comissoes.length && comissaoCalc && ivaCom === '')
      return toast.error('Escolha o IVA da comissão do financiamento (0% ou 23%).');
    setAGuardar(true);
    try {
      const campos: Record<string, unknown> = {};
      const numeros = { valor_faturado: faturado, entrada_inicial: entrada, comissao_financiamento_pct: pct } as const;
      for (const [k, v] of Object.entries(numeros)) {
        let novo = numOuNull(v);
        // Igual ao valor real não se guarda: o valor da venda fica num só sítio (valor_total).
        if (k === 'valor_faturado' && novo != null && novo === numOuNull(valorReal)) novo = null;
        if (novo !== numOuNull(str(contrato[k as keyof Contrato]))) campos[k] = novo;
      }
      if ((entradaDesc.trim() || null) !== (str(contrato.entrada_descricao).trim() || null))
        campos.entrada_descricao = entradaDesc.trim() || null;
      await gravarCampos('vendas', contrato.id, campos);
      if (!comissoes.length && comissaoCalc) {
        const data = contrato.data_entrada || new Date().toISOString().slice(0, 10);
        await registarComissaoFinanciamento(carro, contrato.id, data, comissaoCalc, Number(ivaCom), financeira.trim());
      }
      await recarregar();
      toast.success('Dados da venda guardados');
    } catch (e) {
      toast.error(`Erro ao guardar a venda: ${errorMessage(e)}`);
    } finally {
      setAGuardar(false);
    }
  }

  async function criarCliente() {
    try {
      const [novo] = await createCentral<{ id: number }>('clientes', {
        nome: contrato.cliente_nome || 'Cliente',
        ghl_contact_id: contrato.ghl_contact_id || null,
      });
      if (!novo?.id) throw new Error('A API não devolveu o cliente criado');
      await gravarCampos('vendas', contrato.id, { cliente_id: novo.id });
      if (carro.cliente_id == null) await gravarCampos('carros', carro.id, { cliente_id: novo.id });
      await Promise.all([recarregar(), qc.invalidateQueries({ queryKey: ['central', 'carros'] })]);
    } catch (e) {
      toast.error(`Erro ao criar o cliente: ${errorMessage(e)}`);
    }
  }

  return (
    <div className="space-y-3">
      <section
        className="space-y-3 rounded-lg border border-border p-3"
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault();
        }}
      >
        <h4 className="text-sm font-semibold">Venda · {contrato.cliente_nome}</h4>
        {contrato.com_credito != null && (
          <p className="text-xs text-muted-foreground">
            {contrato.com_credito
              ? `Com crédito · prestação ${contrato.prestacao_mensal != null && contrato.prestacao_mensal !== '' ? eur(toNum(contrato.prestacao_mensal)) : '—'}/mês · ${contrato.prazo_credito_meses ?? '—'} meses`
              : 'Pronto pagamento (sem crédito)'}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Valor real da venda (€, c/ IVA)">
            <Input value={valorReal ? eur(toNum(valorReal)) : '—'} disabled />
            <p className="mt-1 text-[11px] text-muted-foreground">
              Único valor da venda (campo Valor do contrato). A venda provisória no Financeiro acompanha-o.
            </p>
          </Field>
          <Field label="Valor faturado (€, c/ IVA)">
            <Input
              inputMode="decimal"
              value={faturado}
              placeholder="igual ao valor real"
              onChange={(e) => setFaturado(e.target.value)}
            />
            <p className="mt-1 text-[11px] text-muted-foreground">Só se a fatura for de outro valor (ex.: só o financiado).</p>
            {diferenca !== 0 && (
              <p className="mt-1 text-[11px] text-muted-foreground">Diferença para o valor real: {eur(diferenca)}</p>
            )}
          </Field>
          <Field label="Entrada inicial / outro valor (€, c/ IVA)">
            <Input inputMode="decimal" value={entrada} onChange={(e) => setEntrada(e.target.value)} />
          </Field>
          <Field label="Descrição da entrada / outro valor">
            <Input value={entradaDesc} placeholder="Ex.: entrada em dinheiro, retoma…" onChange={(e) => setEntradaDesc(e.target.value)} />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Comissão do financiamento (% da fatura c/ IVA)">
            <Input inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} />
            {comissaoCalc > 0 && (
              <p className="mt-1 text-[11px] text-muted-foreground">= {eur(comissaoCalc)} sobre {eur(valorFat)}</p>
            )}
          </Field>
          {!comissoes.length && comissaoCalc > 0 && (
            <>
              <Field label="IVA da comissão">
                <NativeSelect value={ivaCom} onChange={(e) => setIvaCom(e.target.value)}>
                  <option value="">— escolher —</option>
                  <option value="23">23%</option>
                  <option value="0">0%</option>
                </NativeSelect>
              </Field>
              <Field label="Financeira">
                <Input value={financeira} onChange={(e) => setFinanceira(e.target.value)} />
              </Field>
            </>
          )}
        </div>
        {!!comissoes.length && (
          <p className="text-[11px] text-muted-foreground">
            Comissão do financiamento registada no Financeiro: {eur(comissaoRegistada)}
            {comissaoCalc && Math.abs(comissaoCalc - comissaoRegistada) > 0.01
              ? ` (a % dá ${eur(comissaoCalc)}: corrija o movimento no Financeiro)`
              : ''}
            .
          </p>
        )}

        <div className="flex justify-end">
          <Button type="button" size="sm" disabled={aGuardar} onClick={() => void guardar()}>
            {aGuardar ? 'A guardar…' : 'Guardar dados da venda'}
          </Button>
        </div>
      </section>

      {cliente ? (
        <ClienteVenda cliente={cliente} contrato={contrato} />
      ) : (
        <div className="flex items-center justify-between rounded-lg border border-dashed border-border p-3 text-xs">
          <span className="text-muted-foreground">Sem ficha de cliente (NIF, morada, CC) nesta venda.</span>
          <Button type="button" size="sm" variant="outline" onClick={() => void criarCliente()}>
            Criar ficha do cliente
          </Button>
        </div>
      )}
    </div>
  );
}
