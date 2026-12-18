// O estado disponível tem de combinar com o tipo de gestão (caso real: Tesla com
// gestão «Venda» em «Para Aluguer» aparecia no Stock de Venda com o selo de aluguer).
import { describe, expect, it, vi } from 'vitest';
import { erroEstadoGestao, estadoAjustadoAGestao } from '@/lib/operacoes/estadoRequisitos';

describe('erroEstadoGestao', () => {
  it('recusa gestão Venda em Para Aluguer', () => {
    expect(erroEstadoGestao('Venda', 'Para Aluguer')).toContain('não combina');
  });
  it('recusa gestão Aluguer ou Slot em Para Venda', () => {
    expect(erroEstadoGestao('Aluguer', 'Para Venda')).not.toBeNull();
    expect(erroEstadoGestao('Slot', 'Para Venda')).not.toBeNull();
  });
  it('Para Venda e Aluguer só com gestão mista', () => {
    expect(erroEstadoGestao('Venda', 'Para Venda e Aluguer')).not.toBeNull();
    expect(erroEstadoGestao('Venda e Aluguer', 'Para Venda e Aluguer')).toBeNull();
  });
  it('aceita as combinações coerentes', () => {
    expect(erroEstadoGestao('Venda', 'Para Venda')).toBeNull();
    expect(erroEstadoGestao('Aluguer', 'Para Aluguer')).toBeNull();
    expect(erroEstadoGestao('Slot', 'Para Aluguer')).toBeNull();
  });
  it('gestão mista não pode ficar só em Para Venda ou Para Aluguer', () => {
    expect(erroEstadoGestao('Venda e Aluguer', 'Para Venda')).not.toBeNull();
    expect(erroEstadoGestao('Venda e Aluguer', 'Para Aluguer')).not.toBeNull();
  });
  it('ao mudar a gestão o estado disponível acompanha', () => {
    expect(estadoAjustadoAGestao('Venda e Aluguer', 'Para Venda')).toBe('Para Venda e Aluguer');
    expect(estadoAjustadoAGestao('Venda', 'Para Venda e Aluguer')).toBe('Para Venda');
    expect(estadoAjustadoAGestao('Slot', 'Para Venda')).toBe('Para Aluguer');
    expect(estadoAjustadoAGestao('Venda e Aluguer', 'Alugado')).toBe('Alugado');
  });
  it('tipo de gestão vazio não pode ficar disponível', () => {
    expect(erroEstadoGestao(null, 'Para Venda')).toContain('vazio');
  });
  it('estados não disponíveis não têm restrição', () => {
    for (const estado of ['Alugado', 'Em Preparação', 'Manutenção', 'Inativo', 'Vendido', 'Acordo Verbal']) {
      expect(erroEstadoGestao('Venda', estado)).toBeNull();
    }
  });
});

describe('central.js — estado × tipo de gestão', async () => {
  process.env.SUPABASE_URL = 'https://exemplo.supabase.co';
  process.env.SUPABASE_SERVICE_KEY = 'chave-de-teste';
  const { handler } = await import('../../netlify/functions/central.js');
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  const pedido = (httpMethod: string, body: unknown) =>
    handler({
      httpMethod,
      headers: { origin: 'https://vianta-dashboard.netlify.app' },
      queryStringParameters: { type: 'carros' },
      body: JSON.stringify(body),
    });

  it('PUT estado Para Aluguer numa viatura de gestão Venda é recusado', async () => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => [{ id: 7, tipo_gestao: 'Venda' }] });
    const res = await pedido('PUT', { id: 7, field: 'estado', value: 'Para Aluguer' });
    expect(res.statusCode).toBe(422);
    expect(JSON.parse(res.body).error).toContain('não combina');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('POST de viatura Venda em Para Aluguer é recusado', async () => {
    fetchMock.mockReset();
    const res = await pedido('POST', { tipo_gestao: 'Venda', estado: 'Para Aluguer' });
    expect(res.statusCode).toBe(422);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
