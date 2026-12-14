import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage } from '@/hooks/useOperacoes';
import { useLeadsPorId } from '@/lib/leads';
import { updateCentralField } from '@/lib/operacoes/central';
import type { Cliente, Contrato } from '@/lib/operacoes/types';
import { CAMPOS_CLIENTE, gravarCampos } from '@/lib/operacoes/vendaDetalhes';
import { Field } from '@/components/operacoes/shared';

type Campo = (typeof CAMPOS_CLIENTE)[number]['k'];
const vazio = (v: unknown) => v == null || String(v).trim() === '';

/**
 * Dados do cliente da venda (NIF, morada, CC, data de nascimento, contactos).
 * Fontes: pasta de financiamento (lida pelo Hermes, prevalece) e CRM (só preenche o que estiver vazio).
 */
export function ClienteVenda({ cliente, contrato }: { cliente: Cliente; contrato: Contrato }) {
  const qc = useQueryClient();
  const recarregar = () => qc.invalidateQueries({ queryKey: ['central', 'clientes'] });
  const [form, setForm] = useState<Record<Campo, string>>(() => paraForm(cliente));
  const [aGuardar, setAGuardar] = useState(false);
  useEffect(() => setForm(paraForm(cliente)), [cliente]);

  const leads = useLeadsPorId(contrato.ghl_opportunity_id ? [contrato.ghl_opportunity_id] : []);
  const lead = leads.data?.[0];

  const estado = cliente.extracao_estado;
  const proposta = estado === 'concluido' ? cliente.extracao_resultado : null;

  // Enquanto o Hermes está a ler a pasta, volta a ler o cliente a cada 15 s.
  useEffect(() => {
    if (estado !== 'pedido' && estado !== 'em_curso') return;
    const t = setInterval(recarregar, 15_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);

  const alterados = CAMPOS_CLIENTE.filter(({ k }) => (form[k] || '') !== String(cliente[k] ?? ''));

  async function guardar() {
    setAGuardar(true);
    try {
      await gravarCampos(
        'clientes',
        cliente.id,
        Object.fromEntries(alterados.map(({ k }) => [k, form[k].trim() === '' ? null : form[k].trim()])),
      );
      await recarregar();
      toast.success('Dados do cliente guardados');
    } catch (e) {
      toast.error(`Erro ao guardar o cliente: ${errorMessage(e)}`);
    } finally {
      setAGuardar(false);
    }
  }

  function preencherDoCrm() {
    if (!lead) return toast.error('Este contrato não tem lead do CRM associada.');
    const novos = { ...form };
    let n = 0;
    // O CRM só completa o que estiver vazio: a pasta de financiamento prevalece.
    const doCrm: [Campo, string][] = [
      ['email', lead.email],
      ['telefone', lead.telemovel],
      ['nome', lead.nome],
    ];
    for (const [k, v] of doCrm) {
      if (vazio(novos[k]) && v) {
        novos[k] = v;
        n++;
      }
    }
    setForm(novos);
    toast[n ? 'success' : 'info'](n ? `${n} campo(s) preenchido(s) do CRM. Falta guardar.` : 'O CRM não tem nada novo para preencher.');
  }

  async function pedirHermes() {
    try {
      await updateCentralField('clientes', cliente.id, 'extracao_erro', null);
      await updateCentralField('clientes', cliente.id, 'extracao_pedida_em', new Date().toISOString());
      await updateCentralField('clientes', cliente.id, 'extracao_estado', 'pedido');
      await recarregar();
      toast.success('Pedido enviado ao Hermes. Os dados aparecem aqui para confirmar.');
    } catch (e) {
      toast.error(`Erro ao pedir a leitura: ${errorMessage(e)}`);
    }
  }

  function aplicarProposta() {
    if (!proposta) return;
    const novos = { ...form };
    // A pasta de financiamento prevalece: substitui o que lá estiver.
    for (const { k } of CAMPOS_CLIENTE) {
      const v = proposta[k];
      if (!vazio(v)) novos[k] = String(v);
    }
    setForm(novos);
    toast.info('Dados da pasta aplicados. Confirme e guarde.');
  }

  return (
    <section
      className="space-y-3 rounded-lg border border-border p-3"
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.preventDefault();
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">Cliente</h4>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={preencherDoCrm} disabled={!lead}>
            Preencher do CRM
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void pedirHermes()}
            disabled={estado === 'pedido' || estado === 'em_curso'}
          >
            {estado === 'pedido' || estado === 'em_curso' ? 'Hermes a ler a pasta…' : 'Ler pasta de financiamento (Hermes)'}
          </Button>
        </div>
      </div>

      {estado === 'erro' && (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
          O Hermes não conseguiu ler a pasta: {cliente.extracao_erro || 'sem detalhe'}
        </p>
      )}

      {proposta && (
        <div className="space-y-2 rounded-md border border-primary/40 bg-primary/5 p-2 text-xs">
          <div className="font-semibold">Lido da pasta de financiamento</div>
          <table className="w-full">
            <tbody>
              {CAMPOS_CLIENTE.filter(({ k }) => !vazio(proposta[k])).map(({ k, label }) => (
                <tr key={k} className="border-b border-border/40 last:border-0">
                  <td className="py-0.5 pr-2 text-muted-foreground">{label}</td>
                  <td className="py-0.5 font-medium">{String(proposta[k])}</td>
                  <td className="py-0.5 text-[11px] text-muted-foreground">{proposta.fontes?.[k] || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex justify-end">
            <Button type="button" size="sm" onClick={aplicarProposta}>
              Aplicar aos campos
            </Button>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {CAMPOS_CLIENTE.map(({ k, label }) => (
          <Field key={k} label={label} className={k === 'morada' || k === 'pasta_financiamento' ? 'sm:col-span-2' : undefined}>
            <Input
              type={k === 'data_nascimento' ? 'date' : 'text'}
              value={form[k]}
              placeholder={k === 'pasta_financiamento' ? 'Link da pasta no Drive (vazio = o Hermes procura pelo nome)' : undefined}
              onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
            />
          </Field>
        ))}
      </div>

      <div className="flex justify-end">
        <Button type="button" size="sm" disabled={!alterados.length || aGuardar} onClick={() => void guardar()}>
          {aGuardar ? 'A guardar…' : 'Guardar cliente'}
        </Button>
      </div>
    </section>
  );
}

function paraForm(c: Cliente): Record<Campo, string> {
  return Object.fromEntries(
    CAMPOS_CLIENTE.map(({ k }) => [k, k === 'data_nascimento' ? String(c[k] ?? '').slice(0, 10) : String(c[k] ?? '')]),
  ) as Record<Campo, string>;
}

