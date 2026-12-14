// Propostas: o gerador de propostas de venda (antes em propostas-vianta.netlify.app) dentro do painel.
// A página do gerador vive em public/proposta-gerador/index.html, com as cores do painel no editor;
// a proposta (PDF) mantém o desenho que o cliente recebe. O PDF e o proxy de imagens ainda usam
// as funções do site antigo (generate-pdf precisa do Chromium); as viaturas vêm de /.netlify/functions/carros.
import TopNav from '@/components/layout/TopNav';

export default function Propostas() {
  return (
    <div className="flex h-screen flex-col bg-background">
      <TopNav />
      <iframe
        src="/proposta-gerador/index.html"
        title="Gerador de propostas"
        className="w-full flex-1 border-0"
      />
    </div>
  );
}
