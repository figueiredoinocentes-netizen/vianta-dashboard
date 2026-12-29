// Turismo: a plataforma de gestão de transfers e tours (gestor.html da app vianta-transfers) dentro do painel.
// A página vive em public/turismo-gestor/ com todas as funções da app sobre dados reais.
// As alterações ficam só no separador (leitura.js); a função turismo-leitura só aceita consultas.
import TopNav from '@/components/layout/TopNav';

type Pagina = 'servicos' | 'calendario' | 'parceiros' | 'equipa' | 'dashboard';

export default function Gestor({ pagina }: { pagina: Pagina }) {
  return (
    <div className="flex h-screen flex-col bg-background">
      <TopNav />
      <iframe
        key={pagina}
        src={`/turismo-gestor/index.html?pagina=${pagina}`}
        title="Gestão de Turismo"
        className="w-full flex-1 border-0"
        allow="clipboard-write"
      />
    </div>
  );
}
