// Marketing → Paid: criação de anúncios, copiada do Painel GLITZ (SOP de paid).
// Conceito = persona + ângulo + oferta = 1 conjunto no Meta; os anúncios são as variações
// (gancho × formato), feitos de blocos (Hook → Corpo → CTA).
import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import { Tag } from './campos';
import { OPCOES } from './opcoes';
import PaidFicha, { type Aberto } from './PaidFicha';
import {
  blocosDoAnuncio, blocoFeito, codigoCmp, nomeConceito, personaLabel, proximoCodigoConceito,
  useAnuncios, useBlocos, useConceitos, usePaidMutations, usePersonas,
  type Conceito, type Persona,
} from './usePaid';

type Vista = 'tabela' | 'quadro' | 'personas';

export default function PaidTab() {
  const { data: personas = [], isLoading: l1 } = usePersonas();
  const { data: conceitos = [], isLoading: l2 } = useConceitos();
  const { data: anuncios = [], isLoading: l3 } = useAnuncios();
  const { data: blocos = [], isLoading: l4 } = useBlocos();
  const { criar, salvar } = usePaidMutations();
  const [vista, setVista] = useState<Vista>('tabela');
  const [pilha, setPilha] = useState<Aberto[]>([]);
  const [abertos, setAbertos] = useState<Set<number>>(new Set());

  const cs = useMemo(() => [...conceitos].sort(codigoCmp), [conceitos]);
  const abrir = (a: Aberto) => setPilha([a]);

  const novoConceito = async () => {
    const c = await criar<Conceito>('paid_conceitos', { codigo: proximoCodigoConceito(conceitos), estado: 'Ideia', funil: 'TOF' });
    if (c) abrir({ col: 'paid_conceitos', id: c.id });
  };
  const novaPersona = async () => {
    const n = personas.reduce((m, p) => Math.max(m, p.numero ?? 0), 0) + 1;
    const p = await criar<Persona>('paid_personas', { numero: n });
    if (p) abrir({ col: 'paid_personas', id: p.id });
  };

  if (l1 || l2 || l3 || l4) {
    return <div className="space-y-3"><Skeleton className="h-10 w-72" /><Skeleton className="h-64 rounded-xl" /></div>;
  }

  const porValidar = anuncios.filter((a) => a.estado === 'Por validar').length + blocos.filter((b) => b.estado === 'Por validar').length;
  const copyPorAprovar = anuncios.filter((a) => a.copy_estado === 'Por validar').length;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <ToggleGroup type="single" value={vista} onValueChange={(v) => v && setVista(v as Vista)} variant="outline" size="sm">
          <ToggleGroupItem value="tabela">Tabela</ToggleGroupItem>
          <ToggleGroupItem value="quadro">Quadro</ToggleGroupItem>
          <ToggleGroupItem value="personas">Personas · {personas.length}</ToggleGroupItem>
        </ToggleGroup>
        {(porValidar > 0 || copyPorAprovar > 0) && (
          <span className="text-xs text-violet-600 dark:text-violet-300">
            {porValidar > 0 && `${porValidar} por validar`}{porValidar > 0 && copyPorAprovar > 0 && ' · '}{copyPorAprovar > 0 && `${copyPorAprovar} copy por aprovar`}
          </span>
        )}
        <span className="flex-1" />
        {vista === 'personas'
          ? <Button size="sm" onClick={novaPersona}>+ Persona</Button>
          : <Button size="sm" onClick={novoConceito}>+ Conceito</Button>}
      </div>

      {vista === 'personas' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {[...personas].sort((a, b) => (a.numero ?? 999) - (b.numero ?? 999)).map((p) => {
            const n = conceitos.filter((c) => c.persona_id === p.id).length;
            return (
              <button key={p.id} type="button" onClick={() => abrir({ col: 'paid_personas', id: p.id })}
                className="text-left rounded-xl border border-border bg-card p-4 hover:border-primary/50 transition-colors space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-muted-foreground">P{p.numero ?? '?'}</span>
                  <span className="font-medium">{p.curto || 'Sem nome'}</span>
                  <span className="flex-1" />
                  <Tag lista="oferta" v={p.oferta} />
                </div>
                <p className="text-sm text-muted-foreground line-clamp-3">{p.nome}</p>
                <div className="flex gap-3 text-[11px] text-muted-foreground">
                  {p.segmento && <span>{p.segmento}</span>}
                  {p.evidencia && <span>{p.evidencia}</span>}
                  <span>{n} {n === 1 ? 'conceito' : 'conceitos'}</span>
                </div>
              </button>
            );
          })}
          {personas.length === 0 && <p className="text-sm text-muted-foreground">Ainda não há personas.</p>}
        </div>
      ) : cs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
          Ainda não há conceitos. Carrega em <strong>+ Conceito</strong>: persona + ângulo + oferta.
        </div>
      ) : vista === 'tabela' ? (
        <div className="rounded-xl border border-border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[90px]">Código</TableHead>
                <TableHead>Persona</TableHead>
                <TableHead>Ângulo</TableHead>
                <TableHead>Oferta</TableHead>
                <TableHead>Funil</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Decisão</TableHead>
                <TableHead className="text-right">Anúncios</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cs.map((c) => {
                const ads = anuncios.filter((a) => a.conceito_id === c.id).sort(codigoCmp);
                const aberto = abertos.has(c.id);
                const nv = ads.filter((a) => a.estado === 'Por validar').length;
                const p = personas.find((x) => x.id === c.persona_id);
                return [
                  <TableRow key={`c${c.id}`} className="cursor-pointer" onClick={() => abrir({ col: 'paid_conceitos', id: c.id })}>
                    <TableCell className="font-mono text-xs font-semibold">{c.codigo}</TableCell>
                    <TableCell className="text-sm">{p ? personaLabel(p) : <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell><Tag lista="angulo" v={c.angulo} /></TableCell>
                    <TableCell><Tag lista="oferta" v={c.oferta} /></TableCell>
                    <TableCell><Tag lista="funil" v={c.funil} /></TableCell>
                    <TableCell><Tag lista="estadoConceito" v={c.estado} /></TableCell>
                    <TableCell><Tag lista="decisao" v={c.decisao} /></TableCell>
                    <TableCell className="text-right">
                      {ads.length > 0 ? (
                        <Button variant="ghost" size="sm" className="h-7 px-2"
                          onClick={(e) => { e.stopPropagation(); const n = new Set(abertos); if (aberto) n.delete(c.id); else n.add(c.id); setAbertos(n); }}>
                          {ads.length}{aberto ? <ChevronDown className="h-3.5 w-3.5 ml-1" /> : <ChevronRight className="h-3.5 w-3.5 ml-1" />}
                        </Button>
                      ) : <span className="text-muted-foreground text-sm">0</span>}
                      {nv > 0 && <div className="text-[11px] text-violet-600 dark:text-violet-300">{nv} por validar</div>}
                    </TableCell>
                  </TableRow>,
                  ...(aberto ? ads.map((a) => {
                    const pc = blocosDoAnuncio(a, blocos);
                    return (
                      <TableRow key={`a${a.id}`} className="cursor-pointer bg-muted/20" onClick={() => abrir({ col: 'paid_anuncios', id: a.id })}>
                        <TableCell className="font-mono text-xs pl-6 text-muted-foreground">{a.codigo}</TableCell>
                        <TableCell colSpan={3} className="text-sm">
                          {a.gancho || <span className="text-muted-foreground">Sem gancho</span>}
                          {pc[0]?.fala && <div className="text-xs text-muted-foreground truncate max-w-[420px]">{pc[0].fala}</div>}
                        </TableCell>
                        <TableCell><Tag lista="formatoAd" v={a.formato} /></TableCell>
                        <TableCell><Tag lista="estadoAnuncio" v={a.estado} /></TableCell>
                        <TableCell className="text-xs text-muted-foreground">{a.formato === 'Estático' ? 'imagem' : pc.length ? `${pc.filter(blocoFeito).length}/${pc.length} blocos` : 'sem blocos'}</TableCell>
                        <TableCell />
                      </TableRow>
                    );
                  }) : []),
                ];
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {OPCOES.estadoConceito.map((o) => {
            const itens = cs.filter((c) => (c.estado || 'Ideia') === o.n);
            return (
              <section key={o.n} className="w-64 shrink-0 rounded-xl bg-muted/30 p-2"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { const id = Number(e.dataTransfer.getData('text/plain')); if (id) salvar<Conceito>('paid_conceitos', id, { estado: o.n }); }}>
                <div className="flex items-center gap-2 px-1 mb-2">
                  <Tag lista="estadoConceito" v={o.n} />
                  <span className="text-xs text-muted-foreground">{itens.length}</span>
                </div>
                <div className="space-y-2 min-h-[60px]">
                  {itens.map((c) => {
                    const ads = anuncios.filter((a) => a.conceito_id === c.id);
                    return (
                      <div key={c.id} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', String(c.id))}
                        onClick={() => abrir({ col: 'paid_conceitos', id: c.id })}
                        className={cn('rounded-lg border border-border bg-card p-2 cursor-pointer hover:border-primary/50 space-y-1')}>
                        <p className="text-sm leading-snug">{nomeConceito(c, personas)}</p>
                        <div className="flex gap-1 flex-wrap">
                          <Tag lista="funil" v={c.funil} />
                          <Tag lista="decisao" v={c.decisao} />
                        </div>
                        <p className="text-[11px] text-muted-foreground">{ads.length} {ads.length === 1 ? 'anúncio' : 'anúncios'}</p>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <p className="text-xs text-muted-foreground max-w-3xl">
        Um conceito é persona + ângulo + oferta e vive num só conjunto no Meta; os anúncios são as variações (gancho × formato).
        Põe o código no nome do conjunto (<strong>C01 · …</strong>) e do anúncio (<strong>C01-H1 · …</strong>).
        Blocos, anúncios e copy nascem <strong>Por validar</strong> e só passam a Por gravar quando são aprovados.
      </p>

      <PaidFicha pilha={pilha} setPilha={setPilha} personas={personas} conceitos={conceitos} anuncios={anuncios} blocos={blocos} />
    </div>
  );
}
