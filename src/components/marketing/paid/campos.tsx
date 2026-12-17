// Peças pequenas partilhadas pelas fichas do Paid: etiqueta colorida e campos que gravam sozinhos.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { COR_CLASSE, OPCOES, corDe, type Lista } from './opcoes';

export function Tag({ lista, v, className }: { lista: Lista; v: string | null | undefined; className?: string }) {
  const c = corDe(lista, v);
  if (!c || !v) return null;
  return <Badge variant="outline" className={cn('font-normal whitespace-nowrap', COR_CLASSE[c], className)}>{v}</Badge>;
}

export function Linha({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[120px_1fr] items-start gap-3 py-1.5">
      <span className="text-xs text-muted-foreground pt-2">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Bloco({ titulo, extra, children, className }: { titulo: ReactNode; extra?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-lg border border-border bg-card/50 p-3', className)}>
      <div className="flex items-center gap-2 mb-2 flex-wrap">
        <h4 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{titulo}</h4>
        <span className="flex-1" />
        {extra}
      </div>
      {children}
    </section>
  );
}

/** Texto que grava ao sair do campo (só se mudou). */
export function CampoTexto({
  valor, onSave, placeholder, linhas, tipo = 'text', className, disabled,
}: {
  valor: string | null | undefined; onSave: (v: string | null) => void; placeholder?: string;
  linhas?: number; tipo?: 'text' | 'date'; className?: string; disabled?: boolean;
}) {
  const [v, setV] = useState(valor ?? '');
  const orig = useRef(valor ?? '');
  useEffect(() => { setV(valor ?? ''); orig.current = valor ?? ''; }, [valor]);
  const gravar = () => {
    if (v === orig.current) return;
    orig.current = v;
    onSave(v.trim() === '' ? null : v);
  };
  if (linhas) {
    return (
      <Textarea
        value={v} rows={linhas} placeholder={placeholder} disabled={disabled}
        onChange={(e) => setV(e.target.value)} onBlur={gravar}
        className={cn('text-sm resize-y', className)}
      />
    );
  }
  return (
    <Input
      type={tipo} value={v} placeholder={placeholder} disabled={disabled}
      onChange={(e) => setV(e.target.value)} onBlur={gravar}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
      className={cn('h-8 text-sm', className)}
    />
  );
}

const NENHUM = '__nenhum__';

export function CampoEscolha({
  lista, valor, onSave, vazio = '—', opcoes,
}: {
  lista?: Lista; valor: string | number | null | undefined; onSave: (v: string | null) => void;
  vazio?: string; opcoes?: { v: string; label: string }[];
}) {
  const ops = opcoes ?? (lista ? OPCOES[lista].map((o) => ({ v: o.n, label: o.n })) : []);
  return (
    <Select value={valor == null || valor === '' ? NENHUM : String(valor)} onValueChange={(x) => onSave(x === NENHUM ? null : x)}>
      <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={NENHUM}><span className="text-muted-foreground">{vazio}</span></SelectItem>
        {ops.map((o) => <SelectItem key={o.v} value={o.v}>{o.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
