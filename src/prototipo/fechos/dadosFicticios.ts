// PROTÓTIPO — dados fictícios da página Fechos. Nomes, matrículas e contactos inventados.
import type { Lead } from '@/lib/leads';

const carro = (id: number, matricula: string, marca: string, modelo: string, extra: Record<string, unknown>) => ({
  id, matricula, marca, marca_modelo: modelo, ano: '2023', combustivel: 'Elétrico', kms_atuais: '62000',
  proprietario: 'Vianta', investidor_id: null, tipo_gestao: 'Venda', motorista_atual: null, motorista_id: null,
  cliente_id: null, data_previsao_pronto: null, foto_url: null, checklist_prep: null, valor_aluguer_semanal: null,
  versao: '', preco_compra: null, data_venda: null, iva_venda: 23, ...extra,
});

export const DADOS_INICIAIS = {
  carros: [
    carro(1, 'ZZ-01-AA', 'Tesla', 'Model 3', { estado: 'Para Venda', preco_venda: '24500', preco_compra: '19800' }),
    carro(2, 'ZZ-02-BB', 'Kia', 'Niro EV', { estado: 'Para Venda', preco_venda: '21900', preco_compra: '17500' }),
    carro(3, 'ZZ-03-CC', 'Toyota', 'Corolla TS Hybrid', { estado: 'Vendido', preco_venda: '19500', combustivel: 'Híbrido', data_venda: '2026-12-02' }),
    carro(4, 'ZZ-04-DD', 'Peugeot', 'e-2008', { estado: 'Alugado', tipo_gestao: 'Aluguer', valor_aluguer_semanal: '260', motorista_atual: 'Rui Fictício', motorista_id: 2 }),
    carro(5, 'ZZ-05-EE', 'Dacia', 'Jogger ECO-G', { estado: 'Para Aluguer', tipo_gestao: 'Aluguer', valor_aluguer_semanal: '230', combustivel: 'GPL' }),
    carro(6, 'ZZ-06-FF', 'MG', 'MG5 Luxury', { estado: 'Para Venda', preco_venda: '18900', preco_compra: '15200' }),
  ],
  motoristas: [
    { id: 1, nome: 'Ana Exemplo', email: 'ana.exemplo@exemplo.pt', tipo: 'Slot', estado: 'Ativo', telefone: '910000001' },
    { id: 2, nome: 'Rui Fictício', email: 'rui.ficticio@exemplo.pt', tipo: 'Aluguer', estado: 'Ativo', telefone: '910000002' },
    { id: 3, nome: 'Marta Teste', email: 'marta.teste@exemplo.pt', tipo: 'Slot', estado: 'Ativo', telefone: '910000003' },
  ],
  clientes: [
    { id: 1, nome: 'Bruno Demonstração', email: 'bruno.demo@exemplo.pt', telefone: '920000001', nif: '100000001', morada: 'Rua Fictícia 1, Lisboa' },
    { id: 2, nome: 'Carla Amostra', email: 'carla.amostra@exemplo.pt', telefone: '920000002', nif: null, morada: null },
  ],
  vendas: [
    { id: 1, tipo: 'compra', carro_id: 3, motorista_id: null, cliente_id: 1, ghl_contact_id: null, ghl_opportunity_id: 'proto-lead-1', cliente_nome: 'Bruno Demonstração', data_lead: '2026-11-20', data_entrada: '2026-12-02', data_saida: null, valor_total: 19500, valor_semanal: null, fonte: 'Anúncios Meta', registado_por: 'crm-fechado', tipo_cliente: 'TVDE', motivo_saida: null, com_credito: true, prestacao_mensal: 389, prazo_credito_meses: 72, entrada_inicial: 2000 },
    { id: 2, tipo: 'compra', carro_id: null, motorista_id: null, cliente_id: 2, ghl_contact_id: null, ghl_opportunity_id: 'proto-lead-2', cliente_nome: 'Carla Amostra', data_lead: '2026-12-05', data_entrada: '2026-12-11', data_saida: null, valor_total: null, valor_semanal: null, fonte: null, registado_por: 'crm-fechado', tipo_cliente: null, motivo_saida: null },
    { id: 3, tipo: 'aluguer', carro_id: 4, motorista_id: 2, cliente_id: null, ghl_contact_id: null, ghl_opportunity_id: 'proto-lead-3', cliente_nome: 'Rui Fictício', data_lead: '2026-10-28', data_entrada: '2026-11-03', data_saida: null, valor_total: null, valor_semanal: 260, fonte: 'Referência', registado_por: 'crm-fechado', tipo_cliente: 'TVDE', motivo_saida: null },
    { id: 4, tipo: 'slot', carro_id: null, motorista_id: 1, cliente_id: null, ghl_contact_id: null, ghl_opportunity_id: 'proto-lead-4', cliente_nome: 'Ana Exemplo', data_lead: '2026-11-25', data_entrada: '2026-12-01', data_saida: null, valor_total: null, valor_semanal: null, fonte: 'Inbound/orgânico', registado_por: 'crm-fechado', tipo_cliente: 'TVDE', motivo_saida: null },
    { id: 5, tipo: 'slot', carro_id: null, motorista_id: 3, cliente_id: null, ghl_contact_id: null, ghl_opportunity_id: null, cliente_nome: 'Marta Teste', data_lead: null, data_entrada: '2026-09-15', data_saida: '2026-11-30', valor_total: null, valor_semanal: 35, fonte: 'Anúncios Meta', registado_por: 'manual', tipo_cliente: 'TVDE', motivo_saida: 'Mudou de frota' },
    { id: 6, tipo: 'aluguer', carro_id: null, motorista_id: null, cliente_id: null, ghl_contact_id: null, ghl_opportunity_id: 'proto-lead-5', cliente_nome: 'Diogo Inventado', data_lead: '2026-12-09', data_entrada: '2026-12-12', data_saida: null, valor_total: null, valor_semanal: null, fonte: null, registado_por: 'crm-fechado', tipo_cliente: null, motivo_saida: null },
  ],
  financeiro: [
    { id: 1, carro_id: 3, venda_id: 1, data: '2026-12-02', tipo: 'Venda', categoria: 'Venda de viatura', descricao: 'Venda da viatura ZZ-03-CC · Toyota Corolla TS Hybrid', contraparte: 'Bruno Demonstração', valor: 19500, valor_sem_iva: 15853.66, iva: 3646.34, kms: null, comprovativo: null, obs: null, centro_custo: 'Stand', estado_validacao: 'provisorio', ghl_lead_id: 'proto-lead-1' },
  ],
  configuracoes: [{ id: 1, chave: 'margem_negociacao_venda', valor: '500' }],
};

const lead = (id: string, nome: string, oferta: string, data: string, fonte: string, criativo: string): Lead => ({
  id, nome, email: `${nome.split(' ')[0].toLowerCase()}@exemplo.pt`, telemovel: '930000000', oferta, data, fonte,
  campanha: '[Lead Gen] [Protótipo]', adset: '[Protótipo]', criativo,
});

export const LEADS_FICTICIAS: Lead[] = [
  lead('proto-lead-1', 'Bruno Demonstração', 'Compra', '20/11/2026', 'Facebook', 'Venda Geral #1'),
  lead('proto-lead-2', 'Carla Amostra', 'Compra', '05/12/2026', 'Facebook', 'Venda Geral #2'),
  lead('proto-lead-3', 'Rui Fictício', 'Aluguer', '28/10/2026', 'Referência', '—'),
  lead('proto-lead-4', 'Ana Exemplo', 'Slot', '25/11/2026', 'Instagram', 'Slot #1'),
  lead('proto-lead-5', 'Diogo Inventado', 'Aluguer', '09/12/2026', 'Facebook', 'Aluguer #3'),
];
