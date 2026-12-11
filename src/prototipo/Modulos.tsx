// PROTÓTIPO — páginas novas da estrutura por módulos (Início, Acessos, RH e páginas por construir).
import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Minus, Construction, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MODULOS, PERFIS, lerPerfil, modulosVisiveis, somarPerfis, type Nivel } from './estrutura';
import { Cabecalho, Caixa, Tabela, Td, Etiqueta, NotaPlano } from './motoristas/ui';
import { ResumoSemanaOperacoes } from './motoristas/Visao';

function usePerfil() {
  const [p, setP] = useState(lerPerfil);
  useEffect(() => {
    const f = () => setP(lerPerfil());
    window.addEventListener('vianta-perfil', f);
    return () => window.removeEventListener('vianta-perfil', f);
  }, []);
  return p;
}

export function Inicio() {
  const p = usePerfil();
  const mods = modulosVisiveis(p).filter((m) => m.id !== 'inicio');
  const veMotoristas = !!p.acessos.motoristas;
  return (
    <div>
      <Cabecalho titulo="Módulos" sub={`Vista do cargo ${p.cargo}. Escolhe por onde entrar.`} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {mods.map((m) => (
          <Link
            key={m.id}
            to={m.itens[0].to}
            className="group flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/50 hover:bg-primary/5"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <m.icon className="h-6 w-6" />
            </span>
            <span>
              <span className="block font-display text-base font-semibold text-foreground">{m.label}</span>
              <span className="block text-xs text-muted-foreground">{m.sub}</span>
            </span>
          </Link>
        ))}
      </div>
      {veMotoristas && (
        <div className="mt-8">
          <ResumoSemanaOperacoes />
        </div>
      )}
      <NotaPlano>
        Versão final: por baixo dos módulos, a caixa de tarefas do cargo (leads por contactar, check-ins de hoje, pedidos por aprovar, documentos a
        expirar, pagamentos por aprovar).
      </NotaPlano>
    </div>
  );
}

const nivelTxt: Record<string, string> = { T: 'Total', E: 'Editar', V: 'Ver' };
const nivelTom = { T: 'verde', E: 'azul', V: 'cinza' } as const;

function Celula({ n, nota }: { n?: Nivel; nota?: string }) {
  if (!n) return <span className="text-muted-foreground">—</span>;
  return (
    <div>
      <Etiqueta tom={nivelTom[n]}>{nivelTxt[n]}</Etiqueta>
      {nota && <div className="mt-1 text-[11px] leading-tight text-muted-foreground">{nota}</div>}
    </div>
  );
}
const Sim = ({ v }: { v: boolean }) => (v ? <Check className="h-4 w-4 text-emerald-400" /> : <Minus className="h-4 w-4 text-muted-foreground" />);

export function Acessos() {
  const mods = MODULOS.filter((m) => m.id !== 'inicio');
  return (
    <div>
      <Cabecalho
        titulo="Perfis por cargo"
        sub="O que cada cargo pode ver e fazer. Os cargos de cada pessoa escolhem-se em Colaboradores e acessos; quem tem vários recebe a soma."
      />
      <Caixa titulo="Acesso por cargo e módulo">
        <Tabela cab={['Cargo', 'Área', ...mods.map((m) => m.label)]}>
          {PERFIS.map((p) => (
            <tr key={p.id}>
              <Td className="font-medium">{p.cargo}</Td>
              <Td className="text-xs text-muted-foreground">{p.area}</Td>
              {mods.map((m) => (
                <Td key={m.id}><Celula n={p.acessos[m.id]} nota={p.notas?.[m.id]} /></Td>
              ))}
            </tr>
          ))}
        </Tabela>
        <NotaPlano>Total = editar, aprovar e configurar · Editar = criar e alterar · Ver = só leitura. Usa "Ver como" na barra de topo para ver o menu de cada cargo.</NotaPlano>
      </Caixa>

      <Caixa titulo="Regras transversais" className="mt-5">
        <Tabela cab={['Cargo', 'NIF, IBAN e documentos', 'Preço de compra e margens', 'Aprovar pagamentos']}>
          {PERFIS.map((p) => (
            <tr key={p.id}>
              <Td>{p.cargo}</Td>
              <Td><Sim v={p.dadosSensiveis} /></Td>
              <Td><Sim v={p.verMargens} /></Td>
              <Td><Sim v={p.aprovaPagamentos} /></Td>
            </tr>
          ))}
        </Tabela>
        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-foreground">
          <li>Quem prepara o fecho da semana (Gestor de Frota) não é quem aprova o pagamento (CFO ou CEO).</li>
          <li>Sem permissão, NIF e IBAN aparecem mascarados (2•••••481).</li>
          <li>Motoristas e investidores entram nos portais próprios e só veem os seus dados.</li>
          <li>O administrador da plataforma gere utilizadores, mas não ganha acesso aos dados de negócio por isso.</li>
        </ul>
      </Caixa>

      <Caixa titulo="Por decidir" className="mt-5">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-foreground">
          <li>A agência de tráfego pago entra no dashboard ou continua só com a sheet de leads?</li>
          <li>O Gestor de Frota Turismo vê as viaturas TVDE (para trocas) ou só as de Turismo?</li>
          <li>Os pagamentos semanais são aprovados pelo CFO, pelo CEO, ou por qualquer um dos dois?</li>
        </ol>
      </Caixa>
    </div>
  );
}

const ORG = [
  { area: 'Direção', cargos: ['CEO', 'CFO'] },
  { area: 'Stand', cargos: ['Diretor Stand', 'Preparação', 'Compras', 'Aquisição'] },
  { area: 'TVDE', cargos: ['Diretor TVDE', 'Gestor de Frota TVDE', 'Compras', 'Aquisição'] },
  { area: 'Aquisição (comum a Stand e TVDE)', cargos: ['Media Buyer (agência)', 'Appointment Setter', 'Closer', 'Content Creator'] },
  { area: 'Turismo', cargos: ['Diretor Turismo', 'Gestor de Frota Turismo', 'Comercial'] },
];

const CHAVE_MIRO = 'vianta.prototipo.miro';
/** Aceita o link normal de um quadro Miro (miro.com/app/board/<id>/) e devolve o link de incorporação. */
function miroEmbed(link: string): { id: string; embed: string; abrir: string } | null {
  const m = link.match(/miro\.com\/app\/(?:board|live-embed)\/([^/?#]+)/);
  if (!m) return null;
  return { id: m[1], embed: `https://miro.com/app/live-embed/${m[1]}/?autoplay=true`, abrir: `https://miro.com/app/board/${m[1]}/` };
}

export function Organograma() {
  const [link, setLink] = useState(() => { try { return localStorage.getItem(CHAVE_MIRO) || ''; } catch { return ''; } });
  const [rascunho, setRascunho] = useState(link);
  const quadro = miroEmbed(link);
  const guardar = () => {
    const v = rascunho.trim();
    try { v ? localStorage.setItem(CHAVE_MIRO, v) : localStorage.removeItem(CHAVE_MIRO); } catch { /* sem localStorage */ }
    setLink(v);
  };
  return (
    <div>
      <Cabecalho titulo="Organograma" sub="Quadro do Miro dentro do dashboard: edita-se aqui mesmo, com a tua conta Miro." />
      <Caixa
        titulo="Quadro Miro"
        acao={quadro && (
          <a href={quadro.abrir} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
            Abrir no Miro <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      >
        <div className="flex flex-wrap gap-2 pb-3">
          <input
            value={rascunho}
            onChange={(e) => setRascunho(e.target.value)}
            placeholder="Cola o link do quadro (https://miro.com/app/board/…)"
            className="min-w-[260px] flex-1 rounded-md border border-border bg-background px-3 py-1.5 text-sm"
          />
          <button type="button" onClick={guardar} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">
            Guardar
          </button>
        </div>
        {rascunho.trim() && !miroEmbed(rascunho) && <p className="pb-3 text-xs text-amber-500">Não parece um link de quadro Miro.</p>}
        {quadro ? (
          <iframe
            key={quadro.id}
            src={quadro.embed}
            title="Organograma (Miro)"
            className="h-[70vh] w-full rounded-lg border border-border"
            allow="fullscreen; clipboard-read; clipboard-write"
            allowFullScreen
          />
        ) : (
          <p className="text-sm text-muted-foreground">Ainda sem quadro ligado.</p>
        )}
      </Caixa>
      <NotaPlano>
        Para editar dentro do dashboard: no Miro, Partilhar → dar acesso de edição a quem precisa (ou à equipa) e estar com sessão iniciada no Miro
        neste browser. Sem isso o quadro aparece só para ver. No protótipo o link fica guardado só neste browser; na versão real fica guardado para
        toda a equipa. O Miro é o desenho; os cargos que dão acessos continuam a ser os da lista em baixo.
      </NotaPlano>

      <h2 className="mb-3 mt-8 text-sm font-semibold text-foreground">Cargos com perfil de acesso</h2>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {ORG.map((o) => (
          <Caixa key={o.area} titulo={o.area}>
            <ul className="space-y-1.5 text-sm">
              {o.cargos.map((c) => (
                <li key={c} className="flex items-center justify-between">
                  <span>{c}</span>
                  <Etiqueta>perfil</Etiqueta>
                </li>
              ))}
            </ul>
          </Caixa>
        ))}
      </div>
    </div>
  );
}

const COLABS_INICIAIS: { nome: string; cargos: string[] }[] = [
  { nome: 'Colaborador A', cargos: ['direcao', 'compras', 'closer'] },
  { nome: 'Colaborador B', cargos: ['cfo'] },
  { nome: 'Colaborador C', cargos: ['content', 'admin'] },
  { nome: 'Colaborador D', cargos: ['gestor-tvde'] },
  { nome: 'Colaborador E', cargos: ['setter'] },
  { nome: 'Colaborador F', cargos: ['gestor-turismo'] },
];

export function Colaboradores() {
  const [colabs, setColabs] = useState(COLABS_INICIAIS);
  const [aberto, setAberto] = useState<string | null>(null);
  const mods = MODULOS.filter((m) => m.id !== 'inicio');
  const alternar = (nome: string, cargo: string) =>
    setColabs((cs) => cs.map((c) => (c.nome !== nome ? c : { ...c, cargos: c.cargos.includes(cargo) ? c.cargos.filter((x) => x !== cargo) : [...c.cargos, cargo] })));
  return (
    <div>
      <Cabecalho
        titulo="Colaboradores e acessos"
        sub="Só a equipa interna. Escolhe os cargos de cada colaborador: o acesso ao dashboard é a soma dos perfis desses cargos."
      />
      <Caixa>
        <Tabela cab={['Colaborador', 'Cargos', 'Acesso resultante', 'Dados sensíveis · margens · aprova pag.', '']}>
          {colabs.map((c) => {
            const r = somarPerfis(c.cargos);
            const abre = aberto === c.nome;
            return (
              <Fragment key={c.nome}>
                <tr>
                  <Td className="font-medium">{c.nome}</Td>
                  <Td className="text-xs text-muted-foreground">
                    {c.cargos.length ? c.cargos.map((id) => PERFIS.find((p) => p.id === id)?.cargo).join(' · ') : <span className="text-amber-500">sem cargo = sem acesso</span>}
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      {mods.filter((m) => r.acessos[m.id]).map((m) => (
                        <Etiqueta key={m.id} tom={nivelTom[r.acessos[m.id]!]}>{m.label} · {nivelTxt[r.acessos[m.id]!]}</Etiqueta>
                      ))}
                    </div>
                  </Td>
                  <Td>
                    <div className="flex gap-3"><Sim v={r.dadosSensiveis} /><Sim v={r.verMargens} /><Sim v={r.aprovaPagamentos} /></div>
                  </Td>
                  <Td>
                    <button type="button" onClick={() => setAberto(abre ? null : c.nome)} className="text-xs text-primary hover:underline">
                      {abre ? 'Fechar' : 'Editar cargos'}
                    </button>
                  </Td>
                </tr>
                {abre && (
                  <tr>
                    <td colSpan={5} className="bg-muted/30 px-4 py-3">
                      <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                        {PERFIS.map((p) => (
                          <label key={p.id} className="flex cursor-pointer items-center gap-2 text-sm">
                            <input type="checkbox" checked={c.cargos.includes(p.id)} onChange={() => alternar(c.nome, p.id)} />
                            <span>{p.cargo}</span>
                            <span className="text-[11px] text-muted-foreground">{p.area}</span>
                          </label>
                        ))}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </Tabela>
        <NotaPlano>
          Nomes omitidos no protótipo (link público) e as alterações não ficam gravadas. Na versão real: contrato, função, documentos e o login de cada
          colaborador; o que cada cargo pode fazer define-se em Perfis por cargo.
        </NotaPlano>
      </Caixa>
    </div>
  );
}

export function PorConstruir({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div>
      <Cabecalho titulo={titulo} />
      <div className={cn('flex items-start gap-3 rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground')}>
        <Construction className="mt-0.5 h-5 w-5 shrink-0" />
        <div>{texto}</div>
      </div>
    </div>
  );
}
