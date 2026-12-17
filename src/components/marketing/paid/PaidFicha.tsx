// Fichas do Marketing → Paid (conceito, anúncio, bloco, persona), num painel lateral com pilha:
// abrir um anúncio a partir do conceito empilha-o, e "Voltar" regressa ao conceito.
import { useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, Copy, ExternalLink, Play, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { Bloco as Caixa, CampoEscolha, CampoTexto, Linha, Tag } from './campos';
import { COR_BORDA, corDe } from './opcoes';
import {
  blocoFeito, blocosDoAnuncio, blocosDoConceito, codigoCmp, enviarCriativo, estadoSincronizado, nomeAnuncio,
  nomeConceito, nPalavras, personaLabel, proximoCodigoAnuncio, segundosFalados, urlCriativo, usePaidMutations,
  type Anuncio, type Bloco, type Colecao, type Conceito, type Elemento, type Persona,
} from './usePaid';

export type Aberto = { col: Colecao; id: number };

type Dados = { personas: Persona[]; conceitos: Conceito[]; anuncios: Anuncio[]; blocos: Bloco[] };

type Props = Dados & {
  pilha: Aberto[];
  setPilha: (p: Aberto[]) => void;
};

const TITULO: Record<Colecao, string> = {
  paid_conceitos: 'Conceito', paid_anuncios: 'Anúncio', paid_blocos: 'Bloco', paid_personas: 'Persona',
};

export default function PaidFicha({ pilha, setPilha, ...dados }: Props) {
  const topo = pilha[pilha.length - 1];
  const abrir = (a: Aberto) => setPilha([...pilha, a]);
  const voltar = () => setPilha(pilha.slice(0, -1));
  const fechar = () => setPilha([]);
  const { salvar, apagar } = usePaidMutations();

  let corpo: JSX.Element | null = null;
  let titulo = '';
  if (topo?.col === 'paid_conceitos') {
    const c = dados.conceitos.find((x) => x.id === topo.id);
    if (c) { titulo = nomeConceito(c, dados.personas); corpo = <FichaConceito c={c} {...dados} abrir={abrir} />; }
  } else if (topo?.col === 'paid_anuncios') {
    const a = dados.anuncios.find((x) => x.id === topo.id);
    if (a) { titulo = nomeAnuncio(a); corpo = <FichaAnuncio a={a} {...dados} abrir={abrir} />; }
  } else if (topo?.col === 'paid_blocos') {
    const b = dados.blocos.find((x) => x.id === topo.id);
    if (b) { titulo = b.nome || 'Bloco sem nome'; corpo = <FichaBloco b={b} {...dados} abrir={abrir} />; }
  } else if (topo?.col === 'paid_personas') {
    const p = dados.personas.find((x) => x.id === topo.id);
    if (p) { titulo = personaLabel(p); corpo = <FichaPersona p={p} {...dados} abrir={abrir} />; }
  }

  const apagarTopo = async () => {
    if (!topo) return;
    if (!window.confirm(`Apagar este ${TITULO[topo.col].toLowerCase()}? Não dá para desfazer.`)) return;
    if (topo.col === 'paid_blocos') {
      // tira o bloco dos anúncios que o usam
      for (const a of dados.anuncios.filter((x) => (x.blocos || []).includes(topo.id))) {
        await salvar<Anuncio>('paid_anuncios', a.id, { blocos: a.blocos.filter((i) => i !== topo.id) });
      }
    }
    if (await apagar(topo.col, topo.id)) voltar();
  };

  return (
    <Sheet open={!!topo} onOpenChange={(o) => { if (!o) fechar(); }}>
      <SheetContent side="right" className="w-full sm:max-w-5xl overflow-y-auto">
        <SheetHeader className="pr-8">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {pilha.length > 1 && (
              <Button variant="ghost" size="sm" className="h-7 px-2" onClick={voltar}><ArrowLeft className="h-3.5 w-3.5 mr-1" />Voltar</Button>
            )}
            <span>{topo ? TITULO[topo.col] : ''}</span>
            <span className="flex-1" />
            {topo && (
              <Button variant="ghost" size="sm" className="h-7 px-2 text-muted-foreground hover:text-destructive" onClick={apagarTopo}>
                <Trash2 className="h-3.5 w-3.5 mr-1" />Apagar
              </Button>
            )}
          </div>
          <SheetTitle className="text-lg leading-snug text-left">{titulo}</SheetTitle>
        </SheetHeader>
        <div className="mt-4">{corpo ?? <p className="text-sm text-muted-foreground">Já não existe.</p>}</div>
      </SheetContent>
    </Sheet>
  );
}

type FichaProps = Dados & { abrir: (a: Aberto) => void };

// ───────────────────────────── Conceito ─────────────────────────────

function FichaConceito({ c, personas, anuncios, blocos, abrir }: FichaProps & { c: Conceito }) {
  const { salvar, criar } = usePaidMutations();
  const s = (patch: Partial<Conceito>) => salvar<Conceito>('paid_conceitos', c.id, patch);
  const p = personas.find((x) => x.id === c.persona_id);
  const ads = anuncios.filter((a) => a.conceito_id === c.id).sort(codigoCmp);

  const novoAnuncio = async () => {
    const a = await criar<Anuncio>('paid_anuncios', {
      conceito_id: c.id, codigo: proximoCodigoAnuncio(c, anuncios), estado: 'Por validar', formato: 'Vídeo falado', blocos: [],
    });
    if (a) abrir({ col: 'paid_anuncios', id: a.id });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4">
      <div className="space-y-3">
        <PersonaResumo p={p} abrir={abrir} />
        <div>
          <Linha label="Código"><CampoTexto valor={c.codigo} onSave={(v) => s({ codigo: v })} placeholder="C01" /></Linha>
          <Linha label="Estado"><CampoEscolha lista="estadoConceito" valor={c.estado} onSave={(v) => s({ estado: v || 'Ideia' })} /></Linha>
          <Linha label="Persona">
            <CampoEscolha
              valor={c.persona_id} vazio="Sem persona"
              opcoes={[...personas].sort((a, b) => (a.numero ?? 999) - (b.numero ?? 999)).map((x) => ({ v: String(x.id), label: personaLabel(x) }))}
              onSave={(v) => s({ persona_id: v ? Number(v) : null })}
            />
          </Linha>
          <Linha label="Ângulo"><CampoEscolha lista="angulo" valor={c.angulo} onSave={(v) => s({ angulo: v })} /></Linha>
          <Linha label="Oferta"><CampoEscolha lista="oferta" valor={c.oferta} onSave={(v) => s({ oferta: v })} /></Linha>
          <Linha label="Funil"><CampoEscolha lista="funil" valor={c.funil} onSave={(v) => s({ funil: v })} /></Linha>
          <Linha label="Hipótese"><CampoTexto linhas={3} valor={c.hipotese} onSave={(v) => s({ hipotese: v })} placeholder="O que se testa, quanto se gasta, quantas leads e que custo se esperam" /></Linha>
          <Linha label="Na conta desde"><CampoTexto tipo="date" valor={c.lancado} onSave={(v) => s({ lancado: v })} /></Linha>
          <Linha label="ID do conjunto"><CampoTexto valor={c.adset_id} onSave={(v) => s({ adset_id: v })} placeholder="id do conjunto no Meta" /></Linha>
          <Linha label="Pasta"><CampoTexto valor={c.pasta} onSave={(v) => s({ pasta: v })} placeholder="Link da pasta do conceito no Drive" /></Linha>
          <NomeMeta nome={nomeConceito(c, personas)} dica="É o nome do conjunto no Meta (código · persona · ângulo · oferta)." />
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mt-4 mb-1">Decisão</p>
          <Linha label="Decisão"><CampoEscolha lista="decisao" valor={c.decisao} vazio="Por decidir" onSave={(v) => s({ decisao: v })} /></Linha>
          <Linha label="Decidido a"><CampoTexto tipo="date" valor={c.decidido} onSave={(v) => s({ decidido: v })} /></Linha>
          <Linha label="Aprendizagem"><CampoTexto linhas={2} valor={c.aprendizagem} onSave={(v) => s({ aprendizagem: v })} placeholder="O que aprendemos, numa ou duas frases" /></Linha>
        </div>
      </div>

      <div className="space-y-3 min-w-0">
        <Caixa
          titulo={`Mapa dos criativos · ${ads.length} ${ads.length === 1 ? 'anúncio' : 'anúncios'}`}
          extra={<Button size="sm" variant="outline" className="h-7" onClick={novoAnuncio}>+ Anúncio</Button>}
        >
          {ads.length === 0 && <p className="text-sm text-muted-foreground">Ainda não há anúncios.</p>}
          <div className="space-y-2">
            {ads.map((a) => {
              const pc = blocosDoAnuncio(a, blocos);
              return (
                <div key={a.id} className="rounded-md border border-border p-2 hover:bg-muted/40 cursor-pointer" onClick={() => abrir({ col: 'paid_anuncios', id: a.id })}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-semibold">{a.codigo || 'Sem código'}</span>
                    <span className="text-sm truncate flex-1 min-w-0">{a.gancho}</span>
                    <Tag lista="formatoAd" v={a.formato} />
                    <Tag lista="estadoAnuncio" v={a.estado} />
                  </div>
                  {pc.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap mt-1.5">
                      {pc.map((b, i) => (
                        <span key={b.id} className="flex items-center gap-1">
                          {i > 0 && <span className="text-muted-foreground text-xs">→</span>}
                          <Tag lista="estadoBloco" v={b.estado} className="text-[11px]" />
                          <span className="text-xs">{b.tipo} · {b.nome || 'Sem nome'}</span>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-3 text-[11px] text-muted-foreground mt-1">
                    {pc.length > 0 && <span>{pc.filter(blocoFeito).length}/{pc.length} blocos feitos</span>}
                    <span>{a.copy_estado === 'Aprovado' ? 'copy aprovado ✓' : a.copy_estado === 'Por validar' ? 'copy por aprovar' : 'sem copy'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Caixa>

        <ListaGravacao c={c} anuncios={anuncios} blocos={blocos} abrir={abrir} />

        <Caixa titulo="Guião e notas">
          <CampoTexto linhas={6} valor={c.notas} onSave={(v) => s({ notas: v })} placeholder="Ideia geral do conceito, referências, indicações" />
        </Caixa>
      </div>
    </div>
  );
}

function PersonaResumo({ p, abrir }: { p: Persona | undefined; abrir: (a: Aberto) => void }) {
  if (!p) {
    return <div className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">Para quem: escolhe a persona em baixo e ela aparece aqui.</div>;
  }
  return (
    <div className="rounded-lg border border-border bg-primary/5 p-3 space-y-2 text-sm">
      <div className="flex items-center gap-2">
        <span className="text-[11px] uppercase tracking-wide text-muted-foreground flex-1">Para quem · P{p.numero ?? '?'}</span>
        <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => abrir({ col: 'paid_personas', id: p.id })}>Abrir</Button>
      </div>
      <p className="font-medium leading-snug">{p.nome}</p>
      {p.diz && <p className="italic text-muted-foreground">“{p.diz}”</p>}
      {p.dor && <div><p className="text-[11px] uppercase tracking-wide text-muted-foreground">Dor</p><p className="whitespace-pre-line">{p.dor}</p></div>}
      {p.convence && <div><p className="text-[11px] uppercase tracking-wide text-muted-foreground">Convence-o</p><p className="whitespace-pre-line">{p.convence}</p></div>}
    </div>
  );
}

function NomeMeta({ nome, dica }: { nome: string; dica: string }) {
  return (
    <div className="mt-2 rounded-md bg-muted/50 p-2 text-xs">
      <div className="flex items-center gap-2">
        <span className="font-mono flex-1 break-all">{nome}</span>
        <Button variant="ghost" size="icon" className="h-6 w-6" title="Copiar" onClick={() => { navigator.clipboard.writeText(nome); toast.success('Nome copiado'); }}>
          <Copy className="h-3.5 w-3.5" />
        </Button>
      </div>
      <p className="text-muted-foreground mt-1">{dica}</p>
    </div>
  );
}

/** Blocos do conceito agrupados por tipo, com a caixa de "feito" (gravado). */
function ListaGravacao({ c, anuncios, blocos, abrir }: { c: Conceito; anuncios: Anuncio[]; blocos: Bloco[]; abrir: (a: Aberto) => void }) {
  const { criar } = usePaidMutations();
  const mudarEstado = useMudarEstadoBloco(anuncios, blocos);
  const pcs = blocosDoConceito(c.id, blocos);
  const grupos = new Map<string, Bloco[]>();
  pcs.forEach((b) => { const k = b.tipo === 'Hook' ? 'Hooks' : b.tipo || 'Sem tipo'; grupos.set(k, [...(grupos.get(k) || []), b]); });
  const feitos = pcs.filter(blocoFeito).length;

  const novo = async () => {
    const b = await criar<Bloco>('paid_blocos', { conceito_id: c.id, tipo: 'Hook', estado: 'Por validar' });
    if (b) abrir({ col: 'paid_blocos', id: b.id });
  };

  return (
    <Caixa
      titulo={`Blocos e lista de gravação · ${feitos} de ${pcs.length} feitos`}
      extra={<Button size="sm" variant="outline" className="h-7" onClick={novo}>+ Bloco</Button>}
    >
      {pcs.length === 0 && <p className="text-sm text-muted-foreground">Ainda não há blocos. Carrega em <strong>+ Bloco</strong>: um hook, o corpo ou o CTA.</p>}
      {[...grupos.entries()].map(([k, lista]) => (
        <div key={k} className="mb-2">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">{k} · {lista.length}</p>
          {lista.map((b) => {
            const usos = anuncios.filter((a) => (a.blocos || []).includes(b.id)).length;
            const feito = blocoFeito(b);
            return (
              <div key={b.id} className={cn('flex items-center gap-2 py-1 px-1 rounded hover:bg-muted/40', feito && 'opacity-70')}>
                <Checkbox
                  checked={feito}
                  disabled={b.estado === 'Por validar'}
                  title={b.estado === 'Por validar' ? 'Aprova o bloco antes de o gravar' : 'Marcar como gravado'}
                  onCheckedChange={(v) => mudarEstado(b, v ? 'Gravado' : 'Por gravar')}
                />
                <button type="button" className={cn('text-sm text-left flex-1 min-w-0 truncate hover:underline', feito && 'line-through')} onClick={() => abrir({ col: 'paid_blocos', id: b.id })}>
                  {b.nome || <span className="text-muted-foreground">Sem nome</span>}
                </button>
                {b.link && <a href={b.link} target="_blank" rel="noopener noreferrer" className="text-xs text-primary inline-flex items-center gap-0.5">Clipe<ExternalLink className="h-3 w-3" /></a>}
                <Tag lista="estadoBloco" v={b.estado} />
                <span className="text-[11px] text-muted-foreground whitespace-nowrap">{usos ? `${usos} ${usos === 1 ? 'anúncio' : 'anúncios'}` : 'sem anúncio'}</span>
              </div>
            );
          })}
        </div>
      ))}
    </Caixa>
  );
}

/** Muda o estado de um bloco e acerta o estado dos anúncios que o usam. */
function useMudarEstadoBloco(anuncios: Anuncio[], blocos: Bloco[]) {
  const { salvar } = usePaidMutations();
  return async (b: Bloco, estado: string) => {
    if (!(await salvar<Bloco>('paid_blocos', b.id, { estado }))) return;
    const novos = blocos.map((x) => (x.id === b.id ? { ...x, estado } : x));
    for (const a of anuncios.filter((x) => (x.blocos || []).includes(b.id))) {
      const e = estadoSincronizado(a, novos);
      if (e) await salvar<Anuncio>('paid_anuncios', a.id, { estado: e });
    }
  };
}

// ───────────────────────────── Anúncio ─────────────────────────────

function FichaAnuncio({ a, conceitos, personas, blocos, abrir }: FichaProps & { a: Anuncio }) {
  const { salvar } = usePaidMutations();
  const s = (patch: Partial<Anuncio>) => salvar<Anuncio>('paid_anuncios', a.id, patch);
  const c = conceitos.find((x) => x.id === a.conceito_id);
  const estatico = a.formato === 'Estático';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4">
        <div>
          <Linha label="Conceito">
            <div className="flex gap-1">
              <div className="flex-1 min-w-0">
                <CampoEscolha
                  valor={a.conceito_id} vazio="Sem conceito"
                  opcoes={[...conceitos].sort(codigoCmp).map((x) => ({ v: String(x.id), label: nomeConceito(x, personas) }))}
                  onSave={(v) => s({ conceito_id: v ? Number(v) : null })}
                />
              </div>
              {c && <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => abrir({ col: 'paid_conceitos', id: c.id })}>Abrir</Button>}
            </div>
          </Linha>
          <Linha label="Código"><CampoTexto valor={a.codigo} onSave={(v) => s({ codigo: v })} placeholder="C01-H1" /></Linha>
          <Linha label="Estado"><CampoEscolha lista="estadoAnuncio" valor={a.estado} onSave={(v) => s({ estado: v || 'Por validar' })} /></Linha>
          <Linha label="Formato"><CampoEscolha lista="formatoAd" valor={a.formato} onSave={(v) => s({ formato: v })} /></Linha>
          <Linha label="Gancho"><CampoTexto valor={a.gancho} onSave={(v) => s({ gancho: v })} placeholder="Gancho curto (entra no nome)" /></Linha>
          {!estatico && <Linha label="Trial reel"><CampoTexto linhas={2} valor={a.trial} onSave={(v) => s({ trial: v })} placeholder="Alcance e onde as pessoas desistem (gancho, ponte ou corpo)" /></Linha>}
          <Linha label="ID do anúncio"><CampoTexto valor={a.ad_id} onSave={(v) => s({ ad_id: v })} placeholder="id do anúncio no Meta" /></Linha>
          <NomeMeta nome={nomeAnuncio(a)} dica="É o nome do anúncio no Meta; vive no conjunto do conceito." />
        </div>
        <div className="space-y-3 min-w-0">
          {estatico ? (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              <EditorEstatico a={a} />
              <CriativoFinal a={a} />
            </div>
          ) : (
            <>
              <CriativoFinal a={a} />
              <Guiao a={a} blocos={blocos} abrir={abrir} />
            </>
          )}
        </div>
      </div>
      <CopyAnuncio a={a} />
      <Caixa titulo="Notas">
        <CampoTexto linhas={3} valor={a.notas} onSave={(v) => s({ notas: v })} placeholder="Indicações de montagem, referências" />
      </Caixa>
    </div>
  );
}

function BotaoAprovarAnuncio({ a, porValidar }: { a: Anuncio; porValidar: number }) {
  const { salvar } = usePaidMutations();
  if (a.estado !== 'Por validar') return null;
  if (porValidar) return <span className="text-[11px] text-muted-foreground">Aprova os blocos e depois o anúncio</span>;
  return (
    <Button size="sm" className="h-7" onClick={() => salvar<Anuncio>('paid_anuncios', a.id, { estado: 'Por gravar' })}>
      Aprovar anúncio
    </Button>
  );
}

function Guiao({ a, blocos, abrir }: { a: Anuncio; blocos: Bloco[]; abrir: (x: Aberto) => void }) {
  const { salvar, criar } = usePaidMutations();
  const [ler, setLer] = useState(false);
  const pc = blocosDoAnuncio(a, blocos);
  const livres = a.conceito_id ? blocosDoConceito(a.conceito_id, blocos).filter((b) => !(a.blocos || []).includes(b.id)) : [];
  const palavras = pc.reduce((t, b) => t + nPalavras(b.fala), 0);
  const nv = pc.filter((b) => b.estado === 'Por validar').length;

  const gravarLista = async (ids: number[]) => {
    const novo = { ...a, blocos: ids };
    const patch: Partial<Anuncio> = { blocos: ids };
    const e = estadoSincronizado(novo, blocos);
    if (e) patch.estado = e;
    await salvar<Anuncio>('paid_anuncios', a.id, patch);
  };
  const mover = (i: number, d: -1 | 1) => {
    const ids = [...a.blocos];
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    gravarLista(ids);
  };
  const novoBloco = async () => {
    const b = await criar<Bloco>('paid_blocos', { conceito_id: a.conceito_id, tipo: pc.length ? 'Corpo' : 'Hook', estado: 'Por validar' });
    if (!b) return;
    await gravarLista([...(a.blocos || []), b.id]);
    abrir({ col: 'paid_blocos', id: b.id });
  };

  return (
    <Caixa
      titulo={`Guião · ${pc.length} ${pc.length === 1 ? 'bloco' : 'blocos'}${palavras ? ` · ${palavras} palavras · ~${segundosFalados(palavras)} s` : ''}${nv ? ` · ${nv} por validar` : ''}`}
      extra={
        <>
          {pc.some((b) => b.fala) && <Button size="sm" variant="ghost" className="h-7" onClick={() => setLer(true)}><Play className="h-3.5 w-3.5 mr-1" />Ler para gravar</Button>}
          {pc.length > 0 && <BotaoAprovarAnuncio a={a} porValidar={nv} />}
        </>
      }
    >
      <div className="space-y-2">
        {pc.map((b, i) => {
          const cor = corDe('tipoBloco', b.tipo) || 'gray';
          const w = nPalavras(b.fala);
          return (
            <div key={b.id} className={cn('border-l-4 rounded-r-md bg-muted/30 p-2', COR_BORDA[cor], blocoFeito(b) && 'opacity-70')}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-muted-foreground w-4">{i + 1}</span>
                <button type="button" className="text-sm font-medium hover:underline text-left" onClick={() => abrir({ col: 'paid_blocos', id: b.id })}>{b.nome || 'Sem nome'}</button>
                <Tag lista="tipoBloco" v={b.tipo} />
                <Tag lista="estadoBloco" v={b.estado} />
                {w > 0 && <span className="text-[11px] text-muted-foreground">~{segundosFalados(w)} s</span>}
                <span className="flex-1" />
                {i > 0 && <Button variant="ghost" size="icon" className="h-6 w-6" title="Subir" onClick={() => mover(i, -1)}><ArrowUp className="h-3.5 w-3.5" /></Button>}
                {i < pc.length - 1 && <Button variant="ghost" size="icon" className="h-6 w-6" title="Descer" onClick={() => mover(i, 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>}
                <Button variant="ghost" size="icon" className="h-6 w-6" title="Tirar do anúncio" onClick={() => gravarLista(a.blocos.filter((x) => x !== b.id))}><X className="h-3.5 w-3.5" /></Button>
              </div>
              <p className="text-sm whitespace-pre-line mt-1 cursor-pointer" onClick={() => abrir({ col: 'paid_blocos', id: b.id })}>
                {b.fala || <span className="text-muted-foreground">Ainda sem script.</span>}
              </p>
            </div>
          );
        })}
        {a.conceito_id ? (
          <div className="flex gap-2 flex-wrap pt-1">
            <Select value="" onValueChange={(v) => gravarLista([...(a.blocos || []), Number(v)])}>
              <SelectTrigger className="h-8 text-sm flex-1 min-w-[180px]"><SelectValue placeholder="Juntar um bloco do conceito…" /></SelectTrigger>
              <SelectContent>
                {livres.length === 0 && <div className="px-2 py-1.5 text-sm text-muted-foreground">Não há outros blocos neste conceito.</div>}
                {livres.map((b) => <SelectItem key={b.id} value={String(b.id)}>{b.tipo ? `${b.tipo} · ` : ''}{b.nome || 'Sem nome'}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button size="sm" variant="outline" className="h-8" onClick={novoBloco}>+ Bloco novo</Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Liga o anúncio a um conceito para juntar blocos.</p>
        )}
      </div>

      <Dialog open={ler} onOpenChange={setLer}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{nomeAnuncio(a)}</DialogTitle></DialogHeader>
          <div className="space-y-8 py-4">
            {pc.map((b) => (
              <div key={b.id}>
                <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2">{b.tipo} · {b.nome}</p>
                <p className="text-3xl leading-relaxed whitespace-pre-line">{b.fala}</p>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </Caixa>
  );
}

const ELT: Record<Elemento['t'], string> = { titulo: 'Título', subtitulo: 'Subtítulo', texto: 'Texto', imagem: 'Imagem', rodape: 'Rodapé' };

function EditorEstatico({ a }: { a: Anuncio }) {
  const { salvar } = usePaidMutations();
  const els = a.els || [];
  const gravar = (novos: Elemento[]) => salvar<Anuncio>('paid_anuncios', a.id, { els: novos });
  const ESTILO: Record<Elemento['t'], string> = {
    titulo: 'text-xl font-bold', subtitulo: 'text-base font-semibold', texto: 'text-sm', imagem: 'text-sm italic bg-muted/60', rodape: 'text-xs text-muted-foreground',
  };
  return (
    <Caixa titulo="Imagem · 4:5" extra={<BotaoAprovarAnuncio a={a} porValidar={0} />}>
      <div className="flex flex-wrap gap-1 mb-2">
        {(Object.keys(ELT) as Elemento['t'][]).map((t) => (
          <Button key={t} size="sm" variant="outline" className="h-6 text-xs px-2" onClick={() => gravar([...els, { t, v: '' }])}>+ {ELT[t]}</Button>
        ))}
      </div>
      <div className="aspect-[4/5] rounded-md border border-border bg-background p-3 flex flex-col gap-2 overflow-y-auto">
        {els.length === 0 && <p className="text-sm text-muted-foreground m-auto">Junta o título, o texto, a imagem…</p>}
        {els.map((e, i) => (
          <div key={i} className="group flex gap-1 items-start">
            <Textarea
              defaultValue={e.v}
              rows={e.t === 'texto' ? 2 : 1}
              placeholder={e.t === 'imagem' ? 'O que se vê (imagem, carro, pessoa)' : ELT[e.t]}
              className={cn('resize-none border-dashed min-h-0', ESTILO[e.t])}
              onBlur={(ev) => { if (ev.target.value !== e.v) gravar(els.map((x, j) => (j === i ? { ...x, v: ev.target.value } : x))); }}
            />
            <div className="flex flex-col opacity-0 group-hover:opacity-100">
              {i > 0 && <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => { const n = [...els]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; gravar(n); }}><ArrowUp className="h-3 w-3" /></Button>}
              <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => gravar(els.filter((_, j) => j !== i))}><X className="h-3 w-3" /></Button>
            </div>
          </div>
        ))}
      </div>
    </Caixa>
  );
}

function CriativoFinal({ a }: { a: Anuncio }) {
  const { salvar } = usePaidMutations();
  const [estado, setEstado] = useState<string | null>(null);
  const [arrastar, setArrastar] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const url = a.final_path ? urlCriativo(a.final_path) : null;
  const video = a.final_tipo ? a.final_tipo.startsWith('video/') : a.formato !== 'Estático';

  const enviar = async (f: File | undefined) => {
    if (!f) return;
    setEstado(`A enviar ${f.name}…`);
    try {
      const path = await enviarCriativo(f);
      await salvar<Anuncio>('paid_anuncios', a.id, { final_path: path, final_tipo: f.type, final_nome: f.name });
      setEstado(null);
    } catch (e) {
      setEstado((e as Error).message);
    }
  };

  return (
    <Caixa
      titulo={<>Criativo final{a.final_nome && <span className="normal-case tracking-normal ml-2">{a.final_nome}</span>}</>}
      extra={a.final_link ? <a href={a.final_link} target="_blank" rel="noopener noreferrer" className="text-xs text-primary inline-flex items-center gap-1">Drive<ExternalLink className="h-3 w-3" /></a> : null}
    >
      {url && (video
        ? <video src={url} controls playsInline preload="metadata" className="w-full max-h-[420px] rounded-md bg-black" />
        : <img src={url} alt="Criativo final" className="w-full max-h-[420px] object-contain rounded-md" />)}
      <div
        className={cn('mt-2 rounded-md border border-dashed border-border p-3 text-center text-xs text-muted-foreground cursor-pointer', arrastar && 'border-primary bg-primary/5')}
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setArrastar(true); }}
        onDragLeave={() => setArrastar(false)}
        onDrop={(e) => { e.preventDefault(); setArrastar(false); enviar(e.dataTransfer.files?.[0]); }}
      >
        <Upload className="h-4 w-4 mx-auto mb-1" />
        {estado ?? (url ? 'Larga outra versão para substituir' : 'Larga aqui o vídeo ou a imagem final (até 50 MB; maior que isso, cola o link do Drive)')}
        <input ref={input} type="file" accept="video/*,image/*" hidden onChange={(e) => enviar(e.target.files?.[0])} />
      </div>
      <div className="mt-2">
        <CampoTexto valor={a.final_link} onSave={(v) => salvar<Anuncio>('paid_anuncios', a.id, { final_link: v })} placeholder="Link do Drive: https://drive.google.com/file/d/…" />
      </div>
    </Caixa>
  );
}

function CopyAnuncio({ a }: { a: Anuncio }) {
  const { salvar } = usePaidMutations();
  const s = (patch: Partial<Anuncio>) => salvar<Anuncio>('paid_anuncios', a.id, { ...patch, ...(a.copy_estado ? {} : { copy_estado: 'Por validar' }) });
  const tl = String(a.copy_titulo || '').length;
  const nw = nPalavras(a.copy_longo);
  return (
    <Caixa
      titulo={<span className="flex items-center gap-2">Copy do anúncio <Tag lista="copyEstado" v={a.copy_estado} /></span>}
      extra={a.copy_estado === 'Por validar' ? <Button size="sm" className="h-7" onClick={() => salvar<Anuncio>('paid_anuncios', a.id, { copy_estado: 'Aprovado' })}>Aprovar copy</Button> : null}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="space-y-2">
          <label className="text-xs text-muted-foreground flex">Título<span className="flex-1" />{tl > 0 && <span className={cn(tl > 45 && 'text-rose-500')}>{tl} / 45</span>}</label>
          <CampoTexto valor={a.copy_titulo} onSave={(v) => s({ copy_titulo: v })} placeholder="Até 45 caracteres" />
          <label className="text-xs text-muted-foreground">Descrição</label>
          <CampoTexto valor={a.copy_descricao} onSave={(v) => s({ copy_descricao: v })} placeholder="A oferta numa linha" />
          <label className="text-xs text-muted-foreground">Texto principal · variação curta</label>
          <CampoTexto linhas={3} valor={a.copy_curto} onSave={(v) => s({ copy_curto: v })} placeholder="2 ou 3 linhas" />
        </div>
        <div className="space-y-2">
          <label className="text-xs text-muted-foreground flex">Texto principal · corpo longo<span className="flex-1" />{nw > 0 && <span>{nw} palavras</span>}</label>
          <CampoTexto linhas={9} valor={a.copy_longo} onSave={(v) => s({ copy_longo: v })} placeholder="Cena concreta, história, oferta, chamada à ação" />
        </div>
      </div>
    </Caixa>
  );
}

// ───────────────────────────── Bloco ─────────────────────────────

function FichaBloco({ b, conceitos, personas, anuncios, blocos, abrir }: FichaProps & { b: Bloco }) {
  const { salvar } = usePaidMutations();
  const mudarEstado = useMudarEstadoBloco(anuncios, blocos);
  const s = (patch: Partial<Bloco>) => salvar<Bloco>('paid_blocos', b.id, patch);
  const c = conceitos.find((x) => x.id === b.conceito_id);
  const usos = anuncios.filter((a) => (a.blocos || []).includes(b.id)).sort(codigoCmp);
  const w = nPalavras(b.fala);

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="rounded-lg border border-border p-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Script</span>
          <Tag lista="tipoBloco" v={b.tipo} />
          <span className="flex-1" />
          <span className="text-xs text-muted-foreground">{w ? `${w} ${w === 1 ? 'palavra' : 'palavras'} · ~${segundosFalados(w)} s falados` : 'Ainda sem script'}</span>
          {b.estado === 'Por validar' && <Button size="sm" className="h-7" onClick={() => mudarEstado(b, 'Por gravar')}>Aprovar</Button>}
        </div>
        <CampoTexto linhas={6} valor={b.fala} onSave={(v) => s({ fala: v })} placeholder="O que se diz ou o que se vê, palavra a palavra" className="text-base" />
      </div>
      <div>
        <Linha label="Nome"><CampoTexto valor={b.nome} onSave={(v) => s({ nome: v })} placeholder="ex.: Hook 1 · quanto se ganha" /></Linha>
        <Linha label="Conceito">
          <div className="flex gap-1">
            <div className="flex-1 min-w-0">
              <CampoEscolha
                valor={b.conceito_id} vazio="Sem conceito"
                opcoes={[...conceitos].sort(codigoCmp).map((x) => ({ v: String(x.id), label: nomeConceito(x, personas) }))}
                onSave={(v) => s({ conceito_id: v ? Number(v) : null })}
              />
            </div>
            {c && <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => abrir({ col: 'paid_conceitos', id: c.id })}>Abrir</Button>}
          </div>
        </Linha>
        <Linha label="Tipo"><CampoEscolha lista="tipoBloco" valor={b.tipo} onSave={(v) => s({ tipo: v })} /></Linha>
        <Linha label="Estado"><CampoEscolha lista="estadoBloco" valor={b.estado} onSave={(v) => mudarEstado(b, v || 'Por validar')} /></Linha>
        <Linha label="Clipe (Drive)">
          <div className="flex gap-1 items-center">
            <div className="flex-1"><CampoTexto valor={b.link} onSave={(v) => s({ link: v })} placeholder="https://drive.google.com/…" /></div>
            {b.link && <a href={b.link} target="_blank" rel="noopener noreferrer" className="text-primary"><ExternalLink className="h-4 w-4" /></a>}
          </div>
        </Linha>
      </div>
      <Caixa titulo={`Usado em · ${usos.length}`}>
        {usos.length === 0 && <p className="text-sm text-muted-foreground">Ainda não entra em nenhum anúncio.</p>}
        {usos.map((a) => (
          <div key={a.id} className="flex items-center gap-2 py-1">
            <button type="button" className="text-sm hover:underline text-left flex-1" onClick={() => abrir({ col: 'paid_anuncios', id: a.id })}>{nomeAnuncio(a)}</button>
            <Tag lista="estadoAnuncio" v={a.estado} />
          </div>
        ))}
      </Caixa>
      <Caixa titulo="Notas">
        <CampoTexto linhas={3} valor={b.notas} onSave={(v) => s({ notas: v })} placeholder="B-roll e indicações visuais" />
      </Caixa>
    </div>
  );
}

// ───────────────────────────── Persona ─────────────────────────────

function FichaPersona({ p, conceitos, personas, abrir }: FichaProps & { p: Persona }) {
  const { salvar } = usePaidMutations();
  const s = (patch: Partial<Persona>) => salvar<Persona>('paid_personas', p.id, patch);
  const cs = conceitos.filter((c) => c.persona_id === p.id).sort(codigoCmp);
  return (
    <div className="space-y-4 max-w-3xl">
      <div>
        <Linha label="Número"><CampoTexto valor={p.numero == null ? '' : String(p.numero)} onSave={(v) => s({ numero: v ? Number(v) : null })} /></Linha>
        <Linha label="Nome curto"><CampoTexto valor={p.curto} onSave={(v) => s({ curto: v })} placeholder="Entra no nome do conjunto" /></Linha>
        <Linha label="Descrição"><CampoTexto linhas={2} valor={p.nome} onSave={(v) => s({ nome: v })} /></Linha>
        <Linha label="Segmento"><CampoTexto valor={p.segmento} onSave={(v) => s({ segmento: v })} placeholder="Segmento A, B, Compra…" /></Linha>
        <Linha label="Oferta"><CampoEscolha lista="oferta" valor={p.oferta} onSave={(v) => s({ oferta: v })} /></Linha>
        <Linha label="Evidência"><CampoTexto valor={p.evidencia} onSave={(v) => s({ evidencia: v })} placeholder="De onde vem: clientes reais, entrevistas…" /></Linha>
        <Linha label="Dor"><CampoTexto linhas={4} valor={p.dor} onSave={(v) => s({ dor: v })} /></Linha>
        <Linha label="O que diz"><CampoTexto linhas={2} valor={p.diz} onSave={(v) => s({ diz: v })} placeholder="Frases reais (DMs, chamadas, formulários)" /></Linha>
        <Linha label="O que o convence"><CampoTexto linhas={4} valor={p.convence} onSave={(v) => s({ convence: v })} /></Linha>
        <Linha label="Notas"><CampoTexto linhas={3} valor={p.notas} onSave={(v) => s({ notas: v })} /></Linha>
      </div>
      <Caixa titulo={`Conceitos · ${cs.length}`}>
        {cs.length === 0 && <p className="text-sm text-muted-foreground">Ainda nenhum conceito usa esta persona.</p>}
        {cs.map((c) => (
          <div key={c.id} className="flex items-center gap-2 py-1">
            <button type="button" className="text-sm hover:underline text-left flex-1" onClick={() => abrir({ col: 'paid_conceitos', id: c.id })}>{nomeConceito(c, personas)}</button>
            <Tag lista="estadoConceito" v={c.estado} />
            <Tag lista="decisao" v={c.decisao} />
          </div>
        ))}
      </Caixa>
    </div>
  );
}
