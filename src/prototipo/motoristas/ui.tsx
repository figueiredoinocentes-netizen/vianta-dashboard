import type { ReactNode } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { FlaskConical } from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { cn } from '@/lib/utils';
import {reiniciar,useSessao} from './sessao';import { SEMANA } from './dados';

export function BannerPrototipo() {useSessao();
  return (
    <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <b>Protótipo para validação.</b> Motoristas · use apenas dados fictícios. Alterações neste separador, sem transferências ou envios. <button className="underline" onClick={reiniciar}>Repor simulação</button> ·{' '}
        <Link to="/rh/cobertura" className="underline">Ver cobertura</Link>
      </div>
    </div>
  );
}

/** Páginas do protótipo dentro de Operações (o OperacoesLayout já dá a moldura). */
export function MotoristasLayout() {
  return (
    <>
      <BannerPrototipo />
      <Outlet />
    </>
  );
}

/** Páginas do protótipo fora de Operações (portal do motorista). */
export function PrototipoSolto() {
  return (
    <DashboardLayout>
      <BannerPrototipo />
      <Outlet />
    </DashboardLayout>
  );
}

export function Cabecalho({ titulo, sub, children }: { titulo: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">{titulo}</h1>
        {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function SemanaChip() {
  return (
    <span className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground">
      Semana {SEMANA.rotulo}
    </span>
  );
}

export function Kpi({ rotulo, valor, detalhe, tom }: { rotulo: string; valor: ReactNode; detalhe?: ReactNode; tom?: 'bom' | 'mau' | 'aviso' }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-xs font-medium text-muted-foreground">{rotulo}</div>
      <div
        className={cn(
          'mt-1 text-xl font-bold text-foreground',
          tom === 'bom' && 'text-emerald-400',
          tom === 'mau' && 'text-red-400',
          tom === 'aviso' && 'text-amber-400',
        )}
      >
        {valor}
      </div>
      {detalhe && <div className="mt-1 text-xs text-muted-foreground">{detalhe}</div>}
    </div>
  );
}

const TONS: Record<string, string> = {
  verde: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  vermelho: 'bg-red-500/15 text-red-300 border-red-500/30',
  amarelo: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  azul: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  roxo: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  cinza: 'bg-white/5 text-muted-foreground border-border',
};

export function Etiqueta({ tom = 'cinza', children }: { tom?: keyof typeof TONS; children: ReactNode }) {
  return <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold', TONS[tom])}>{children}</span>;
}

export const tomTipo: Record<string, keyof typeof TONS> = {
  Aluguer: 'azul',
  Slot: 'roxo',
  Proprietário: 'amarelo',
  'Só Turismo': 'verde',
};

export function Caixa({ titulo, children, acao, className }: { titulo?: ReactNode; children: ReactNode; acao?: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-xl border border-border bg-card', className)}>
      {titulo && (
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">{titulo}</h2>
          {acao}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

/** Tabela simples com o estilo do dashboard. */
export function Tabela({ cab, children, alinharDireita = [] }: { cab: string[]; children: ReactNode; alinharDireita?: number[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            {cab.map((c, i) => (
              <th key={c + i} className={cn('px-3 py-2 font-medium', alinharDireita.includes(i) && 'text-right')}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, direita, className, ...rest }: React.TdHTMLAttributes<HTMLTableCellElement> & { direita?: boolean }) {
  return (
    <td className={cn('px-3 py-2.5 align-top text-foreground', direita && 'text-right tabular-nums', className)} {...rest}>
      {children}
    </td>
  );
}

export function NotaPlano({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-xs text-muted-foreground">{children}</p>;
}
