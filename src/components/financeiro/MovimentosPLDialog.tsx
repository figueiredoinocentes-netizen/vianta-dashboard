import { useMemo, useState } from 'react';
import { Paperclip } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { eur as eurDecimal } from '@/lib/operacoes/custos';

/** P&L sem cêntimos: arredonda ao euro. */
const eur = (n: number) => eurDecimal(Math.round(n) || 0);
import type { Parcela } from '@/lib/plMatriz';
import { cn } from '@/lib/utils';

export interface SelecaoPL {
  titulo: string;
  subtitulo?: string;
  parcelas: Parcela[];
}

const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
/** Data da parcela: do movimento ou do serviço da app. */
const dataParcela = (p: Parcela) => (p.mov?.data || p.servico?.date || '').slice(0, 10);

/** Lista dos movimentos que compõem um valor do P&L. Clicar num movimento abre a fatura. */
export function MovimentosPLDialog({
  selecao,
  onClose,
  onAbrir,
}: {
  selecao: SelecaoPL | null;
  onClose: () => void;
  onAbrir: (p: Parcela) => void;
}) {
  const [q, setQ] = useState('');
  const lista = useMemo(() => {
    const t = norm(q.trim());
    const ps = [...(selecao?.parcelas || [])].sort((a, b) => dataParcela(a).localeCompare(dataParcela(b)));
    if (!t) return ps;
    return ps.filter((p) =>
      norm(
        [p.mov?.data, p.mov?.n_documento, p.mov?.contraparte, p.mov?.descricao, p.mov?.categoria, p.mov?.centro_custo, p.nota, p.carro?.matricula,
          p.servico?.date, p.servico?.hotel, p.servico?.name, p.servico?.origin, p.servico?.destination]
          .filter(Boolean)
          .join(' '),
      ).includes(t),
    );
  }, [selecao, q]);
  const total = lista.reduce((s, p) => s + p.valor, 0);

  return (
    <Dialog open={!!selecao} onOpenChange={(o) => { if (!o) { onClose(); setQ(''); } }}>
      <DialogContent className="flex max-h-[85vh] max-w-6xl flex-col gap-3">
        <DialogHeader>
          <DialogTitle>{selecao?.titulo}</DialogTitle>
          <DialogDescription>
            {selecao?.subtitulo ? `${selecao.subtitulo} · ` : ''}
            {lista.length} movimento(s) · {eur(total)} s/ IVA
          </DialogDescription>
        </DialogHeader>
        <Input className="h-9 text-xs" placeholder="Filtrar por fornecedor, documento, descrição, matrícula…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="min-h-0 flex-1 overflow-auto rounded-md border border-border">
          <table className="w-full min-w-[820px] text-xs">
            <thead className="sticky top-0 bg-muted text-muted-foreground">
              <tr>
                <th className="px-2 py-2 text-left font-medium">Data</th>
                <th className="px-2 py-2 text-left font-medium">Documento</th>
                <th className="px-2 py-2 text-left font-medium">Contraparte</th>
                <th className="px-2 py-2 text-left font-medium">Descrição</th>
                <th className="px-2 py-2 text-left font-medium">Centro</th>
                <th className="px-2 py-2 text-left font-medium">Natureza</th>
                <th className="px-2 py-2 text-right font-medium">Valor</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((p, i) => {
                const m = p.mov;
                const s = p.servico;
                if (s)
                  return (
                    <tr key={`s${s.id}-${i}`} className="border-t border-border/60">
                      <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">{dataParcela(p) || '—'}</td>
                      <td className="whitespace-nowrap px-2 py-1.5">Serviço app</td>
                      <td className="px-2 py-1.5">{s.hotel || '—'}</td>
                      <td className="px-2 py-1.5">
                        <div>{[s.name, s.origin && s.destination ? `${s.origin} → ${s.destination}` : null].filter(Boolean).join(' · ') || '—'}</div>
                        {p.nota && <div className="text-[10px] text-muted-foreground">{p.nota}</div>}
                      </td>
                      <td className="whitespace-nowrap px-2 py-1.5">Turismo</td>
                      <td className="px-2 py-1.5">{s.status || '—'}</td>
                      <td className="whitespace-nowrap px-2 py-1.5 text-right font-medium tabular-nums">{eur(p.valor)}</td>
                    </tr>
                  );
                return (
                  <tr
                    key={`${m?.id ?? 'c' + (p.carro?.id ?? i)}-${i}`}
                    className={cn('border-t border-border/60', m && 'cursor-pointer hover:bg-muted/50')}
                    onClick={() => m && onAbrir(p)}
                  >
                    <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">{(m?.data || '').slice(0, 10) || '—'}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">
                      <span className="inline-flex items-center gap-1">
                        {m?.n_documento || (m ? '—' : 'Ficha da viatura')}
                        {m?.ficheiro && <Paperclip className="h-3 w-3 text-muted-foreground" />}
                      </span>
                    </td>
                    <td className="px-2 py-1.5">{m?.contraparte || '—'}</td>
                    <td className="px-2 py-1.5">
                      <div>{m?.descricao || (p.carro ? [p.carro.marca_modelo, p.carro.matricula].filter(Boolean).join(' · ') : '—')}</div>
                      {p.nota && <div className="text-[10px] text-muted-foreground">{p.nota}</div>}
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5">{m?.centro_custo || '—'}</td>
                    <td className="px-2 py-1.5">{m?.categoria || m?.tipo || '—'}</td>
                    <td className={cn('whitespace-nowrap px-2 py-1.5 text-right font-medium tabular-nums', p.valor < 0 && 'text-rose-600')}>{eur(p.valor)}</td>
                  </tr>
                );
              })}
              {!lista.length && (
                <tr><td colSpan={7} className="px-2 py-6 text-center text-muted-foreground">Sem movimentos.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="text-[10px] text-muted-foreground">Clicar num movimento abre a fatura para ver ou corrigir.</p>
      </DialogContent>
    </Dialog>
  );
}
