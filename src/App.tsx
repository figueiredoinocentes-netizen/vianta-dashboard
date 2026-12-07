import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Marketing from "./pages/Marketing";
import SalesFunnel from "./pages/SalesFunnel";
import Assistant from "./pages/Assistant";
import Configuracoes from "./pages/Configuracoes";
import Planeamento from "./pages/Planeamento";
import Stock from "./pages/Stock";
import Contratos from './pages/Contratos';
import NotFound from "./pages/NotFound";
import OperacoesLayout from "./pages/operacoes/OperacoesLayout";
import AiosPage from "./pages/AiosPage";
import OpsVisao from "./pages/operacoes/OpsVisao";
import OpsFrota from "./pages/operacoes/OpsFrota";
import OpsStock from "./pages/operacoes/OpsStock";
import OpsManutencao from "./pages/operacoes/OpsManutencao";
import OpsCheckin from "./pages/operacoes/OpsCheckin";
import OpsPagamentos from "./pages/operacoes/OpsPagamentos";
import OpsArmazem from "./pages/operacoes/OpsArmazem";
import OpsInvestidores from "./pages/operacoes/OpsInvestidores";
import FinanceiroFaturas from "./pages/financeiro/FinanceiroFaturas";
import FinanceiroPL from "./pages/financeiro/FinanceiroPL";
import { MotoristasLayout } from "./prototipo/motoristas/ui";
import MVisao from "./prototipo/motoristas/Visao";
import MPessoas from "./prototipo/motoristas/Pessoas";
import MSemana from "./prototipo/motoristas/Semana";
import MImportacoes from "./prototipo/motoristas/Importacoes";
import MLancamentos from "./prototipo/motoristas/Lancamentos";
import MProprietarios from "./prototipo/motoristas/Proprietarios";
import MTurismo from "./prototipo/motoristas/Turismo";
import MDocumentos from "./prototipo/motoristas/Documentos";
import MRegras from "./prototipo/motoristas/Regras";
import MPortal from "./prototipo/motoristas/Portal";
import MCobertura from "./prototipo/motoristas/Cobertura";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/marketing" element={<Marketing />} />
          <Route path="/funil" element={<SalesFunnel />} />
          <Route path="/planeamento" element={<Planeamento />} />
          <Route path="/stock" element={<Stock />} />
          <Route path="/contratos" element={<Contratos />} />
          <Route path="/assistente" element={<Assistant />} />
          <Route path="/configuracoes" element={<Configuracoes />} />
          <Route path="/aios" element={<AiosPage />} />
          <Route path="/operacoes" element={<OperacoesLayout />}>
            <Route index element={<OpsVisao />} />
            <Route path="frota" element={<OpsFrota />} />
            <Route path="stock" element={<OpsStock />} />
            <Route path="manutencao" element={<OpsManutencao />} />
            <Route path="checkin" element={<OpsCheckin />} />
            <Route path="pagamentos" element={<OpsPagamentos />} />
            <Route path="armazem" element={<OpsArmazem />} />
            <Route path="investidores" element={<OpsInvestidores />} />
          </Route>
          <Route path="/financeiro" element={<FinanceiroFaturas />} />
          <Route path="/financeiro/pl" element={<FinanceiroPL />} />
          <Route path="/motoristas" element={<MotoristasLayout />}>
            <Route index element={<MVisao />} />
            <Route path="pessoas" element={<MPessoas />} />
            <Route path="semana" element={<MSemana />} />
            <Route path="importacoes" element={<MImportacoes />} />
            <Route path="lancamentos" element={<MLancamentos />} />
            <Route path="proprietarios" element={<MProprietarios />} />
            <Route path="turismo" element={<MTurismo />} />
            <Route path="documentos" element={<MDocumentos />} />
            <Route path="regras" element={<MRegras />} />
            <Route path="portal" element={<MPortal />} />
            <Route path="cobertura" element={<MCobertura />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
