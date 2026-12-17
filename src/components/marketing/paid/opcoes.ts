// Opções dos campos de escolha do Marketing → Paid (copiadas do Painel GLITZ, 17/12/2026).
// Ofertas são as da Vianta; formatos e ângulos ficam como na GLITZ até serem revistos.

export type Cor = 'gray' | 'brown' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'red';
export type Opcao = { n: string; c: Cor };

const O = (xs: [string, Cor][]): Opcao[] => xs.map(([n, c]) => ({ n, c }));

export const OPCOES = {
  estadoConceito: O([['Ideia', 'brown'], ['Guião', 'pink'], ['Gravado', 'red'], ['Trial reel', 'yellow'], ['Na conta', 'blue'], ['Decidido', 'green']]),
  decisao: O([['Ganhou', 'green'], ['Iterar', 'yellow'], ['Parar', 'gray']]),
  estadoAnuncio: O([['Por validar', 'purple'], ['Por gravar', 'gray'], ['Por editar', 'red'], ['Editado', 'green'], ['Trial reel', 'yellow'], ['Na conta', 'blue'], ['Desligado', 'brown']]),
  formatoAd: O([['Vídeo falado', 'pink'], ['Estático', 'green'], ['Carrossel', 'orange'], ['UGC / motorista', 'purple'], ['Parceria', 'blue'], ['VSL', 'brown']]),
  angulo: O([['Problema', 'red'], ['Contrária', 'purple'], ['Prova social', 'green'], ['Autoridade', 'blue'], ['Curiosidade', 'yellow'], ['Comparação', 'orange'], ['Transformação', 'pink']]),
  oferta: O([['Aluguer', 'blue'], ['Slot', 'purple'], ['Venda', 'green']]),
  funil: O([['TOF', 'purple'], ['MOF', 'orange'], ['BOF', 'red']]),
  tipoBloco: O([['Hook', 'pink'], ['Corpo', 'blue'], ['CTA', 'green']]),
  estadoBloco: O([['Por validar', 'purple'], ['Por gravar', 'gray'], ['Gravado', 'yellow'], ['Montado', 'green']]),
  copyEstado: O([['Por validar', 'purple'], ['Aprovado', 'green']]),
} satisfies Record<string, Opcao[]>;

export type Lista = keyof typeof OPCOES;

export function corDe(lista: Lista, v: string | null | undefined): Cor | null {
  if (!v) return null;
  return OPCOES[lista].find((o) => o.n === v)?.c ?? 'gray';
}

export const COR_CLASSE: Record<Cor, string> = {
  gray: 'bg-muted text-muted-foreground border-border',
  brown: 'bg-amber-900/20 text-amber-700 dark:text-amber-300 border-amber-900/30',
  orange: 'bg-orange-500/15 text-orange-600 dark:text-orange-300 border-orange-500/30',
  yellow: 'bg-yellow-400/15 text-yellow-700 dark:text-yellow-300 border-yellow-400/30',
  green: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  blue: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  purple: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
  pink: 'bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/30',
  red: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
};

export const COR_BORDA: Record<Cor, string> = {
  gray: 'border-l-muted-foreground/40',
  brown: 'border-l-amber-800',
  orange: 'border-l-orange-500',
  yellow: 'border-l-yellow-400',
  green: 'border-l-emerald-500',
  blue: 'border-l-sky-500',
  purple: 'border-l-violet-500',
  pink: 'border-l-pink-500',
  red: 'border-l-rose-500',
};
