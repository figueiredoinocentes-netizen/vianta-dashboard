import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { type Calculo, SEMANA, eur, dataPT } from './dados';

function Linha({
  rotulo,
  valor,
  nota,
  forte,
  sinal,
}: {
  rotulo: string;
  valor: number;
  nota?: string;
  forte?: boolean;
  sinal?: '+' | '−';
}) {
  return (
    <div
      className={cn(
        'flex items-start justify-between gap-4 py-1.5 text-sm',
        forte && 'border-t border-border pt-2 font-semibold',
      )}
    >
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
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {c.pessoa.tipo === 'Proprietário' ? 'Repasse' : 'TVDE'}
          </div>
          {c.ganhos.map((g) => (
            <Linha
              key={g.rotulo + c.ganhos.indexOf(g)}
              rotulo={g.rotulo}
              valor={g.valor}
              nota={g.nota}
              sinal="+"
            />
          ))}
          {c.descontos.map((d) => (
            <Linha
              key={d.rotulo + c.descontos.indexOf(d)}
              rotulo={d.rotulo}
              valor={d.valor}
              nota={d.nota}
              sinal={d.valor < 0 ? "+" : "−"}
            />
          ))}
          <Linha
            rotulo={c.pessoa.tipo === 'Proprietário' ? 'Repasse líquido' : 'Líquido TVDE'}
            valor={c.tvdeLiquido}
            forte
            sinal={c.tvdeLiquido < 0 ? '−' : undefined}
          />
        </div>
      )}
      {c.turismo.length > 0 && (
        <div>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Turismo</div>
          {c.turismo.map((t) => (
            <Linha
              key={t.id}
              rotulo={`${dataPT(t.data)} · ${t.rota}`}
              valor={t.payout}
              nota={`${t.id} · ${t.parceiro} · ${t.regraPayout.toLowerCase()}`}
              sinal="+"
            />
          ))}
          <Linha rotulo="Total Turismo" valor={c.turismoTotal} forte />
        </div>
      )}
      {c.lancamentos.length > 0 && (
        <div>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Acertos aprovados
          </div>
          {c.lancamentos.map((l) => (
            <Linha
              key={l.id}
              rotulo={`${l.tipo} · ${l.descricao}`}
              valor={l.valor}
              nota={`origem: ${l.origem.toLowerCase()}`}
              sinal={l.valor < 0 ? '−' : '+'}
            />
          ))}
        </div>
      )}
      {!!c.compensacao && (
        <Linha rotulo="Compensação de saldo negativo" valor={c.compensacao} nota={c.destinoDefice} sinal="+" />
      )}
      <div
        className={cn(
          'flex items-center justify-between rounded-lg px-3 py-3 text-base font-bold',
          c.aPagar < 0 ? 'bg-red-500/15 text-red-200' : 'bg-emerald-500/15 text-emerald-200',
        )}
      >
        <span>{c.aPagar < 0 ? 'Saldo negativo' : 'A receber'}</span>
        <span className="tabular-nums">{eur(c.aPagar)}</span>
      </div>
    </div>
  );
}

export function ExtratoDialog({
  c,
  onClose,
  semana,
}: {
  semana?: string;
  c: Calculo | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!c} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        {c && (
          <>
            <DialogHeader>
              <DialogTitle>
                Explicar cálculo · {c.pessoa.nome}
                <div className="mt-1 text-xs font-normal text-muted-foreground">
                  Semana até {semana || SEMANA.fim} · {c.pessoa.tipo} · regras da ficha à data da semana
                </div>
              </DialogTitle>
            </DialogHeader>
            <ol className="space-y-2 rounded-lg bg-muted p-3 text-sm">
              <li>
                1. Base ajustada · {eur(c.base)} · IVA{' '}
                {c.pessoa.tipo === 'Proprietário' ? c.pessoa.ivaDono || 0 : c.pessoa.regras.ivaPct}%
              </li>
              <li>2. Ganhos e Turismo · {eur(c.bruto + c.turismoTotal)}</li>
              <li>
                3. Descontos líquidos · {eur(c.bruto - c.tvdeLiquido)} · Acertos {eur(c.lancamentosTotal)}
              </li>
              <li>
                4. Líquido · {eur(c.bruto + c.turismoTotal)} − {eur(c.bruto - c.tvdeLiquido)} + (
                {eur(c.lancamentosTotal)}){c.compensacao ? " + " + eur(c.compensacao) : ""} = {eur(c.aPagar)}
              </li>
            </ol>
            <ExtratoCorpo c={c} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
