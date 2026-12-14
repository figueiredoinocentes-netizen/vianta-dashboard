import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useGuardarConfiguracao } from '@/hooks/useOperacoes';
import { CHAVE_MARGEM_NEGOCIACAO, useMargemNegociacao } from '@/lib/operacoes/negociacao';

/** Margem de negociação das viaturas à venda: aparece em cada carro no Stock – Vendas e avisa no Fecho da venda. */
export default function MargemNegociacaoSection() {
  const margem = useMargemNegociacao();
  const guardar = useGuardarConfiguracao();
  const [valor, setValor] = useState(String(margem));
  const [aGuardar, setAGuardar] = useState(false);
  useEffect(() => setValor(String(margem)), [margem]);

  async function gravar() {
    const n = Number(valor.replace(',', '.').trim());
    if (!Number.isFinite(n) || n < 0) return toast.error('Indique um valor em euros (0 ou mais).');
    setAGuardar(true);
    if (await guardar(CHAVE_MARGEM_NEGOCIACAO, String(n))) toast.success('Margem de negociação guardada');
    setAGuardar(false);
  }

  return (
    <Card className="glass-card border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">Margem de negociação (venda de viaturas)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Aparece em cada carro no Stock – Vendas, com o preço mínimo (preço − margem). No Fecho da venda, um desconto
          acima da margem dá aviso.
        </p>
        <div className="flex items-end gap-2">
          <label className="text-xs text-muted-foreground">
            Valor (€)
            <Input
              inputMode="decimal"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              className="mt-1 h-9 w-32"
            />
          </label>
          <Button size="sm" disabled={aGuardar} onClick={() => void gravar()}>
            {aGuardar ? 'A guardar…' : 'Guardar'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
