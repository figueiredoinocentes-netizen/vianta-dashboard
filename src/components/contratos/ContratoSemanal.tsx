import { useState, type ReactNode } from 'react';
import { Lock, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/operacoes/shared';
import { useCarros, useUpdateContratoField } from '@/hooks/useOperacoes';
import { dataPt, fontesDoContrato } from '@/lib/operacoes/contratos';
import { eur, toNum } from '@/lib/operacoes/custos';
import { nomeCarro } from '@/lib/operacoes/identidadeViatura';
import { useValorSlot, valorSlotFinal } from '@/lib/operacoes/slot';
import type { Contrato } from '@/lib/operacoes/types';
import { cn } from '@/lib/utils';
import { Bloco, Campo, Grelha, Linha, ORIGEM } from './blocos';

const numOuNull = (texto: string) => {
  const t = texto.trim().replace(/\s/g, '').replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
};
const numOuVazio = (v: unknown) => (v == null || v === '' ? null : toNum(v));

/** Viaturas que se podem escolher num contrato de aluguer (decidido 2026-12-15). */
export const ESTADOS_DISPONIVEIS_ALUGUER = ['Para Aluguer', 'Para Venda e Aluguer'];

/**
 * Fecho dos contratos semanais (Slot e Aluguer) pela comercial.
 * - Tipo de cliente é sempre Motorista TVDE; saída e motivo não aparecem aqui.
 * - Valor semanal: Slot → tabela nas Definições; Aluguer → valor semanal da ficha da viatura escolhida.
 *   Exceções só como desconto comercial + notas.
 * - "Fechar registo" grava o valor final e bloqueia os campos; "Editar" volta a abri-los.
 */
export function ContratoSemanal({
  contrato: c,
  extraCliente,
  fonteSugerida,
}: {
  contrato: Contrato;
  extraCliente?: ReactNode;
  /** Fonte deduzida da lead (ex.: com campanha → Anúncios Meta); grava-se ao fechar o registo. */
  fonteSugerida?: string;
}) {
  const guardar = useUpdateContratoField();
  const { data: carros = [] } = useCarros();
  const tabela = useValorSlot();
  const aluguer = c.tipo === 'aluguer';

  // Lido uma vez ao abrir: valor gravado no contrato (num registo fechado já tem o desconto, por isso soma-se de volta).
  const [inicio] = useState(() => ({
    base:
      numOuVazio(c.valor_semanal) == null
        ? null
        : toNum(c.valor_semanal) + (c.registo_fechado_em ? toNum(c.desconto_comercial) || 0 : 0),
    fechado: !!c.registo_fechado_em,
    carroId: c.carro_id,
  }));
  const carro = c.carro_id ? carros.find((x) => x.id === c.carro_id) : undefined;
  const valorCarro = carro ? numOuVazio(carro.valor_aluguer_semanal) : null;

  // Base do valor semanal antes do desconto.
  // Slot: contratos com valor gravado mantêm-no; os novos usam a tabela.
  // Aluguer: valor da ficha da viatura; um registo fechado mantém o seu valor enquanto não se trocar a viatura.
  const base: number | null = aluguer
    ? inicio.fechado && c.carro_id === inicio.carroId && inicio.base != null
      ? inicio.base
      : valorCarro ?? inicio.base
    : inicio.base ?? tabela;

  const [editando, setEditando] = useState(false);
  const [aFechar, setAFechar] = useState(false);

  const fechado = !!c.registo_fechado_em;
  const bloqueado = fechado && !editando;
  const desconto = toNum(c.desconto_comercial) || 0;
  const valorGravado = numOuVazio(c.valor_semanal);
  // Fechado: o valor ficou gravado no fecho (mudar a tabela ou a ficha depois não mexe nos contratos fechados).
  const valorFinal = bloqueado && valorGravado != null ? valorGravado : base == null ? null : valorSlotFinal(base, desconto);

  const disponiveis = carros
    .filter((x) => ESTADOS_DISPONIVEIS_ALUGUER.includes(x.estado || '') || x.id === c.carro_id)
    .sort((a, b) => (a.matricula || '').localeCompare(b.matricula || ''));
  const rotuloCarro = (x: (typeof carros)[number]) =>
    [x.matricula, nomeCarro(x), numOuVazio(x.valor_aluguer_semanal) != null ? `${eur(toNum(x.valor_aluguer_semanal))}/sem.` : null]
      .filter(Boolean)
      .join(' · ');

  async function gravarDesconto(texto: string) {
    const n = numOuNull(texto);
    if (n === undefined) return toast.error('Desconto inválido.');
    const max = base ?? 0;
    if (n != null && (n < 0 || n > max)) return toast.error(`O desconto tem de estar entre 0 e ${eur(max)}.`);
    if (n !== numOuVazio(c.desconto_comercial)) await guardar(c, 'desconto_comercial', n);
  }
  async function gravarNotas(texto: string) {
    const v = texto.trim() || null;
    if (v !== (c.notas_comerciais || null)) await guardar(c, 'notas_comerciais', v);
  }

  async function fecharRegisto() {
    const fonte = c.fonte || fonteSugerida;
    if (aluguer && !c.carro_id) return toast.error('Escolha a viatura antes de fechar o registo.');
    if (base == null) return toast.error('A viatura não tem valor semanal na ficha. Preencha-o na Frota antes de fechar.');
    if (!fonte) return toast.error('Escolha a fonte antes de fechar o registo.');
    setAFechar(true);
    const ok =
      (c.fonte ? true : await guardar(c, 'fonte', fonte)) &&
      (await guardar(c, 'tipo_cliente', 'TVDE')) &&
      (await guardar(c, 'valor_semanal', valorSlotFinal(base, desconto))) &&
      (await guardar(c, 'registo_fechado_em', new Date().toISOString()));
    setAFechar(false);
    if (ok) {
      setEditando(false);
      toast.success('Registo fechado');
    }
  }

  const botao = bloqueado ? (
    <Button size="sm" variant="outline" className="h-7" onClick={() => setEditando(true)}>
      <Pencil className="mr-1 h-3.5 w-3.5" /> Editar
    </Button>
  ) : (
    <Button size="sm" className="h-7" disabled={aFechar} onClick={() => void fecharRegisto()}>
      <Lock className="mr-1 h-3.5 w-3.5" /> {aFechar ? 'A fechar…' : 'Fechar registo'}
    </Button>
  );

  const rotuloBase = aluguer
    ? 'Valor semanal (viatura)'
    : inicio.base != null
      ? 'Valor semanal (do contrato)'
      : 'Valor semanal (tabela)';

  const avisos = (
    <>
      {!aluguer && inicio.base != null && inicio.base !== tabela && (
        <p className="text-[11px] text-muted-foreground">
          Contrato com valor próprio: mantém {eur(inicio.base)}/sem. (tabela atual: {eur(tabela)}/sem.).
        </p>
      )}
      {aluguer && valorGravado != null && valorFinal != null && valorGravado !== valorFinal && (
        <p className="text-[11px] text-amber-500">
          Valor gravado neste contrato: {eur(valorGravado)}/sem. Ao fechar o registo passa a {eur(valorFinal)}/sem.
        </p>
      )}
    </>
  );

  const campoViatura = (
    <Campo label="Viatura" falta={!carro}>
      <NativeSelect
        className={cn('h-8 w-full text-xs', !carro && 'border-amber-500/60')}
        value={c.carro_id ?? ''}
        onChange={(e) => void guardar(c, 'carro_id', e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">— escolher —</option>
        {disponiveis.map((x) => (
          <option key={x.id} value={x.id}>
            {rotuloCarro(x)}
            {ESTADOS_DISPONIVEIS_ALUGUER.includes(x.estado || '') ? '' : ` (${x.estado || 'sem estado'})`}
          </option>
        ))}
      </NativeSelect>
    </Campo>
  );
  const campoFonte = (
    <Campo label={!c.fonte && fonteSugerida ? 'Fonte (da lead)' : 'Fonte'} falta={!c.fonte && !fonteSugerida}>
      <NativeSelect
        className={cn('h-8 w-full text-xs', !c.fonte && !fonteSugerida && 'border-amber-500/60')}
        value={c.fonte || fonteSugerida || ''}
        onChange={(e) => void guardar(c, 'fonte', e.target.value || null)}
      >
        <option value="">— escolher —</option>
        {c.fonte && !fontesDoContrato(c.tipo).includes(c.fonte) && <option value={c.fonte}>{c.fonte} (antiga)</option>}
        {fontesDoContrato(c.tipo).map((f) => (
          <option key={f}>{f}</option>
        ))}
      </NativeSelect>
    </Campo>
  );
  const campoDesconto = (
    <Campo label="Desconto comercial (€/semana) · opcional">
      <Input
        key={`d-${c.id}-${c.desconto_comercial}`}
        className="h-8 text-xs"
        inputMode="decimal"
        placeholder="0"
        defaultValue={c.desconto_comercial ?? ''}
        onBlur={(e) => void gravarDesconto(e.target.value)}
      />
      {valorFinal != null && (
        <p className="mt-1 text-[11px] text-muted-foreground">
          Valor final ao cliente: <span className="font-semibold text-foreground">{eur(valorFinal)}/sem.</span>
        </p>
      )}
    </Campo>
  );

  // Registo por fechar: formulário simples, como o fecho da venda (Compra).
  if (!fechado)
    return (
      <section className="space-y-3">
        <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
          <Campo label="Cliente">
            <Input className="h-8 text-xs" value={c.cliente_nome} disabled />
          </Campo>
          <Campo label="Tipo de cliente">
            <Input className="h-8 text-xs" value="Motorista TVDE" disabled />
          </Campo>
          {campoFonte}
        </div>
        <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
          {aluguer && campoViatura}
          <Campo label={rotuloBase + ' (€)'} falta={base == null}>
            <Input
              className="h-8 text-xs"
              value={base == null ? (aluguer && carro ? 'sem valor na ficha' : '—') : `${eur(base)}/sem.`}
              disabled
            />
            {aluguer && carro && base == null && (
              <p className="mt-1 text-[11px] text-amber-500">Falta o valor semanal na ficha da viatura (Operações).</p>
            )}
          </Campo>
          {campoDesconto}
        </div>
        <Campo label="Notas / exceção de negociação · opcional">
          <Textarea
            key={`n-${c.id}-${c.notas_comerciais}`}
            className="min-h-[60px] text-xs"
            placeholder="O que foi negociado e porquê"
            defaultValue={c.notas_comerciais || ''}
            onBlur={(e) => void gravarNotas(e.target.value)}
          />
        </Campo>
        {avisos}
        <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
          <p className="text-[11px] text-muted-foreground">
            Ao fechar, o valor semanal final fica gravado e os campos ficam bloqueados (podem editar-se depois).
          </p>
          <Button type="button" size="sm" disabled={aFechar} onClick={() => void fecharRegisto()}>
            <Lock className="mr-1 h-3.5 w-3.5" /> {aFechar ? 'A fechar…' : 'Fechar registo'}
          </Button>
        </div>
      </section>
    );

  return (
    <>
      <Bloco titulo="Contrato" acao={botao}>
        {fechado && (
          <p className="text-[11px] text-muted-foreground">
            Registo fechado a {dataPt(c.registo_fechado_em)}
            {editando ? ' · em edição — carregue em Fechar registo para gravar o valor final.' : '.'}
          </p>
        )}
        <Grelha>
          <Linha label="Data da lead">{dataPt(c.data_lead)}</Linha>
          <Linha label="Início">{dataPt(c.data_entrada)}</Linha>
          <Linha label="Origem do registo">{ORIGEM[c.registado_por || ''] || c.registado_por || '—'}</Linha>
          <Linha label="Tipo de cliente">Motorista TVDE</Linha>
          {aluguer &&
            (bloqueado ? (
              <Linha label="Viatura" aviso={!carro}>
                {carro ? [carro.matricula, nomeCarro(carro)].filter(Boolean).join(' · ') : 'por escolher'}
              </Linha>
            ) : (
              campoViatura
            ))}
          <Linha label={rotuloBase} aviso={base == null}>
            {base == null ? (aluguer && carro ? 'sem valor na ficha' : '—') : `${eur(base)}/sem.`}
          </Linha>
          {bloqueado ? (
            <Linha label="Fonte">{c.fonte || fonteSugerida || '—'}</Linha>
          ) : (
            campoFonte
          )}
        </Grelha>

        {(!bloqueado || desconto > 0 || c.notas_comerciais) && (
          <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
            {bloqueado ? (
              <>
                <Linha label="Desconto comercial">{desconto ? `${eur(desconto)}/sem.` : '—'}</Linha>
                <div className="sm:col-span-2">
                  <Linha label="Notas">{c.notas_comerciais || '—'}</Linha>
                </div>
              </>
            ) : (
              <>
                {campoDesconto}
                <div className="sm:col-span-2">
                  <Campo label="Notas / exceção de negociação · opcional">
                    <Textarea
                      key={`n-${c.id}-${c.notas_comerciais}`}
                      className="min-h-[60px] text-xs"
                      defaultValue={c.notas_comerciais || ''}
                      onBlur={(e) => void gravarNotas(e.target.value)}
                    />
                  </Campo>
                </div>
              </>
            )}
          </div>
        )}

        {!bloqueado && avisos}
        <div className="flex items-baseline justify-between border-t border-border pt-2">
          <span className="text-xs text-muted-foreground">Valor semanal final</span>
          <span className="text-sm font-semibold">{valorFinal == null ? '—' : `${eur(valorFinal)}/sem.`}</span>
        </div>
      </Bloco>

      <Bloco titulo="Cliente">
        <Grelha>
          <Linha label="Nome">{c.cliente_nome}</Linha>
          {extraCliente}
        </Grelha>
      </Bloco>
    </>
  );
}
