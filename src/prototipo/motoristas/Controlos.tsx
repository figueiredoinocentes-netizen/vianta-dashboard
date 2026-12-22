import { useState, ReactNode } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SEMANA as s, dia, teste } from './dados';
import { arquivos } from './sessao';
export const estilo =
  'rounded-lg bg-background border border-border px-3 py-2 text-sm text-foreground max-w-full min-w-0 focus:ring-1 focus:ring-primary';
export const bt =
  'inline-flex items-center justify-center rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-primary/10 hover:text-primary disabled:opacity-40 disabled:cursor-not-allowed';
export const principal = bt + ' !bg-primary !text-primary-foreground';
export const grelha = 'grid gap-3 sm:grid-cols-2';
export const barra = 'flex flex-wrap gap-2 items-center my-3';
export function Campo({
  nome,
  titulo,
  tipo = 'text',
  valor,
  opcoes,
  obrigatorio = false,
  min = 0,
  max,
  alterar,
}: {
  nome: string;
  titulo: string;
  tipo?: string;
  valor?: string | number | boolean;
  opcoes?: (string | [string | number, string])[];
  obrigatorio?: boolean;
  min?: string | number;
  max?: string | number;
  alterar?: (v: string) => void;
}) {
  const props = {
    className: estilo,
    name: nome,
    required: obrigatorio,
    onChange: (e) => alterar?.(e.target.value),
    defaultValue: valor as string,
  };
  if (tipo === 'check')
    return (
      <label className="flex items-center gap-2 text-sm">
        <input
          name={nome}
          type="checkbox"
          defaultChecked={!!valor}
          onChange={(e) => alterar?.(e.target.checked ? '1' : '')}
        />
        {titulo}
      </label>
    );
  return (
    <label className="grid gap-1 text-xs text-muted-foreground content-start">
      {titulo}
      {opcoes ? (
        <select {...props}>
          {opcoes.map((o) =>
            Array.isArray(o) ? (
              <option key={o[0]} value={o[0]}>
                {o[1]}
              </option>
            ) : (
              <option key={o}>{o}</option>
            ),
          )}
        </select>
      ) : (
        <input
          {...props}
          type={tipo}
          min={tipo === 'date' && !min ? undefined : min}
          max={max}
          step={tipo === 'number' ? '0.01' : undefined}
        />
      )}
    </label>
  );
}
export function Janela({
  titulo,
  fechar,
  children,
  acao,
  botao = 'Guardar',
}: {
  titulo: string;
  fechar: () => void;
  children: ReactNode;
  acao?: (f: FormData) => void;
  botao?: string;
}) {
  const [erro, set] = useState('');
  return (
    <Dialog open onOpenChange={(v) => !v && fechar()}>
      <DialogContent aria-describedby={undefined} className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
        </DialogHeader>
        {acao ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              try {
                acao(new FormData(e.currentTarget));
                fechar();
              } catch (x) {
                set(x.message);
              }
            }}
          >
            {children}
            {erro && (
              <p role="alert" className="mt-3 text-red-400">
                {erro}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className={bt} onClick={fechar}>
                Cancelar
              </button>
              <button className={principal}>{botao}</button>
            </div>
          </form>
        ) : (
          children
        )}
      </DialogContent>
    </Dialog>
  );
}
export const str = (f: FormData, k: string) => String(f.get(k) || '').trim();
export const num = (f: FormData, k: string) => Number(str(f, k));
export function Filtro({
  opcoes,
  valor,
  set,
  titulo,
}: {
  opcoes: string[];
  valor: string;
  set: (v: string) => void;
  titulo: string;
}) {
  return (
    <select aria-label={titulo} className={estilo} value={valor} onChange={(e) => set(e.target.value)}>
      {opcoes.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}
export function usePeriodo() {
  const [modo, set] = useState('Semana'),
    [data, mudar] = useState(s.fim);
  const modoData = modo === 'Ano' ? 4 : modo === 'Mês' ? 7 : 10;
  const cabe = (d: string) =>
    modo === 'Semana'
      ? d >= dia(data, -((new Date(data).getUTCDay() + 6) % 7)) &&
        d <= dia(data, 6 - ((new Date(data).getUTCDay() + 6) % 7))
      : d.slice(0, modoData) === data.slice(0, modoData);
  const filtro = (
    <>
      <Filtro titulo="Período" opcoes={['Semana', 'Mês', 'Ano']} valor={modo} set={set} />
      <input
        aria-label="Data de referência"
        className={estilo}
        type="date"
        value={data}
        onChange={(e) => e.target.value && mudar(e.target.value)}
      />
      <button
        className={bt}
        onClick={() => {
          set('Semana');
          mudar(s.fim);
        }}
      >
        Semana ativa
      </button>
    </>
  );
  return { cabe, filtro, modo };
}
