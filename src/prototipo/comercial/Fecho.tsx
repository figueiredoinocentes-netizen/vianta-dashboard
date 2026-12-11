import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Circle, Car, ArrowRight, Webhook, FileSignature, UserCheck, Send, ClipboardCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Cabecalho, Caixa, Etiqueta, NotaPlano } from '../motoristas/ui';

/**
 * Fecho e onboarding. O processo comercial continua igual no GHL; quando a oportunidade passa a "Fechado",
 * nasce aqui um fecho. O comercial associa a viatura, gera o contrato e a documentação e dá o fecho;
 * a entrada passa para as operações, onde o Gestor de Frota faz o onboarding.
 */

type Oferta = 'Venda' | 'Aluguer' | 'Slot';
type Etapa = 'Viatura' | 'Contrato' | 'Por receber' | 'Onboarding' | 'Ativo';
type Lado = 'comercial' | 'operacoes';

const COLUNAS: Record<Lado, { etapa: Etapa; titulo: string }[]> = {
  comercial: [
    { etapa: 'Viatura', titulo: 'Associar viatura' },
    { etapa: 'Contrato', titulo: 'Contrato e documentação' },
    { etapa: 'Por receber', titulo: 'Enviado às operações' },
  ],
  operacoes: [
    { etapa: 'Por receber', titulo: 'Entradas por receber' },
    { etapa: 'Onboarding', titulo: 'Em onboarding' },
    { etapa: 'Ativo', titulo: 'Cliente ativo (últimos 7 dias)' },
  ],
};
const ORDEM: Etapa[] = ['Viatura', 'Contrato', 'Por receber', 'Onboarding', 'Ativo'];

interface Doc { nome: string; por: 'Comercial' | 'Operações'; ok: boolean; gerado?: boolean }
interface Caso {
  id: number;
  nome: string;
  oferta: Oferta;
  etapa: Etapa;
  fechadoEm: string;
  comercial: string;
  viatura?: string;
  financiamento?: 'Pedido' | 'Aprovado' | 'Emitido';
  feitos: number; // nº de documentos já tratados, por ordem
}

function documentos(o: Oferta, feitos: number): Doc[] {
  const lista: Omit<Doc, 'ok'>[] = [
    ...(o === 'Venda' ? [{ nome: 'Contrato de compra e venda', por: 'Comercial' as const, gerado: true }] : []),
    ...(o === 'Aluguer' ? [{ nome: 'Contrato de aluguer', por: 'Comercial' as const, gerado: true }] : []),
    ...(o === 'Slot' ? [{ nome: 'Contrato de slot', por: 'Comercial' as const, gerado: true }, { nome: 'Documentos da viatura do cliente', por: 'Comercial' as const }] : []),
    { nome: 'Cartão de cidadão', por: 'Comercial' },
    { nome: 'Carta de condução', por: 'Comercial' },
    { nome: 'Certificado TVDE', por: 'Comercial' },
    { nome: 'Comprovativo de morada', por: 'Comercial' },
    { nome: 'IBAN', por: 'Comercial' },
    ...(o === 'Venda' ? [{ nome: 'Registo / declaração de venda', por: 'Operações' as const }] : []),
    { nome: 'Auto de entrega (fotos, km, combustível)', por: 'Operações' },
    { nome: 'Conta Uber / Bolt associada à frota', por: 'Operações' },
    { nome: 'Cartões PRIO e Via Verde', por: 'Operações' },
  ];
  return lista.map((d, i) => ({ ...d, ok: i < feitos }));
}

const CASOS: Caso[] = [
  { id: 1, nome: 'Cliente 101', oferta: 'Venda', etapa: 'Viatura', fechadoEm: '08/12', comercial: 'Closer', financiamento: 'Aprovado', feitos: 0 },
  { id: 2, nome: 'Cliente 102', oferta: 'Aluguer', etapa: 'Viatura', fechadoEm: '08/12', comercial: 'Closer', feitos: 0 },
  { id: 3, nome: 'Cliente 103', oferta: 'Venda', etapa: 'Contrato', fechadoEm: '05/12', comercial: 'Closer', viatura: 'Toyota Corolla TS · AA-01-AA', financiamento: 'Emitido', feitos: 3 },
  { id: 4, nome: 'Cliente 104', oferta: 'Slot', etapa: 'Contrato', fechadoEm: '04/12', comercial: 'Closer', viatura: 'Viatura do cliente · AA-05-AA', feitos: 2 },
  { id: 5, nome: 'Cliente 105', oferta: 'Aluguer', etapa: 'Por receber', fechadoEm: '03/12', comercial: 'Closer', viatura: 'Hyundai Ioniq · AA-03-AA', feitos: 6 },
  { id: 6, nome: 'Cliente 106', oferta: 'Venda', etapa: 'Onboarding', fechadoEm: '28/11', comercial: 'Closer', viatura: 'Kia Niro HEV · AA-02-AA', financiamento: 'Emitido', feitos: 8 },
  { id: 7, nome: 'Cliente 107', oferta: 'Aluguer', etapa: 'Ativo', fechadoEm: '25/11', comercial: 'Closer', viatura: 'Toyota C-HR · AA-04-AA', feitos: 99 },
];

const PASSOS: { etapa: Etapa | 'GHL'; titulo: string; quem: string; faz: string; icon: typeof Check; botao?: string }[] = [
  { etapa: 'GHL', titulo: 'Fechado no GHL', quem: 'Automático', faz: 'O processo comercial fica igual no GHL. Quando o card passa a "Fechado", nasce aqui o fecho com os dados do cliente e da oportunidade.', icon: Webhook },
  { etapa: 'Viatura', titulo: 'Associar viatura', quem: 'Comercial', faz: 'Venda ou Aluguer: escolhe a viatura do stock, que fica reservada e sai do stock para venda. Slot: regista a viatura do cliente.', icon: Car, botao: 'Escolher viatura do stock' },
  { etapa: 'Contrato', titulo: 'Contrato e documentação', quem: 'Comercial', faz: 'Contrato gerado a partir do modelo com os dados do cliente e da viatura; recolha dos documentos do cliente; assinatura. No fim, dá o fecho e envia às operações.', icon: FileSignature, botao: 'Dar fecho e enviar às operações' },
  { etapa: 'Por receber', titulo: 'Entrada nas operações', quem: 'Gestor de Frota', faz: 'Recebe a entrada com tudo o que o comercial preencheu. Confere e aceita (ou devolve ao comercial com o que falta).', icon: Send, botao: 'Receber entrada' },
  { etapa: 'Onboarding', titulo: 'Onboarding', quem: 'Gestor de Frota', faz: 'Entrega da viatura com auto de entrega (check-in); viatura passa a atribuída; conta Uber/Bolt, cartões PRIO e Via Verde; taxas e regras da ficha.', icon: ClipboardCheck, botao: 'Concluir onboarding' },
  { etapa: 'Ativo', titulo: 'Cliente motorista ativo', quem: 'Automático', faz: 'Entra em Motoristas → Clientes e no fecho semanal seguinte.', icon: UserCheck },
];

const tomOferta: Record<Oferta, 'amarelo' | 'azul' | 'roxo'> = { Venda: 'amarelo', Aluguer: 'azul', Slot: 'roxo' };

function Ficha({ c }: { c: Caso }) {
  const pos = ORDEM.indexOf(c.etapa);
  const docs = documentos(c.oferta, c.feitos);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Etiqueta tom={tomOferta[c.oferta]}>{c.oferta}</Etiqueta>
        <span className="text-muted-foreground">
          Fechado no GHL a {c.fechadoEm} · {c.comercial}
          {c.financiamento ? ` · financiamento: ${c.financiamento}` : ''}
        </span>
      </div>

      <ol className="space-y-2">
        {PASSOS.map((p) => {
          const i = p.etapa === 'GHL' ? -1 : ORDEM.indexOf(p.etapa);
          const feito = i < pos || c.etapa === 'Ativo';
          const agora = i === pos && c.etapa !== 'Ativo';
          return (
            <li key={p.titulo} className={cn('flex gap-3 rounded-lg border p-3', agora ? 'border-primary/50 bg-primary/5' : 'border-border')}>
              <span className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full', feito ? 'bg-emerald-500/20 text-emerald-300' : agora ? 'bg-primary/20 text-primary' : 'bg-white/5 text-muted-foreground')}>
                {feito ? <Check className="h-3.5 w-3.5" /> : <p.icon className="h-3.5 w-3.5" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">{p.titulo}</span>
                  <Etiqueta tom={p.quem === 'Comercial' ? 'amarelo' : p.quem === 'Gestor de Frota' ? 'azul' : 'cinza'}>{p.quem}</Etiqueta>
                </div>
                <p className="text-xs text-muted-foreground">{p.faz}</p>
                {p.etapa === 'Viatura' && c.viatura && <p className="mt-1 text-xs text-foreground">{c.viatura}</p>}
                {agora && p.botao && (
                  <button disabled className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground opacity-80">
                    {p.botao} <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {(['Comercial', 'Operações'] as const).map((quem) => {
        const ds = docs.filter((d) => d.por === quem);
        return (
          <div key={quem}>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Documentos · {quem} {ds.filter((d) => d.ok).length}/{ds.length}
            </div>
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {ds.map((d) => (
                <li key={d.nome} className="flex items-center gap-2 text-xs">
                  {d.ok ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Circle className="h-3.5 w-3.5 text-muted-foreground" />}
                  <span className={d.ok ? 'text-foreground' : 'text-muted-foreground'}>{d.nome}</span>
                  {d.gerado && <Etiqueta tom="azul">gerado do modelo</Etiqueta>}
                </li>
              ))}
            </ul>
          </div>
        );
      })}

      {c.etapa === 'Ativo' && (
        <Link to="/clientes" className="inline-flex items-center gap-1 text-sm text-primary underline">
          Abrir em Clientes motoristas <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}

function Quadro({ lado }: { lado: Lado }) {
  const [aberto, setAberto] = useState<Caso | null>(null);
  return (
    <>
      <div className="grid gap-3 md:grid-cols-3">
        {COLUNAS[lado].map(({ etapa, titulo }) => {
          const casos = CASOS.filter((c) => c.etapa === etapa);
          return (
            <div key={etapa} className="rounded-xl border border-border bg-card/50 p-2">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-foreground">{titulo}</span>
                <span className="text-[11px] text-muted-foreground">{casos.length}</span>
              </div>
              <div className="space-y-2">
                {casos.map((c) => {
                  const docs = documentos(c.oferta, c.feitos).filter((d) => d.por === (lado === 'comercial' ? 'Comercial' : 'Operações'));
                  return (
                    <button key={c.id} onClick={() => setAberto(c)} className="w-full rounded-lg border border-border bg-card p-2.5 text-left hover:border-primary/50">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-sm font-medium text-foreground">{c.nome}</span>
                        <Etiqueta tom={tomOferta[c.oferta]}>{c.oferta}</Etiqueta>
                      </div>
                      <div className="mt-1 truncate text-[11px] text-muted-foreground">{c.viatura ?? 'Sem viatura associada'}</div>
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        Fechado a {c.fechadoEm} · docs {docs.filter((d) => d.ok).length}/{docs.length}
                      </div>
                    </button>
                  );
                })}
                {casos.length === 0 && <div className="px-1 py-3 text-[11px] text-muted-foreground">—</div>}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={!!aberto} onOpenChange={(o) => !o && setAberto(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{aberto?.nome}</DialogTitle>
          </DialogHeader>
          {aberto && <Ficha c={aberto} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Comercial → Fechos */
export default function Fecho() {
  return (
    <div>
      <Cabecalho
        titulo="Fechos"
        sub='O processo comercial continua no GHL. Quando a oportunidade passa a "Fechado", o fecho aparece aqui: associar viatura, contrato e documentação, dar fecho.'
      />
      <Quadro lado="comercial" />
      <Caixa titulo="Divisão GHL ↔ dashboard" className="mt-6">
        <div className="grid gap-4 text-sm md:grid-cols-3">
          <div>
            <div className="mb-1 font-semibold text-foreground">GHL · Comercial</div>
            <p className="text-muted-foreground">Tudo como hoje: leads, contacto, qualificação, marcação, proposta, negociação. Passa o card a "Fechado".</p>
          </div>
          <div>
            <div className="mb-1 font-semibold text-foreground">Dashboard · Comercial</div>
            <p className="text-muted-foreground">Associa a viatura, gera o contrato e recolhe a documentação. Dá o fecho e envia às operações.</p>
          </div>
          <div>
            <div className="mb-1 font-semibold text-foreground">Dashboard · Operações</div>
            <p className="text-muted-foreground">O Gestor de Frota recebe a entrada e faz o onboarding: entrega, plataformas, cartões, regras. Fica cliente motorista ativo.</p>
          </div>
        </div>
      </Caixa>
      <NotaPlano>Clica num cartão para ver a ficha. Botões desativados: protótipo. Nomes, matrículas e viaturas fictícios.</NotaPlano>
    </div>
  );
}

/** Motoristas → Onboarding (Gestor de Frota) */
export function Onboarding() {
  return (
    <div>
      <Cabecalho titulo="Onboarding" sub="Entradas vindas do comercial com viatura, contrato e documentos. O Gestor de Frota recebe, entrega a viatura e ativa o cliente." />
      <Quadro lado="operacoes" />
      <NotaPlano>Clica num cartão para ver a ficha completa, incluindo o que o comercial preencheu. Dados fictícios.</NotaPlano>
    </div>
  );
}
