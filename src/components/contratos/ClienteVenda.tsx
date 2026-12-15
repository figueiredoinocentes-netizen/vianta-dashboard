import { useEffect, useState, type ReactNode } from 'react';
import { Lock, Pencil } from 'lucide-react';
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
import { Bloco, Grelha, Linha } from './blocos';

type Campo = (typeof CAMPOS_CLIENTE)[number]['k'];
const vazio = (v: unknown) => v == null || String(v).trim() === '';

/**
 * Card Cliente da venda: ficha (NIF, morada, CC, data de nascimento, contactos) bloqueada, com Editar.
 * Fontes: pasta de financiamento (lida pelo Hermes, prevalece) e CRM (só preenche o que estiver vazio).
 * `extra`: linhas de contexto (Frota360, contactos GHL, lead) mostradas depois da ficha.
 */
export function ClienteVenda({
  cliente,
  contrato,
  extra,
}: {
  cliente: Cliente;
  contrato: Contrato;
  extra?: ReactNode;
}) {
  const [editando, setEditando] = useState(false);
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
      if (alterados.length) toast.success('Dados do cliente guardados');
      setEditando(false);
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
    setEditando(true);
    toast.info('Dados da pasta aplicados. Confirme e feche o registo.');
  }

  const botao = editando ? (
    <Button type="button" size="sm" className="h-7" disabled={aGuardar} onClick={() => void guardar()}>
      <Lock className="mr-1 h-3.5 w-3.5" /> {aGuardar ? 'A guardar…' : 'Fechar registo'}
    </Button>
  ) : (
    <Button type="button" size="sm" variant="outline" className="h-7" onClick={() => setEditando(true)}>
      <Pencil className="mr-1 h-3.5 w-3.5" /> Editar
    </Button>
  );
  // Campos que a declaração de circulação precisa: a amarelo quando faltam.
  const essenciais = new Set<Campo>(['nif', 'morada', 'cc_numero']);

  return (
    <Bloco titulo="Cliente" acao={botao}>
      <div
        className="space-y-3"
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault();
        }}
      >
        {editando && (
          <div className="flex flex-wrap justify-end gap-2">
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
        )}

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

        {editando ? (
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
        ) : (
          <Grelha>
            {CAMPOS_CLIENTE.map(({ k, label }) => {
              const v = cliente[k];
              const falta = vazio(v) && essenciais.has(k);
              return (
                <Linha key={k} label={label} aviso={falta}>
                  {vazio(v) ? (falta ? 'por preencher' : '—') : k === 'data_nascimento' ? String(v).slice(0, 10).split('-').reverse().join('/') : k === 'pasta_financiamento' ? (
                    <a href={String(v)} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                      abrir pasta
                    </a>
                  ) : (
                    String(v)
                  )}
                </Linha>
              );
            })}
            {extra}
          </Grelha>
        )}
      </div>
    </Bloco>
  );
}

function paraForm(c: Cliente): Record<Campo, string> {
  return Object.fromEntries(
    CAMPOS_CLIENTE.map(({ k }) => [k, k === 'data_nascimento' ? String(c[k] ?? '').slice(0, 10) : String(c[k] ?? '')]),
  ) as Record<Campo, string>;
}

