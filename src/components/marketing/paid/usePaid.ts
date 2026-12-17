// Dados do Marketing → Paid (tabelas paid_* do Central Vianta, pela função `central`).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { createCentral, deleteCentral, listCentral, updateCentralField } from '@/lib/operacoes/central';

export type Persona = {
  id: number; numero: number | null; nome: string | null; curto: string | null; segmento: string | null;
  oferta: string | null; evidencia: string | null; dor: string | null; diz: string | null; convence: string | null;
  notas: string | null; criado_em: string;
};
export type Conceito = {
  id: number; codigo: string | null; persona_id: number | null; angulo: string | null; oferta: string | null;
  funil: string | null; hipotese: string | null; estado: string; decisao: string | null; decidido: string | null;
  aprendizagem: string | null; lancado: string | null; adset_id: string | null; pasta: string | null;
  notas: string | null; criado_em: string;
};
export type Elemento = { t: 'titulo' | 'subtitulo' | 'texto' | 'imagem' | 'rodape'; v: string };
export type Anuncio = {
  id: number; codigo: string | null; conceito_id: number | null; formato: string | null; gancho: string | null;
  estado: string; blocos: number[]; ad_id: string | null; trial: string | null;
  copy_titulo: string | null; copy_descricao: string | null; copy_longo: string | null; copy_curto: string | null;
  copy_estado: string | null; els: Elemento[] | null; final_path: string | null; final_tipo: string | null;
  final_nome: string | null; final_link: string | null; notas: string | null; criado_em: string;
};
export type Bloco = {
  id: number; conceito_id: number | null; tipo: string | null; nome: string | null; fala: string | null;
  estado: string; link: string | null; notas: string | null; criado_em: string;
};

export type Colecao = 'paid_personas' | 'paid_conceitos' | 'paid_anuncios' | 'paid_blocos';
type Linha = { id: number };

const KEY = 'central';

export const usePersonas = () => useQuery({ queryKey: [KEY, 'paid_personas'], queryFn: () => listCentral<Persona>('paid_personas'), staleTime: 30_000 });
export const useConceitos = () => useQuery({ queryKey: [KEY, 'paid_conceitos'], queryFn: () => listCentral<Conceito>('paid_conceitos'), staleTime: 30_000 });
export const useAnuncios = () => useQuery({ queryKey: [KEY, 'paid_anuncios'], queryFn: () => listCentral<Anuncio>('paid_anuncios'), staleTime: 30_000 });
export const useBlocos = () => useQuery({ queryKey: [KEY, 'paid_blocos'], queryFn: () => listCentral<Bloco>('paid_blocos'), staleTime: 30_000 });

/** Gravar, criar e apagar, com a cache atualizada logo (sem esperar por novo GET). */
export function usePaidMutations() {
  const qc = useQueryClient();

  async function salvar<T extends Linha>(col: Colecao, id: number, patch: Partial<T>): Promise<boolean> {
    const antes = qc.getQueryData<T[]>([KEY, col]);
    qc.setQueryData<T[]>([KEY, col], (old) => (old || []).map((r) => (r.id === id ? { ...r, ...patch } : r)));
    try {
      for (const [field, value] of Object.entries(patch)) await updateCentralField(col, id, field, value);
      return true;
    } catch (e) {
      qc.setQueryData([KEY, col], antes);
      toast.error(`Não foi possível gravar: ${(e as Error).message}`);
      return false;
    }
  }

  async function criar<T extends Linha>(col: Colecao, rec: Partial<T>): Promise<T | null> {
    try {
      const [novo] = await createCentral<T>(col, rec as Record<string, unknown>);
      if (novo) qc.setQueryData<T[]>([KEY, col], (old) => [...(old || []), novo]);
      return novo ?? null;
    } catch (e) {
      toast.error(`Não foi possível criar: ${(e as Error).message}`);
      return null;
    }
  }

  async function apagar(col: Colecao, id: number): Promise<boolean> {
    try {
      await deleteCentral(col, id);
      qc.setQueryData<Linha[]>([KEY, col], (old) => (old || []).filter((r) => r.id !== id));
      return true;
    } catch (e) {
      toast.error(`Não foi possível apagar: ${(e as Error).message}`);
      return false;
    }
  }

  return { salvar, criar, apagar };
}

// ── Regras (iguais às do Painel GLITZ) ──

export const TIPOS_BLOCO = ['Hook', 'Corpo', 'CTA'];

export const blocoFeito = (b: Bloco | undefined | null) => !!b && (b.estado === 'Gravado' || b.estado === 'Montado');

export function codigoCmp(a: { codigo: string | null }, b: { codigo: string | null }) {
  return String(a.codigo || '').localeCompare(String(b.codigo || ''), 'pt', { numeric: true });
}

export function personaLabel(p: Persona | undefined | null) {
  if (!p) return '';
  return `${p.numero ? `P${p.numero} · ` : ''}${p.curto || p.nome || 'Sem nome'}`;
}

/** Nome do conjunto no Meta: código · persona · ângulo · oferta. */
export function nomeConceito(c: Conceito, personas: Persona[]) {
  const p = personas.find((x) => x.id === c.persona_id);
  return [c.codigo || 'C??', p ? `P${p.numero ?? '?'} ${p.curto || ''}`.trim() : 'persona', c.angulo || 'ângulo', c.oferta || 'oferta'].join(' · ');
}

/** Nome do anúncio no Meta: código · formato · gancho. */
export function nomeAnuncio(a: Anuncio) {
  return [a.codigo || 'C??-H?', a.formato, a.gancho].filter(Boolean).join(' · ');
}

export function proximoCodigoConceito(cs: Conceito[]) {
  let n = 0;
  cs.forEach((c) => { const m = String(c.codigo || '').match(/^C(\d+)/i); if (m) n = Math.max(n, +m[1]); });
  return `C${String(n + 1).padStart(2, '0')}`;
}

export function proximoCodigoAnuncio(c: Conceito, ads: Anuncio[]) {
  let n = 0;
  ads.filter((a) => a.conceito_id === c.id).forEach((a) => { const m = String(a.codigo || '').match(/-H(\d+)/i); if (m) n = Math.max(n, +m[1]); });
  return `${c.codigo || 'C??'}-H${n + 1}`;
}

export function blocosDoAnuncio(a: Anuncio, blocos: Bloco[]): Bloco[] {
  return (a.blocos || []).map((id) => blocos.find((b) => b.id === id)).filter((b): b is Bloco => !!b);
}

export function blocosDoConceito(cid: number, blocos: Bloco[]): Bloco[] {
  return blocos
    .filter((b) => b.conceito_id === cid)
    .sort((a, b) => {
      const x = TIPOS_BLOCO.indexOf(a.tipo || ''), y = TIPOS_BLOCO.indexOf(b.tipo || '');
      return (x < 0 ? 9 : x) - (y < 0 ? 9 : y) || String(a.nome || '').localeCompare(String(b.nome || ''), 'pt', { numeric: true }) || a.id - b.id;
    });
}

/**
 * Estado que um anúncio deve ter depois de mudar um bloco: fica Por validar enquanto algum bloco
 * estiver por validar (só sai de lá quando o Francisco aprova o anúncio); passa a Por editar quando
 * todos os blocos estão gravados, e volta a Por gravar se um deixar de estar. Null = não muda.
 */
export function estadoSincronizado(a: Anuncio, blocos: Bloco[]): string | null {
  const pc = blocosDoAnuncio(a, blocos);
  if (!pc.length) return null;
  const porValidar = pc.some((b) => b.estado === 'Por validar');
  const todos = pc.every(blocoFeito);
  if (porValidar) return a.estado === 'Por gravar' || a.estado === 'Por editar' ? 'Por validar' : null;
  if (todos && a.estado === 'Por gravar') return 'Por editar';
  if (!todos && a.estado === 'Por editar') return 'Por gravar';
  return null;
}

export const nPalavras = (v: string | null | undefined) => String(v || '').trim().split(/\s+/).filter(Boolean).length;
export const segundosFalados = (palavras: number) => Math.max(1, Math.round(palavras / 2.5));

// ── Criativo final (bucket criativos-paid) ──

const MAX_MB = 50;

export async function enviarCriativo(file: File): Promise<string> {
  if (file.size > MAX_MB * 1048576) throw new Error(`O ficheiro tem ${Math.round(file.size / 1048576)} MB; o limite é ${MAX_MB} MB. Cola o link do Drive.`);
  const r = await fetch('/.netlify/functions/criativo-ficheiro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: file.name, contentType: file.type }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Erro ao preparar o envio');
  const up = await fetch(d.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
  if (!up.ok) throw new Error('O envio falhou');
  return d.path as string;
}

export const urlCriativo = (path: string) => `/.netlify/functions/criativo-ficheiro?path=${encodeURIComponent(path)}`;
