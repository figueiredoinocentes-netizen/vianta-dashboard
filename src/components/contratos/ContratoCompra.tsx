import { useState } from 'react';
import { Lock, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/operacoes/shared';
import { useCarros, useUpdateContratoField } from '@/hooks/useOperacoes';
import { dataPt, fontesDoContrato } from '@/lib/operacoes/contratos';
import { eur, toNum } from '@/lib/operacoes/custos';
import { nomeCarro } from '@/lib/operacoes/identidadeViatura';
import type { Contrato } from '@/lib/operacoes/types';
import { cn } from '@/lib/utils';
import { Bloco, Campo, Grelha, Linha, ORIGEM } from './blocos';

const TIPOS_CLIENTE: Record<string, string> = { TVDE: 'Motorista TVDE', Investidor: 'Investidor', Particular: 'Particular' };
const vazio = (v: unknown) => v == null || v === '';

/**
 * Contrato de uma compra já registada (a venda foi fechada): campos bloqueados, como no Slot e no Aluguer.
 * "Editar" abre-os; "Fechar registo" volta a bloqueá-los. A viatura vive dentro deste card.
 */
export function ContratoCompra({
  contrato: c,
  valor,
  gravarValor,
}: {
  contrato: Contrato;
  valor: number | null;
  /** Grava o valor da venda (e acompanha a venda provisória no Financeiro). */
  gravarValor: (texto: string) => Promise<void>;
}) {
  const guardar = useUpdateContratoField();
  const { data: carros = [] } = useCarros();
  const [editando, setEditando] = useState(false);
  const carro = c.carro_id ? carros.find((x) => x.id === c.carro_id) : undefined;
  const desconto = toNum(c.desconto_comercial) || 0;

  async function gravarDesconto(texto: string) {
    const t = texto.trim().replace(/\s/g, '').replace(',', '.');
    const n = t === '' ? null : Number(t);
    if (n != null && (!Number.isFinite(n) || n < 0)) return toast.error('Desconto inválido.');
    if (n !== (vazio(c.desconto_comercial) ? null : toNum(c.desconto_comercial))) await guardar(c, 'desconto_comercial', n);
  }

  function fecharRegisto() {
    const falta = [
      !c.tipo_cliente && 'tipo de cliente',
      !carro && 'viatura',
      !valor && 'valor da venda',
      !c.fonte && 'fonte',
    ].filter(Boolean);
    if (falta.length) return toast.error(`Falta: ${falta.join(', ')}.`);
    setEditando(false);
  }

  const botao = editando ? (
    <Button size="sm" className="h-7" onClick={fecharRegisto}>
      <Lock className="mr-1 h-3.5 w-3.5" /> Fechar registo
    </Button>
  ) : (
    <Button size="sm" variant="outline" className="h-7" onClick={() => setEditando(true)}>
      <Pencil className="mr-1 h-3.5 w-3.5" /> Editar
    </Button>
  );

  return (
    <Bloco titulo="Contrato" acao={botao}>
      <Grelha>
        <Linha label="Data da lead">{dataPt(c.data_lead)}</Linha>
        <Linha label="Data da venda">{dataPt(c.data_entrada)}</Linha>
        <Linha label="Origem do registo">{ORIGEM[c.registado_por || ''] || c.registado_por || '—'}</Linha>

        {editando ? (
          <Campo label="Tipo de cliente" falta={!c.tipo_cliente}>
            <NativeSelect
              className={cn('h-8 w-full text-xs', !c.tipo_cliente && 'border-amber-500/60')}
              value={c.tipo_cliente || ''}
              onChange={(e) => void guardar(c, 'tipo_cliente', e.target.value || null)}
            >
              <option value="">— classificar —</option>
              {Object.entries(TIPOS_CLIENTE).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </NativeSelect>
          </Campo>
        ) : (
          <Linha label="Tipo de cliente" aviso={!c.tipo_cliente}>
            {c.tipo_cliente ? TIPOS_CLIENTE[c.tipo_cliente] || c.tipo_cliente : 'por classificar'}
          </Linha>
        )}

        {editando ? (
          <Campo label="Viatura" falta={!carro}>
            <NativeSelect
              className={cn('h-8 w-full text-xs', !carro && 'border-amber-500/60')}
              value={c.carro_id ?? ''}
              onChange={(e) => void guardar(c, 'carro_id', e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">— escolher —</option>
              {carros
                .filter((x) => x.estado !== 'Vendido' || x.id === c.carro_id)
                .sort((a, b) => (a.matricula || '').localeCompare(b.matricula || ''))
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {[x.matricula, nomeCarro(x)].filter(Boolean).join(' · ')}
                  </option>
                ))}
            </NativeSelect>
          </Campo>
        ) : (
          <Linha label="Viatura" aviso={!carro}>
            {carro ? [carro.matricula, nomeCarro(carro)].filter(Boolean).join(' · ') : 'por escolher'}
          </Linha>
        )}

        {editando ? (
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
        ) : (
          <Linha label="Fonte" aviso={!c.fonte}>
            {c.fonte || 'por escolher'}
          </Linha>
        )}

        {editando ? (
          <Campo label="Valor da venda (€)" falta={!valor}>
            <Input
              key={`v-${c.id}-${valor}`}
              className={cn('h-8 text-xs', !valor && 'border-amber-500/60')}
              inputMode="decimal"
              placeholder="preço"
              defaultValue={valor ?? ''}
              onBlur={(e) => void gravarValor(e.target.value)}
            />
          </Campo>
        ) : (
          <Linha label="Valor da venda" aviso={!valor}>
            {valor ? eur(valor) : 'por preencher'}
          </Linha>
        )}

        {editando ? (
          <Campo label="Desconto comercial (€) · opcional">
            <Input
              key={`d-${c.id}-${c.desconto_comercial}`}
              className="h-8 text-xs"
              inputMode="decimal"
              placeholder="0"
              defaultValue={c.desconto_comercial ?? ''}
              onBlur={(e) => void gravarDesconto(e.target.value)}
            />
          </Campo>
        ) : (
          <Linha label="Desconto comercial">{desconto ? eur(desconto) : '—'}</Linha>
        )}
        {carro && <Linha label="Estado da viatura">{carro.estado || '—'}</Linha>}
      </Grelha>
      {editando && (
        <p className="text-[11px] text-muted-foreground">
          Em edição: cada campo grava ao sair dele. Carregue em Fechar registo para voltar a bloquear.
        </p>
      )}
    </Bloco>
  );
}
