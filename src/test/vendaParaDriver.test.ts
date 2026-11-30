import { describe, expect, it } from 'vitest';
import { vendaParaDriver } from '@/hooks/useSheetData';

const base = {
  id: 1, ghl_contact_id: 'C1', cliente_nome: 'X', fonte: ' Facebook ', data_lead: null, data_entrada: '2026-01-02',
  data_saida: null, valor_total: null, valor_semanal: null, motivo_saida: null, tipo_cliente: 'TVDE',
};

describe('vendaParaDriver', () => {
  it('compra usa valor_total como ticket', () => {
    const d = vendaParaDriver({ ...base, tipo: 'compra', valor_total: '19500' });
    expect(d.ticket).toBe(19500);
    expect(d.tipoOferta).toBe('compra');
    expect(d.fonte).toBe('Facebook');
  });
  it('aluguer usa valor_semanal; sem valor fica null', () => {
    expect(vendaParaDriver({ ...base, tipo: 'aluguer', valor_semanal: 235 }).ticket).toBe(235);
    expect(vendaParaDriver({ ...base, tipo: 'slot' }).ticket).toBeNull();
  });
  it('sem contacto fica com id vazio (não conta como 1.ª conversão)', () => {
    expect(vendaParaDriver({ ...base, tipo: 'slot', ghl_contact_id: null }).id).toBe('');
  });
});
