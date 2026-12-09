import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Circle, FileText, Car, Upload, ArrowRight, Webhook, FileSignature, UserCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Cabecalho, Caixa, Etiqueta, NotaPlano, tomTipo } from '../motoristas/ui';

/** Fluxo depois de a lead estar ganha no GHL: ficha de cliente → proposta → contrato → viatura → documentos → cliente motorista. */

type Oferta = 'Venda' | 'Aluguer' | 'Slot';
const ETAPAS = ['Lead ganha', 'Proposta', 'Contrato', 'Viatura', 'Documentos', 'Cliente ativo'] as const;
type Etapa = (typeof ETAPAS)[number];

interface Doc { nome: string; estado: 'ok' | 'falta' | 'gerado' }
interface Caso {
  id: number;
  nome: string;
  oferta: Oferta;
  etapa: Etapa;
  origem: string;
  ganhaEm: string;
  responsavel: string;
  viatura?: string;
  financiamento?: 'Não' | 'Pedido' | 'Aprovado' | 'Emitido';
  docs: Doc[];
  nota?: string;
}

const docsBase = (o: Oferta): Doc[] => [
  { nome: 'Cartão de cidadão', estado: 'falta' },
  { nome: 'Carta de condução', estado: 'falta' },
  { nome: 'Certificado TVDE', estado: 'falta' },
  { nome: 'Comprovativo de morada', estado: 'falta' },
  { nome: 'IBAN', estado: 'falta' },
  ...(o === 'Venda' ? [{ nome: 'Contrato de compra e venda', estado: 'falta' as const }, { nome: 'Declaração de venda / registo', estado: 'falta' as const }] : []),
  ...(o === 'Aluguer' ? [{ nome: 'Contrato de aluguer', estado: 'falta' as const }] : []),
  ...(o === 'Slot' ? [{ nome: 'Contrato de slot', estado: 'falta' as const }, { nome: 'Documentos da viatura própria', estado: 'falta' as const }] : []),
  { nome: 'Auto de entrega (fotos + km + combustível)', estado: 'falta' },
];

const marcar = (docs: Doc[], n: number, gerados: string[] = []): Doc[] =>
  docs.map((d, i) => ({ ...d, estado: gerados.some((g) => d.nome.startsWith(g)) ? 'gerado' : i < n ? 'ok' : 'falta' }));

const CASOS: Caso[] = [
  { id: 1, nome: 'Cliente 101', oferta: 'Venda', etapa: 'Lead ganha', origem: 'Meta · formulário Compra', ganhaEm: '08/12', responsavel: 'Closer', docs: docsBase('Venda') },
  { id: 2, nome: 'Cliente 102', oferta: 'Aluguer', etapa: 'Lead ganha', origem: 'Indicação', ganhaEm: '08/12', responsavel: 'Closer', docs: docsBase('Aluguer') },
  { id: 3, nome: 'Cliente 103', oferta: 'Venda', etapa: 'Proposta', origem: 'Meta · formulário Compra', ganhaEm: '05/12', responsavel: 'Closer', viatura: 'Toyota Corolla TS · AA-01-AA (reservada)', financiamento: 'Pedido', docs: marcar(docsBase('Venda'), 2) },
  { id: 4, nome: 'Cliente 104', oferta: 'Slot', etapa: 'Contrato', origem: 'Orgânico Instagram', ganhaEm: '03/12', responsavel: 'Closer', viatura: 'Viatura própria do cliente', docs: marcar(docsBase('Slot'), 5, ['Contrato de slot']) },
  { id: 5, nome: 'Cliente 105', oferta: 'Venda', etapa: 'Contrato', origem: 'Meta · formulário Compra', ganhaEm: '28/11', responsavel: 'Closer', viatura: 'Kia Niro HEV · AA-02-AA (reservada)', financiamento: 'Emitido', docs: marcar(docsBase('Venda'), 5, ['Contrato de compra']), nota: 'Hoje este caso ficava preso em "Financiamento Emitido" no GHL. Aqui o próximo passo é visível: assinar contrato.' },
  { id: 6, nome: 'Cliente 106', oferta: 'Aluguer', etapa: 'Viatura', origem: 'Meta · formulário Aluguer', ganhaEm: '01/12', responsavel: 'Gestor de Frota', docs: marcar(docsBase('Aluguer'), 6) },
  { id: 7, nome: 'Cliente 107', oferta: 'Aluguer', etapa: 'Documentos', origem: 'Indicação', ganhaEm: '27/11', responsavel: 'Gestor de Frota', viatura: 'Hyundai Ioniq · AA-03-AA', docs: marcar(docsBase('Aluguer'), 4) },
  { id: 8, nome: 'Cliente 108', oferta: 'Venda', etapa: 'Cliente ativo', origem: 'Meta · formulário Compra', ganhaEm: '20/11', responsavel: 'Gestor de Frota', viatura: 'Toyota C-HR · AA-04-AA', financiamento: 'Emitido', docs: marcar(docsBase('Venda'), 99) },
];

const PASSOS: { etapa: Etapa; titulo: string; quem: string; faz: string; icon: typeof Check }[] = [
  { etapa: 'Lead ganha', titulo: 'Entra do GHL', quem: 'Automático', faz: 'Webhook quando a oportunidade passa a "Ganha". Cria a ficha com nome, contacto, origem e respostas do formulário. Sem copiar à mão.', icon: Webhook },
  { etapa: 'Proposta', titulo: 'Proposta', quem: 'Closer', faz: 'Escolhe oferta e viatura do stock; gera a proposta (gerador de propostas). Viatura fica "reservada". Pedido de financiamento, se houver.', icon: FileText },
  { etapa: 'Contrato', titulo: 'Contrato', quem: 'Closer · aprova Direção', faz: 'Contrato gerado com os dados da ficha (Venda, Aluguer ou Slot) a partir do modelo. Assinado e anexado.', icon: FileSignature },
  { etapa: 'Viatura', titulo: 'Atribuição da viatura', quem: 'Gestor de Frota', faz: 'Viatura passa de "reservada" a "atribuída" ao cliente, com data de início. Sai do stock para venda.', icon: Car },
  { etapa: 'Documentos', titulo: 'Documentos e entrega', quem: 'Gestor de Frota', faz: 'Checklist de documentos; auto de entrega com fotos, km e combustível (check-in).', icon: Upload },
  { etapa: 'Cliente ativo', titulo: 'Passa a cliente motorista', quem: 'Automático', faz: 'Entra em Motoristas → Clientes com o contrato e as regras; aparece no fecho semanal seguinte.', icon: UserCheck },
];

const idx = (e: Etapa) => ETAPAS.indexOf(e);
const tomOferta: Record<Oferta, 'amarelo' | 'azul' | 'roxo'> = { Venda: 'amarelo', Aluguer: tomTipo.Aluguer as 'azul', Slot: 'roxo' };

function Ficha({ c }: { c: Caso }) {
  const atual = idx(c.etapa);
  const docsOk = c.docs.filter((d) => d.estado !== 'falta').length;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Etiqueta tom={tomOferta[c.oferta]}>{c.oferta}</Etiqueta>
        <span className="text-muted-foreground">{c.origem} · ganha em {c.ganhaEm} · responsável: {c.responsavel}</span>
      </div>

      <ol className="space-y-2">
        {PASSOS.map((p, i) => {
          const feito = i < atual || c.etapa === 'Cliente ativo';
          const agora = i === atual && c.etapa !== 'Cliente ativo';
          return (
            <li key={p.etapa} className={cn('flex gap-3 rounded-lg border p-3', agora ? 'border-primary/50 bg-primary/5' : 'border-border')}>
              <span className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full', feito ? 'bg-emerald-500/20 text-emerald-300' : agora ? 'bg-primary/20 text-primary' : 'bg-white/5 text-muted-foreground')}>
                {feito ? <Check className="h-3.5 w-3.5" /> : <p.icon className="h-3.5 w-3.5" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">{p.titulo}</span>
                  <span className="text-[11px] text-muted-foreground">{p.quem}</span>
                </div>
                <p className="text-xs text-muted-foreground">{p.faz}</p>
                {p.etapa === 'Proposta' && c.viatura && <p className="mt-1 text-xs text-foreground">Viatura: {c.viatura}{c.financiamento && c.financiamento !== 'Não' ? ` · financiamento: ${c.financiamento}` : ''}</p>}
                {agora && (
                  <button disabled className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground opacity-80">
                    {p.etapa === 'Lead ganha' && 'Criar proposta'}
                    {p.etapa === 'Proposta' && 'Gerar contrato'}
                    {p.etapa === 'Contrato' && 'Marcar contrato assinado'}
                    {p.etapa === 'Viatura' && 'Atribuir viatura do stock'}
                    {p.etapa === 'Documentos' && 'Registar entrega'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Documentos {docsOk}/{c.docs.length}</div>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {c.docs.map((d) => (
            <li key={d.nome} className="flex items-center gap-2 text-xs">
              {d.estado === 'falta' ? <Circle className="h-3.5 w-3.5 text-muted-foreground" /> : <Check className="h-3.5 w-3.5 text-emerald-300" />}
              <span className={d.estado === 'falta' ? 'text-muted-foreground' : 'text-foreground'}>{d.nome}</span>
              {d.estado === 'gerado' && <Etiqueta tom="azul">gerado</Etiqueta>}
            </li>
          ))}
        </ul>
      </div>

      {c.nota && <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">{c.nota}</p>}
      {c.etapa === 'Cliente ativo' && (
        <Link to="/clientes" className="inline-flex items-center gap-1 text-sm text-primary underline">Abrir em Clientes motoristas <ArrowRight className="h-3.5 w-3.5" /></Link>
      )}
    </div>
  );
}

export default function Fecho() {
  const [aberto, setAberto] = useState<Caso | null>(null);
  return (
    <div>
      <Cabecalho
        titulo="Fecho e onboarding"
        sub="Da lead ganha no GHL até cliente motorista ativo: proposta, contrato, viatura e documentos numa só ficha."
      />

      <div className="grid gap-3 overflow-x-auto pb-2 md:grid-cols-3 xl:grid-cols-6">
        {ETAPAS.map((e) => {
          const casos = CASOS.filter((c) => c.etapa === e);
          return (
            <div key={e} className="min-w-[180px] rounded-xl border border-border bg-card/50 p-2">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-foreground">{e}</span>
                <span className="text-[11px] text-muted-foreground">{casos.length}</span>
              </div>
              <div className="space-y-2">
                {casos.map((c) => {
                  const docsOk = c.docs.filter((d) => d.estado !== 'falta').length;
                  return (
                    <button key={c.id} onClick={() => setAberto(c)} className="w-full rounded-lg border border-border bg-card p-2.5 text-left hover:border-primary/50">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-sm font-medium text-foreground">{c.nome}</span>
                        <Etiqueta tom={tomOferta[c.oferta]}>{c.oferta}</Etiqueta>
                      </div>
                      <div className="mt-1 truncate text-[11px] text-muted-foreground">{c.viatura ?? 'Sem viatura'}</div>
                      <div className="mt-1 text-[11px] text-muted-foreground">Docs {docsOk}/{c.docs.length} · {c.responsavel}</div>
                    </button>
                  );
                })}
                {casos.length === 0 && <div className="px-1 py-3 text-[11px] text-muted-foreground">—</div>}
              </div>
            </div>
          );
        })}
      </div>

      <Caixa titulo="Divisão GHL ↔ dashboard" className="mt-6">
        <div className="grid gap-4 text-sm md:grid-cols-2">
          <div>
            <div className="mb-1 font-semibold text-foreground">Fica no GHL</div>
            <p className="text-muted-foreground">Captação e comunicação: formulários, Meta e agência, SMS/WhatsApp, automações e pipeline até a lead estar ganha.</p>
          </div>
          <div>
            <div className="mb-1 font-semibold text-foreground">Passa para o dashboard</div>
            <p className="text-muted-foreground">Tudo depois de ganha: proposta, contrato, viatura (reservada → atribuída), documentos, entrega e passagem a cliente motorista. O estado volta ao GHL só para fechar a oportunidade.</p>
          </div>
        </div>
      </Caixa>

      <NotaPlano>Clica num cartão para ver a ficha. Botões desativados: protótipo. Nomes, matrículas e viaturas fictícios.</NotaPlano>

      <Dialog open={!!aberto} onOpenChange={(o) => !o && setAberto(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{aberto?.nome}</DialogTitle>
          </DialogHeader>
          {aberto && <Ficha c={aberto} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
