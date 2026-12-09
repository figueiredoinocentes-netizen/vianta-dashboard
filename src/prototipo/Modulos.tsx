// PROTÓTIPO — páginas novas da estrutura por módulos (Início, Acessos, RH e páginas por construir).
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Minus, Construction } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MODULOS, PERFIS, lerPerfil, modulosVisiveis, type Nivel } from './estrutura';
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
        titulo="Utilizadores e acessos"
        sub="Os acessos seguem o cargo do organograma, não a pessoa. Quem tem vários cargos recebe a soma deles."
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
        <NotaPlano>Total = editar, aprovar e configurar · Editar = criar e alterar · Ver = só leitura. Usa "Ver como" no fundo do menu para ver o menu de cada cargo.</NotaPlano>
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

export function Organograma() {
  return (
    <div>
      <Cabecalho titulo="Organograma e cargos" sub="Equipa interna. Cada cargo tem um perfil de acesso; cada colaborador tem um ou mais cargos." />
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
      <NotaPlano>
        Stand e TVDE partilham a Aquisição: hoje o Stand vende sobretudo viaturas a motoristas TVDE, por isso um comprador do Stand passa a ter também
        o papel de cliente motorista na mesma ficha de contacto.
      </NotaPlano>
    </div>
  );
}

export function Colaboradores() {
  return (
    <div>
      <Cabecalho titulo="Colaboradores" sub="Só a equipa interna. Motoristas são clientes e ficam no módulo Motoristas." />
      <Caixa>
        <Tabela cab={['Colaborador', 'Cargos', 'Acesso ao dashboard', 'Estado']}>
          {[
            ['Colaborador A', 'CEO · Diretor Stand · Diretor TVDE · Diretor Turismo · Compras · Closer', 'Sim'],
            ['Colaborador B', 'CFO', 'Sim'],
            ['Colaborador C', 'Aquisição · Content Creator · Administrador da plataforma', 'Sim'],
            ['Colaborador D', 'Gestor de Frota TVDE · Preparação', 'Sim'],
            ['Colaborador E', 'Appointment Setter', 'Sim'],
            ['Colaborador F', 'Gestor de Frota Turismo', 'Sim'],
          ].map(([n, c, a]) => (
            <tr key={n}>
              <Td className="font-medium">{n}</Td>
              <Td className="text-muted-foreground">{c}</Td>
              <Td>{a}</Td>
              <Td><Etiqueta tom="verde">Ativo</Etiqueta></Td>
            </tr>
          ))}
        </Tabela>
        <NotaPlano>Nomes omitidos no protótipo (link público). Na versão real: contrato, função, documentos e o login de cada colaborador.</NotaPlano>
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
