import { useEffect, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import {
  COMBUSTIVEIS,
  DOC_KEYWORDS,
  STATUSES,
  getChecklistGroups,
  normalizeText,
} from '@/lib/operacoes/constants';
import { apagarFaturaFicheiro, deleteCentral, listDriveFiles, uploadDriveDoc } from '@/lib/operacoes/central';
import { eur, lerComissaoInvestidor, precoCompraFatura, toNum } from '@/lib/operacoes/custos';
import { ComissaoInvestidorCampo } from './ComissaoInvestidorCampo';
import { valorSemIva } from '@/lib/financeiro';
import type { Carro, DriveFile } from '@/lib/operacoes/types';
import { imprimirFichaComercial } from '@/lib/operacoes/fichaComercial';
import { splitMarcaModelo, marcasRegistadas } from '@/lib/operacoes/identidadeViatura';
import { NomeViatura } from '@/components/operacoes/NomeViatura';
import {
  useCarros,
  useCentralWrites,
  useClientes,
  useFinanceiro,
  useInvestidores,
  useMotoristas,
  useToggleChecklistItem,
  useUpdateCarroField,
  errorMessage,
} from '@/hooks/useOperacoes';
import { ClienteDialog } from './ClienteDialog';
import { ChecklistViatura } from './ChecklistViatura';
import { SinistrosViatura } from './SinistrosViatura';
import { DeclaracaoCirculacao } from './DeclaracaoCirculacao';
import { FotosEditor } from './FotosEditor';
import { DeleteConfirm, Field, NativeSelect } from './shared';
import { AquisicaoViatura } from './AquisicaoViatura';
import { HistoricoViatura } from './HistoricoViatura';
import { ContasViatura } from './ContasViatura';
import type { VehicleTab } from './OpsContext';
import {
  URL_VEICULOS_ELEGIVEIS_UBER,
  camposEmFalta,
  camposObrigatorios,
  exigeFicha,
  faltamParaEstado,
  hibridoTemEletrico,
  mensagemCamposEmFalta,
  type CampoObrigatorio,
} from '@/lib/operacoes/estadoRequisitos';

interface Form {
  modelo: string;
  marca: string;
  matricula: string;
  ano: string;
  combustivel: string;
  combustivelSecundario: string;
  combustivelPrincipal: string;
  plugIn: string;
  kms: string;
  proprietario: string;
  investidorId: string;
  pctInvestidor: string;
  tipoComissao: 'pct' | 'valor';
  valorComissao: string;
  gestao: string;
  estado: string;
  precoVenda: string;
  ivaVenda: string;
  precoCompra: string;
  dataCompra: string;
  dataVenda: string;
  precoAluguer: string;
  motoristaAtual: string;
  clienteId: string;
  previsaoPronto: string;
  versao: string;
  cor: string;
  caixa: string;
  autonomiaKm: string;
  categoriasTvde: string;
  caucao: string;
  garantiaViatura: string;
  garantiaBateria: string;
  cavalos: string;
  bateriaKwh: string;
  volumeBagageira: string;
  estadoBateriaPct: string;
  credito120: string;
  credito60: string;
  credito48: string;
  fimElegibilidadeTvde: string;
  docsLink: string;
  obs: string;
  aquisicao: string;
}

const CAIXAS = ['Automático', 'Manual'] as const;

const s = (x: string | number | null | undefined) => (x == null ? '' : String(x));

function formFromCarro(v: Carro): Form {
  const identidade = splitMarcaModelo(v);
  return {
    marca: identidade.marca,
    modelo: identidade.modelo,
    matricula: s(v.matricula),
    ano: s(v.ano),
    combustivel: s(v.combustivel),
    combustivelSecundario: s(v.combustivel_secundario),
    combustivelPrincipal: s(v.combustivel_principal),
    plugIn: v.plug_in == null ? '' : v.plug_in ? 'Sim' : 'Não',
    kms: s(v.kms_atuais),
    proprietario: v.investidor_id ? 'Investidor' : 'VIANTA',
    investidorId: v.investidor_id ? String(v.investidor_id) : '',
    pctInvestidor: v.pct_investidor == null ? '' : String(v.pct_investidor),
    tipoComissao: v.comissao_investidor_venda != null && v.comissao_investidor_venda !== '' ? 'valor' : 'pct',
    valorComissao: v.comissao_investidor_venda == null ? '' : String(v.comissao_investidor_venda),
    gestao: v.tipo_gestao || 'Aluguer',
    estado: v.estado || 'Alugado',
    precoVenda: s(v.preco_venda),
    ivaVenda: s(v.iva_venda),
    precoCompra: s(v.preco_compra),
    dataCompra: s(v.data_compra),
    dataVenda: s(v.data_venda),
    precoAluguer: s(v.valor_aluguer_semanal),
    motoristaAtual: s(v.motorista_atual),
    clienteId: v.cliente_id ? String(v.cliente_id) : '',
    previsaoPronto: s(v.data_previsao_pronto),
    versao: s(v.versao),
    cor: s(v.cor),
    caixa: s(v.caixa),
    autonomiaKm: s(v.autonomia_km),
    categoriasTvde: s(v.categorias_tvde),
    caucao: s(v.caucao),
    garantiaViatura: s(v.garantia_viatura),
    garantiaBateria: s(v.garantia_bateria),
    cavalos: s(v.cavalos),
    bateriaKwh: s(v.bateria_kwh),
    volumeBagageira: s(v.volume_bagageira),
    estadoBateriaPct: s(v.estado_bateria_pct),
    credito120: s(v.credito_120_meses),
    credito60: s(v.credito_60_meses),
    credito48: s(v.credito_48_meses),
    fimElegibilidadeTvde: s(v.fim_elegibilidade_tvde),
    docsLink: s(v.docs_link),
    obs: s(v.obs),
    aquisicao: s(v.aquisicao),
  };
}

function matchFileForItem(item: string, files: DriveFile[] | undefined): DriveFile | null {
  const keywords = DOC_KEYWORDS[item];
  if (!keywords || !files) return null;
  return files.find((f) => keywords.some((k) => normalizeText(f.name).includes(k))) || null;
}

export function VehicleDetailDialog({
  carro: alvo,
  onClose,
}: {
  /** Viatura a abrir e, opcionalmente, o separador onde começar. */
  carro: { id: number; tab?: VehicleTab } | null;
  onClose: () => void;
}) {
  const open = alvo != null;
  const { data: carros = [] } = useCarros();
  const marcas = marcasRegistadas(carros);
  const carro = carros.find((c) => c.id === alvo?.id) || null;
  const tabInicial = alvo?.tab || 'carac';

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="max-h-[90vh] max-w-3xl overflow-y-auto"
        aria-describedby={undefined}
      >
        {carro && (
          <Body
            key={`${carro.id}-${tabInicial}`}
            carro={carro}
            marcas={marcas}
            tabInicial={tabInicial}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Body({
  carro,
  marcas,
  tabInicial,
  onClose,
}: {
  carro: Carro;
  marcas: string[];
  tabInicial: VehicleTab;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<VehicleTab>(tabInicial);
  const [form, setForm] = useState<Form>(() => formFromCarro(carro));
  const [saving, setSaving] = useState<'idle' | 'saving'>('idle');
  const [clienteOpen, setClienteOpen] = useState(false);

  const { data: investidores = [] } = useInvestidores();
  const { data: clientes = [] } = useClientes();
  const { data: motoristas = [] } = useMotoristas();
  const update = useUpdateCarroField();
  const { remove } = useCentralWrites('carros');
  const qc = useQueryClient();
  const { data: movs = [] } = useFinanceiro();
  // Faturas / movimentos do Financeiro ligados a esta viatura (ex.: fatura de compra).
  const movsCarro = movs.filter((m) => m.carro_id === carro.id);
  // Com fatura de compra, o preço de compra é o da fatura: não se escreve à mão.
  const compraFatura = precoCompraFatura(movsCarro);

  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  // Reflete mudanças de fora (ex.: estado alterado noutra vista) se o pop-up
  // continuar aberto, mas só quando o utilizador ainda não mexeu no formulário.
  useEffect(() => {
    setForm(formFromCarro(carro));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carro.id]);

  const nomes = Array.from(
    new Set(motoristas.map((m) => m.nome).filter((n): n is string => !!n)),
  ).sort();
  if (carro.motorista_atual && !nomes.includes(carro.motorista_atual)) {
    nomes.push(carro.motorista_atual);
  }

  const temVenda = form.gestao === 'Venda' || form.gestao === 'Venda e Aluguer';
  const temAluguer = form.gestao === 'Aluguer' || form.gestao === 'Venda e Aluguer';
  const plugInAplicavel = form.combustivel === 'Híbrido' && hibridoTemEletrico({ combustivel_principal: form.combustivelPrincipal, combustivel_secundario: form.combustivelSecundario });

  // Ficha exigida para "Para Venda"/"Para Aluguer": os asteriscos e a validação do
  // Guardar usam as mesmas regras (lib/operacoes/estadoRequisitos).
  const valoresFicha = {
    tipo_gestao: form.gestao,
    combustivel: form.combustivel,
    combustivel_secundario: form.combustivelSecundario,
    combustivel_principal: form.combustivelPrincipal,
    plug_in: plugInAplicavel && form.plugIn !== '' ? form.plugIn === 'Sim' : null,
    cavalos: form.cavalos,
    caixa: form.caixa,
    bateria_kwh: form.bateriaKwh,
    autonomia_km: form.autonomiaKm,
    categorias_tvde: form.categoriasTvde,
    garantia_viatura: form.garantiaViatura,
    fotos: carro.fotos,
    foto_url: carro.foto_url,
    preco_venda: form.precoVenda,
    iva_venda: form.ivaVenda,
    credito_120_meses: form.credito120,
    credito_60_meses: form.credito60,
    credito_48_meses: form.credito48,
    valor_aluguer_semanal: form.precoAluguer,
    caucao: form.caucao,
  };
  const estadoExigeFicha = exigeFicha(form.estado);
  const camposExigidos = new Set<string>(camposObrigatorios(valoresFicha, form.estado).map((c) => c.campo));
  const fichaExigida = camposExigidos.size > 0;
  const faltamFicha = fichaExigida ? camposEmFalta(valoresFicha, form.estado) : [];
  const obrigatorio = (campo: CampoObrigatorio['campo']) => camposExigidos.has(campo);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();

    // Sem a ficha completa a viatura não passa a disponível (Para Venda/Para Aluguer).
    const faltam = faltamParaEstado(valoresFicha, form.estado);
    if (faltam.length) {
      setTab('ficha');
      toast.error(mensagemCamposEmFalta(faltam, form.estado), {
        description: 'Preenche os campos assinalados com * e volta a guardar.',
        duration: 9000,
      });
      return;
    }

    const isInvestidor = form.proprietario === 'Investidor';
    // Viatura de investidor: a comissão (% da margem bruta s/ IVA ou valor fixo na venda) é obrigatória.
    const comissao = lerComissaoInvestidor(form.tipoComissao, form.pctInvestidor, form.valorComissao);
    if (isInvestidor && 'erro' in comissao) {
      setTab('carac');
      toast.error(comissao.erro);
      return;
    }
    const investidor = isInvestidor
      ? investidores.find((i) => String(i.id) === form.investidorId)
      : null;

    setSaving('saving');

    const updates: Record<string, string | number | boolean | null> = {
      marca: form.marca || null,
      marca_modelo: form.modelo || null,
      matricula: form.matricula || null,
      ano: form.ano || null,
      combustivel: form.combustivel || null,
      combustivel_secundario: form.combustivelSecundario || null,
      combustivel_principal: form.combustivelPrincipal || null,
      plug_in: plugInAplicavel && form.plugIn !== '' ? form.plugIn === 'Sim' : null,
      kms_atuais: form.kms || null,
      proprietario: isInvestidor ? (investidor ? investidor.nome : null) : 'VIANTA',
      investidor_id: investidor ? investidor.id : null,
      pct_investidor: isInvestidor && !('erro' in comissao) ? comissao.pct_investidor : null,
      comissao_investidor_venda: isInvestidor && !('erro' in comissao) ? comissao.comissao_investidor_venda : null,
      tipo_gestao: form.gestao || null,
      preco_venda: form.precoVenda || null,
      iva_venda: form.ivaVenda === '' ? null : Number(form.ivaVenda),
      preco_compra: compraFatura != null ? String(compraFatura) : form.precoCompra || null,
      data_compra: form.dataCompra || null,
      data_venda: form.dataVenda || null,
      valor_aluguer_semanal: form.precoAluguer || null,
      motorista_atual: form.estado === 'Em Preparação' ? null : form.motoristaAtual || null,
      cliente_id: form.estado === 'Vendido' && form.clienteId ? Number(form.clienteId) : null,
      data_previsao_pronto: form.previsaoPronto || null,
      versao: form.versao || null,
      cor: form.cor || null,
      caixa: form.caixa || null,
      autonomia_km: form.autonomiaKm || null,
      categorias_tvde: form.categoriasTvde || null,
      caucao: form.caucao || null,
      garantia_viatura: form.garantiaViatura || null,
      garantia_bateria: form.garantiaBateria || null,
      cavalos: form.cavalos || null,
      bateria_kwh: form.bateriaKwh || null,
      volume_bagageira: form.volumeBagageira || null,
      estado_bateria_pct: form.estadoBateriaPct || null,
      credito_120_meses: form.credito120 || null,
      credito_60_meses: form.credito60 || null,
      credito_48_meses: form.credito48 || null,
      fim_elegibilidade_tvde: form.fimElegibilidadeTvde || null,
      docs_link: form.docsLink || null,
      obs: form.obs || null,
      aquisicao: form.aquisicao || null,
      // O estado fica sempre em último: as características são gravadas antes, para
      // a validação do servidor (central.js) encontrar já a ficha completa.
      estado: form.estado || null,
    };

    try {
      for (const [field, value] of Object.entries(updates)) {
        const current = (carro as unknown as Record<string, unknown>)[field];
        if ((current ?? null) === value || String(current ?? '') === String(value ?? '')) continue;
        const ok = await update(carro, field, value);
        if (!ok) return;
      }
      onClose();
    } finally {
      setSaving('idle');
    }
  }

  async function onDelete() {
    try {
      // A base de dados não deixa apagar a viatura enquanto houver linhas do Financeiro ligadas.
      for (const m of movsCarro) await deleteCentral('financeiro', m.id);
      for (const path of new Set(movsCarro.map((m) => m.ficheiro).filter(Boolean) as string[])) {
        await apagarFaturaFicheiro(path);
      }
      if (movsCarro.length) await qc.invalidateQueries({ queryKey: ['central', 'financeiro'] });
      await remove.mutateAsync(carro.id);
      onClose();
    } catch (err) {
      toast.error(`Erro ao eliminar: ${errorMessage(err)}`);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          <NomeViatura carro={carro} fallback="Viatura" />{carro.matricula ? ` — ${carro.matricula}` : ''}
        </DialogTitle>
      </DialogHeader>

      <div className="flex gap-1 rounded-lg bg-muted/40 p-1">
        {(
          [
            ['carac', 'Características'],
            ['ficha', 'Ficha comercial'],
            ['custos', 'Custos'],
            ['docs', 'Documentos'],
            ['checklist', 'Checklist'],
            ['sinist', 'Sinistros'],
            ['historico', 'Histórico'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
              id === 'historico' && 'ml-auto',
              tab === id ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit}>
        {tab === 'ficha' && (
          <div className="mb-3 flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1.5 text-xs"
              onClick={() => imprimirFichaComercial(carro)}
            >
              🖨️ Imprimir Ficha Comercial
            </Button>
          </div>
        )}
        {tab === 'carac' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col items-stretch gap-4 sm:col-span-2 sm:flex-row sm:items-start">
              <div className="flex h-52 w-full shrink-0 items-center sm:w-60 justify-center overflow-hidden rounded-lg border border-border bg-muted/40">
                {carro.foto_url ? (
                  <img src={carro.foto_url} alt="" className="h-full w-full object-contain" />
                ) : (
                  <span className="px-3 text-center text-xs text-muted-foreground">
                    Sem foto. Importe-as no separador Ficha comercial.
                  </span>
                )}
              </div>
              <div className="grid min-w-0 flex-1 grid-cols-2 gap-3">
                <Field label="Marca">
                  <Input list={`marcas-registadas-${carro.id}`} value={form.marca} onChange={(e) => set('marca', e.target.value)} />
                  <datalist id={`marcas-registadas-${carro.id}`}>{marcas.map((marca) => <option key={marca} value={marca} />)}</datalist>
                </Field>
                <Field label="Modelo">
                  <Input value={form.modelo} onChange={(e) => set('modelo', e.target.value)} />
                </Field>
                <Field label="Versão" className="sm:col-span-2">
                  <Input value={form.versao} onChange={(e) => set('versao', e.target.value)} />
                </Field>
                <Field label="Matrícula">
                  <Input value={form.matricula} onChange={(e) => set('matricula', e.target.value)} />
                </Field>
                <Field label="Ano">
                  <Input value={form.ano} onChange={(e) => set('ano', e.target.value)} />
                </Field>
                <Field label="Combustível">
                  <NativeSelect
                    value={form.combustivel}
                    onChange={(e) => set('combustivel', e.target.value)}
                  >
                    <option value="">Selecionar</option>
                    {COMBUSTIVEIS.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </NativeSelect>
                </Field>
                {form.combustivel === 'Híbrido' && <>
                  <Field label="Combustível híbrido 1" required={obrigatorio('combustivel_principal' as CampoObrigatorio['campo'])}>
                    <NativeSelect required={obrigatorio('combustivel_principal' as CampoObrigatorio['campo'])} value={form.combustivelPrincipal} onChange={(e) => set('combustivelPrincipal', e.target.value)}>
                      <option value="">Selecionar</option>{COMBUSTIVEIS.filter((c) => c !== 'Híbrido').map((c) => <option key={c}>{c}</option>)}
                    </NativeSelect>
                  </Field>
                  <Field label="Combustível híbrido 2" required={obrigatorio('combustivel_secundario' as CampoObrigatorio['campo'])}>
                    <NativeSelect required={obrigatorio('combustivel_secundario' as CampoObrigatorio['campo'])} value={form.combustivelSecundario} onChange={(e) => set('combustivelSecundario', e.target.value)}>
                      <option value="">Selecionar</option>{COMBUSTIVEIS.filter((c) => c !== 'Híbrido' && c !== form.combustivelPrincipal).map((c) => <option key={c}>{c}</option>)}
                    </NativeSelect>
                  </Field>
                  {plugInAplicavel && <Field label="Plug-in?" required={obrigatorio('plug_in' as CampoObrigatorio['campo'])}>
                    <NativeSelect required={obrigatorio('plug_in' as CampoObrigatorio['campo'])} value={form.plugIn} onChange={(e) => set('plugIn', e.target.value)}>
                      <option value="">Selecionar</option><option>Sim</option><option>Não</option>
                    </NativeSelect>
                  </Field>}
                </>}
                <Field label="KMs">
                  <Input value={form.kms} onChange={(e) => set('kms', e.target.value)} />
                </Field>
              </div>
            </div>
            <AquisicaoViatura
              carro={carro}
              aquisicao={form.aquisicao}
              gestao={form.gestao}
              onAquisicao={(v) => set('aquisicao', v)}
              onPrecoCompra={(v) => set('precoCompra', v)}
            />
            <Field label="Proprietário" className="sm:col-span-2">
              <NativeSelect
                value={form.proprietario}
                onChange={(e) => set('proprietario', e.target.value)}
              >
                <option value="VIANTA">VIANTA</option>
                <option value="Investidor">Investidor</option>
              </NativeSelect>
            </Field>
            {form.proprietario === 'Investidor' && (
              <Field label="Investidor" className="sm:col-span-2">
                <NativeSelect
                  value={form.investidorId}
                  onChange={(e) => set('investidorId', e.target.value)}
                >
                  <option value="">Selecionar</option>
                  {[...investidores]
                    .sort((a, b) => a.nome.localeCompare(b.nome))
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.nome}
                      </option>
                    ))}
                </NativeSelect>
              </Field>
            )}
            {form.proprietario === 'Investidor' && (
              <ComissaoInvestidorCampo
                tipo={form.tipoComissao}
                pct={form.pctInvestidor}
                valor={form.valorComissao}
                onTipo={(t) => set('tipoComissao', t)}
                onPct={(v) => set('pctInvestidor', v)}
                onValor={(v) => set('valorComissao', v)}
              />
            )}
            <Field label="Tipo Gestão">
              <NativeSelect value={form.gestao} onChange={(e) => set('gestao', e.target.value)}>
                <option>Aluguer</option>
                <option>Venda</option>
                <option>Venda e Aluguer</option>
                <option>Slot</option>
              </NativeSelect>
            </Field>
            <Field label="Estado">
              <NativeSelect value={form.estado} onChange={(e) => set('estado', e.target.value)}>
                {STATUSES.filter((st) => st !== 'Acordo Verbal' || (form.gestao !== 'Aluguer' && form.gestao !== 'Slot')).map((st) => (
                  <option key={st}>{st}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field
              label={compraFatura != null ? 'Preço de compra (€, s/ IVA) · da fatura de compra' : 'Preço de compra (€, s/ IVA)'}
              className="sm:col-span-2"
            >
              {compraFatura != null ? (
                <Input value={eur(compraFatura)} readOnly disabled title="Vem da fatura de compra registada no Financeiro" />
              ) : (
                <Input
                  inputMode="decimal"
                  value={form.precoCompra}
                  onChange={(e) => set('precoCompra', e.target.value)}
                />
              )}
            </Field>

            <Field label="Data de compra">
              <Input type="date" value={form.dataCompra} onChange={(e) => set('dataCompra', e.target.value)} />
            </Field>
            {form.estado === 'Vendido' && (
              <Field label="Data de venda">
                <Input type="date" value={form.dataVenda} onChange={(e) => set('dataVenda', e.target.value)} />
              </Field>
            )}

            {form.estado !== 'Em Preparação' && (
              <Field label="Motorista Atual" className="sm:col-span-2">
                <NativeSelect
                  value={form.motoristaAtual}
                  onChange={(e) => set('motoristaAtual', e.target.value)}
                >
                  <option value="">Nenhum</option>
                  {nomes.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            )}
            {form.estado === 'Vendido' && (
              <Field label="Cliente (comprador)" className="sm:col-span-2">
                <div className="flex gap-2">
                  <NativeSelect
                    className="flex-1"
                    value={form.clienteId}
                    onChange={(e) => set('clienteId', e.target.value)}
                  >
                    <option value="">Selecionar</option>
                    {[...clientes]
                      .sort((a, b) => a.nome.localeCompare(b.nome))
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                  </NativeSelect>
                  <Button
                    type="button"
                    variant="outline"
                    title="Novo cliente"
                    onClick={() => setClienteOpen(true)}
                  >
                    + Novo
                  </Button>
                </div>
              </Field>
            )}
          </div>
        )}

        {tab === 'ficha' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {fichaExigida && (
              <div
                className={cn(
                  'rounded-lg border p-3 text-xs sm:col-span-2',
                  faltamFicha.length
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
                )}
              >
                {faltamFicha.length ? (
                  <>
                    {estadoExigeFicha ? (
                      <>Para passar a <strong>{form.estado}</strong> falta preencher: </>
                    ) : (
                      <>Para disponibilizar esta viatura falta preencher: </>
                    )}
                    {faltamFicha.map((c) => c.label).join(', ')}.
                  </>
                ) : (
                  <>
                    Ficha completa — {estadoExigeFicha ? `a viatura já pode passar a ${form.estado}.` : 'a viatura está pronta para ser disponibilizada.'}
                  </>
                )}
              </div>
            )}
            <Field label="Cor">
              <Input value={form.cor} onChange={(e) => set('cor', e.target.value)} />
            </Field>
            <Field label="Caixa" required={obrigatorio('caixa')}>
              <NativeSelect value={form.caixa} onChange={(e) => set('caixa', e.target.value)}>
                <option value="">Selecionar</option>
                {[...CAIXAS, ...(form.caixa && !CAIXAS.includes(form.caixa as never) ? [form.caixa] : [])].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Cavalos (cv)" required={obrigatorio('cavalos')}>
              <Input value={form.cavalos} onChange={(e) => set('cavalos', e.target.value)} />
            </Field>
            <Field label="Volume da bagageira (L)">
              <Input
                value={form.volumeBagageira}
                onChange={(e) => set('volumeBagageira', e.target.value)}
              />
            </Field>
            <Field label="Bateria (kWh)" required={obrigatorio('bateria_kwh')}>
              <Input value={form.bateriaKwh} onChange={(e) => set('bateriaKwh', e.target.value)} />
            </Field>
            <Field label="Estado da bateria (%)">
              <Input
                value={form.estadoBateriaPct}
                onChange={(e) => set('estadoBateriaPct', e.target.value)}
              />
            </Field>
            <Field label="Autonomia (km)" required={obrigatorio('autonomia_km')}>
              <Input value={form.autonomiaKm} onChange={(e) => set('autonomiaKm', e.target.value)} />
            </Field>
            {temAluguer && (
              <>
                <Field label="Valor Aluguer (€/sem)" required={obrigatorio('valor_aluguer_semanal')}>
                  <Input
                    inputMode="decimal"
                    value={form.precoAluguer}
                    onChange={(e) => set('precoAluguer', e.target.value)}
                  />
                </Field>
                <Field label="Caução (€)" required={obrigatorio('caucao')}>
                  <Input
                    inputMode="decimal"
                    value={form.caucao}
                    onChange={(e) => set('caucao', e.target.value)}
                  />
                </Field>
              </>
            )}
            <Field label="Categorias TVDE" className="sm:col-span-2" required={obrigatorio('categorias_tvde')}>
              <Input
                value={form.categoriasTvde}
                onChange={(e) => set('categoriasTvde', e.target.value)}
              />
              <a
                href={URL_VEICULOS_ELEGIVEIS_UBER}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-block text-[11px] text-primary hover:underline"
              >
                Ver veículos elegíveis na Uber (Lisboa) ↗
              </a>
            </Field>
            <Field label="Garantia viatura" required={obrigatorio('garantia_viatura')}>
              <Input
                value={form.garantiaViatura}
                onChange={(e) => set('garantiaViatura', e.target.value)}
              />
            </Field>
            <Field label="Garantia bateria">
              <Input
                value={form.garantiaBateria}
                onChange={(e) => set('garantiaBateria', e.target.value)}
              />
            </Field>
            {temVenda && (
              <>
                <div className="sm:col-span-2 mt-2 border-t border-border pt-3 text-xs font-medium text-muted-foreground">
                  Venda e simulação de crédito — prestação mensal (€)
                </div>
                <Field label="Preço Venda (€, c/ IVA)" required={obrigatorio('preco_venda')}>
                  <Input
                    inputMode="decimal"
                    value={form.precoVenda}
                    onChange={(e) => set('precoVenda', e.target.value)}
                  />
                </Field>
                <Field label="IVA da venda" required={obrigatorio('iva_venda')}>
                  <NativeSelect value={form.ivaVenda} onChange={(e) => set('ivaVenda', e.target.value)}>
                    <option value="">— por definir —</option>
                    <option value="23">23%</option>
                    <option value="0">0%</option>
                  </NativeSelect>
                  {form.ivaVenda !== '' && toNum(form.precoVenda) > 0 && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      s/ IVA: {eur(toNum(form.precoVenda) / (1 + Number(form.ivaVenda) / 100))}
                    </p>
                  )}
                </Field>
                <Field label="120 meses (10 anos)" required={obrigatorio('credito_120_meses')}>
                  <Input value={form.credito120} onChange={(e) => set('credito120', e.target.value)} />
                </Field>
                <Field label="60 meses (5 anos)" required={obrigatorio('credito_60_meses')}>
                  <Input value={form.credito60} onChange={(e) => set('credito60', e.target.value)} />
                </Field>
                <Field label="48 meses (4 anos)" required={obrigatorio('credito_48_meses')}>
                  <Input value={form.credito48} onChange={(e) => set('credito48', e.target.value)} />
                </Field>
              </>
            )}
            <div className="sm:col-span-2">
              <FotosEditor carro={carro} />
            </div>
            <Field label="Fim de elegibilidade TVDE">
              <Input
                value={form.fimElegibilidadeTvde}
                onChange={(e) => set('fimElegibilidadeTvde', e.target.value)}
              />
            </Field>
            <Field label="Documentos (link)" className="sm:col-span-2">
              <Input value={form.docsLink} onChange={(e) => set('docsLink', e.target.value)} />
            </Field>
            <Field label="Observações" className="sm:col-span-2">
              <Input value={form.obs} onChange={(e) => set('obs', e.target.value)} />
            </Field>
          </div>
        )}

        {tab === 'docs' && <DocumentosEditor carro={carro} />}
        {tab === 'checklist' && (
          <div className="space-y-4">
            <Field label="Previsão de pronto">
              <Input
                type="date"
                value={form.previsaoPronto}
                onChange={(e) => set('previsaoPronto', e.target.value)}
              />
            </Field>
            <ChecklistViatura carro={carro} />
          </div>
        )}

        {tab === 'sinist' && <SinistrosViatura carro={carro} />}
        {tab === 'custos' && <ContasViatura carro={carro} />}
        {tab === 'historico' && <HistoricoViatura carro={carro} />}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <DeleteConfirm
            label="Eliminar Viatura"
            busy={remove.isPending}
            onConfirm={onDelete}
            aviso={
              movsCarro.length ? (
                <>
                  Vai eliminar também{' '}
                  {movsCarro.length === 1
                    ? 'este registo do Financeiro, ligado'
                    : `estes ${movsCarro.length} registos do Financeiro, ligados`}{' '}
                  a esta viatura:
                  <ul className="mt-1 list-disc pl-4">
                    {movsCarro.map((m) => (
                      <li key={m.id}>
                        {[m.categoria, m.n_documento, m.contraparte].filter(Boolean).join(' · ') || 'Movimento'} —{' '}
                        {eur(valorSemIva(m).valor)}
                      </li>
                    ))}
                  </ul>
                </>
              ) : undefined
            }
          />
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Fechar
            </Button>
            <Button type="submit" disabled={saving !== 'idle'}>
              Guardar Alterações
            </Button>
          </div>
        </div>
      </form>

      <ClienteDialog
        open={clienteOpen}
        onOpenChange={setClienteOpen}
        onSaved={(newId) => {
          if (newId) set('clienteId', String(newId));
        }}
      />
    </>
  );
}

/** Documentos da viatura (checklist), ligados à pasta da viatura na Drive. */
function DocumentosEditor({ carro }: { carro: Carro }) {
  const toggle = useToggleChecklistItem();
  const [uploading, setUploading] = useState<string | null>(null);

  const drive = useQuery({
    queryKey: ['drive', carro.id, carro.matricula, carro.marca_modelo, carro.fotos_link],
    queryFn: () =>
      listDriveFiles(
        carro.matricula || '',
        carro.marca_modelo || '',
        (carro.fotos_link || '').match(/\/folders\/([A-Za-z0-9_-]+)/)?.[1],
      ),
    staleTime: 60_000,
    retry: false,
  });

  const items = getChecklistGroups(carro).Documentos || [];
  const done = carro.checklist_prep || {};

  if (!items.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Sem checklist de documentos definida para {carro.tipo_gestao || 'este tipo'}.
      </p>
    );
  }

  async function onUpload(item: string, file: File | undefined) {
    const folder = drive.data?.folder;
    if (!file || !folder) return;
    setUploading(item);
    try {
      const ext = (file.name.match(/\.[a-z0-9]+$/i) || [''])[0];
      const filename = item.replace(/[^\p{L}\p{N} ]/gu, '').trim() + ext;
      await uploadDriveDoc({
        folderId: folder.id,
        filename,
        contentType: file.type,
        file,
      });
      await drive.refetch();
    } catch (err) {
      toast.error(`Erro ao enviar documento: ${errorMessage(err)}`);
    } finally {
      setUploading(null);
    }
  }

  return (
    <div>
      <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-primary">Documentos</div>
      <div className="flex flex-col gap-1.5">
        {items.map((item) => {
          const temFicheiro = item in DOC_KEYWORDS; // itens sem palavras-chave são só um visto
          const file = matchFileForItem(item, drive.data?.files);
          const inputId = `docup-${carro.id}-${normalizeText(item).replace(/[^a-z0-9]/g, '')}`;
          return (
            <div key={item} className="flex flex-wrap items-center gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={!!done[item]}
                  onChange={() => toggle(carro, item)}
                  className="accent-[hsl(var(--primary))]"
                />
                {item}
              </label>
              <span className="inline-flex items-center gap-1.5">
                {!temFicheiro ? null : drive.isLoading ? (
                  <span className="text-[11px] text-muted-foreground">a procurar...</span>
                ) : uploading === item ? (
                  <span className="text-[11px] text-muted-foreground">a enviar...</span>
                ) : (
                  <>
                    {file && (
                      <a
                        href={file.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="max-w-[160px] truncate rounded bg-primary/10 px-2 py-0.5 text-[11px] text-primary hover:underline"
                      >
                        📄 {file.name}
                      </a>
                    )}
                    {drive.data?.folder && (
                      <label
                        htmlFor={inputId}
                        title={file ? 'Substituir ficheiro' : 'Enviar documento'}
                        className="cursor-pointer whitespace-nowrap rounded border border-dashed border-border px-2 py-0.5 text-[11px] text-muted-foreground transition hover:border-primary hover:text-primary"
                      >
                        {file ? '🔄' : '📤 Adicionar'}
                        <input
                          type="file"
                          id={inputId}
                          className="hidden"
                          onChange={(e) => {
                            onUpload(item, e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    )}
                  </>
                )}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-3">
        <DeclaracaoCirculacao
          carro={carro}
          folderId={drive.data?.folder?.id}
          existente={matchFileForItem('Declaração de Circulação', drive.data?.files)}
          onCreated={() => drive.refetch()}
        />
      </div>
    </div>
  );
}
