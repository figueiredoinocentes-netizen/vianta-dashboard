import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/operacoes/shared';
import { errorMessage, useCarros, useUpdateCarroField, useVendasContratos } from '@/hooks/useOperacoes';
import { createCentral, uploadFatura } from '@/lib/operacoes/central';
import { FONTES, FONTE_SLOT_COMPRA, dataPt, fonteDaLead } from '@/lib/operacoes/contratos';
import { eur, ivaVenda, toNum } from '@/lib/operacoes/custos';
import { nomeCarro } from '@/lib/operacoes/identidadeViatura';
import type { Contrato } from '@/lib/operacoes/types';
import {
  gravarCampos,
  numOuNull,
  registarComissaoFinanciamento,
  round2,
  valorComissaoFinanciamento,
  valoresVenda,
} from '@/lib/operacoes/vendaDetalhes';
import { useMargemNegociacao } from '@/lib/operacoes/negociacao';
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
 * Fecho da venda, feito pela comercial no contrato de compra. Só o que a comercial sabe:
 * cliente, titular, tipo de cliente, viatura e preço, fonte, entrada inicial, crédito (prestação, prazo,
 * comissão da financeira e comprovativo) e slot. A comissão fica no Financeiro como provisória.
 * Ao gravar: completa o contrato, cria a ficha do titular, regista a venda no Financeiro como provisória
 * (IVA da ficha da viatura; a fatura associa-se depois), passa a viatura a Vendido,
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
    for (const x of contratos)
      if (x.ghl_contact_id && x.id !== c.id && !m.has(x.ghl_contact_id)) m.set(x.ghl_contact_id, x);
    return [...m.values()].sort((a, b) => a.cliente_nome.localeCompare(b.cliente_nome));
  }, [contratos, c.id]);

  // Cliente: '' = o contacto deste contrato; senão o ghl_contact_id de um cliente existente.
  const [clienteContacto, setClienteContacto] = useState('');
  const clienteOutro = clientesExistentes.find((x) => x.ghl_contact_id === clienteContacto);
  const clienteNome = clienteOutro?.cliente_nome || c.cliente_nome;
  const [titularOutro, setTitularOutro] = useState(false);
  const [titular, setTitular] = useState(lead?.nome || c.cliente_nome);
  const titularNome = (titularOutro || clienteOutro ? titular : clienteNome).trim();
  const [tipoCliente, setTipoCliente] = useState<string>(c.tipo_cliente || '');

  const [carroId, setCarroId] = useState(c.carro_id ? String(c.carro_id) : '');
  const carro = carros.find((x) => String(x.id) === carroId);
  const precoFicha = carro?.preco_venda != null && carro.preco_venda !== '' ? toNum(carro.preco_venda) : null;
  // Preço e IVA vêm da ficha da viatura e não se mudam aqui; a negociação entra como desconto comercial.
  const ivaFicha = carro ? ivaVenda(carro) : null;
  const [desconto, setDesconto] = useState('');

  const [fonte, setFonte] = useState(fonteDaLead(c.fonte) || fonteDaLead(lead?.fonte, lead));
  const [entrada, setEntrada] = useState('');
  const [comprovativo, setComprovativo] = useState<File | null>(null);
  // Crédito: se sim, prestação final, prazo e comissão da financeira (registada no Financeiro como provisória).
  const [credito, setCredito] = useState<'' | 'sim' | 'nao'>('');
  const [prestacao, setPrestacao] = useState('');
  const [prazo, setPrazo] = useState('');
  const [comPct, setComPct] = useState('');
  const [comIva, setComIva] = useState('');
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

  const data = c.data_entrada?.slice(0, 10) || new Date().toISOString().slice(0, 10);
  const desc = toNum(desconto);
  const t = precoFicha != null ? round2(precoFicha - desc) : 0;
  const margemNeg = useMargemNegociacao();
  const comPctN = toNum(comPct);
  const comissao = credito === 'sim' && comPctN > 0 && t > 0 ? valorComissaoFinanciamento(comPctN, t) : 0;

  async function gravar() {
    if (!titularNome) return toast.error('Indique o titular da fatura/crédito.');
    if (!tipoCliente) return toast.error('Escolha o tipo de cliente.');
    if (!carro) return toast.error('Escolha a viatura vendida.');
    if (precoFicha == null)
      return toast.error('A viatura não tem preço de venda na ficha: tem de ser preenchido em Operações.');
    if (desc < 0 || t <= 0) return toast.error('O desconto comercial não pode ser negativo nem maior que o preço.');
    if (!fonte) return toast.error('Escolha a fonte.');
    // Tudo obrigatório exceto desconto comercial, entrada inicial e comissão da financeira (decidido 2026-12-14).
    if (!slot) return toast.error('Indique se o cliente fica em slot.');
    if (slot === 'sim' && !(toNum(slotSemanal) > 0)) return toast.error('Indique o valor do slot (€/semana).');
    if (!credito) return toast.error('Indique se a venda é com crédito.');
    if (credito === 'sim') {
      if (!(toNum(prestacao) > 0)) return toast.error('Indique o valor da prestação final.');
      if (!(toNum(prazo) > 0)) return toast.error('Indique o prazo do crédito (meses).');
      if (!comprovativo) return toast.error('Anexe o comprovativo do crédito.');
      if (comissao > 0 && comIva === '') return toast.error('Escolha o IVA da comissão da financeira (0% ou 23%).');
      if (comissao > 0 && !financeira.trim()) return toast.error('Indique a financeira da comissão.');
    }
    setAGuardar(true);
    try {
      const comp = comprovativo ? await uploadFatura(comprovativo, data) : null;
      // Pessoa dona do contrato (tabela única de pessoas). O titular da fatura/crédito só ganha
      // ficha própria quando é outra pessoa (ex.: familiar).
      const pessoaId = (clienteOutro ? clienteOutro.cliente_id : c.cliente_id) ?? null;
      const mesmaPessoa = titularNome.toLowerCase() === clienteNome.trim().toLowerCase();
      let titularId: number | null = null;
      if (!mesmaPessoa || !pessoaId) {
        const [novo] = await createCentral<{ id: number }>('clientes', {
          nome: titularNome,
          ...(titularNome === (lead?.nome || '').trim()
            ? { email: lead?.email || null, telefone: lead?.telemovel || null }
            : {}),
        });
        titularId = novo?.id ?? null;
      }
      const cli = { id: (mesmaPessoa ? pessoaId : titularId) ?? titularId ?? pessoaId };
      await gravarCampos('vendas', c.id, {
        carro_id: carro.id,
        data_saida: data,
        // Único valor do ticket. O valor faturado só se grava se a fatura for de outro valor (Dados da venda).
        valor_total: round2(t),
        valor_faturado: null,
        desconto_comercial: desc > 0 ? round2(desc) : null,
        fonte,
        tipo_cliente: tipoCliente,
        ...(clienteOutro
          ? {
              cliente_nome: clienteOutro.cliente_nome,
              ghl_contact_id: clienteOutro.ghl_contact_id,
            }
          : {}),
        entrada_inicial: numOuNull(entrada),
        registo_fechado_em: new Date().toISOString(),
        ...(credito === 'sim' && comPctN > 0 ? { comissao_financiamento_pct: round2(comPctN) } : {}),
        ...(pessoaId ? { cliente_id: pessoaId } : cli.id ? { cliente_id: cli.id } : {}),
        titular_id: !mesmaPessoa && titularId ? titularId : null,
      });
      if (comissao > 0) await registarComissaoFinanciamento(carro, c.id, data, comissao, Number(comIva), financeira.trim());
      await createCentral('financeiro', {
        carro_id: carro.id,
        venda_id: c.id,
        data,
        tipo: 'Venda',
        categoria: 'Venda de viatura',
        descricao: `Venda da viatura ${[carro.matricula, nomeCarro(carro)].filter(Boolean).join(' · ')}`,
        contraparte: titularNome,
        centro_custo: 'Stand',
        // Provisório: segue o valor do contrato até se associar a fatura.
        ...valoresVenda(t, ivaFicha),
        ghl_lead_id: c.ghl_opportunity_id || null,
        estado_validacao: 'provisorio',
      });
      if (cli?.id) await updateCarro(carro, 'cliente_id', cli.id);
      if ((carro.data_venda || '').slice(0, 10) !== data) await updateCarro(carro, 'data_venda', data);
      if (carro.estado !== 'Vendido') await updateCarro(carro, 'estado', 'Vendido');
      if (aluguerAberto && terminarAluguer) {
        await gravarCampos('vendas', aluguerAberto.id, {
          data_saida: data,
          motivo_saida: 'comprou viatura',
        });
      }
      if (slot === 'sim') {
        await createCentral('vendas', {
          tipo: 'slot',
          carro_id: null,
          motorista_id: clienteOutro?.motorista_id ?? c.motorista_id ?? null,
          cliente_id: pessoaId,
          ghl_contact_id: contactoCliente || null,
          cliente_nome: clienteNome,
          data_entrada: data,
          valor_semanal: numOuNull(slotSemanal),
          fonte: FONTE_SLOT_COMPRA,
          tipo_cliente: tipoCliente,
          registado_por: 'fecho-venda',
        });
      }
      // Crédito e comprovativo gravam-se no fim: se a coluna ainda não existir, o resto já ficou feito.
      try {
        await gravarCampos('vendas', c.id, {
          com_credito: credito === 'sim',
          ...(credito === 'sim'
            ? { prestacao_mensal: numOuNull(prestacao), prazo_credito_meses: Math.round(toNum(prazo)) }
            : {}),
          ...(comp ? { comprovativo_credito: comp, comprovativo_credito_nome: comprovativo!.name } : {}),
        });
      } catch (e) {
        toast.warning(`Venda fechada, mas os dados do crédito não ficaram no contrato: ${errorMessage(e)}`);
      }
      await Promise.all(
        ['financeiro', 'vendas', 'vendas_margem', 'clientes', 'carros'].map((k) =>
          qc.invalidateQueries({ queryKey: ['central', k] }),
        ),
      );
      toast.success('Venda fechada e registada no Financeiro (provisória até associar a fatura).');
    } catch (e) {
      toast.error(`Erro ao fechar a venda: ${errorMessage(e)}`);
    } finally {
      setAGuardar(false);
    }
  }

  return (
    <section
      className="space-y-3"
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.preventDefault();
      }}
    >
      <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
        <F label="Cliente (quem fica com o carro)">
          <NativeSelect
            className={cn(cls, 'w-full')}
            value={clienteContacto}
            onChange={(e) => setClienteContacto(e.target.value)}
          >
            <option value="">{c.cliente_nome} (contacto deste negócio)</option>
            {clientesExistentes.map((x) => (
              <option key={x.ghl_contact_id!} value={x.ghl_contact_id!}>
                {x.cliente_nome} · já cliente
              </option>
            ))}
          </NativeSelect>
        </F>
        <F label="Titular (fatura / crédito)">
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
        <F label="Tipo de cliente" falta={!tipoCliente}>
          <NativeSelect
            className={cn(cls, 'w-full')}
            value={tipoCliente}
            onChange={(e) => setTipoCliente(e.target.value)}
          >
            <option value="">— escolher —</option>
            <option value="TVDE">Motorista TVDE</option>
            <option value="Investidor">Investidor</option>
            <option value="Particular">Particular</option>
          </NativeSelect>
        </F>
      </div>
      {aluguerAberto && (
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={terminarAluguer} onChange={(e) => setTerminarAluguer(e.target.checked)} />
          Terminar o aluguer #{aluguerAberto.id} (desde {dataPt(aluguerAberto.data_entrada)}) a {dataPt(data)}, motivo
          "comprou viatura"
        </label>
      )}

      <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
        <F label="Carro vendido" falta={!carro}>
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
        <F label="Preço de venda da ficha (€, c/ IVA)" falta={!!carro && precoFicha == null}>
          <Input
            className={cls}
            value={precoFicha != null ? eur(precoFicha) : carro ? 'sem preço na ficha' : '—'}
            disabled
          />
          {carro && precoFicha == null && (
            <p className="mt-1 text-[11px] text-amber-500">Falta o preço de venda na ficha da viatura (Operações).</p>
          )}
          {carro && precoFicha != null && ivaFicha == null && (
            <p className="mt-1 text-[11px] text-amber-500">
              Sem IVA da venda na ficha: a venda fecha na mesma e fica com aviso no Financeiro.
            </p>
          )}
          {ivaFicha != null && <p className="mt-1 text-[11px] text-muted-foreground">IVA {ivaFicha}%</p>}
        </F>
        <F label="Desconto comercial (€) · opcional">
          <Input
            className={cls}
            inputMode="decimal"
            value={desconto}
            placeholder="0"
            onChange={(e) => setDesconto(e.target.value)}
          />
          {precoFicha != null && (
            <p className="mt-1 text-[11px] text-muted-foreground">
              Valor final ao cliente: <span className="font-semibold text-foreground">{eur(t)}</span>
            </p>
          )}
          {margemNeg != null && desc > margemNeg && (
            <p className="mt-1 text-[11px] text-amber-500">
              Acima da margem de negociação ({eur(margemNeg)}).
            </p>
          )}
        </F>
      </div>

      <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
        <F label="Fonte" falta={!fonte}>
          <NativeSelect className={cn(cls, 'w-full')} value={fonte} onChange={(e) => setFonte(e.target.value)}>
            <option value="">— escolher —</option>
            {FONTES.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </NativeSelect>
          {c.fonte && <p className="mt-1 text-[11px] text-muted-foreground">No CRM: {c.fonte}</p>}
        </F>
        <F label="Entrada inicial (€) · opcional">
          <Input className={cls} inputMode="decimal" value={entrada} onChange={(e) => setEntrada(e.target.value)} />
        </F>
        <F label="Com crédito?" falta={!credito}>
          <NativeSelect
            className={cn(cls, 'w-full')}
            value={credito}
            onChange={(e) => setCredito(e.target.value as typeof credito)}
          >
            <option value="">— escolher —</option>
            <option value="sim">Sim</option>
            <option value="nao">Não (pronto pagamento)</option>
          </NativeSelect>
        </F>
      </div>

      {credito === 'sim' && (
        <div className="grid grid-cols-1 gap-x-4 gap-y-2 rounded-lg border border-border p-3 sm:grid-cols-3">
          <F label="Prestação final (€/mês)" falta={!(toNum(prestacao) > 0)}>
            <Input className={cls} inputMode="decimal" value={prestacao} onChange={(e) => setPrestacao(e.target.value)} />
          </F>
          <F label="Prazo (meses)" falta={!(toNum(prazo) > 0)}>
            <Input
              className={cls}
              inputMode="numeric"
              value={prazo}
              placeholder="ex.: 120"
              onChange={(e) => setPrazo(e.target.value)}
            />
          </F>
          <F label="Comprovativo do crédito (intermediário)" falta={!comprovativo}>
            <Input
              type="file"
              accept="application/pdf,image/*"
              className={cn(cls, 'file:mr-2 file:text-xs')}
              onChange={(e) => setComprovativo(e.target.files?.[0] || null)}
            />
          </F>
          <F label="Comissão da financeira (% do valor da venda) · opcional">
            <Input className={cls} inputMode="decimal" value={comPct} onChange={(e) => setComPct(e.target.value)} />
            {comissao > 0 && (
              <p className="mt-1 text-[11px] text-muted-foreground">
                = {eur(comissao)} sobre {eur(t)}
              </p>
            )}
          </F>
          {comissao > 0 && (
            <>
              <F label="IVA da comissão" falta={comIva === ''}>
                <NativeSelect className={cn(cls, 'w-full')} value={comIva} onChange={(e) => setComIva(e.target.value)}>
                  <option value="">— escolher —</option>
                  <option value="23">23%</option>
                  <option value="0">0%</option>
                </NativeSelect>
              </F>
              <F label="Financeira" falta={!financeira.trim()}>
                <Input className={cls} value={financeira} onChange={(e) => setFinanceira(e.target.value)} />
              </F>
            </>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
        <F label="Fica em slot connosco?" falta={!slot}>
          <NativeSelect
            className={cn(cls, 'w-full')}
            value={slot}
            onChange={(e) => setSlot(e.target.value as typeof slot)}
          >
            <option value="">— escolher —</option>
            <option value="sim">Sim</option>
            <option value="nao">Não</option>
          </NativeSelect>
        </F>
        {slot === 'sim' && (
          <F label="Valor do slot (€/semana)" falta={!(toNum(slotSemanal) > 0)}>
            <Input
              className={cls}
              inputMode="decimal"
              value={slotSemanal}
              onChange={(e) => setSlotSemanal(e.target.value)}
            />
          </F>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
        <p className="text-[11px] text-muted-foreground">
          A venda fica registada no Financeiro como provisória até se associar a fatura.
        </p>
        <Button type="button" size="sm" disabled={aGuardar} onClick={() => void gravar()}>
          <Lock className="mr-1 h-3.5 w-3.5" /> {aGuardar ? 'A gravar…' : 'Fechar registo'}
        </Button>
      </div>
    </section>
  );
}
