import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LayoutGrid, RefreshCw, Bot, Eye } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import viantaLogo from '@/assets/vianta-logo.jpeg';
import { PERFIS, lerPerfil, gravarPerfil, modulosVisiveis, moduloDe } from '@/prototipo/estrutura';

/**
 * Navegação de topo (opção 4): botão de módulos (lançador) + nome do módulo + uma linha de separadores
 * com as páginas do módulo. Sem menu lateral: a página ocupa a largura toda.
 */
export default function TopNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [perfil, setPerfil] = useState(lerPerfil);
  const [aAtualizar, setAAtualizar] = useState(false);

  useEffect(() => {
    const f = () => setPerfil(lerPerfil());
    window.addEventListener('vianta-perfil', f);
    return () => window.removeEventListener('vianta-perfil', f);
  }, []);

  const modulos = modulosVisiveis(perfil);
  const noInicio = location.pathname === '/inicio';
  const atualId = moduloDe(location.pathname).id;
  const atual = modulos.find((m) => m.id === atualId);

  const atualizar = async () => {
    setAAtualizar(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['sheet-data'] }),
      queryClient.invalidateQueries({ queryKey: ['central'] }),
    ]);
    setTimeout(() => setAAtualizar(false), 1000);
  };

  const mudarPerfil = (id: string) => {
    gravarPerfil(id);
    const ms = modulosVisiveis(PERFIS.find((x) => x.id === id)!);
    if (!ms.some((m) => m.itens.some((i) => i.to === location.pathname))) navigate('/inicio');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-sidebar/95 backdrop-blur">
      <div className="flex h-14 items-center gap-2 px-3 sm:px-5">
        <NavLink
          to="/inicio"
          title="Módulos"
          aria-label="Módulos"
          className={cn('rounded-lg p-2 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground', noInicio && 'bg-primary/15 text-primary')}
        >
          <LayoutGrid className="h-5 w-5" />
        </NavLink>
        <NavLink to="/inicio" className="flex items-center gap-2">
          <img src={viantaLogo} alt="Vianta" className="h-7 w-7 rounded-md object-contain" />
          <span className="hidden font-display text-sm font-bold text-foreground sm:inline">Vianta</span>
        </NavLink>
        {!noInicio && atual && (
          <>
            <span className="text-muted-foreground">/</span>
            <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <atual.icon className="h-4 w-4 text-primary" />
              {atual.label}
            </span>
          </>
        )}
        <div className="flex-1" />
        <label className="hidden items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200 md:flex">
          <Eye className="h-3.5 w-3.5" />
          Ver como
          <select
            value={perfil.id}
            onChange={(e) => mudarPerfil(e.target.value)}
            className="max-w-[170px] truncate bg-transparent font-semibold text-amber-100 outline-none"
          >
            {PERFIS.map((p) => (
              <option key={p.id} value={p.id} className="bg-background text-foreground">{p.cargo}</option>
            ))}
          </select>
        </label>
        <NavLink to="/aios" title="AI OS" className="rounded-lg p-2 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground">
          <Bot className="h-4 w-4" />
        </NavLink>
        <button onClick={atualizar} title="Atualizar dados" className="rounded-lg p-2 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground">
          <RefreshCw className={cn('h-4 w-4', aAtualizar && 'animate-spin')} />
        </button>
      </div>

      {!noInicio && atual && atual.itens.length > 1 && (
        <nav className="flex items-center gap-1 overflow-x-auto px-3 pb-2 sm:px-5">
          {(() => {
            const separador = (it: (typeof atual.itens)[number]) => (
              <NavLink
                to={it.to}
                end={it.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition-colors',
                    isActive ? 'bg-primary/15 font-medium text-primary' : 'text-muted-foreground hover:bg-sidebar-accent hover:text-foreground',
                  )
                }
              >
                <it.icon className="h-3.5 w-3.5" />
                {it.label}
              </NavLink>
            );
            const esquerda = atual.itens.filter((it) => !it.direita);
            const direita = atual.itens.filter((it) => it.direita);
            return (
              <>
                {esquerda.map((it, i) => {
                  const novoGrupo = i > 0 && it.grupo !== esquerda[i - 1].grupo;
                  return (
                    <div key={it.to} className="flex shrink-0 items-center">
                      {novoGrupo && <span className="mx-1.5 h-4 w-px bg-border" aria-hidden="true" />}
                      {separador(it)}
                    </div>
                  );
                })}
                {direita.length > 0 && (
                  <div className="ml-auto flex shrink-0 items-center gap-1 pl-3">
                    {direita.map((it) => <div key={it.to}>{separador(it)}</div>)}
                  </div>
                )}
              </>
            );
          })()}
        </nav>
      )}
    </header>
  );
}
