import { Input } from '@/components/ui/input';
import { Field, NativeSelect } from './shared';

/**
 * Campo "Comissão do investidor" das fichas: % da margem bruta s/ IVA ou valor fixo na venda (€ s/ IVA).
 * A gravação faz-se com `lerComissaoInvestidor` (src/lib/operacoes/custos.ts).
 */
export function ComissaoInvestidorCampo({
  tipo,
  pct,
  valor,
  onTipo,
  onPct,
  onValor,
}: {
  tipo: 'pct' | 'valor';
  pct: string;
  valor: string;
  onTipo: (t: 'pct' | 'valor') => void;
  onPct: (v: string) => void;
  onValor: (v: string) => void;
}) {
  return (
    <Field label="Comissão do investidor" className="sm:col-span-2" required>
      <div className="flex gap-2">
        <NativeSelect className="w-52 shrink-0" value={tipo} onChange={(e) => onTipo(e.target.value as 'pct' | 'valor')}>
          <option value="pct">% da margem (s/ IVA)</option>
          <option value="valor">Valor fixo na venda (€)</option>
        </NativeSelect>
        {tipo === 'pct' ? (
          <Input inputMode="decimal" placeholder="ex.: 30" value={pct} onChange={(e) => onPct(e.target.value)} />
        ) : (
          <Input inputMode="decimal" placeholder="€ s/ IVA, ex.: 1500" value={valor} onChange={(e) => onValor(e.target.value)} />
        )}
      </div>
    </Field>
  );
}
