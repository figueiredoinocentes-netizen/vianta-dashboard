import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Lock, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/operacoes/shared';
import { errorMessage, useCarros, useUpdateContratoField } from '@/hooks/useOperacoes';
import { MAX_FATURA_MB, faturaUrl, uploadFatura } from '@/lib/operacoes/central';
import { dataPt, fontesDoContrato } from '@/lib/operacoes/contratos';
import { eComissaoFinanciamento, eur, toNum } from '@/lib/operacoes/custos';
import { nomeCarro } from '@/lib/operacoes/identidadeViatura';
import type { Contrato, Movimento } from '@/lib/operacoes/types';
import {
  numOuNull,
  registarComissaoFinanciamento,
  valorComissaoFinanciamento,
  valorFaturadoDe,
} from '@/lib/operacoes/vendaDetalhes';
import { cn } from '@/lib/utils';
import { Bloco, Campo, Grelha, Linha, ORIGEM } from './blocos';

const TIPOS_CLIENTE: Record<string, string> = { TVDE: 'Motorista TVDE', Investidor: 'Investidor', Particular: 'Particular' };
const vazio = (v: unknown) => v == null || v === '';
const num = (v: unknown) => (vazio(v) ? null : toNum(v));
const cls = 'h-8 w-full text-xs';

/**
 * Contrato de uma compra já registada (a venda foi fechada): campos bloqueados, como no Slot e no Aluguer.
 * "Editar" abre-os (cada campo grava ao sair dele); "Fechar registo" volta a bloqueá-los.
 * Inclui as condições do fecho: crédito (prestação, prazo, documento, comissão da financeira),
 * entrada inicial, valor faturado e slot.
 */
export function ContratoCompra({
  contrato: c,
  valor,
  gravarValor,
  movsCarro,
  slot,
}: {
  contrato: Contrato;
  valor: number | null;
  /** Grava o valor da venda (e acompanha a venda provisória no Financeiro). */
  gravarValor: (texto: string) => Promise<void>;
  /** Movimentos do Financeiro da viatura vendida (para a comissão da financeira). */
  movsCarro: Movimento[];
  /** Contrato de slot da mesma pessoa, se ficou em slot. */
  slot?: Contrato;
}) {
  const qc = useQueryClient();
  const guardar = useUpdateContratoField();
  const { data: carros = [] } = useCarros();
  // Registo por fechar (ex.: venda lançada no Financeiro mas não fechada pela comercial): abre já em edição.
  const [editando, setEditando] = useState(!c.registo_fechado_em);
  const [aFechar, setAFechar] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);
  const [ivaCom, setIvaCom] = useState('');
  const [financeira, setFinanceira] = useState('');
  const carro = c.carro_id ? carros.find((x) => x.id === c.carro_id) : undefined;
  const desconto = toNum(c.desconto_comercial) || 0;
  const credito = c.com_credito;

  const comissoes = movsCarro.filter(eComissaoFinanciamento);
  const comissaoRegistada = comissoes.reduce((a, m) => a + toNum(m.valor), 0);
  const valorFat = valorFaturadoDe({ valor_total: c.valor_total, valor_faturado: c.valor_faturado });
  const pct = toNum(c.comissao_financiamento_pct);
  const comissaoCalc = pct > 0 && valorFat > 0 ? valorComissaoFinanciamento(pct, valorFat) : 0;

  async function gravarNumero(campo: keyof Contrato & string, texto: string, opts: { inteiro?: boolean } = {}) {
    const t = texto.trim().replace(/\s/g, '').replace(',', '.');
    if (t !== '' && (!Number.isFinite(Number(t)) || Number(t) < 0)) return toast.error('Valor inválido.');
    let n = numOuNull(texto);
    if (n != null && opts.inteiro) n = Math.round(n);
    // Valor faturado igual ao valor real não se guarda: o valor da venda fica num só sítio.
    if (campo === 'valor_faturado' && n != null && n === num(c.valor_total)) n = null;
    if (n !== num(c[campo])) await guardar(c, campo, n);
  }
  async function gravarTexto(campo: keyof Contrato & string, texto: string) {
    const v = texto.trim() || null;
    if (v !== ((c[campo] as string | null | undefined) || null)) await guardar(c, campo, v);
  }

  async function anexar(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_FATURA_MB * 1024 * 1024) return toast.error(`O ficheiro tem mais de ${MAX_FATURA_MB} MB.`);
    setAEnviar(true);
    try {
      const path = await uploadFatura(file, c.data_entrada || undefined);
      if ((await guardar(c, 'comprovativo_credito', path)) && (await guardar(c, 'comprovativo_credito_nome', file.name)))
        toast.success('Documento de financiamento anexado');
    } catch (e) {
      toast.error(`Erro ao anexar: ${errorMessage(e)}`);
    } finally {
      setAEnviar(false);
    }
  }

  async function registarComissao() {
    if (!carro) return toast.error('Escolha a viatura primeiro.');
    if (ivaCom === '') return toast.error('Escolha o IVA da comissão (0% ou 23%).');
    if (!financeira.trim()) return toast.error('Indique a financeira.');
    try {
      const data = c.data_entrada || new Date().toISOString().slice(0, 10);
      await registarComissaoFinanciamento(carro, c.id, data, comissaoCalc, Number(ivaCom), financeira.trim());
      await qc.invalidateQueries({ queryKey: ['central', 'financeiro'] });
      toast.success('Comissão registada no Financeiro (provisória).');
    } catch (e) {
      toast.error(`Erro ao registar a comissão: ${errorMessage(e)}`);
    }
  }

  async function fecharRegisto() {
    const falta = [
      !c.tipo_cliente && 'tipo de cliente',
      !carro && 'viatura',
      !valor && 'valor da venda',
      !c.fonte && 'fonte',
      credito == null && 'com crédito?',
      credito && vazio(c.prestacao_mensal) && 'prestação',
      credito && vazio(c.prazo_credito_meses) && 'prazo',
    ].filter(Boolean);
    if (falta.length) return toast.error(`Falta: ${falta.join(', ')}.`);
    if (!c.registo_fechado_em) {
      setAFechar(true);
      const ok = await guardar(c, 'registo_fechado_em', new Date().toISOString());
      setAFechar(false);
      if (!ok) return;
      toast.success('Registo fechado');
    }
    setEditando(false);
  }

  const botao = editando ? (
    <Button size="sm" className="h-7" disabled={aFechar} onClick={() => void fecharRegisto()}>
      <Lock className="mr-1 h-3.5 w-3.5" /> {aFechar ? 'A fechar…' : 'Fechar registo'}
    </Button>
  ) : (
    <Button size="sm" variant="outline" className="h-7" onClick={() => setEditando(true)}>
      <Pencil className="mr-1 h-3.5 w-3.5" /> Editar
    </Button>
  );

  /** Campo que é texto quando bloqueado e input quando em edição. */
  const campo = (label: string, mostrar: ReactNode, editor: ReactNode, falta = false) =>
    editando ? (
      <Campo label={label} falta={falta}>
        {editor}
      </Campo>
    ) : (
      <Linha label={label} aviso={falta}>
        {falta && (mostrar == null || mostrar === '—') ? 'por preencher' : mostrar}
      </Linha>
    );

  const inputNum = (k: keyof Contrato & string, placeholder = '', inteiro = false) => (
    <Input
      key={`${k}-${c.id}-${String(c[k] ?? '')}`}
      className={cls}
      inputMode="decimal"
      placeholder={placeholder}
      defaultValue={(c[k] as string | number | null | undefined) ?? ''}
      onBlur={(e) => void gravarNumero(k, e.target.value, { inteiro })}
    />
  );

  return (
    <Bloco titulo="Contrato" acao={botao}>
      <p className={cn('text-[11px]', c.registo_fechado_em ? 'text-muted-foreground' : 'text-amber-500')}>
        {c.registo_fechado_em
          ? `Registo fechado a ${dataPt(c.registo_fechado_em)}.`
          : 'Registo por fechar: preencha os campos obrigatórios e carregue em Fechar registo.'}
      </p>
      <Grelha>
        <Linha label="Data da lead">{dataPt(c.data_lead)}</Linha>
        <Linha label="Data da venda">{dataPt(c.data_entrada)}</Linha>
        <Linha label="Origem do registo">{ORIGEM[c.registado_por || ''] || c.registado_por || '—'}</Linha>

        {campo(
          'Tipo de cliente',
          c.tipo_cliente ? TIPOS_CLIENTE[c.tipo_cliente] || c.tipo_cliente : '—',
          <NativeSelect
            className={cls}
            value={c.tipo_cliente || ''}
            onChange={(e) => void guardar(c, 'tipo_cliente', e.target.value || null)}
          >
            <option value="">— classificar —</option>
            {Object.entries(TIPOS_CLIENTE).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </NativeSelect>,
          !c.tipo_cliente,
        )}

        {campo(
          'Viatura',
          carro ? [carro.matricula, nomeCarro(carro)].filter(Boolean).join(' · ') : '—',
          <NativeSelect
            className={cls}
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
          </NativeSelect>,
          !carro,
        )}

        {campo(
          'Fonte',
          c.fonte || '—',
          <NativeSelect className={cls} value={c.fonte || ''} onChange={(e) => void guardar(c, 'fonte', e.target.value || null)}>
            <option value="">— escolher —</option>
            {c.fonte && !fontesDoContrato(c.tipo).includes(c.fonte) && <option value={c.fonte}>{c.fonte} (antiga)</option>}
            {fontesDoContrato(c.tipo).map((f) => (
              <option key={f}>{f}</option>
            ))}
          </NativeSelect>,
          !c.fonte,
        )}

        {campo(
          'Valor da venda (€, c/ IVA)',
          valor ? eur(valor) : '—',
          <Input
            key={`v-${c.id}-${valor}`}
            className={cls}
            inputMode="decimal"
            placeholder="preço"
            defaultValue={valor ?? ''}
            onBlur={(e) => void gravarValor(e.target.value)}
          />,
          !valor,
        )}
        {campo('Desconto comercial (€)', desconto ? eur(desconto) : '—', inputNum('desconto_comercial', '0'))}
        {carro && <Linha label="Estado da viatura">{carro.estado || '—'}</Linha>}
      </Grelha>

      <h5 className="pt-2 text-xs font-semibold text-muted-foreground">Condições do fecho</h5>
      <Grelha>
        {campo(
          'Com crédito?',
          credito == null ? '—' : credito ? 'Sim' : 'Não (pronto pagamento)',
          <NativeSelect
            className={cls}
            value={credito == null ? '' : credito ? 'sim' : 'nao'}
            onChange={(e) => void guardar(c, 'com_credito', e.target.value === '' ? null : e.target.value === 'sim')}
          >
            <option value="">— escolher —</option>
            <option value="sim">Sim</option>
            <option value="nao">Não (pronto pagamento)</option>
          </NativeSelect>,
          credito == null,
        )}
        {credito && (
          <>
            {campo(
              'Prestação final (€/mês)',
              vazio(c.prestacao_mensal) ? '—' : eur(toNum(c.prestacao_mensal)),
              inputNum('prestacao_mensal'),
              vazio(c.prestacao_mensal),
            )}
            {campo(
              'Prazo (meses)',
              vazio(c.prazo_credito_meses) ? '—' : String(c.prazo_credito_meses),
              inputNum('prazo_credito_meses', 'ex.: 120', true),
              vazio(c.prazo_credito_meses),
            )}
            <div className="min-w-0">
              <div className={cn('text-[11px]', c.comprovativo_credito ? 'text-muted-foreground' : 'text-amber-500')}>
                Comprovativo do crédito
              </div>
              {c.comprovativo_credito ? (
                <a
                  href={faturaUrl(c.comprovativo_credito)}
                  target="_blank"
                  rel="noreferrer"
                  className="break-words text-sm text-primary hover:underline"
                >
                  {c.comprovativo_credito_nome || 'abrir documento'}
                </a>
              ) : editando ? (
                <Input
                  type="file"
                  accept="application/pdf,image/*"
                  disabled={aEnviar}
                  className="h-8 text-xs file:mr-2 file:text-xs"
                  onChange={(e) => void anexar(e.target.files?.[0])}
                />
              ) : (
                <div className="text-sm text-amber-500">por anexar</div>
              )}
            </div>
            {campo(
              'Comissão da financeira (% da fatura)',
              pct ? `${pct}%${comissaoCalc ? ` · ${eur(comissaoCalc)}` : ''}` : '—',
              inputNum('comissao_financiamento_pct'),
            )}
            <Linha label="Comissão no Financeiro">
              {comissoes.length ? eur(comissaoRegistada) : pct ? 'por registar' : '—'}
            </Linha>
          </>
        )}
        {campo('Entrada inicial / outro valor (€)', vazio(c.entrada_inicial) ? '—' : eur(toNum(c.entrada_inicial)), inputNum('entrada_inicial', '0'))}
        {campo(
          'Descrição da entrada',
          c.entrada_descricao || '—',
          <Input
            key={`ed-${c.id}-${c.entrada_descricao}`}
            className={cls}
            placeholder="ex.: dinheiro, retoma…"
            defaultValue={c.entrada_descricao || ''}
            onBlur={(e) => void gravarTexto('entrada_descricao', e.target.value)}
          />,
        )}
        {campo(
          'Valor faturado (€, c/ IVA)',
          vazio(c.valor_faturado) ? 'igual ao valor da venda' : eur(toNum(c.valor_faturado)),
          inputNum('valor_faturado', 'igual ao valor da venda'),
        )}
        <Linha label="Fica em slot">
          {slot ? `Sim · contrato #${slot.id}${num(slot.valor_semanal) != null ? ` · ${eur(toNum(slot.valor_semanal))}/sem.` : ''}` : 'Não'}
        </Linha>
      </Grelha>

      {editando && credito && pct > 0 && !comissoes.length && comissaoCalc > 0 && (
        <div className="grid grid-cols-1 items-end gap-x-4 gap-y-2 rounded-lg border border-border p-2 sm:grid-cols-3">
          <Campo label="IVA da comissão" falta={ivaCom === ''}>
            <NativeSelect className={cls} value={ivaCom} onChange={(e) => setIvaCom(e.target.value)}>
              <option value="">— escolher —</option>
              <option value="23">23%</option>
              <option value="0">0%</option>
            </NativeSelect>
          </Campo>
          <Campo label="Financeira" falta={!financeira.trim()}>
            <Input className={cls} value={financeira} onChange={(e) => setFinanceira(e.target.value)} />
          </Campo>
          <Button type="button" size="sm" variant="outline" onClick={() => void registarComissao()}>
            Registar comissão ({eur(comissaoCalc)}) no Financeiro
          </Button>
        </div>
      )}
      {editando && (
        <p className="text-[11px] text-muted-foreground">
          Em edição: cada campo grava ao sair dele. Carregue em Fechar registo para voltar a bloquear.
        </p>
      )}
    </Bloco>
  );
}
