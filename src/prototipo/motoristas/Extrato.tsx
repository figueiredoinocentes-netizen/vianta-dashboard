import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { type Calculo, SEMANA, eur, dataPT } from './dados';

function Linha({ rotulo, valor, nota, forte, sinal }: { rotulo: string; valor: number; nota?: string; forte?: boolean; sinal?: '+' | '−' }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 py-1.5 text-sm', forte && 'border-t border-border pt-2 font-semibold')}>
      <div>
        <div className="text-foreground">{rotulo}</div>
        {nota && <div className="text-xs text-muted-foreground">{nota}</div>}
      </div>
      <div className={cn('tabular-nums', sinal === '−' && 'text-red-300', sinal === '+' && 'text-emerald-300')}>
        {sinal === '−' ? '− ' : sinal === '+' ? '+ ' : ''}
        {eur(Math.abs(valor))}
      </div>
    </div>
  );
}

/** O extrato semanal: o mesmo que o motorista vê no portal e que o gestor abre em "Explicar cálculo". */
export function ExtratoCorpo({ c }: { c: Calculo }) {
  const temTVDE = c.ganhos.length > 0 || c.descontos.length > 0;
  return (
    <div className="space-y-4">
      {temTVDE && (
        <div>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">TVDE</div>
          {c.ganhos.map((g) => (
            <Linha key={g.rotulo} rotulo={g.rotulo} valor={g.valor} nota={g.nota} sinal="+" />
          ))}
          {c.descontos.map((d) => (
            <Linha key={d.rotulo} rotulo={d.rotulo} valor={d.valor} nota={d.nota} sinal="−" />
          ))}
          <Linha rotulo="Líquido TVDE" valor={c.tvdeLiquido} forte sinal={c.tvdeLiquido < 0 ? '−' : undefined} />
        </div>
      )}
      {c.turismo.length > 0 && (
        <div>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Turismo</div>
          {c.turismo.map((t) => (
            <Linha key={t.id} rotulo={`${dataPT(t.data)} · ${t.rota}`} valor={t.payout} nota={`${t.id} · ${t.parceiro} · ${t.regraPayout.toLowerCase()}`} sinal="+" />
          ))}
          <Linha rotulo="Total Turismo" valor={c.turismoTotal} forte />
        </div>
      )}
      {c.lancamentos.length > 0 && (
        <div>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Acertos aprovados</div>
          {c.lancamentos.map((l) => (
            <Linha key={l.id} rotulo={`${l.tipo} · ${l.descricao}`} valor={l.valor} nota={`origem: ${l.origem.toLowerCase()}`} sinal={l.valor < 0 ? '−' : '+'} />
          ))}
        </div>
      )}
      <div className={cn('flex items-center justify-between rounded-lg px-3 py-3 text-base font-bold', c.aPagar < 0 ? 'bg-red-500/15 text-red-200' : 'bg-emerald-500/15 text-emerald-200')}>
        <span>{c.aPagar < 0 ? 'Saldo negativo (transita para a semana seguinte)' : 'A receber'}</span>
        <span className="tabular-nums">{eur(c.aPagar)}</span>
      </div>
    </div>
  );
}

export function ExtratoDialog({ c, onClose }: { c: Calculo | null; onClose: () => void }) {
  return (
    <Dialog open={!!c} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        {c && (
          <>
            <DialogHeader>
              <DialogTitle>
                Explicar cálculo · {c.pessoa.nome}
                <div className="mt-1 text-xs font-normal text-muted-foreground">
                  Semana {SEMANA.rotulo} · {c.pessoa.tipo} · regras da ficha à data da semana
                </div>
              </DialogTitle>
            </DialogHeader>
            <ExtratoCorpo c={c} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
