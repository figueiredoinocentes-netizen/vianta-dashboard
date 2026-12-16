import { describe, expect, it } from 'vitest';
import { calcularMatriz, CRITERIOS_PADRAO, IVA_SERVICOS_TURISMO } from '@/lib/plMatriz';
import type { Movimento, ServicoTurismo } from '@/lib/operacoes/types';

let id = 0;
const fatura = (p: Partial<Movimento>): Movimento =>
  ({ id: ++id, data: '2026-09-10', tipo: 'Custo', n_documento: `SAFT 1 2026/${id}`, centro_custo: 'Turismo', ...p }) as Movimento;
const serv = (p: Partial<ServicoTurismo>): ServicoTurismo =>
  ({ id: String(++id), hotel: 'Onyria Marinha Cascais - Vignette Collection', name: 'Cliente', date: '2026-09-05', status: 'concluido', price: '106', ...p }) as ServicoTurismo;
const todos = (_m: Movimento) => true;
const HOJE = '2026-12-16';
const calc = (movs: Movimento[], servicos: ServicoTurismo[], noPeriodo = todos) =>
  calcularMatriz(movs, [], noPeriodo, CRITERIOS_PADRAO, servicos, HOJE);
const semIva = (v: number) => v / (1 + IVA_SERVICOS_TURISMO);

describe('receita do Turismo (serviços da app + faturas)', () => {
  it('serviço da app sem fatura conta, s/ IVA a 6%', () => {
    const r = calc([], [serv({ price: '106' })]);
    expect(r.linhas.turismo.Turismo).toBeCloseTo(100);
  });

  it('cancelados, pendentes e confirmados futuros não contam; confirmado já passado conta', () => {
    const r = calc([], [
      serv({ status: 'cancelado' }),
      serv({ status: 'pendente' }),
      serv({ status: 'confirmado', date: '2027-01-03' }),
      serv({ status: 'confirmado', date: '2026-12-15', price: '53' }),
      serv({ status: 'por-faturar', price: '53' }),
    ]);
    expect(r.linhas.turismo.Turismo).toBeCloseTo(100);
  });

  it('fatura de cliente fora da app conta pela fatura', () => {
    const r = calc([fatura({ contraparte: 'CHOICE CAR, S.A.', valor: 1060, valor_sem_iva: 1000 })], [serv({})]);
    expect(r.linhas.turismo.Turismo).toBeCloseTo(1000 + semIva(106));
  });

  it('fatura de parceiro que está na app não conta outra vez (fica a 0 no detalhe)', () => {
    const r = calc(
      [fatura({ contraparte: 'SALVATERRA COUNTRY HOUSE, S.A.', valor: 1060, valor_sem_iva: 1000 })],
      [serv({ hotel: 'Salvaterra Country House', price: '1060' })],
    );
    expect(r.linhas.turismo.Turismo).toBeCloseTo(1000);
    expect(r.detalhe.turismo.Turismo.some((p) => p.mov && p.valor === 0)).toBe(true);
  });

  it('fatura de cliente B2C que está na app não conta outra vez', () => {
    const r = calc(
      [fatura({ contraparte: 'Cindy Wong', valor: 1740, valor_sem_iva: 1641.51 })],
      [serv({ hotel: 'Cliente FINAL (B2C)', name: 'Cindy Wong AUSTRALIA', price: '1740' })],
    );
    expect(r.linhas.turismo.Turismo).toBeCloseTo(semIva(1740));
  });

  it('InterCruises conta só pelas faturas', () => {
    const r = calc(
      [fatura({ contraparte: 'INTERCRUISES SHORESIDE AND PORT SERVICES PORTUGAL UNIP LDA', valor: 530, valor_sem_iva: 500 })],
      [serv({ hotel: 'InterCruises - TUI', price: '53' })],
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
    const r = calc([], [serv({ date: '2026-09-30' }), serv({ date: '2026-10-01', price: '212' })], outubro);
    expect(r.linhas.turismo.Turismo).toBeCloseTo(200);
  });
});
