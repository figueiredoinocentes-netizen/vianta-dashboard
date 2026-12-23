import { describe, expect, it } from 'vitest';
import { calcularMatriz, CRITERIOS_PADRAO } from '@/lib/plMatriz';
import type { Movimento, ServicoTurismo } from '@/lib/operacoes/types';

let id = 0;
const fatura = (p: Partial<Movimento>): Movimento =>
  ({ id: ++id, data: '2026-09-10', tipo: 'Custo', n_documento: `SAFT 1 2026/${id}`, centro_custo: 'Turismo', ...p }) as Movimento;
const serv = (p: Partial<ServicoTurismo>): ServicoTurismo =>
  ({ id: String(++id), hotel: 'Onyria Marinha Cascais - Vignette Collection', name: 'Cliente', date: '2026-09-05', status: 'concluido', price: '100', ...p }) as ServicoTurismo;
const todos = (_m: Movimento) => true;
const HOJE = '2026-12-16';
const calc = (movs: Movimento[], servicos: ServicoTurismo[], noPeriodo = todos) =>
  calcularMatriz(movs, [], noPeriodo, CRITERIOS_PADRAO, servicos, HOJE);

describe('receita do Turismo (serviços da app + faturas)', () => {
  it('serviço da app sem fatura conta pelo preço da app (já s/ IVA)', () => {
    const r = calc([], [serv({ price: '100' })]);
    expect(r.linhas.turismo.Turismo).toBeCloseTo(100);
  });

  it('cancelados, pendentes e confirmados futuros não contam; confirmado já passado conta', () => {
    const r = calc([], [
      serv({ status: 'cancelado' }),
      serv({ status: 'pendente' }),
      serv({ status: 'confirmado', date: '2027-01-03' }),
      serv({ status: 'confirmado', date: '2026-12-15', price: '50' }),
      serv({ status: 'por-faturar', price: '50' }),
    ]);
    expect(r.linhas.turismo.Turismo).toBeCloseTo(100);
  });

  it('fatura de cliente fora da app conta pela fatura', () => {
    const r = calc([fatura({ contraparte: 'CHOICE CAR, S.A.', valor: 1060, valor_sem_iva: 1000 })], [serv({})]);
    expect(r.linhas.turismo.Turismo).toBeCloseTo(1000 + 100);
  });

  it('hotel: a fatura manda e cobre os serviços do mês anterior pagos pelo hotel', () => {
    const h = 'Salvaterra Country House';
    const r = calc(
      [fatura({ data: '2026-10-07', contraparte: 'SALVATERRA COUNTRY HOUSE, S.A.', valor: 131.97, valor_sem_iva: 124.5 })],
      [
        serv({ hotel: h, date: '2026-09-18', price: '95', payment: 'hotel' }),
        serv({ hotel: h, date: '2026-09-20', price: '115', payment: 'hotel' }),
        serv({ hotel: h, date: '2026-09-27', price: '150', payment: 'driver' }), // pago ao motorista: conta pela app
        serv({ hotel: h, date: '2026-10-03', price: '150', payment: 'hotel' }), // mês seguinte: ainda sem fatura
      ],
    );
    expect(r.linhas.turismo.Turismo).toBeCloseTo(124.5 + 150 + 150);
    expect(r.detalhe.turismo.Turismo.filter((p) => p.servico && p.valor === 0)).toHaveLength(2);
  });

  it('hotel: o serviço faturado noutro período não conta no período do serviço', () => {
    const agosto = (m: Movimento) => (m.data || '').startsWith('2026-08');
    const r = calc(
      [fatura({ data: '2026-09-09', contraparte: 'SALVATERRA COUNTRY HOUSE, S.A.', valor: 662.24, valor_sem_iva: 624.75 })],
      [serv({ hotel: 'Salvaterra Country House', date: '2026-08-29', price: '735', payment: 'hotel' })],
      agosto,
    );
    expect(r.linhas.turismo.Turismo).toBeCloseTo(0);
  });

  it('fatura anulada não cobre serviços', () => {
    const r = calc(
      [fatura({ data: '2026-10-07', contraparte: 'SALVATERRA COUNTRY HOUSE, S.A.', descricao: '[ANULADA] Serviço', valor: 131.97, valor_sem_iva: 124.5 })],
      [serv({ hotel: 'Salvaterra Country House', date: '2026-09-18', price: '95', payment: 'hotel' })],
    );
    expect(r.linhas.turismo.Turismo).toBeCloseTo(95);
  });

  it('cliente final: conta a fatura s/ IVA; serviços depois da fatura contam pela app', () => {
    const b = 'Cliente FINAL (B2C)';
    const r = calc(
      [
        fatura({ data: '2026-09-13', contraparte: 'Cindy Wong', valor: 1740, valor_sem_iva: 1641.51 }),
        fatura({ data: '2026-10-19', contraparte: 'Márcio Costa', valor: 40, valor_sem_iva: 37.74 }),
      ],
      [
        serv({ hotel: b, name: 'Cindy Wong AUSTRALIA', date: '2026-09-10', price: '1740', payment: 'driver' }),
        serv({ hotel: b, name: 'Márcio Costa', date: '2026-10-19', price: '40', payment: 'driver' }),
        serv({ hotel: b, name: 'Márcio Costa', date: '2026-12-15', price: '50', payment: 'driver' }),
      ],
    );
    expect(r.linhas.turismo.Turismo).toBeCloseTo(1641.51 + 37.74 + 50);
  });

  it('InterCruises conta só pelas faturas', () => {
    const r = calc(
      [fatura({ contraparte: 'INTERCRUISES SHORESIDE AND PORT SERVICES PORTUGAL UNIP LDA', valor: 530, valor_sem_iva: 500 })],
      [serv({ hotel: 'InterCruises - TUI', price: '50' })],
    );
    expect(r.linhas.turismo.Turismo).toBeCloseTo(500);
  });

  it('faturas anteriores ao início da app contam sempre', () => {
    const r = calc(
      [fatura({ data: '2026-05-21', contraparte: 'SALVATERRA COUNTRY HOUSE, S.A.', valor: 106, valor_sem_iva: 100 })],
      [serv({ hotel: 'Salvaterra Country House', date: '2026-07-01', price: '0' })],
    );
    expect(r.linhas.turismo.Turismo).toBeCloseTo(100);
  });

  it('parceiro só com serviços cancelados não esconde as faturas dele', () => {
    const r = calc(
      [fatura({ contraparte: 'CHOICE CAR, S.A.', valor: 106, valor_sem_iva: 100 })],
      [serv({ hotel: 'CHOICECAR', status: 'cancelado' }), serv({ price: '0' })],
    );
    expect(r.linhas.turismo.Turismo).toBeCloseTo(100);
  });

  it('serviços entram pelo período da data do serviço', () => {
    const outubro = (m: Movimento) => (m.data || '').startsWith('2026-10');
    const r = calc([], [serv({ date: '2026-09-30' }), serv({ date: '2026-10-01', price: '200' })], outubro);
    expect(r.linhas.turismo.Turismo).toBeCloseTo(200);
  });
});
