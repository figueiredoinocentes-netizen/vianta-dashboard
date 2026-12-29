import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Marketing from "./pages/Marketing";
import SalesFunnel from "./pages/SalesFunnel";
import Assistant from "./pages/Assistant";
import Configuracoes from "./pages/Configuracoes";
import Planeamento from "./pages/Planeamento";
import Stock from "./pages/Stock";
import NotFound from "./pages/NotFound";
import OperacoesLayout from "./pages/operacoes/OperacoesLayout";
import AiosPage from "./pages/AiosPage";
import OpsVisao from "./pages/operacoes/OpsVisao";
import OpsFrota from "./pages/operacoes/OpsFrota";
import OpsStock from "./pages/operacoes/OpsStock";
import OpsManutencao from "./pages/operacoes/OpsManutencao";
import OpsCheckin from "./pages/operacoes/OpsCheckin";
import OpsArmazem from "./pages/operacoes/OpsArmazem";
import OpsInvestidores from "./pages/operacoes/OpsInvestidores";
import FinanceiroFaturas from "./pages/financeiro/FinanceiroFaturas";
import FinanceiroPL from "./pages/financeiro/FinanceiroPL";
import PFecho, { Onboarding as POnboarding } from './prototipo/comercial/Fecho';
import PCrm from './prototipo/comercial/Crm';
import PPropostas from './prototipo/comercial/Propostas';
import PFechos from './prototipo/fechos/Fechos';
import TGestor from "./prototipo/turismo/Gestor";
import { PrototipoSolto } from "./prototipo/motoristas/ui";
import MRegras from "./prototipo/motoristas/Regras";
import { Inicio as PInicio, Acessos as PAcessos, Organograma as POrganograma, Colaboradores as PColaboradores, PorConstruir as PPorConstruir } from "./prototipo/Modulos";
import MVisao from "./prototipo/motoristas/Visao";
import MPessoas from "./prototipo/motoristas/Pessoas";
import ViaturasTeste from './prototipo/motoristas/Fichas'
import {Rentabilidade,Desempenho,EquipaTeste} from './prototipo/motoristas/Relatorios'
import MSemana from "./prototipo/motoristas/Semana";
import MImportacoes from "./prototipo/motoristas/Importacoes";
import MLancamentos from "./prototipo/motoristas/Lancamentos";
import MProprietarios from "./prototipo/motoristas/Proprietarios";
import MTurismo from "./prototipo/motoristas/Turismo";
import MDocumentos from "./prototipo/motoristas/Documentos";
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
          <Route path="/contratos" element={<PFechos />} />
          <Route path="/propostas" element={<PPropostas />} />
          <Route path="/turismo/servicos" element={<TGestor pagina="servicos" />} />
          <Route path="/turismo/calendario" element={<TGestor pagina="calendario" />} />
          <Route path="/turismo/parceiros" element={<TGestor pagina="parceiros" />} />
          <Route path="/turismo/motoristas" element={<TGestor pagina="equipa" />} />
          <Route path="/turismo/dashboard" element={<TGestor pagina="dashboard" />} />
          <Route path="/assistente" element={<Assistant />} />
          <Route path="/configuracoes" element={<Configuracoes />} />
          <Route path="/aios" element={<AiosPage />} />
          <Route path="/operacoes" element={<OperacoesLayout />}>
            <Route index element={<OpsVisao />} />
            <Route path="frota" element={<OpsFrota />} />
            <Route path="stock" element={<OpsStock />} />
            <Route path="manutencao" element={<OpsManutencao />} />
            <Route path="checkin" element={<OpsCheckin />} />
            <Route path="armazem" element={<OpsArmazem />} />
            <Route path="investidores" element={<OpsInvestidores />} />
          </Route>
          <Route path="/financeiro" element={<FinanceiroFaturas />} />
          <Route path="/financeiro/pl" element={<FinanceiroPL />} />
          <Route element={<PrototipoSolto />}>
            <Route path="/inicio" element={<PInicio />} />
            <Route path="/portal-motorista" element={<MPortal />} />
            <Route path="/motoristas/viaturas" element={<ViaturasTeste/>}/>
            <Route path="/motoristas/rentabilidade" element={<Rentabilidade/>}/>
            <Route path="/motoristas/desempenho" element={<Desempenho/>}/>
            <Route path="/rh/remuneracoes" element={<EquipaTeste/>}/>
            <Route path="/motoristas/semana" element={<MVisao />} />
            <Route path="/motoristas/pagamentos" element={<MSemana />} />
            <Route path="/motoristas/importacoes" element={<MImportacoes />} />
            <Route path="/motoristas/pedidos" element={<MLancamentos />} />
            <Route path="/motoristas/clientes" element={<MPessoas />} />
            <Route path="/motoristas/documentos" element={<MDocumentos />} />
            <Route path="/motoristas/regras" element={<MRegras />} />
            <Route path="/turismo/pagamentos" element={<MTurismo />} />
            <Route path="/investidores/repasses" element={<MProprietarios />} />
            <Route path="/comercial/fecho" element={<PFecho />} />
            <Route path="/crm" element={<PCrm />} />
            <Route path="/motoristas/onboarding" element={<POnboarding />} />
            <Route path="/financeiro/fornecedores" element={<PPorConstruir titulo="Fornecedores" texto="Fichas de fornecedores (oficinas, PRIO, Via Verde, seguradoras), ligadas às faturas de custos que já existem em Movimentos." />} />
            <Route path="/rh/colaboradores" element={<PColaboradores />} />
            <Route path="/rh/organograma" element={<POrganograma />} />
            <Route path="/rh/perfis" element={<PAcessos />} />
            <Route path="/rh/cobertura" element={<MCobertura />} />
            <Route path="/admin/acessos" element={<Navigate to="/rh/perfis" replace />} />
            <Route path="/admin/cobertura" element={<Navigate to="/rh/cobertura" replace />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
