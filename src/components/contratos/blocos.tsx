import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Bloco({ titulo, children, acao }: { titulo: string; children: ReactNode; acao?: ReactNode }) {
  return (
    <section className="space-y-2 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">{titulo}</h4>
        {acao}
      </div>
      {children}
    </section>
  );
}

/** Campo editável: etiqueta por cima, a amarelo quando falta. */
export function Campo({ label, children, falta }: { label: string; children: ReactNode; falta?: boolean }) {
  return (
    <label className="block min-w-0">
      <span className={cn('text-[11px]', falta ? 'text-amber-500' : 'text-muted-foreground')}>{label}</span>
      {children}
    </label>
  );
}

export function Linha({ label, children, aviso }: { label: string; children: ReactNode; aviso?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className={cn('break-words text-sm', aviso && 'text-amber-500')}>{children}</div>
    </div>
  );
}

export const Grelha = ({ children }: { children: ReactNode }) => (
  <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">{children}</div>
);

export const ORIGEM: Record<string, string> = {
  'crm-fechado': 'Fecho no CRM (sincronização automática)',
  financeiro: 'Venda registada no Financeiro',
};
