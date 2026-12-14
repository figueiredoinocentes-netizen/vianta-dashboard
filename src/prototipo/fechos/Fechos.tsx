// PROTÓTIPO — Fechos: a página Contratos do dashboard atual, toda funcional, mas desligada das bases
// de dados. Usa um QueryClient próprio (a cache não se mistura com as outras páginas) e o sandbox
// de fetch (dados fictícios em memória; nada é gravado).
import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Contratos from '@/pages/Contratos';
import { ativarSandbox, instalarSandbox } from './sandbox';

export default function Fechos() {
  const [qc] = useState(() => {
    instalarSandbox();
    ativarSandbox(true);
    return new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } });
  });

  useEffect(() => {
    ativarSandbox(true);
    return () => ativarSandbox(false);
  }, []);

  return (
    <QueryClientProvider client={qc}>
      <Contratos />
    </QueryClientProvider>
  );
}
