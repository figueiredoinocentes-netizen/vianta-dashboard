import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { RefreshCw, PanelLeftClose, Bot, Eye } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';
import viantaLogo from '@/assets/vianta-logo.jpeg';
import { PERFIS, lerPerfil, gravarPerfil, modulosVisiveis, moduloDe, type Grupo } from '@/prototipo/estrutura';

const aiosItem = { to: '/aios', label: 'AI OS', icon: Bot };
const GRUPOS: Grupo[] = ['Operações', 'Fichas', 'Relatórios', 'Configuração'];

const linkClass = (isActive: boolean) =>
  cn(
    'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200',
    isActive
      ? 'bg-primary/10 text-primary glow-primary'
      : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
  );

interface SidebarProps {
  /** Só relevante em ecrãs pequenos: a barra lateral abre como gaveta. */
  aberto?: boolean;
  onFechar?: () => void;
  /** Ecrãs grandes: menu escondido para a página ocupar o ecrã todo. */
  recolhido?: boolean;
  onRecolher?: () => void;
}

const Sidebar = ({ aberto = false, onFechar, recolhido = false, onRecolher }: SidebarProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [perfil, setPerfil] = useState(lerPerfil);

  useEffect(() => {
    const f = () => setPerfil(lerPerfil());
    window.addEventListener('vianta-perfil', f);
    return () => window.removeEventListener('vianta-perfil', f);
  }, []);

  const modulos = modulosVisiveis(perfil);
  const atualId = moduloDe(location.pathname).id;
  const atual = modulos.find((m) => m.id === atualId) || modulos[0];

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['sheet-data'] }),
      queryClient.invalidateQueries({ queryKey: ['central'] }),
    ]);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const mudarPerfil = (id: string) => {
    gravarPerfil(id);
    const p = PERFIS.find((x) => x.id === id)!;
    const ms = modulosVisiveis(p);
    const pode = ms.some((m) => m.itens.some((i) => i.to === location.pathname));
    if (!pode) navigate(ms[0].itens[0].to);
  };

  return (
    <>
    {aberto && (
      <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={onFechar} aria-hidden="true" />
    )}
    <aside
      className={cn(
        'fixed left-0 top-0 z-50 h-[100dvh] w-64 max-w-[85vw] border-r border-border bg-sidebar flex flex-col transition-transform duration-200 lg:z-40',
        aberto ? 'translate-x-0' : '-translate-x-full',
        recolhido ? 'lg:-translate-x-full' : 'lg:translate-x-0',
      )}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
        <img src={viantaLogo} alt="Vianta logo" className="h-9 w-9 rounded-lg object-contain" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display font-bold text-sm text-foreground">Vianta</h1>
          <p className="text-[10px] text-muted-foreground">{atual?.label} · {atual?.sub}</p>
        </div>
        {onRecolher && (
          <button
            type="button"
            onClick={onRecolher}
            aria-label="Recolher menu"
            title="Recolher menu"
            className="-mr-2 hidden rounded-md p-2 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground lg:block"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Módulos */}
      <div className="px-3 pt-3">
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-white/5 p-1">
          {modulos.map((m) => (
            <NavLink
              key={m.id}
              to={m.itens[0].to}
              className={cn(
                'truncate rounded-md px-1 py-1.5 text-center text-[11px] font-semibold transition-colors',
                m.id === atual?.id ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {m.label}
            </NavLink>
          ))}
        </div>
      </div>

      {/* Menu do módulo, em 4 grupos */}
      <nav className="flex-1 overflow-y-auto px-3 py-2">
        {atual &&
          [undefined, ...GRUPOS].map((g) => {
            const itens = atual.itens.filter((i) => i.grupo === g);
            if (!itens.length) return null;
            return (
              <div key={g || 'topo'}>
                {g && <div className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{g}</div>}
                {itens.map((item) => (
                  <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => linkClass(isActive)}>
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                ))}
              </div>
            );
          })}
      </nav>

      {/* Footer */}
      <div className="px-3 py-3 border-t border-border space-y-1">
        <label className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1.5 text-[11px] text-amber-200">
          <Eye className="h-3.5 w-3.5 shrink-0" />
          <span className="shrink-0">Ver como</span>
          <select
            value={perfil.id}
            onChange={(e) => mudarPerfil(e.target.value)}
            className="min-w-0 flex-1 truncate bg-transparent text-[11px] font-semibold text-amber-100 outline-none"
          >
            {PERFIS.map((p) => (
              <option key={p.id} value={p.id} className="bg-background text-foreground">{p.cargo}</option>
            ))}
          </select>
        </label>
        <NavLink to={aiosItem.to} className={({ isActive }) => linkClass(isActive)}>
          <aiosItem.icon className="h-4 w-4" />
          {aiosItem.label}
        </NavLink>
        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-all duration-200 w-full disabled:opacity-50"
        >
          <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} />
          {isRefreshing ? 'A atualizar...' : 'Atualizar Dados'}
        </button>
      </div>
    </aside>
    </>
  );
};

export default Sidebar;
