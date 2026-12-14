// PROTÓTIPO — CRM. Por agora só leva ao GoHighLevel, que é o CRM em uso.
// Mais tarde pode passar a ser um CRM próprio dentro do painel (propostas e pedidos de crédito registados aqui).
import { ExternalLink } from 'lucide-react';
import { Cabecalho, NotaPlano } from '../motoristas/ui';

const GHL_URL = 'https://app.gohighlevel.com/';

export default function Crm() {
  return (
    <div>
      <Cabecalho titulo="CRM" sub="Hoje o CRM da Vianta é o GoHighLevel." />
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border p-8 text-center">
        <a
          href={GHL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Abrir o GoHighLevel
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>
      <NotaPlano>
        Mais tarde: CRM próprio dentro do painel, com as operações todas centralizadas, incluindo o registo das propostas e dos pedidos de crédito.
      </NotaPlano>
    </div>
  );
}
