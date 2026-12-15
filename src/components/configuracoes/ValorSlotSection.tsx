import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useGuardarConfiguracao } from '@/hooks/useOperacoes';
import { CHAVE_VALOR_SLOT, useValorSlot } from '@/lib/operacoes/slot';

/** Valor semanal tabelado do Slot: é o valor que aparece no fecho de cada contrato de slot. */
export default function ValorSlotSection() {
  const atual = useValorSlot();
  const guardar = useGuardarConfiguracao();
  const [valor, setValor] = useState(String(atual));
  const [aGuardar, setAGuardar] = useState(false);
  useEffect(() => setValor(String(atual)), [atual]);

  async function gravar() {
    const n = Number(valor.replace(',', '.').trim());
    if (!Number.isFinite(n) || n < 0) return toast.error('Indique um valor em euros (0 ou mais).');
    setAGuardar(true);
    if (await guardar(CHAVE_VALOR_SLOT, String(n))) toast.success('Valor semanal do Slot guardado');
    setAGuardar(false);
  }

  return (
    <Card className="glass-card border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">Valor semanal do Slot</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Valor tabelado usado no fecho dos contratos de slot. A comercial não o altera; exceções entram como desconto
          comercial, com nota.
        </p>
        <div className="flex items-end gap-2">
          <label className="text-xs text-muted-foreground">
            Valor (€/semana)
            <Input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className="mt-1 h-9 w-32" />
          </label>
          <Button size="sm" disabled={aGuardar} onClick={() => void gravar()}>
            {aGuardar ? 'A guardar…' : 'Guardar'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
