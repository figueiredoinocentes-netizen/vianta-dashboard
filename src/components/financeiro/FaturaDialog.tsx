import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DateField } from '@/components/operacoes/DateField';
import { DeleteConfirm, Field, NativeSelect } from '@/components/operacoes/shared';
import { MAX_FATURA_MB, apagarFaturaFicheiro, faturaUrl, updateCentralField, uploadFatura } from '@/lib/operacoes/central';
import { eur, toNum } from '@/lib/operacoes/custos';
import type { Carro, Movimento } from '@/lib/operacoes/types';
import { CENTROS_CUSTO, ePdf } from '@/lib/financeiro';
import { errorMessage, useCentralWrites } from '@/hooks/useOperacoes';
import { FaturaEmbed } from './FaturaPreview';
import { nomeCarro } from '@/lib/operacoes/identidadeViatura';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const hoje = () => new Date().toISOString().slice(0, 10);
const abs = (x: unknown) => (x == null || x === '' ? '' : String(Math.abs(toNum(x))).replace('.', ','));
const round2 = (n: number) => Math.round(n * 100) / 100;

type Form = {
  n_documento: string;
  data: string;
  descricao: string;
  semIva: string;
  iva: string;
  centro_custo: string;
  categoria: string;
  contraparte: string;
  carro_id: string;
};

function formDe(m?: Movimento | null): Form {
  return {
    n_documento: m?.n_documento || '',
    data: m?.data || hoje(),
    descricao: m?.descricao || '',
    semIva: abs(m?.valor_sem_iva),
    iva: abs(m?.iva),
    centro_custo: m?.centro_custo || '',
    categoria: m?.categoria || '',
    contraparte: m?.contraparte || '',
    carro_id: m?.carro_id != null ? String(m.carro_id) : '',
  };
}

/** Registo / edição de uma fatura de custo. `mov` = null → nova fatura. */
export function FaturaDialog({
  open,
  mov,
  carros,
  naturezas,
  onOpenChange,
}: {
  open: boolean;
  mov: Movimento | null;
  carros: Carro[];
  naturezas: string[];
  onOpenChange: (open: boolean) => void;
}) {
  const qc = useQueryClient();
  const { create, remove } = useCentralWrites('financeiro');
  const [form, setForm] = useState<Form>(formDe(mov));
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  // Pré-visualização: o ficheiro acabado de escolher, ou o que já está guardado.
  const fileUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (fileUrl && URL.revokeObjectURL(fileUrl)), [fileUrl]);
  const preview = fileUrl
    ? { src: fileUrl, pdf: file!.type === 'application/pdf' || ePdf(file!.name) }
    : mov?.ficheiro
      ? { src: faturaUrl(mov.ficheiro), pdf: ePdf(mov.ficheiro_nome || mov.ficheiro) }
      : null;

  useEffect(() => {
    if (open) {
      setForm(formDe(mov));
      setFile(null);
    }
  }, [open, mov]);

  // Receita (venda de viatura ou fatura emitida SAF-T): valores positivos e natureza opcional.
  const receita = !!mov && (mov.tipo === 'Venda' || toNum(mov.valor) > 0);
  const sinal = receita ? 1 : -1;

  // Linhas antigas só com o total c/ IVA registado.
  const soTotal = !!mov && (mov.valor_sem_iva == null || mov.valor_sem_iva === '') && toNum(mov.valor) !== 0;
  const s = form.semIva.trim() ? Math.abs(toNum(form.semIva)) : null;
  const i = form.iva.trim()
    ? Math.abs(toNum(form.iva))
    : s != null && soTotal
      ? round2(Math.abs(toNum(mov!.valor)) - s) // IVA = total já registado − valor s/ IVA
      : null;
  const total = s != null ? round2(s + (i ?? 0)) : null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!mov && s == null) return toast.error('Indique o valor s/ IVA.');
    if (!form.centro_custo) return toast.error('Escolha o centro de custo.');
    if (!receita && !form.categoria.trim()) return toast.error('Indique a natureza do custo.');

    const campos: Record<string, unknown> = {
      n_documento: form.n_documento.trim() || null,
      data: form.data || null,
      descricao: form.descricao.trim() || null,
      centro_custo: form.centro_custo,
      categoria: form.categoria.trim() || null,
      contraparte: form.contraparte.trim() || null,
      carro_id: form.carro_id ? Number(form.carro_id) : null,
    };
    if (s != null) {
      campos.valor_sem_iva = sinal * s;
      campos.iva = i == null ? null : sinal * round2(i);
      campos.valor = sinal * (total ?? s);
    }

    setSaving(true);
    try {
      if (file) {
        campos.ficheiro = await uploadFatura(file, form.data);
        campos.ficheiro_nome = file.name;
      }
      if (!mov) {
        await create.mutateAsync({ tipo: 'Custo', ...campos });
      } else {
        // A API atualiza um campo de cada vez: só envia o que mudou.
        const atual = mov as unknown as Record<string, unknown>;
        for (const [k, v] of Object.entries(campos)) {
          const antes = atual[k] ?? null;
          const igual = typeof v === 'number' ? toNum(antes) === v && antes != null : antes === v;
          if (!igual) await updateCentralField('financeiro', mov.id, k, v);
        }
        await qc.invalidateQueries({ queryKey: ['central', 'financeiro'] });
      }
      toast.success(mov ? 'Fatura atualizada' : 'Fatura registada');
      onOpenChange(false);
    } catch (err) {
      toast.error(`Erro ao guardar: ${errorMessage(err)}`);
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!mov) return;
    try {
      await remove.mutateAsync(mov.id);
      if (mov.ficheiro) await apagarFaturaFicheiro(mov.ficheiro); // só apaga se nenhuma outra linha o usar
      toast.success('Fatura eliminada');
      onOpenChange(false);
    } catch (err) {
      toast.error(`Erro ao eliminar: ${errorMessage(err)}`);
    }
  }

  const carrosOrdenados = [...carros].sort((a, b) => (a.matricula || '').localeCompare(b.matricula || ''));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={`max-h-[94vh] overflow-y-auto ${preview ? 'max-w-[min(96vw,1400px)]' : 'max-w-2xl'}`}
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle>{receita ? 'Editar fatura de venda' : mov ? 'Editar fatura de custo' : 'Nova fatura de custo'}</DialogTitle>
        </DialogHeader>
        <div className={preview ? 'grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]' : ''}>
        <form onSubmit={onSubmit}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Nº documento">
              <Input
                value={form.n_documento}
                onChange={(e) => set('n_documento', e.target.value)}
                placeholder="ex.: FT 2026/123"
              />
            </Field>
            <Field label="Data">
              <DateField value={form.data} onChange={(v) => set('data', v)} />
            </Field>
            <Field label="Descrição do serviço / produto" className="sm:col-span-2">
              <Input value={form.descricao} onChange={(e) => set('descricao', e.target.value)} />
            </Field>
            <Field label="Valor s/ IVA (€)" required={!mov}>
              <Input inputMode="decimal" value={form.semIva} onChange={(e) => set('semIva', e.target.value)} />
            </Field>
            <Field label="IVA (€)">
              <Input inputMode="decimal" value={form.iva} onChange={(e) => set('iva', e.target.value)} />
            </Field>
            {(soTotal || total != null) && (
              <p className="text-xs text-muted-foreground sm:col-span-2">
                {soTotal && <>Registado só o total c/ IVA: {eur(Math.abs(toNum(mov!.valor)))}. </>}
                {total != null && <>Total c/ IVA: {eur(total)}</>}
              </p>
            )}
            <Field label="Centro de custo" required>
              <NativeSelect value={form.centro_custo} onChange={(e) => set('centro_custo', e.target.value)}>
                <option value="">— escolher —</option>
                {CENTROS_CUSTO.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label={receita ? 'Natureza' : 'Natureza do custo'} required={!receita}>
              <Input
                list="naturezas-custo"
                value={form.categoria}
                onChange={(e) => set('categoria', e.target.value)}
                placeholder="escolher ou escrever"
              />
              <datalist id="naturezas-custo">
                {naturezas.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </Field>
            <Field label={receita ? 'Cliente' : 'Fornecedor'}>
              <Input value={form.contraparte} onChange={(e) => set('contraparte', e.target.value)} />
            </Field>
            <Field label="Viatura (opcional)">
              <Select value={form.carro_id || 'sem-viatura'} onValueChange={(value) => set('carro_id', value === 'sem-viatura' ? '' : value)}>
                <SelectTrigger><SelectValue placeholder="— sem viatura —" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="sem-viatura">— sem viatura —</SelectItem>
                {carrosOrdenados.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    <span className="inline-flex items-baseline gap-x-1">
                      <span>{[c.matricula, nomeCarro({ ...c, versao: null }), c.estado].filter(Boolean).join(' · ')}</span>
                      {c.versao && <span className="text-xs font-light text-muted-foreground">{c.versao}</span>}
                      <span className="text-muted-foreground">(#{c.id})</span>
                    </span>
                  </SelectItem>
                ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Fatura original (PDF ou imagem)" className="sm:col-span-2">
              <Input
                type="file"
                accept="application/pdf,image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                {mov?.ficheiro ? (
                  <>
                    Já guardada:{' '}
                    <a href={faturaUrl(mov.ficheiro)} target="_blank" rel="noreferrer" className="text-primary underline">
                      {mov.ficheiro_nome || 'abrir fatura'}
                    </a>
                    {file ? ' — vai ser substituída.' : ''}
                  </>
                ) : (
                  `Fica guardada na base de dados (máx. ${MAX_FATURA_MB} MB).`
                )}
              </p>
            </Field>
            {mov?.comprovativo && (
              <a
                href={mov.comprovativo}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-primary underline sm:col-span-2"
              >
                Ver fatura (Drive)
              </a>
            )}
          </div>
          <DialogFooter className="mt-5 flex-wrap gap-2 sm:justify-between">
            {mov ? <DeleteConfirm label="Eliminar" busy={remove.isPending} onConfirm={onDelete} /> : <span />}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'A guardar...' : 'Guardar'}
              </Button>
            </div>
          </DialogFooter>
        </form>
        {preview && <FaturaEmbed src={preview.src} pdf={preview.pdf} className={`hidden h-[80vh] ${preview.pdf ? 'lg:block' : 'lg:flex'}`} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
